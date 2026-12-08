import { isIsoDate } from './dates';
import { isRecurring, nextDueDate } from './recurrence';
import {
  IMPORTANCES,
  MAX_BUDGET_MINUTES,
  MAX_DURATION_MINUTES,
  MAX_INTERVAL,
  WEEKDAYS,
  type AppData,
  type Area,
  type BudgetSettings,
  type Completion,
  type Importance,
  type IsoDate,
  type Recurrence,
  type Settings,
  type Task,
} from './types';

/**
 * Fachliche Operationen. Jede Operation ist rein und liefert den neuen
 * Datenstand plus eine Änderungsmenge, die die Speicherschicht atomar schreibt.
 */

export interface ChangeSet {
  putTasks?: Task[];
  deleteTaskIds?: string[];
  putAreas?: Area[];
  deleteAreaIds?: string[];
  putCompletions?: Completion[];
  deleteCompletionIds?: string[];
  budget?: BudgetSettings;
  settings?: Settings;
}

export interface OperationResult {
  data: AppData;
  changes: ChangeSet;
}

/** Erzeugungskontext: IDs und Zeitstempel werden von außen geliefert (testbar). */
export interface OperationContext {
  newId: () => string;
  now: () => string;
}

export class DomainError extends Error {
  override name = 'DomainError';
}

function upsert<T extends { id: string }>(list: readonly T[], items: readonly T[] = []): T[] {
  if (items.length === 0) return [...list];
  const byId = new Map(items.map((item) => [item.id, item]));
  const result = list.map((item) => byId.get(item.id) ?? item);
  for (const item of items) {
    if (!list.some((existing) => existing.id === item.id)) result.push(item);
  }
  return result;
}

function without<T extends { id: string }>(list: readonly T[], ids: readonly string[] = []): T[] {
  if (ids.length === 0) return [...list];
  const removed = new Set(ids);
  return list.filter((item) => !removed.has(item.id));
}

export function applyChanges(data: AppData, changes: ChangeSet): AppData {
  return {
    tasks: without(upsert(data.tasks, changes.putTasks), changes.deleteTaskIds),
    areas: without(upsert(data.areas, changes.putAreas), changes.deleteAreaIds),
    completions: without(
      upsert(data.completions, changes.putCompletions),
      changes.deleteCompletionIds,
    ),
    budget: changes.budget ?? data.budget,
    settings: changes.settings ?? data.settings,
  };
}

function result(data: AppData, changes: ChangeSet): OperationResult {
  return { data: applyChanges(data, changes), changes };
}

// ---------------------------------------------------------------------------
// Aufgaben
// ---------------------------------------------------------------------------

export interface TaskInput {
  name: string;
  areaId: string | null;
  durationMinutes: number;
  importance: Importance;
  recurrence: Recurrence;
  dueDate: IsoDate;
}

function isWholeNumberInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

export function validateRecurrence(recurrence: Recurrence): string[] {
  switch (recurrence.kind) {
    case 'once':
      return [];
    case 'interval':
      return isWholeNumberInRange(recurrence.every, 1, MAX_INTERVAL) &&
        ['day', 'week', 'month'].includes(recurrence.unit)
        ? []
        : [`Das Intervall muss eine ganze Zahl von 1 bis ${MAX_INTERVAL} sein.`];
    case 'weekdays': {
      const days = recurrence.days;
      if (days.length === 0) return ['Bitte mindestens einen Wochentag wählen.'];
      const valid =
        days.every((day) => WEEKDAYS.includes(day)) && new Set(days).size === days.length;
      return valid ? [] : ['Ungültige Wochentage.'];
    }
    default:
      return ['Unbekannte Wiederholungsart.'];
  }
}

export function validateTaskInput(input: TaskInput, areas: readonly Area[]): string[] {
  const errors: string[] = [];
  if (input.name.trim().length === 0) errors.push('Bitte einen Namen eingeben.');
  if (input.name.trim().length > 200) errors.push('Der Name darf höchstens 200 Zeichen lang sein.');
  if (!isWholeNumberInRange(input.durationMinutes, 1, MAX_DURATION_MINUTES)) {
    errors.push(`Die Dauer muss zwischen 1 und ${MAX_DURATION_MINUTES} Minuten liegen.`);
  }
  if (!IMPORTANCES.includes(input.importance)) errors.push('Ungültige Wichtigkeit.');
  if (!isIsoDate(input.dueDate)) errors.push('Bitte ein gültiges Fälligkeitsdatum wählen.');
  if (input.areaId !== null && !areas.some((area) => area.id === input.areaId)) {
    errors.push('Der gewählte Bereich existiert nicht mehr.');
  }
  errors.push(...validateRecurrence(input.recurrence));
  return errors;
}

