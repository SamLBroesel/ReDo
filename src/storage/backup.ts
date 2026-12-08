import { isIsoDate } from '../domain/dates';
import { validateRecurrence } from '../domain/operations';
import {
  IMPORTANCES,
  MAX_BUDGET_MINUTES,
  MAX_DURATION_MINUTES,
  MAX_STACK,
  type AppData,
  type Area,
  type BudgetSettings,
  type Completion,
  type Recurrence,
  type Settings,
  type Task,
  type WorkPackage,
} from '../domain/types';
import { DATA_SCHEMA_VERSION } from './repository';

/**
 * Vollständige Datensicherung als versionierte JSON-Datei.
 *
 * Eine Importdatei wird vollständig geprüft, bevor irgendetwas verändert wird.
 * Ungültige Dateien führen zu einer Fehlerliste; der Bestand bleibt unberührt.
 */

export const BACKUP_FORMAT = 'redo-backup';

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  app: 'ReDo';
  exportedAt: string;
  data: AppData;
}

export interface BackupSummary {
  exportedAt: string;
  tasks: number;
  packages: number;
  openTasks: number;
  areas: number;
  completions: number;
  budgetExceptions: number;
}

export type ParseResult =
  { ok: true; data: AppData; summary: BackupSummary } | { ok: false; errors: string[] };

export function createBackup(data: AppData, exportedAt: string): BackupFile {
  return {
    format: BACKUP_FORMAT,
    formatVersion: DATA_SCHEMA_VERSION,
    app: 'ReDo',
    exportedAt,
    data: structuredClone(data),
  };
}

export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2);
}

export function backupFileName(day: string): string {
  return `redo-sicherung-${day}.json`;
}

// ---------------------------------------------------------------------------
// Prüfung
// ---------------------------------------------------------------------------

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === 'string';
const isNonEmptyString = (value: unknown): value is string =>
  isString(value) && value.trim() !== '';
const isTimestamp = (value: unknown): value is string =>
  isString(value) && !Number.isNaN(Date.parse(value));
const isInt = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

class Checker {
  readonly errors: string[] = [];
  check(condition: boolean, message: string): boolean {
    if (!condition && this.errors.length < 50) this.errors.push(message);
    return condition;
  }
}

function readRecurrence(value: unknown, where: string, c: Checker): Recurrence | null {
  if (!c.check(isObject(value), `${where}: Wiederholung fehlt.`) || !isObject(value)) return null;
  let recurrence: Recurrence | null = null;
  if (value.kind === 'once') recurrence = { kind: 'once' };
  else if (value.kind === 'interval')
    recurrence = { kind: 'interval', every: value.every as number, unit: value.unit as 'day' };
  else if (value.kind === 'weekdays' && Array.isArray(value.days))
    recurrence = { kind: 'weekdays', days: value.days as [] };
  if (!c.check(recurrence !== null, `${where}: unbekannte Wiederholungsart.`) || !recurrence)
    return null;
  const errors = validateRecurrence(recurrence);
  errors.forEach((error) => c.check(false, `${where}: ${error}`));
  return errors.length === 0 ? recurrence : null;
}

