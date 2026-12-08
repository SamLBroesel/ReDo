import { isIsoDate } from './dates';
import { isRecurring, nextDueDate } from './recurrence';
import { dueDateAfterIteration } from './stacking';
import {
  IMPORTANCES,
  MAX_BUDGET_MINUTES,
  MAX_DURATION_MINUTES,
  MAX_INTERVAL,
  MAX_STACK,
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
  type WorkPackage,
} from './types';
import { packageMembers, pulledIdsFor } from './planner';

/**
 * Fachliche Operationen. Jede Operation ist rein und liefert den neuen
 * Datenstand plus eine Änderungsmenge, die die Speicherschicht atomar schreibt.
 */

export interface ChangeSet {
  putTasks?: Task[];
  deleteTaskIds?: string[];
  putPackages?: WorkPackage[];
  deletePackageIds?: string[];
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
    packages: without(upsert(data.packages, changes.putPackages), changes.deletePackageIds),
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

function lastById<T extends { id: string }>(items: readonly T[]): T[] {
  return [...new Map(items.map((item) => [item.id, item])).values()];
}

/** Fasst zwei aufeinanderfolgende Änderungsmengen zusammen (spätere Werte gewinnen). */
function mergeChanges(first: ChangeSet, second: ChangeSet): ChangeSet {
  const merged: ChangeSet = { ...first, ...second };
  const lists = [
    'putTasks',
    'deleteTaskIds',
    'putPackages',
    'deletePackageIds',
    'putAreas',
    'deleteAreaIds',
    'putCompletions',
    'deleteCompletionIds',
  ] as const;
  for (const key of lists) {
    const combined = [...((first[key] as unknown[]) ?? []), ...((second[key] as unknown[]) ?? [])];
    if (combined.length === 0) {
      delete merged[key];
    } else if (key.startsWith('put')) {
      (merged as Record<string, unknown>)[key] = lastById(combined as { id: string }[]);
    } else {
      (merged as Record<string, unknown>)[key] = [...new Set(combined as string[])];
    }
  }
  return merged;
}

/** Führt eine Folgeänderung auf dem Ergebnis einer Operation aus. */
function chain(first: OperationResult, next: (data: AppData) => ChangeSet): OperationResult {
  const second = next(first.data);
  return { data: applyChanges(first.data, second), changes: mergeChanges(first.changes, second) };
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
  /**
   * Arbeitspaket oder `null`. Bei einer Paketaufgabe werden Wichtigkeit,
   * Wiederholung und Fälligkeit gespeichert, aber nicht für die Planung verwendet.
   */
  packageId: string | null;
  /** Verpasste Wiederholungen stapeln (nur eigenständige wiederkehrende Aufgaben). */
  stacking: boolean;
  /** Höchstzahl offener Durchgänge beim Stapeln oder `null` = ohne eigene Grenze. */
  stackMax: number | null;
  /** Nur für einmalige Einzelaufgaben wählbar; wiederkehrende zählen immer. */
  countsTowardBudget: boolean;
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

export function validateTaskInput(
  input: TaskInput,
  areas: readonly Area[],
  packages: readonly WorkPackage[] = [],
): string[] {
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
  if (input.packageId !== null) {
    const workPackage = packages.find((candidate) => candidate.id === input.packageId);
    if (!workPackage) errors.push('Das gewählte Arbeitspaket existiert nicht mehr.');
    else if (workPackage.done) errors.push('Das Arbeitspaket ist bereits abgeschlossen.');
  }
  errors.push(...validateRecurrence(input.recurrence));
  if (input.stackMax !== null && !isWholeNumberInRange(input.stackMax, 2, MAX_STACK)) {
    errors.push(`Die Höchstzahl beim Stapeln muss zwischen 2 und ${MAX_STACK} liegen.`);
  }
  return errors;
}

/** Budgetbezug: wiederkehrende und Paketaufgaben immer, einmalige Einzelaufgaben nach Wahl. */
function budgetOf(input: TaskInput): boolean {
  return input.packageId !== null || isRecurring(input.recurrence) || input.countsTowardBudget;
}

/** Stapeln gilt nur für eigenständige wiederkehrende Aufgaben. */
function stackingOf(input: TaskInput): Pick<Task, 'stacking' | 'stackMax'> {
  const stacking = input.stacking && input.packageId === null && isRecurring(input.recurrence);
  return { stacking, stackMax: stacking ? input.stackMax : null };
}

function normalizeRecurrence(recurrence: Recurrence): Recurrence {
  if (recurrence.kind === 'weekdays') {
    return { kind: 'weekdays', days: [...recurrence.days].sort((a, b) => a - b) };
  }
  return { ...recurrence };
}

function assertValid(input: TaskInput, data: AppData): void {
  const errors = validateTaskInput(input, data.areas, data.packages);
  if (errors.length > 0) throw new DomainError(errors.join(' '));
}

export function createTask(
  data: AppData,
  input: TaskInput,
  ctx: OperationContext,
): OperationResult {
  assertValid(input, data);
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
    packageId: input.packageId,
    ...stackingOf(input),
    countsTowardBudget: budgetOf(input),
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

function findPackage(data: AppData, packageId: string): WorkPackage {
  const workPackage = data.packages.find((candidate) => candidate.id === packageId);
  if (!workPackage) throw new DomainError('Das Arbeitspaket existiert nicht mehr.');
  return workPackage;
}

/**
 * Schließt die Runde eines Pakets ab, wenn nach einer Änderung der
 * Zusammensetzung (Aufgabe gelöscht oder verschoben) alle verbliebenen
 * Aufgaben bereits erledigt sind. Stichtag ist `day`.
 */
function settlePackageRound(
  data: AppData,
  packageId: string | null,
  day: IsoDate,
  now: string,
): ChangeSet {
  if (packageId === null) return {};
  const workPackage = data.packages.find((candidate) => candidate.id === packageId);
  if (!workPackage || workPackage.done) return {};
  const members = packageMembers(data.tasks, packageId);
  if (members.length === 0 || members.some((member) => !member.done)) return {};
  if (isRecurring(workPackage.recurrence)) {
    return {
      putPackages: [
        {
          ...workPackage,
          dueDate: nextDueDate(workPackage.recurrence, workPackage.dueDate, day),
          updatedAt: now,
        },
      ],
      putTasks: members.map((member) => ({ ...member, done: false, updatedAt: now })),
    };
  }
  return { putPackages: [{ ...workPackage, done: true, updatedAt: now }] };
}

/**
 * Ändert eine Aufgabe. Bereits erfasste Erledigungen behalten ihre historischen
 * Minuten. Erledigte eigenständige einmalige Aufgaben sind abgeschlossen und
 * werden nicht mehr bearbeitet. Wechselt eine Aufgabe das Paket, ist sie im
 * neuen Paket bzw. als eigenständige Aufgabe offen.
 */
export function updateTask(
  data: AppData,
  taskId: string,
  input: TaskInput,
  ctx: OperationContext,
  today: IsoDate,
): OperationResult {
  const existing = findTask(data, taskId);
  if (existing.done && existing.packageId === null) {
    throw new DomainError('Erledigte einmalige Aufgaben können nicht bearbeitet werden.');
  }
  assertValid(input, data);
  const now = ctx.now();
  const packageChanged = existing.packageId !== input.packageId;
  const task: Task = {
    ...existing,
    name: input.name.trim(),
    areaId: input.areaId,
    durationMinutes: input.durationMinutes,
    importance: input.importance,
    recurrence: normalizeRecurrence(input.recurrence),
    dueDate: input.dueDate,
    packageId: input.packageId,
    ...stackingOf(input),
    countsTowardBudget: budgetOf(input),
    done: packageChanged ? false : existing.done,
    updatedAt: now,
  };
  const updated = result(data, { putTasks: [task] });
  return packageChanged
    ? chain(updated, (next) => settlePackageRound(next, existing.packageId, today, now))
    : updated;
}

/** Löscht die Aufgabe. Ihre Erledigungen bleiben für Verlauf, Statistik und Budget erhalten. */
export function deleteTask(
  data: AppData,
  taskId: string,
  ctx: OperationContext,
  today: IsoDate,
): OperationResult {
  const task = findTask(data, taskId);
  const deleted = result(data, { deleteTaskIds: [taskId] });
  return chain(deleted, (next) => settlePackageRound(next, task.packageId, today, ctx.now()));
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
 *
 * Paketaufgaben: Die Aufgabe gilt in der laufenden Runde als erledigt. Ist sie
 * die letzte offene Aufgabe des Pakets, beginnt die nächste Runde (neue
 * Fälligkeit ab heute, alle Aufgaben wieder offen) bzw. ein einmaliges Paket ist abgeschlossen.
 */
export function completeTask(
  data: AppData,
  taskId: string,
  today: IsoDate,
  ctx: OperationContext,
): CompletionResult {
  return finishTask(data, taskId, today, ctx, false);
}

/**
 * Wegklicken („nicht nötig“) am Tag `today`: Der offene Termin – bei
 * stapelnden Aufgaben ein Durchgang – ist erledigt wie beim Abhaken, ohne
 * Budgetverbrauch und ohne Statistik. Der Eintrag dient dem Rückgängigmachen.
 */
export function skipTask(
  data: AppData,
  taskId: string,
  today: IsoDate,
  ctx: OperationContext,
): CompletionResult {
  return finishTask(data, taskId, today, ctx, true);
}

function finishTask(
  data: AppData,
  taskId: string,
  today: IsoDate,
  ctx: OperationContext,
  skipped: boolean,
): CompletionResult {
  const finished = finishUnit(data, taskId, today, ctx, skipped);
  // Erledigtes Vorziehen aufbrauchen, damit es nicht auf den nächsten Durchgang übergeht.
  const { completion } = finished;
  const unit = completion.packageId
    ? completion.completedPackageRound
      ? completion.packageId
      : null
    : completion.taskId;
  const settings = unit ? withoutPull(finished.data.settings, unit, today) : null;
  if (!settings) return finished;
  return {
    ...chain(finished, () => ({ settings })),
    completion,
  };
}

function finishUnit(
  data: AppData,
  taskId: string,
  today: IsoDate,
  ctx: OperationContext,
  skipped: boolean,
): CompletionResult {
  const task = findTask(data, taskId);
  if (task.done) throw new DomainError('Die Aufgabe ist bereits erledigt.');
  const completedAt = ctx.now();

  if (task.packageId !== null) {
    const workPackage = findPackage(data, task.packageId);
    if (workPackage.done) throw new DomainError('Das Arbeitspaket ist bereits abgeschlossen.');
    const recurring = isRecurring(workPackage.recurrence);
    const members = packageMembers(data.tasks, workPackage.id);
    const roundCompleted = members.every((member) => member.id === task.id || member.done);
    const completion: Completion = {
      id: ctx.newId(),
      taskId: task.id,
      day: today,
      completedAt,
      minutes: task.durationMinutes,
      countsTowardBudget: (recurring || workPackage.countsTowardBudget) && !skipped,
      taskName: task.name,
      previousDueDate: task.dueDate,
      previousDone: false,
      packageId: workPackage.id,
      completedPackageRound: roundCompleted,
      previousPackageDueDate: workPackage.dueDate,
      previousPackageDone: workPackage.done,
      skipped,
    };
    const changes: ChangeSet = { putCompletions: [completion] };
    if (!roundCompleted) {
      changes.putTasks = [{ ...task, done: true, updatedAt: completedAt }];
    } else if (recurring) {
      changes.putPackages = [
        {
          ...workPackage,
          dueDate: nextDueDate(workPackage.recurrence, workPackage.dueDate, today),
          updatedAt: completedAt,
        },
      ];
      changes.putTasks = members.map((member) => ({
        ...member,
        done: false,
        updatedAt: completedAt,
      }));
    } else {
      changes.putPackages = [{ ...workPackage, done: true, updatedAt: completedAt }];
      changes.putTasks = [{ ...task, done: true, updatedAt: completedAt }];
    }
    return { ...result(data, changes), completion };
  }

  const recurring = isRecurring(task.recurrence);
  const completion: Completion = {
    id: ctx.newId(),
    taskId: task.id,
    day: today,
    completedAt,
    minutes: task.durationMinutes,
    countsTowardBudget: (recurring || task.countsTowardBudget) && !skipped,
    taskName: task.name,
    previousDueDate: task.dueDate,
    previousDone: task.done,
    packageId: null,
    completedPackageRound: false,
    previousPackageDueDate: null,
    previousPackageDone: null,
    skipped,
  };
  const updated: Task = recurring
    ? {
        ...task,
        dueDate: dueDateAfterIteration(task, task.dueDate, today),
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
 * Nur die jeweils jüngste Erledigung einer noch vorhandenen Aufgabe (bzw.
 * innerhalb eines Pakets) ist rücknehmbar.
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
    (other) =>
      (other.taskId === completion.taskId ||
        (completion.packageId !== null && other.packageId === completion.packageId)) &&
      isLaterCompletion(other, completion),
  );
  if (newer) throw new DomainError('Nur die letzte Erledigung kann rückgängig gemacht werden.');
  const now = ctx.now();

  if (completion.packageId !== null) {
    const workPackage = data.packages.find((candidate) => candidate.id === completion.packageId);
    if (!workPackage || task.packageId !== completion.packageId) {
      throw new DomainError('Das Arbeitspaket wurde inzwischen geändert.');
    }
    if (!completion.completedPackageRound) {
      return result(data, {
        putTasks: [{ ...task, done: false, updatedAt: now }],
        deleteCompletionIds: [completion.id],
      });
    }
    // Runde wieder öffnen: alter Paketstand, alle anderen Aufgaben waren erledigt.
    return result(data, {
      putPackages: [
        {
          ...workPackage,
          dueDate: completion.previousPackageDueDate ?? workPackage.dueDate,
          done: completion.previousPackageDone ?? false,
          updatedAt: now,
        },
      ],
      putTasks: packageMembers(data.tasks, workPackage.id).map((member) => ({
        ...member,
        done: member.id !== task.id,
        updatedAt: now,
      })),
      deleteCompletionIds: [completion.id],
    });
  }

  const restored: Task = {
    ...task,
    dueDate: completion.previousDueDate,
    done: completion.previousDone,
    updatedAt: now,
  };
  return result(data, { putTasks: [restored], deleteCompletionIds: [completion.id] });
}

// ---------------------------------------------------------------------------
// Arbeitspakete
// ---------------------------------------------------------------------------

export interface PackageInput {
  name: string;
  importance: Importance;
  recurrence: Recurrence;
  dueDate: IsoDate;
  /** Nur für einmalige Pakete wählbar; wiederkehrende zählen immer. */
  countsTowardBudget: boolean;
}

/** Budgetbezug eines Pakets: wiederkehrende immer, einmalige nach Wahl. */
function packageBudgetOf(input: PackageInput): boolean {
  return isRecurring(input.recurrence) || input.countsTowardBudget;
}

export function validatePackageInput(input: PackageInput): string[] {
  const errors: string[] = [];
  if (input.name.trim().length === 0)
    errors.push('Bitte einen Namen für das Arbeitspaket eingeben.');
  if (input.name.trim().length > 200) errors.push('Der Name darf höchstens 200 Zeichen lang sein.');
  if (!IMPORTANCES.includes(input.importance)) errors.push('Ungültige Wichtigkeit.');
  if (!isIsoDate(input.dueDate)) errors.push('Bitte ein gültiges Fälligkeitsdatum wählen.');
  errors.push(...validateRecurrence(input.recurrence));
  return errors;
}

function assertValidPackage(input: PackageInput): void {
  const errors = validatePackageInput(input);
  if (errors.length > 0) throw new DomainError(errors.join(' '));
}

export interface PackageResult extends OperationResult {
  package: WorkPackage;
}

export function createPackage(
  data: AppData,
  input: PackageInput,
  ctx: OperationContext,
): PackageResult {
  assertValidPackage(input);
  const now = ctx.now();
  const workPackage: WorkPackage = {
    id: ctx.newId(),
    name: input.name.trim(),
    importance: input.importance,
    recurrence: normalizeRecurrence(input.recurrence),
    dueDate: input.dueDate,
    done: false,
    countsTowardBudget: packageBudgetOf(input),
    createdAt: now,
    updatedAt: now,
  };
  return { ...result(data, { putPackages: [workPackage] }), package: workPackage };
}

/** Ändert Name, Wichtigkeit, Wiederholung oder Fälligkeit eines offenen Pakets. */
export function updatePackage(
  data: AppData,
  packageId: string,
  input: PackageInput,
  ctx: OperationContext,
): OperationResult {
  const existing = findPackage(data, packageId);
  if (existing.done) {
    throw new DomainError('Abgeschlossene einmalige Arbeitspakete können nicht bearbeitet werden.');
  }
  assertValidPackage(input);
  return result(data, {
    putPackages: [
      {
        ...existing,
        name: input.name.trim(),
        importance: input.importance,
        recurrence: normalizeRecurrence(input.recurrence),
        dueDate: input.dueDate,
        countsTowardBudget: packageBudgetOf(input),
        updatedAt: ctx.now(),
      },
    ],
  });
}

function lastCompletionDay(data: AppData, taskId: string): IsoDate | null {
  let latest: IsoDate | null = null;
  for (const completion of data.completions) {
    if (completion.taskId === taskId && (latest === null || completion.day > latest)) {
      latest = completion.day;
    }
  }
  return latest;
}

/**
 * Löst ein Paket auf. Seine Aufgaben bleiben als eigenständige Aufgaben mit
 * Wichtigkeit und Wiederholung des Pakets erhalten. Offene Aufgaben übernehmen
 * die Fälligkeit des Pakets. In der laufenden Runde bereits erledigte Aufgaben
 * eines wiederkehrenden Pakets werden ab ihrer letzten Erledigung neu terminiert;
 * bei einmaligen Paketen bleiben sie erledigt.
 */
export function deletePackage(
  data: AppData,
  packageId: string,
  ctx: OperationContext,
): OperationResult {
  const workPackage = findPackage(data, packageId);
  const now = ctx.now();
  const recurring = isRecurring(workPackage.recurrence);
  const detached = packageMembers(data.tasks, packageId).map((member): Task => {
    const base = {
      ...member,
      packageId: null,
      importance: workPackage.importance,
      recurrence: { ...workPackage.recurrence },
      // Budgetbezug des Pakets übernehmen (einmalige Pakete ggf. ohne Budget).
      countsTowardBudget: recurring || workPackage.countsTowardBudget,
      updatedAt: now,
    };
    if (!member.done) return { ...base, dueDate: workPackage.dueDate, done: false };
    if (!recurring) return { ...base, dueDate: workPackage.dueDate, done: true };
    const lastDay = lastCompletionDay(data, member.id) ?? workPackage.dueDate;
    return {
      ...base,
      dueDate: nextDueDate(workPackage.recurrence, workPackage.dueDate, lastDay),
      done: false,
    };
  });
  return result(data, { deletePackageIds: [packageId], putTasks: detached });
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

/** Entfernt ein Vorkommen von `unit` aus den heutigen Vorziehungen; `null` = nichts zu ändern. */
function withoutPull(settings: Settings, unit: string, today: IsoDate): Settings | null {
  const ids = pulledIdsFor(settings, today);
  const index = ids.lastIndexOf(unit);
  if (index < 0) return null;
  ids.splice(index, 1);
  return { ...settings, pulledForward: ids.length > 0 ? { day: today, ids } : null };
}

/**
 * Zieht eine fällige Einheit (Aufgabe oder Paket) aus „Weitere fällige
 * Aufgaben“ für heute vor. Sie steht dann vor der automatischen Auswahl und
 * belegt Budget. Gilt nur für `today`; bei stapelnden Aufgaben je Durchgang.
 */
export function pullForward(data: AppData, unit: string, today: IsoDate): OperationResult {
  const exists =
    data.tasks.some((task) => task.id === unit && task.packageId === null) ||
    data.packages.some((workPackage) => workPackage.id === unit);
  if (!exists) throw new DomainError('Die Aufgabe existiert nicht mehr.');
  const ids = [...pulledIdsFor(data.settings, today), unit];
  return result(data, { settings: { ...data.settings, pulledForward: { day: today, ids } } });
}

/** Nimmt ein Vorziehen für heute zurück. */
export function releasePull(data: AppData, unit: string, today: IsoDate): OperationResult {
  const settings = withoutPull(data.settings, unit, today);
  return settings ? result(data, { settings }) : result(data, {});
}

export function setAssumeCompletion(data: AppData, assumeCompletion: boolean): OperationResult {
  return result(data, { settings: { ...data.settings, assumeCompletion } });
}
