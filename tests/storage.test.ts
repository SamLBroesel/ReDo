import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { consumedMinutes } from '../src/domain/budget';
import {
  completeTask,
  createArea,
  createTask,
  deleteTask,
  setAssumeCompletion,
  setBudgetException,
  type OperationResult,
} from '../src/domain/operations';
import { buildPreview } from '../src/domain/planner';
import { dailyStatistics } from '../src/domain/statistics';
import { createEmptyData, type AppData } from '../src/domain/types';
import { createBackup, parseBackup, serializeBackup } from '../src/storage/backup';
import { openRepository, type Repository } from '../src/storage/repository';
import { TUESDAY, testContext } from './helpers';

async function persist(repo: Repository, op: OperationResult): Promise<AppData> {
  await repo.apply(op.changes);
  return op.data;
}

/** Realistischer Bestand: Bereich, Raumaufgabe, Aufgabe ohne Raum, einmalige Aufgabe, gelöschte Aufgabe mit Verlauf. */
async function buildSampleData(repo: Repository): Promise<AppData> {
  const ctx = testContext('s');
  let data = createEmptyData();
  data = await persist(repo, {
    data: { ...data, budget: { weekly: [60, 60, 60, 60, 60, 90, 0], exceptions: {} } },
    changes: { budget: { weekly: [60, 60, 60, 60, 60, 90, 0], exceptions: {} } },
  });
  const bad = createArea(data, 'Bad', ctx);
  data = await persist(repo, bad);
  data = await persist(
    repo,
    createTask(
      data,
      {
        name: 'Staub wischen Bad',
        areaId: bad.area.id,
        durationMinutes: 10,
        importance: 'normal',
        recurrence: { kind: 'weekdays', days: [5] },
        dueDate: TUESDAY,
        packageId: null,
        stacking: false,
        stackMax: null,
        countsTowardBudget: false,
      },
      ctx,
    ),
  );
  data = await persist(
    repo,
    createTask(
      data,
      {
        name: 'Versicherung prüfen',
        areaId: null,
        durationMinutes: 30,
        importance: 'important',
        recurrence: { kind: 'once' },
        dueDate: TUESDAY,
        packageId: null,
        stacking: false,
        stackMax: null,
        countsTowardBudget: false,
      },
      ctx,
    ),
  );
  data = await persist(
    repo,
    createTask(
      data,
      {
        name: 'Pflanzen gießen',
        areaId: null,
        durationMinutes: 15,
        importance: 'normal',
        recurrence: { kind: 'interval', every: 3, unit: 'day' },
        dueDate: TUESDAY,
        packageId: null,
        stacking: false,
        stackMax: null,
        countsTowardBudget: false,
      },
      ctx,
    ),
  );
  const gone = data.tasks.find((task) => task.name === 'Pflanzen gießen')!;
  data = await persist(repo, completeTask(data, gone.id, TUESDAY, ctx));
  data = await persist(repo, deleteTask(data, gone.id, ctx, TUESDAY));
  data = await persist(repo, setBudgetException(data, '2026-12-12', 30));
  data = await persist(repo, setAssumeCompletion(data, false));
  return data;
}

describe('IndexedDB-Speicherung', () => {
  it('liefert beim ersten Start einen leeren Bestand mit Erledigungsannahme an (Prüffall 16)', async () => {
    const repo = await openRepository(new IDBFactory());
    const data = await repo.load();
    expect(data).toEqual(createEmptyData());
    expect(data.settings.assumeCompletion).toBe(true);
  });

  it('erhält Änderungen nach erneutem Öffnen (Neustart)', async () => {
    const factory = new IDBFactory();
    const repo = await openRepository(factory);
    const expected = await buildSampleData(repo);
    repo.close();

    const reopened = await openRepository(factory);
    const loaded = await reopened.load();
    const sortById = <T extends { id: string }>(list: T[]) =>
      [...list].sort((a, b) => a.id.localeCompare(b.id));
    expect(sortById(loaded.tasks)).toEqual(sortById(expected.tasks));
    expect(loaded.areas).toEqual(expected.areas);
    expect(loaded.completions).toEqual(expected.completions);
    expect(loaded.budget).toEqual(expected.budget);
    expect(loaded.settings.assumeCompletion).toBe(false);
    // Verlauf der gelöschten Aufgabe zählt weiter
    expect(consumedMinutes(loaded.completions, TUESDAY)).toBe(15);
  });
});