function readTask(value: unknown, index: number, c: Checker): Task | null {
  const where = `Aufgabe ${index + 1}`;
  if (!c.check(isObject(value), `${where}: ungültiger Eintrag.`) || !isObject(value)) return null;
  const recurrence = readRecurrence(value.recurrence, where, c);
  const ok = [
    c.check(isNonEmptyString(value.id), `${where}: ID fehlt.`),
    c.check(isNonEmptyString(value.name), `${where}: Name fehlt.`),
    c.check(
      value.areaId === null || isNonEmptyString(value.areaId),
      `${where}: ungültiger Bereich.`,
    ),
    c.check(isInt(value.durationMinutes, 1, MAX_DURATION_MINUTES), `${where}: ungültige Dauer.`),
    c.check(
      IMPORTANCES.includes(value.importance as Task['importance']),
      `${where}: ungültige Wichtigkeit.`,
    ),
    c.check(isIsoDate(value.dueDate), `${where}: ungültige Fälligkeit.`),
    c.check(typeof value.done === 'boolean', `${where}: ungültiger Erledigt-Status.`),
    c.check(
      value.packageId === null || isNonEmptyString(value.packageId),
      `${where}: ungültiges Arbeitspaket.`,
    ),
    c.check(typeof value.stacking === 'boolean', `${where}: ungültige Stapel-Einstellung.`),
    c.check(typeof value.countsTowardBudget === 'boolean', `${where}: Budgetbezug fehlt.`),
    c.check(
      value.stackMax === null || isInt(value.stackMax, 2, MAX_STACK),
      `${where}: ungültige Höchstzahl beim Stapeln.`,
    ),
    c.check(
      isTimestamp(value.createdAt) && isTimestamp(value.updatedAt),
      `${where}: ungültige Zeitstempel.`,
    ),
    recurrence !== null,
  ].every(Boolean);
  if (!ok || !recurrence) return null;
  c.check(
    !(value.done === true && value.packageId === null && recurrence.kind !== 'once'),
    `${where}: Nur einmalige Aufgaben können erledigt sein.`,
  );
  c.check(
    value.countsTowardBudget === true || (value.packageId === null && recurrence.kind === 'once'),
    `${where}: Nur einmalige Einzelaufgaben können außerhalb des Budgets liegen.`,
  );
  c.check(
    !(value.stacking === true && (value.packageId !== null || recurrence.kind === 'once')),
    `${where}: Nur eigenständige wiederkehrende Aufgaben können stapeln.`,
  );
  return {
    id: value.id as string,
    name: value.name as string,
    areaId: value.areaId as string | null,
    durationMinutes: value.durationMinutes as number,
    importance: value.importance as Task['importance'],
    recurrence,
    dueDate: value.dueDate as string,
    done: value.done as boolean,
    packageId: value.packageId as string | null,
    stacking: value.stacking as boolean,
    stackMax: value.stackMax as number | null,
    countsTowardBudget: value.countsTowardBudget as boolean,
    createdAt: value.createdAt as string,
    updatedAt: value.updatedAt as string,
  };
}

function readPackage(value: unknown, index: number, c: Checker): WorkPackage | null {
  const where = `Arbeitspaket ${index + 1}`;
  if (!c.check(isObject(value), `${where}: ungültiger Eintrag.`) || !isObject(value)) return null;
  const recurrence = readRecurrence(value.recurrence, where, c);
  const ok = [
    c.check(isNonEmptyString(value.id), `${where}: ID fehlt.`),
    c.check(isNonEmptyString(value.name), `${where}: Name fehlt.`),
    c.check(
      IMPORTANCES.includes(value.importance as WorkPackage['importance']),
      `${where}: ungültige Wichtigkeit.`,
    ),
    c.check(isIsoDate(value.dueDate), `${where}: ungültige Fälligkeit.`),
    c.check(typeof value.done === 'boolean', `${where}: ungültiger Erledigt-Status.`),
    c.check(typeof value.countsTowardBudget === 'boolean', `${where}: Budgetbezug fehlt.`),
    c.check(
      isTimestamp(value.createdAt) && isTimestamp(value.updatedAt),
      `${where}: ungültige Zeitstempel.`,
    ),
    recurrence !== null,
  ].every(Boolean);
  if (!ok || !recurrence) return null;
  c.check(
    value.countsTowardBudget === true || recurrence.kind === 'once',
    `${where}: Nur einmalige Arbeitspakete können außerhalb des Budgets liegen.`,
  );
  c.check(
    !(value.done === true && recurrence.kind !== 'once'),
    `${where}: Nur einmalige Arbeitspakete können abgeschlossen sein.`,
  );
  return {
    id: value.id as string,
    name: value.name as string,
    importance: value.importance as WorkPackage['importance'],
    recurrence,
    dueDate: value.dueDate as string,
    done: value.done as boolean,
    countsTowardBudget: value.countsTowardBudget as boolean,
    createdAt: value.createdAt as string,
    updatedAt: value.updatedAt as string,
  };
}