function normalizeRecurrence(recurrence: Recurrence): Recurrence {
  if (recurrence.kind === 'weekdays') {
    return { kind: 'weekdays', days: [...recurrence.days].sort((a, b) => a - b) };
  }
  return { ...recurrence };
}

function assertValid(input: TaskInput, areas: readonly Area[]): void {
  const errors = validateTaskInput(input, areas);
  if (errors.length > 0) throw new DomainError(errors.join(' '));
}

export function createTask(
  data: AppData,
  input: TaskInput,
  ctx: OperationContext,
): OperationResult {
  assertValid(input, data.areas);
  const now = ctx.now();
  const task: Task = {
    id: ctx.newId(),
    name: input.name.trim(),
    areaId: input.areaId,
    durationMinutes: input.durationMinutes,
    importance: input.importance,
    recurrence: normalizeRecurrence(input.recurrence),
    dueDate: input.dueDate,
    done: false,
    createdAt: now,
    updatedAt: now,
  };
  return result(data, { putTasks: [task] });
}

function findTask(data: AppData, taskId: string): Task {
  const task = data.tasks.find((candidate) => candidate.id === taskId);
  if (!task) throw new DomainError('Die Aufgabe existiert nicht mehr.');
  return task;
}

/**
 * Ändert eine offene Aufgabe. Bereits erfasste Erledigungen behalten ihre
 * historischen Minuten. Erledigte einmalige Aufgaben sind abgeschlossen und
 * werden nicht mehr bearbeitet.
 */
export function updateTask(
  data: AppData,
  taskId: string,
  input: TaskInput,
  ctx: OperationContext,
): OperationResult {
  const existing = findTask(data, taskId);
  if (existing.done)
    throw new DomainError('Erledigte einmalige Aufgaben können nicht bearbeitet werden.');
  assertValid(input, data.areas);
  const task: Task = {
    ...existing,
    name: input.name.trim(),
    areaId: input.areaId,
    durationMinutes: input.durationMinutes,
    importance: input.importance,
    recurrence: normalizeRecurrence(input.recurrence),
    dueDate: input.dueDate,
    updatedAt: ctx.now(),
  };
  return result(data, { putTasks: [task] });
}

/** Löscht die Aufgabe. Ihre Erledigungen bleiben für Verlauf, Statistik und Budget erhalten. */
export function deleteTask(data: AppData, taskId: string): OperationResult {
  findTask(data, taskId);
  return result(data, { deleteTaskIds: [taskId] });
}

// ---------------------------------------------------------------------------
// Erledigen und Rückgängig
// ---------------------------------------------------------------------------

export interface CompletionResult extends OperationResult {
  completion: Completion;
}

/**
 * Tatsächliche Erledigung am Tag `today` – auch vorzeitig aus einer
 * zukünftigen Tagesansicht. Die geschätzte Dauer wird festgehalten.
 * Wiederkehrende Aufgaben bleiben genau eine offene Aufgabe mit neuer Fälligkeit.
 */
export function completeTask(
  data: AppData,
  taskId: string,
  today: IsoDate,
  ctx: OperationContext,
): CompletionResult {
  const task = findTask(data, taskId);
  if (task.done) throw new DomainError('Die Aufgabe ist bereits erledigt.');
  const recurring = isRecurring(task.recurrence);
  const completedAt = ctx.now();
  const completion: Completion = {
    id: ctx.newId(),
    taskId: task.id,
    day: today,
    completedAt,
    minutes: task.durationMinutes,
    countsTowardBudget: recurring,
    taskName: task.name,
    previousDueDate: task.dueDate,
    previousDone: task.done,
  };
  const updated: Task = recurring
    ? {
        ...task,
        dueDate: nextDueDate(task.recurrence, task.dueDate, today),
        updatedAt: completedAt,
      }
    : { ...task, done: true, updatedAt: completedAt };
  return { ...result(data, { putTasks: [updated], putCompletions: [completion] }), completion };
}

function isLaterCompletion(a: Completion, b: Completion): boolean {
  if (a.completedAt !== b.completedAt) return a.completedAt > b.completedAt;
  return a.id > b.id;
}

/**
 * Nimmt eine Erledigung unmittelbar nach dem Abhaken zurück: Erledigung
 * entfernen (Budget und Statistik), Fälligkeit bzw. offenen Status wiederherstellen.
 * Der Überfälligkeitsbonus ergibt sich danach wieder aus der alten Fälligkeit.
 * Nur die jeweils jüngste Erledigung einer noch vorhandenen Aufgabe ist rücknehmbar.
 */
