import { packageMembers } from '../domain/planner';
import { isRecurring, nextDueDate } from '../domain/recurrence';
import type {
  AppData,
  Area,
  BudgetSettings,
  Completion,
  IsoDate,
  Settings,
  Task,
  WorkPackage,
} from '../domain/types';

/**
 * Dreiwege-Zusammenführung für den Dropbox-Abgleich (rein, ohne Ein-/Ausgabe).
 *
 * - `base`: zuletzt gemeinsam abgeglichener Stand dieses Geräts,
 * - `local`: aktueller Stand dieses Geräts,
 * - `remote`: Stand in der Dropbox.
 *
 * Regeln (bestätigt, siehe docs/SYNCHRONISATION.md):
 * - Je Feld zusammenführen: Ändern beide Seiten verschiedene Felder, bleiben beide Änderungen.
 * - Ändern beide Seiten dasselbe Feld, gewinnt die spätere Änderung
 *   (`updatedAt` des Datensatzes, sonst Änderungszeit der Seite).
 * - Löschen gewinnt gegen Bearbeiten.
 * - Erledigungen beider Geräte bleiben erhalten; dieselbe Aufgabe am selben Tag
 *   auf beiden Geräten abgehakt zählt einmal (außer bei stapelnden Aufgaben).
 */

export interface MergeSide {
  data: AppData;
  /** Zeitpunkt der letzten Änderung dieser Seite (ISO-Zeitstempel). */
  changedAt: string;
}

export interface MergeInput {
  base: AppData;
  local: MergeSide;
  remote: MergeSide;
  /** Stichtag für nachträglich abgeschlossene Paketrunden. */
  today: IsoDate;
  /** Zeitstempel für durch die Zusammenführung geänderte Datensätze. */
  now: string;
}

type Side = 'local' | 'remote';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Wählt bei einem echten Konflikt die spätere Seite; Gleichstand → lokal. */
function newerSide(localAt: string, remoteAt: string): Side {
  return remoteAt > localAt ? 'remote' : 'local';
}

function mergeValue<T>(base: T | undefined, local: T, remote: T, winner: Side): T {
  if (same(local, remote)) return local;
  if (base !== undefined && same(local, base)) return remote;
  if (base !== undefined && same(remote, base)) return local;
  return winner === 'local' ? local : remote;
}

/** Führt einen Datensatz je Feld zusammen. */
function mergeRecord<T extends object>(base: T | undefined, local: T, remote: T, winner: Side): T {
  const keys = new Set([...Object.keys(local), ...Object.keys(remote)]);
  const merged: Record<string, unknown> = {};
  for (const key of keys) {
    merged[key] = mergeValue(
      base ? (base as Record<string, unknown>)[key] : undefined,
      (local as Record<string, unknown>)[key],
      (remote as Record<string, unknown>)[key],
      winner,
    );
  }
  return merged as T;
}

interface CollectionOptions<T> {
  /** Änderungszeit eines Datensatzes für Konflikte; ohne → Änderungszeit der Seite. */
  stamp?: (item: T) => string;
}

function mergeCollection<T extends { id: string }>(
  base: readonly T[],
  local: readonly T[],
  remote: readonly T[],
  sides: { local: string; remote: string },
  options: CollectionOptions<T> = {},
): T[] {
  const baseById = new Map(base.map((item) => [item.id, item]));
  const localById = new Map(local.map((item) => [item.id, item]));
  const remoteById = new Map(remote.map((item) => [item.id, item]));
  // Reihenfolge: lokale zuerst, dann neue entfernte – stabil für Anzeige und Tests.
  const ids = [...new Set([...local.map((item) => item.id), ...remote.map((item) => item.id)])];
  const result: T[] = [];
  for (const id of ids) {
    const b = baseById.get(id);
    const l = localById.get(id);
    const r = remoteById.get(id);
    if (b && (!l || !r)) continue; // auf einer Seite gelöscht – Löschen gewinnt
    if (l && !r) {
      result.push(l);
      continue;
    }
    if (r && !l) {
      result.push(r);
      continue;
    }
    if (!l || !r) continue;
    const winner = options.stamp
      ? newerSide(options.stamp(l), options.stamp(r))
      : newerSide(sides.local, sides.remote);
    const merged = mergeRecord(b, l, r, winner);
    if (options.stamp && 'updatedAt' in merged) {
      const stampL = options.stamp(l);
      const stampR = options.stamp(r);
      (merged as Record<string, unknown>).updatedAt = stampL > stampR ? stampL : stampR;
    }
    result.push(merged);
  }
  return result;
}