function readArea(value: unknown, index: number, c: Checker): Area | null {
  const where = `Bereich ${index + 1}`;
  if (!c.check(isObject(value), `${where}: ungültiger Eintrag.`) || !isObject(value)) return null;
  const ok = [
    c.check(isNonEmptyString(value.id), `${where}: ID fehlt.`),
    c.check(isNonEmptyString(value.name), `${where}: Name fehlt.`),
    c.check(isTimestamp(value.createdAt), `${where}: ungültiger Zeitstempel.`),
  ].every(Boolean);
  return ok
    ? { id: value.id as string, name: value.name as string, createdAt: value.createdAt as string }
    : null;
}

function readCompletion(value: unknown, index: number, c: Checker): Completion | null {
  const where = `Erledigung ${index + 1}`;
  if (!c.check(isObject(value), `${where}: ungültiger Eintrag.`) || !isObject(value)) return null;
  const ok = [
    c.check(isNonEmptyString(value.id), `${where}: ID fehlt.`),
    c.check(isNonEmptyString(value.taskId), `${where}: Aufgabenbezug fehlt.`),
    c.check(isIsoDate(value.day), `${where}: ungültiger Erledigungstag.`),
    c.check(isTimestamp(value.completedAt), `${where}: ungültiger Zeitstempel.`),
    c.check(isInt(value.minutes, 0, MAX_DURATION_MINUTES), `${where}: ungültige Minuten.`),
    c.check(typeof value.countsTowardBudget === 'boolean', `${where}: Budgetbezug fehlt.`),
    c.check(isString(value.taskName), `${where}: Name fehlt.`),
    c.check(isIsoDate(value.previousDueDate), `${where}: ungültige vorherige Fälligkeit.`),
    c.check(typeof value.previousDone === 'boolean', `${where}: vorheriger Status fehlt.`),
    c.check(
      value.packageId === null || isNonEmptyString(value.packageId),
      `${where}: ungültiges Arbeitspaket.`,
    ),
    c.check(typeof value.completedPackageRound === 'boolean', `${where}: Paketrunde fehlt.`),
    c.check(
      value.previousPackageDueDate === null || isIsoDate(value.previousPackageDueDate),
      `${where}: ungültige vorherige Paketfälligkeit.`,
    ),
    c.check(
      value.previousPackageDone === null || typeof value.previousPackageDone === 'boolean',
      `${where}: ungültiger vorheriger Paketstatus.`,
    ),
    c.check(typeof value.skipped === 'boolean', `${where}: Kennzeichen „weggeklickt“ fehlt.`),
  ].every(Boolean);
  if (!ok) return null;
  return {
    id: value.id as string,
    taskId: value.taskId as string,
    day: value.day as string,
    completedAt: value.completedAt as string,
    minutes: value.minutes as number,
    countsTowardBudget: value.countsTowardBudget as boolean,
    taskName: value.taskName as string,
    previousDueDate: value.previousDueDate as string,
    previousDone: value.previousDone as boolean,
    packageId: value.packageId as string | null,
    completedPackageRound: value.completedPackageRound as boolean,
    previousPackageDueDate: value.previousPackageDueDate as string | null,
    previousPackageDone: value.previousPackageDone as boolean | null,
    skipped: value.skipped as boolean,
  };
}

function readBudget(value: unknown, c: Checker): BudgetSettings | null {
  if (!c.check(isObject(value), 'Budget fehlt.') || !isObject(value)) return null;
  const weekly = value.weekly;
  const exceptions = value.exceptions;
  const weeklyOk = c.check(
    Array.isArray(weekly) &&
      weekly.length === 7 &&
      weekly.every((m) => isInt(m, 0, MAX_BUDGET_MINUTES)),
    'Wochenprofil: sieben ganze Minutenwerte erwartet.',
  );
  const exceptionsOk = c.check(
    isObject(exceptions) &&
      Object.entries(exceptions).every(
        ([day, m]) => isIsoDate(day) && isInt(m, 0, MAX_BUDGET_MINUTES),
      ),
    'Tagesausnahmen: ungültige Einträge.',
  );
  if (!weeklyOk || !exceptionsOk) return null;
  return {
    weekly: [...(weekly as number[])],
    exceptions: { ...(exceptions as Record<string, number>) },
  };
}