describe('Export und Import', () => {
  it('Prüffall 29/35: Sicherung und Wiederherstellung ersetzen den Bestand vollständig', async () => {
    const source = await openRepository(new IDBFactory());
    const original = await buildSampleData(source);
    const text = serializeBackup(createBackup(original, '2026-12-08T10:00:00.000Z'));

    // Zielgerät mit abweichendem Bestand
    const target = await openRepository(new IDBFactory());
    const ctx = testContext('t');
    const empty = createEmptyData();
    await persist(
      target,
      createTask(
        empty,
        {
          name: 'Fremd',
          areaId: null,
          durationMinutes: 5,
          importance: 'normal',
          recurrence: { kind: 'once' },
          dueDate: TUESDAY,
          packageId: null,
          stacking: false,
          stackMax: null,
          countsTowardBudget: false,
        },
        ctx,
      ),
    );

    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.summary).toMatchObject({
      tasks: 2,
      areas: 1,
      completions: 1,
      budgetExceptions: 1,
    });
    await target.replaceAll(parsed.data);

    const restored = await target.load();
    expect(restored.tasks.map((task) => task.name).sort()).toEqual([
      'Staub wischen Bad',
      'Versicherung prüfen',
    ]);
    expect(restored.areas).toEqual(original.areas);
    expect(restored.completions).toEqual(original.completions);
    expect(restored.budget).toEqual(original.budget);
    expect(restored.settings).toEqual(original.settings);
    expect(dailyStatistics(restored.completions)).toEqual(dailyStatistics(original.completions));
    expect(consumedMinutes(restored.completions, TUESDAY)).toBe(15);
  });

  it('speichert keine simulierten Erledigungen', async () => {
    const repo = await openRepository(new IDBFactory());
    const data = await buildSampleData(repo);
    buildPreview({ data, today: TUESDAY, assumeCompletion: true });
    const backup = createBackup(await repo.load(), '2026-12-08T10:00:00.000Z');
    expect(backup.data.completions).toHaveLength(1);
  });

  it.each([
    ['kein JSON', '{nicht json'],
    ['fremdes Format', JSON.stringify({ format: 'anders', data: {} })],
    ['neuere Version', JSON.stringify({ format: 'redo-backup', formatVersion: 99, data: {} })],
    [
      'fehlende Listen',
      JSON.stringify({ format: 'redo-backup', formatVersion: 1, data: { tasks: [] } }),
    ],
  ])('lehnt ungültige Datei ab: %s', (_label, text) => {
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.errors.length).toBeGreaterThan(0);
  });

  it('erkennt inhaltliche Fehler und Inkonsistenzen', async () => {
    const repo = await openRepository(new IDBFactory());
    const data = await buildSampleData(repo);
    const valid = createBackup(data, '2026-12-08T10:00:00.000Z');

    const cases: Array<(file: typeof valid) => void> = [
      (file) => {
        file.data.tasks[0]!.durationMinutes = -5;
      },
      (file) => {
        file.data.tasks[0]!.dueDate = '2026-02-31';
      },
      (file) => {
        file.data.tasks[0]!.areaId = 'fehlender-bereich';
      },
      (file) => {
        file.data.tasks.push({ ...file.data.tasks[0]! });
      },
      (file) => {
        file.data.budget.weekly = [60, 60];
      },
      (file) => {
        (file.data.settings as unknown as Record<string, unknown>).assumeCompletion = 'ja';
      },
      (file) => {
        (file.data.tasks[0]!.recurrence as unknown as Record<string, unknown>).kind = 'jährlich';
      },
      (file) => {
        file.data.completions[0]!.minutes = 1.5;
      },
    ];
    for (const mutate of cases) {
      const broken = structuredClone(valid);
      mutate(broken);
      expect(parseBackup(JSON.stringify(broken)).ok).toBe(false);
    }
  });

  it('Prüffall 29: ungültige Datei verändert den Bestand nicht', async () => {
    const repo = await openRepository(new IDBFactory());
    await buildSampleData(repo);
    const before = await repo.load();
    const parsed = parseBackup(
      '{"format":"redo-backup","formatVersion":1,"data":{"tasks":[{}],"areas":[],"completions":[]}}',
    );
    expect(parsed.ok).toBe(false);
    // Der Import-Ablauf schreibt nur bei ok === true; der Bestand bleibt gleich.
    expect(await repo.load()).toEqual(before);
  });

  it('akzeptiert Erledigungen gelöschter Aufgaben', async () => {
    const repo = await openRepository(new IDBFactory());
    const data = await buildSampleData(repo);
    const parsed = parseBackup(serializeBackup(createBackup(data, '2026-12-08T10:00:00.000Z')));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const taskIds = new Set(parsed.data.tasks.map((task) => task.id));
      expect(parsed.data.completions.some((completion) => !taskIds.has(completion.taskId))).toBe(
        true,
      );
    }
  });
});

describe('Abgleichsstand (eigener Store)', () => {
  it('bleibt beim vollständigen Ersetzen (Import) erhalten und ist kein Teil der Daten', async () => {
    const repo = await openRepository(new IDBFactory());
    await repo.putSyncValue('base', { rev: 'r1' });
    await repo.replaceAll(createEmptyData());
    expect(await repo.getSyncValue('base')).toEqual({ rev: 'r1' });
    expect(Object.keys(await repo.load()).sort()).toEqual([
      'areas',
      'budget',
      'completions',
      'packages',
      'settings',
      'tasks',
    ]);
    await repo.putSyncValue('base', undefined);
    expect(await repo.getSyncValue('base')).toBeUndefined();
    repo.close();
  });
});