/**
 * Dieselbe Aufgabe am selben Tag auf beiden Geräten erledigt (oder weggeklickt)
 * zählt einmal: Haben beide Seiten seit dem letzten Abgleich für dieselbe
 * nicht stapelnde Aufgabe am selben Tag Einträge angelegt, bleibt nur die Seite
 * mit mehr Einträgen (Gleichstand → lokal).
 */
function dedupeCompletions(
  merged: Completion[],
  base: readonly Completion[],
  local: readonly Completion[],
  remote: readonly Completion[],
  tasks: readonly Task[],
): Completion[] {
  const baseIds = new Set(base.map((completion) => completion.id));
  const localIds = new Set(local.map((completion) => completion.id));
  const remoteIds = new Set(remote.map((completion) => completion.id));
  const stacking = new Set(tasks.filter((task) => task.stacking).map((task) => task.id));
  const groups = new Map<string, { local: Completion[]; remote: Completion[] }>();
  for (const completion of merged) {
    if (baseIds.has(completion.id) || stacking.has(completion.taskId)) continue;
    const key = `${completion.taskId}|${completion.day}`;
    const group = groups.get(key) ?? { local: [], remote: [] };
    if (localIds.has(completion.id)) group.local.push(completion);
    else if (remoteIds.has(completion.id)) group.remote.push(completion);
    groups.set(key, group);
  }
  const dropped = new Set<string>();
  for (const group of groups.values()) {
    if (group.local.length === 0 || group.remote.length === 0) continue;
    const loser = group.remote.length > group.local.length ? group.local : group.remote;
    loser.forEach((completion) => dropped.add(completion.id));
  }
  return merged.filter((completion) => !dropped.has(completion.id));
}

function mergeBudget(
  base: BudgetSettings,
  local: BudgetSettings,
  remote: BudgetSettings,
  winner: Side,
): BudgetSettings {
  const weekly = mergeValue(base.weekly, local.weekly, remote.weekly, winner);
  const exceptions: Record<IsoDate, number> = {};
  const days = new Set([...Object.keys(local.exceptions), ...Object.keys(remote.exceptions)]);
  for (const day of [...days].sort()) {
    const b = base.exceptions[day];
    const l = local.exceptions[day];
    const r = remote.exceptions[day];
    if (b !== undefined && (l === undefined || r === undefined)) continue; // entfernt
    if (l === undefined) exceptions[day] = r!;
    else if (r === undefined) exceptions[day] = l;
    else exceptions[day] = mergeValue(b, l, r, winner);
  }
  return { weekly, exceptions };
}

function mergeSettings(base: Settings, local: Settings, remote: Settings, winner: Side): Settings {
  return mergeRecord(base, local, remote, winner);
}

/**
 * Stellt nach der Zusammenführung die fachlichen Zusammenhänge wieder her:
 * fehlende Bereiche/Pakete, Aufgabenregeln und Paketrunden.
 */