function readSettings(value: unknown, c: Checker): Settings | null {
  if (!c.check(isObject(value), 'Einstellungen fehlen.') || !isObject(value)) return null;
  if (!c.check(typeof value.assumeCompletion === 'boolean', 'Einstellung zum Vorschaumodus fehlt.'))
    return null;
  const pulled = value.pulledForward;
  const pulledOk = c.check(
    pulled === null ||
      (isObject(pulled) &&
        isIsoDate(pulled.day) &&
        Array.isArray(pulled.ids) &&
        pulled.ids.every(isNonEmptyString)),
    'Einstellung „vorgezogene Aufgaben“ ist ungültig.',
  );
  if (!pulledOk) return null;
  return {
    assumeCompletion: value.assumeCompletion as boolean,
    pulledForward: isObject(pulled)
      ? { day: pulled.day as string, ids: [...(pulled.ids as string[])] }
      : null,
  };
}

function checkUniqueIds(items: { id: string }[], label: string, c: Checker): void {
  const seen = new Set<string>();
  for (const item of items) {
    c.check(!seen.has(item.id), `${label}: doppelte ID „${item.id}“.`);
    seen.add(item.id);
  }
}

/**
 * Migriert ältere Sicherungsformate schrittweise auf die aktuelle Version.
 * Unbekannte Strukturen bleiben unverändert und fallen danach in der Prüfung auf.
 */
function migrateBackupData(formatVersion: number, data: unknown): unknown {
  let current = data;
  if (formatVersion < 2 && isObject(current)) {
    // Format 1 → 2: Arbeitspakete
    current = {
      ...current,
      packages: [],
      tasks: Array.isArray(current.tasks)
        ? current.tasks.map((task) => (isObject(task) ? { packageId: null, ...task } : task))
        : current.tasks,
      completions: Array.isArray(current.completions)
        ? current.completions.map((completion) =>
            isObject(completion)
              ? {
                  packageId: null,
                  completedPackageRound: false,
                  previousPackageDueDate: null,
                  previousPackageDone: null,
                  ...completion,
                }
              : completion,
          )
        : current.completions,
    };
  }
  if (formatVersion < 3 && isObject(current)) {
    // Format 2 → 3: Stapeln und Wegklicken
    current = {
      ...current,
      tasks: Array.isArray(current.tasks)
        ? current.tasks.map((task) =>
            isObject(task) ? { stacking: false, stackMax: null, ...task } : task,
          )
        : current.tasks,
      completions: Array.isArray(current.completions)
        ? current.completions.map((completion) =>
            isObject(completion) ? { skipped: false, ...completion } : completion,
          )
        : current.completions,
    };
  }
  if (formatVersion < 4 && isObject(current)) {
    // Format 3 → 4: Budgetbezug je Aufgabe; einmalige behalten „kein Budget“.
    current = {
      ...current,
      tasks: Array.isArray(current.tasks)
        ? current.tasks.map((task) =>
            isObject(task)
              ? {
                  countsTowardBudget: !(
                    isObject(task.recurrence) &&
                    task.recurrence.kind === 'once' &&
                    (task.packageId ?? null) === null
                  ),
                  ...task,
                }
              : task,
          )
        : current.tasks,
    };
  }
  if (formatVersion < 5 && isObject(current) && isObject(current.settings)) {
    // Format 4 → 5: vorgezogene Aufgaben je Tag
    current = { ...current, settings: { pulledForward: null, ...current.settings } };
  }
  if (formatVersion < 7 && isObject(current)) {
    // Format 6 → 7: Budgetbezug je Arbeitspaket; einmalige behalten „kein Budget“.
    current = {
      ...current,
      packages: Array.isArray(current.packages)
        ? current.packages.map((workPackage) =>
            isObject(workPackage)
              ? {
                  countsTowardBudget: !(
                    isObject(workPackage.recurrence) && workPackage.recurrence.kind === 'once'
                  ),
                  ...workPackage,
                }
              : workPackage,
          )
        : current.packages,
    };
  }
  return current;
}