export function undoCompletion(
  data: AppData,
  completionId: string,
  ctx: OperationContext,
): OperationResult {
  const completion = data.completions.find((candidate) => candidate.id === completionId);
  if (!completion) throw new DomainError('Diese Erledigung existiert nicht mehr.');
  const task = data.tasks.find((candidate) => candidate.id === completion.taskId);
  if (!task) throw new DomainError('Die Aufgabe wurde inzwischen gelöscht.');
  const newer = data.completions.some(
    (other) => other.taskId === completion.taskId && isLaterCompletion(other, completion),
  );
  if (newer) throw new DomainError('Nur die letzte Erledigung kann rückgängig gemacht werden.');
  const restored: Task = {
    ...task,
    dueDate: completion.previousDueDate,
    done: completion.previousDone,
    updatedAt: ctx.now(),
  };
  return result(data, { putTasks: [restored], deleteCompletionIds: [completion.id] });
}

// ---------------------------------------------------------------------------
// Bereiche
// ---------------------------------------------------------------------------

function validateAreaName(name: string, areas: readonly Area[], ignoreId?: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) throw new DomainError('Bitte einen Namen für den Bereich eingeben.');
  if (trimmed.length > 100) throw new DomainError('Der Name darf höchstens 100 Zeichen lang sein.');
  const duplicate = areas.some(
    (area) =>
      area.id !== ignoreId && area.name.toLocaleLowerCase('de') === trimmed.toLocaleLowerCase('de'),
  );
  if (duplicate) throw new DomainError(`Den Bereich „${trimmed}“ gibt es bereits.`);
  return trimmed;
}

export interface AreaResult extends OperationResult {
  area: Area;
}

export function createArea(data: AppData, name: string, ctx: OperationContext): AreaResult {
  const area: Area = {
    id: ctx.newId(),
    name: validateAreaName(name, data.areas),
    createdAt: ctx.now(),
  };
  return { ...result(data, { putAreas: [area] }), area };
}

export function renameArea(data: AppData, areaId: string, name: string): OperationResult {
  const area = data.areas.find((candidate) => candidate.id === areaId);
  if (!area) throw new DomainError('Der Bereich existiert nicht mehr.');
  return result(data, {
    putAreas: [{ ...area, name: validateAreaName(name, data.areas, areaId) }],
  });
}

/** Löscht einen Bereich; seine Aufgaben bleiben unverändert erhalten, nur ohne Zuordnung. */
export function deleteArea(data: AppData, areaId: string, ctx: OperationContext): OperationResult {
  if (!data.areas.some((area) => area.id === areaId)) {
    throw new DomainError('Der Bereich existiert nicht mehr.');
  }
  const now = ctx.now();
  const detached = data.tasks
    .filter((task) => task.areaId === areaId)
    .map((task) => ({ ...task, areaId: null, updatedAt: now }));
  return result(data, { deleteAreaIds: [areaId], putTasks: detached });
}

// ---------------------------------------------------------------------------
// Budget und Einstellungen
// ---------------------------------------------------------------------------

function assertBudgetMinutes(minutes: number): void {
  if (!isWholeNumberInRange(minutes, 0, MAX_BUDGET_MINUTES)) {
    throw new DomainError(`Budgets müssen zwischen 0 und ${MAX_BUDGET_MINUTES} Minuten liegen.`);
  }
}

export function setWeeklyBudget(data: AppData, weekly: readonly number[]): OperationResult {
  if (weekly.length !== 7) throw new DomainError('Das Wochenprofil braucht sieben Werte.');
  weekly.forEach(assertBudgetMinutes);
  return result(data, { budget: { ...data.budget, weekly: [...weekly] } });
}

export function setBudgetException(data: AppData, day: IsoDate, minutes: number): OperationResult {
  if (!isIsoDate(day)) throw new DomainError('Bitte ein gültiges Datum wählen.');
  assertBudgetMinutes(minutes);
  return result(data, {
    budget: { ...data.budget, exceptions: { ...data.budget.exceptions, [day]: minutes } },
  });
}

export function removeBudgetException(data: AppData, day: IsoDate): OperationResult {
  const exceptions = { ...data.budget.exceptions };
  delete exceptions[day];
  return result(data, { budget: { ...data.budget, exceptions } });
}

export function setAssumeCompletion(data: AppData, assumeCompletion: boolean): OperationResult {
  return result(data, { settings: { ...data.settings, assumeCompletion } });
}