export function repairMergedData(data: AppData, today: IsoDate, now: string): AppData {
  const areaIds = new Set(data.areas.map((area) => area.id));
  const packageIds = new Set(data.packages.map((workPackage) => workPackage.id));

  let tasks = data.tasks.map((task) => {
    let next: Task = task;
    const patch = (changes: Partial<Task>) => {
      next = { ...next, ...changes, updatedAt: now };
    };
    if (next.areaId !== null && !areaIds.has(next.areaId)) patch({ areaId: null });
    if (next.packageId !== null && !packageIds.has(next.packageId)) {
      // Paket auf dem anderen Gerät gelöscht: Aufgabe wird eigenständig und offen.
      patch({ packageId: null, done: false, countsTowardBudget: isRecurring(next.recurrence) });
    }
    const standalone = next.packageId === null;
    const once = next.recurrence.kind === 'once';
    if (next.done && standalone && !once) patch({ done: false });
    if (!next.countsTowardBudget && !(standalone && once)) patch({ countsTowardBudget: true });
    if (next.stacking && (!standalone || once)) patch({ stacking: false, stackMax: null });
    return next;
  });

  const packages = data.packages.map((input) => {
    // Wiederkehrende Pakete zählen immer zum Budget.
    const workPackage =
      !input.countsTowardBudget && isRecurring(input.recurrence)
        ? { ...input, countsTowardBudget: true, updatedAt: now }
        : input;
    const members = packageMembers(tasks, workPackage.id);
    const allDone = members.length > 0 && members.every((member) => member.done);
    if (workPackage.done) {
      // Abgeschlossenes einmaliges Paket mit wieder offenen Aufgaben → wieder offen.
      if (!isRecurring(workPackage.recurrence) && allDone) return workPackage;
      if (members.length === 0 && !isRecurring(workPackage.recurrence)) return workPackage;
      return { ...workPackage, done: false, updatedAt: now };
    }
    if (!allDone) return workPackage;
    if (isRecurring(workPackage.recurrence)) {
      const memberIds = new Set(members.map((member) => member.id));
      tasks = tasks.map((task) =>
        memberIds.has(task.id) ? { ...task, done: false, updatedAt: now } : task,
      );
      return {
        ...workPackage,
        dueDate: nextDueDate(workPackage.recurrence, workPackage.dueDate, today),
        updatedAt: now,
      };
    }
    return { ...workPackage, done: true, updatedAt: now };
  });

  return { ...data, tasks, packages };
}

/** Führt drei Stände zusammen und liefert den gemeinsamen neuen Stand. */
export function mergeData(input: MergeInput): AppData {
  const { base, local, remote } = input;
  const sides = { local: local.changedAt, remote: remote.changedAt };
  const winner = newerSide(local.changedAt, remote.changedAt);
  const byUpdatedAt = { stamp: (item: { updatedAt: string }) => item.updatedAt };

  const tasks = mergeCollection<Task>(
    base.tasks,
    local.data.tasks,
    remote.data.tasks,
    sides,
    byUpdatedAt,
  );
  const packages = mergeCollection<WorkPackage>(
    base.packages,
    local.data.packages,
    remote.data.packages,
    sides,
    byUpdatedAt,
  );
  const areas = mergeCollection<Area>(base.areas, local.data.areas, remote.data.areas, sides);
  const completions = dedupeCompletions(
    mergeCollection<Completion>(
      base.completions,
      local.data.completions,
      remote.data.completions,
      sides,
    ),
    base.completions,
    local.data.completions,
    remote.data.completions,
    tasks,
  );
  const merged: AppData = {
    tasks,
    packages,
    areas,
    completions,
    budget: mergeBudget(base.budget, local.data.budget, remote.data.budget, winner),
    settings: mergeSettings(base.settings, local.data.settings, remote.data.settings, winner),
  };
  return repairMergedData(merged, input.today, input.now);
}

/** Vergleicht zwei Stände inhaltlich (unabhängig von der Reihenfolge der Listen). */
export function sameData(a: AppData, b: AppData): boolean {
  return canonicalJson(a) === canonicalJson(b);
}

export function canonicalJson(data: AppData): string {
  const byId = <T extends { id: string }>(list: readonly T[]) =>
    [...list].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  return JSON.stringify(
    sortKeys({
      ...data,
      tasks: byId(data.tasks),
      packages: byId(data.packages),
      areas: byId(data.areas),
      completions: byId(data.completions),
    }),
  );
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value as object)
        .sort()
        .map((key) => [key, sortKeys((value as Record<string, unknown>)[key])]),
    );
  }
  return value;
}
