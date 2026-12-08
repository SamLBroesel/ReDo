import { describe, expect, it } from 'vitest';
import {
  DomainError,
  completeTask,
  pullForward,
  releasePull,
  skipTask,
} from '../src/domain/operations';
import { buildPreview, itemName, planToday } from '../src/domain/planner';
import type { AppData, WorkPackage } from '../src/domain/types';
import { createBackup, parseBackup, serializeBackup } from '../src/storage/backup';
import { TUESDAY, WEDNESDAY, deepFreeze, makeData, makeTask, testContext } from './helpers';

/** Beispiel aus der Rückfrage: 60 Min. Budget, A 30 und B 25 automatisch, C 40 übrig. */
function sample(): AppData {
  return makeData(
    {
      tasks: [
        makeTask({ id: 'A', name: 'A', durationMinutes: 30, importance: 'very-important' }),
        makeTask({ id: 'B', name: 'B', durationMinutes: 25, importance: 'important' }),
        makeTask({ id: 'C', name: 'C', durationMinutes: 40 }),
        makeTask({ id: 'D', name: 'D', durationMinutes: 15 }),
      ],
    },
    60,
  );
}

describe('Aufgaben vorziehen', () => {
  it('ohne Vorziehen: automatische Auswahl nach Priorität', () => {
    const plan = planToday(sample(), TUESDAY);
    expect(plan.budgeted.map(itemName)).toEqual(['A', 'B']);
    expect(plan.furtherDue.map(itemName)).toEqual(['C', 'D']);
  });

  it('vorgezogene Aufgabe steht vorn und verdrängt automatisch ausgewählte', () => {
    const data = pullForward(deepFreeze(sample()), 'C', TUESDAY).data;
    const plan = planToday(data, TUESDAY);
    expect(plan.budgeted.map(itemName)).toEqual(['C', 'D']);
    expect(plan.budgeted[0]!.pulled).toBe(true);
    expect(plan.budgeted[1]!.pulled).toBeUndefined();
    expect(plan.furtherDue.map(itemName)).toEqual(['A', 'B']);
    expect(plan.freeMinutes).toBe(5);
  });

  it('mehrere Vorziehungen in Reihenfolge, auch über das Budget hinaus', () => {
    let data = pullForward(sample(), 'C', TUESDAY).data;
    data = pullForward(data, 'B', TUESDAY).data;
    const plan = planToday(data, TUESDAY);
    expect(plan.budgeted.map(itemName)).toEqual(['C', 'B']);
    expect(plan.budgetedMinutes).toBe(65);
    expect(plan.freeMinutes).toBe(0);
  });

  it('gilt nur für den Tag, an dem vorgezogen wurde', () => {
    const data = pullForward(sample(), 'C', TUESDAY).data;
    expect(planToday(data, WEDNESDAY).budgeted.map(itemName)).toEqual(['A', 'B']);
    // Neues Vorziehen an einem neuen Tag verwirft das alte
    const next = pullForward(data, 'D', WEDNESDAY).data;
    expect(next.settings.pulledForward).toEqual({ day: WEDNESDAY, ids: ['D'] });
  });

  it('Zurücklegen stellt die automatische Auswahl wieder her', () => {
    let data = pullForward(sample(), 'C', TUESDAY).data;
    data = releasePull(data, 'C', TUESDAY).data;
    expect(data.settings.pulledForward).toBeNull();
    expect(planToday(data, TUESDAY).budgeted.map(itemName)).toEqual(['A', 'B']);
  });

  it('Erledigen oder Wegklicken verbraucht das Vorziehen', () => {
    const ctx = testContext();
    let data = pullForward(sample(), 'C', TUESDAY).data;
    data = completeTask(data, 'C', TUESDAY, ctx).data;
    expect(data.settings.pulledForward).toBeNull();
    data = pullForward(data, 'D', TUESDAY).data;
    data = skipTask(data, 'D', TUESDAY, ctx).data;
    expect(data.settings.pulledForward).toBeNull();
  });

  it('stapelnde Aufgabe: Vorziehen betrifft einen Durchgang', () => {
    const ctx = testContext();
    const laundry = makeTask({
      id: 'W',
      name: 'Wäsche',
      durationMinutes: 30,
      recurrence: { kind: 'weekdays', days: [2] },
      dueDate: '2026-12-01',
      stacking: true,
    });
    const filler = makeTask({
      id: 'F',
      name: 'F',
      durationMinutes: 60,
      importance: 'very-important',
    });
    let data = makeData({ tasks: [laundry, filler] }, 60);
    expect(planToday(data, TUESDAY).budgeted.map(itemName)).toEqual(['F']);
    data = pullForward(data, 'W', TUESDAY).data;
    let plan = planToday(data, TUESDAY);
    expect(plan.budgeted.map((item) => item.id)).toEqual(['W#1', 'W#2']);
    expect(plan.budgeted.map((item) => item.pulled === true)).toEqual([true, false]);
    data = completeTask(data, 'W', TUESDAY, ctx).data;
    expect(data.settings.pulledForward).toBeNull();
    plan = planToday(data, TUESDAY);
    expect(plan.budgeted.some((item) => item.pulled)).toBe(false);
  });

  it('Arbeitspaket lässt sich als Ganzes vorziehen', () => {
    const workPackage: WorkPackage = {
      id: 'P',
      name: 'Fenster',
      importance: 'normal',
      recurrence: { kind: 'interval', every: 4, unit: 'month' },
      dueDate: TUESDAY,
      done: false,
      countsTowardBudget: true,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    const base = sample();
    let data: AppData = {
      ...base,
      packages: [workPackage],
      tasks: [...base.tasks, makeTask({ id: 'P1', durationMinutes: 20, packageId: 'P' })],
    };
    data = pullForward(data, 'P', TUESDAY).data;
    expect(planToday(data, TUESDAY).budgeted.map(itemName)).toEqual(['Fenster', 'A']);
  });

  it('Vorschau mit Annahme simuliert die vorgezogene Aufgabe heute', () => {
    const data = pullForward(sample(), 'C', TUESDAY).data;
    const preview = buildPreview({ data, today: TUESDAY, assumeCompletion: true });
    expect(preview[0]!.budgeted.map(itemName)).toEqual(['C', 'D']);
    // A und B wurden heute nicht eingeplant und erscheinen morgen
    expect(preview[1]!.budgeted.map(itemName)).toEqual(['A', 'B']);
  });

  it('unbekannte oder Paketaufgaben lassen sich nicht einzeln vorziehen', () => {
    expect(() => pullForward(sample(), 'gibt-es-nicht', TUESDAY)).toThrow(DomainError);
    const data = makeData({ tasks: [makeTask({ id: 'm', packageId: 'P' })] });
    expect(() => pullForward(data, 'm', TUESDAY)).toThrow(DomainError);
  });

  it('Sicherung: Format 4 ohne Vorziehen, aktuelles Format erhält es', () => {
    const data = pullForward(sample(), 'C', TUESDAY).data;
    const backup = createBackup(data, '2026-12-08T10:00:00.000Z');
    const parsed = parseBackup(serializeBackup(backup));
    expect(parsed.ok && parsed.data.settings.pulledForward).toEqual({ day: TUESDAY, ids: ['C'] });

    const old = JSON.parse(serializeBackup(backup));
    old.formatVersion = 4;
    delete old.data.settings.pulledForward;
    const migrated = parseBackup(JSON.stringify(old));
    expect(migrated.ok && migrated.data.settings.pulledForward).toBeNull();

    const broken = structuredClone(backup);
    (broken.data.settings as unknown as Record<string, unknown>).pulledForward = { day: 'x' };
    expect(parseBackup(JSON.stringify(broken)).ok).toBe(false);
  });
});