/** Prüft eine Sicherungsdatei vollständig, ohne etwas zu verändern. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['Die Datei ist kein gültiges JSON.'] };
  }
  if (!isObject(raw) || raw.format !== BACKUP_FORMAT) {
    return { ok: false, errors: ['Die Datei ist keine ReDo-Sicherung.'] };
  }
  if (!isInt(raw.formatVersion, 1, Number.MAX_SAFE_INTEGER)) {
    return { ok: false, errors: ['Die Formatversion der Sicherung fehlt oder ist ungültig.'] };
  }
  if (raw.formatVersion > DATA_SCHEMA_VERSION) {
    return {
      ok: false,
      errors: [
        `Die Sicherung stammt aus einer neueren ReDo-Version (Format ${raw.formatVersion}). Bitte ReDo zuerst aktualisieren.`,
      ],
    };
  }
  const exportedAt = isTimestamp(raw.exportedAt) ? raw.exportedAt : '';
  const data = migrateBackupData(raw.formatVersion, raw.data);

  const c = new Checker();
  if (!isObject(data)) return { ok: false, errors: ['Die Sicherung enthält keine Daten.'] };
  const arrays = ['tasks', 'packages', 'areas', 'completions'] as const;
  for (const key of arrays) c.check(Array.isArray(data[key]), `Liste „${key}“ fehlt.`);
  if (c.errors.length > 0) return { ok: false, errors: c.errors };

  const tasks = (data.tasks as unknown[]).map((value, index) => readTask(value, index, c));
  const packages = (data.packages as unknown[]).map((value, index) => readPackage(value, index, c));
  const areas = (data.areas as unknown[]).map((value, index) => readArea(value, index, c));
  const completions = (data.completions as unknown[]).map((value, index) =>
    readCompletion(value, index, c),
  );
  const budget = readBudget(data.budget, c);
  const settings = readSettings(data.settings, c);

  if (c.errors.length > 0 || !budget || !settings) return { ok: false, errors: c.errors };

  const validTasks = tasks as Task[];
  const validPackages = packages as WorkPackage[];
  const validAreas = areas as Area[];
  const validCompletions = completions as Completion[];
  checkUniqueIds(validTasks, 'Aufgaben', c);
  checkUniqueIds(validPackages, 'Arbeitspakete', c);
  checkUniqueIds(validAreas, 'Bereiche', c);
  checkUniqueIds(validCompletions, 'Erledigungen', c);
  const areaIds = new Set(validAreas.map((area) => area.id));
  validTasks.forEach((task) =>
    c.check(
      task.areaId === null || areaIds.has(task.areaId),
      `Aufgabe „${task.name}“ verweist auf einen fehlenden Bereich.`,
    ),
  );
  const packageIds = new Set(validPackages.map((workPackage) => workPackage.id));
  validTasks.forEach((task) =>
    c.check(
      task.packageId === null || packageIds.has(task.packageId),
      `Aufgabe „${task.name}“ verweist auf ein fehlendes Arbeitspaket.`,
    ),
  );
  validPackages
    .filter((workPackage) => workPackage.done)
    .forEach((workPackage) =>
      c.check(
        validTasks.every((task) => task.packageId !== workPackage.id || task.done),
        `Arbeitspaket „${workPackage.name}“ ist abgeschlossen, enthält aber offene Aufgaben.`,
      ),
    );
  // Erledigungen dürfen auf gelöschte Aufgaben verweisen – deren Verlauf bleibt erhalten.

  if (c.errors.length > 0) return { ok: false, errors: c.errors };

  const result: AppData = {
    tasks: validTasks,
    packages: validPackages,
    areas: validAreas,
    completions: validCompletions,
    budget,
    settings,
  };
  return {
    ok: true,
    data: result,
    summary: {
      exportedAt,
      tasks: validTasks.length,
      packages: validPackages.length,
      openTasks: validTasks.filter((task) => !task.done).length,
      areas: validAreas.length,
      completions: validCompletions.length,
      budgetExceptions: Object.keys(budget.exceptions).length,
    },
  };
}
