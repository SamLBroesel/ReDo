import { budgetForDay, budgetStatus, consumedMinutes, type BudgetStatus } from './budget';
import { addDays, dayRange } from './dates';
import { compareRanked, computePriority, type Ranked } from './priority';
import { isRecurring, nextDueDate } from './recurrence';
import { dueDateAfterIteration, openIterationDueDates } from './stacking';
import type { AppData, IsoDate, Settings, Task, WorkPackage } from './types';

/**
 * Tagesplanung und 14-Tage-Vorschau.
 *
 * Planbare Einheiten sind eigenständige Aufgaben und Arbeitspakete. Ein Paket
 * wird als Ganzes geplant (Dauer = Summe seiner in der laufenden Runde noch
 * offenen Aufgaben); seine Aufgaben werden einzeln abgehakt.
 *
 * Alle Funktionen sind rein: Sie lesen den übergebenen Datenstand und
 * verändern ihn nie. Simulierte Erledigungen der Vorschau leben ausschließlich
 * in einer lokalen Zustandstabelle innerhalb von `buildPreview`.
 */

export const PREVIEW_DAYS = 14;

/** Offener Zustand einer Aufgabe oder eines Pakets – real oder in der Vorschau simuliert. */
export interface UnitState {
  dueDate: IsoDate;
  done: boolean;
}

interface PlannedBase extends Ranked {
  /** Fälligkeit liegt vor dem betrachteten Tag. */
  overdue: boolean;
  /** Geplante Dauer: Aufgabe bzw. Summe der offenen Paketaufgaben. */
  durationMinutes: number;
  /** Vom Nutzer für diesen Tag vorgezogen (steht vor der automatischen Auswahl). */
  pulled?: boolean;
}

export interface PlannedTask extends PlannedBase {
  kind: 'task';
  task: Task;
  /** Durchgang (1 = ältester) und Anzahl offener Durchgänge; ohne Stapeln 1 von 1. */
  iteration: number;
  iterations: number;
}

export interface PlannedPackage extends PlannedBase {
  kind: 'package';
  package: WorkPackage;
  /** In der laufenden Runde noch offene Aufgaben des Pakets, in Anlagereihenfolge. */
  members: Task[];
  /** Anzahl aller Aufgaben des Pakets. */
  totalMembers: number;
}

export type PlannedItem = PlannedTask | PlannedPackage;

export interface DayPlan {
  day: IsoDate;
  /** Automatisch ausgewählte wiederkehrende Einheiten innerhalb des Budgets. */
  budgeted: PlannedItem[];
  /** Fällige einmalige Aufgaben und Pakete ohne Budgetbezug, zusätzlich und außerhalb des Budgets. */
  oneTime: PlannedItem[];
  /** Fällige budgetrelevante Einheiten, die nicht mehr ins Budget passen. */
  furtherDue: PlannedItem[];
  budget: BudgetStatus;
  budgetedMinutes: number;
  oneTimeMinutes: number;
  /** Nach der Auswahl verbleibende freie Minuten. */
  freeMinutes: number;
}

export interface PlanDayInput {
  tasks: readonly Task[];
  packages?: readonly WorkPackage[];
  day: IsoDate;
  budgetMinutes: number;
  /** Bereits durch tatsächliche Erledigungen an diesem Tag verbrauchte Minuten. */
  consumedMinutes: number;
  /** Optional: abweichender (simulierter) Zustand je Aufgaben- bzw. Paket-ID. */
  states?: ReadonlyMap<string, UnitState>;
  /** Vorgezogene Aufgaben- bzw. Paket-IDs (bei Stapeln ggf. mehrfach), in Reihenfolge. */
  pulled?: readonly string[];
}

function stateOf(
  unit: { id: string; dueDate: IsoDate; done: boolean },
  states?: ReadonlyMap<string, UnitState>,
): UnitState {
  return states?.get(unit.id) ?? { dueDate: unit.dueDate, done: unit.done };
}

function sumMinutes(items: readonly PlannedItem[]): number {
  return items.reduce((sum, item) => sum + item.durationMinutes, 0);
}

/** Aufgaben eines Pakets in Anlagereihenfolge. */
export function packageMembers(tasks: readonly Task[], packageId: string): Task[] {
  return tasks
    .filter((task) => task.packageId === packageId)
    .sort((a, b) =>
      a.createdAt !== b.createdAt ? (a.createdAt < b.createdAt ? -1 : 1) : a.id < b.id ? -1 : 1,
    );
}

/** Ermittelt alle an `day` fälligen, offenen Einheiten mit Priorität. */
function availableUnits(input: PlanDayInput): PlannedItem[] {
  const { tasks, packages = [], day, states } = input;
  const units: PlannedItem[] = [];

  for (const task of tasks) {
    if (task.packageId !== null) continue;
    const state = stateOf(task, states);
    if (state.done) continue;
    // Stapelnde Aufgaben: jeder offene Durchgang ist eine eigene Einheit mit
    // eigener Fälligkeit; Priorität und Überfälligkeit gelten je Durchgang.
    const dueDates = openIterationDueDates(task, state.dueDate, day);
    dueDates.forEach((dueDate, index) => {
      units.push({
        kind: 'task',
        task,
        id: dueDates.length > 1 ? `${task.id}#${index + 1}` : task.id,
        createdAt: task.createdAt,
        dueDate,
        priority: computePriority(task, dueDate, day),
        overdue: dueDate < day,
        durationMinutes: task.durationMinutes,
        iteration: index + 1,
        iterations: dueDates.length,
      });
    });
  }

  for (const workPackage of packages) {
    const state = stateOf(workPackage, states);
    if (state.done || state.dueDate > day) continue;
    const all = packageMembers(tasks, workPackage.id);
    const members = all.filter((task) => !stateOf(task, states).done);
    if (members.length === 0) continue;
    units.push({
      kind: 'package',
      package: workPackage,
      members,
      totalMembers: all.length,
      id: workPackage.id,
      createdAt: workPackage.createdAt,
      dueDate: state.dueDate,
      priority: computePriority(workPackage, state.dueDate, day),
      overdue: state.dueDate < day,
      durationMinutes: members.reduce((sum, task) => sum + task.durationMinutes, 0),
    });
  }
  return units;
}

/** Aufgaben- bzw. Paket-ID einer Einheit (ohne Durchgangsnummer). */
export function unitId(item: PlannedItem): string {
  return item.kind === 'task' ? item.task.id : item.package.id;
}

export function isRecurringItem(item: PlannedItem): boolean {
  return isRecurring(item.kind === 'task' ? item.task.recurrence : item.package.recurrence);
}

/**
 * Wird im Zeitbudget eingeplant: wiederkehrende Einheiten sowie einmalige
 * Aufgaben und Pakete, die zum Budget zählen. Einmalige Einheiten ohne Budget
 * erscheinen zusätzlich.
 */
export function isBudgetedItem(item: PlannedItem): boolean {
  return (
    isRecurringItem(item) ||
    (item.kind === 'task' ? item.task.countsTowardBudget : item.package.countsTowardBudget)
  );
}

/**
 * Plan für einen Tag:
 * 1. verfügbare Einheiten bestimmen (offen und spätestens an `day` fällig),
 * 2. nach dynamischer Priorität sortieren,
 * 3. wiederkehrende Einheiten in dieser Reihenfolge übernehmen, solange ihre
 *    gesamte Dauer in die Restzeit passt; nicht passende auslassen und weitersuchen.
 *    Ein Paket passt nur ganz oder gar nicht.
 * Einmalige Aufgaben und Pakete werden unabhängig vom Budget zusätzlich ausgewiesen.
 */
export function planDay(input: PlanDayInput): DayPlan {
  const units = availableUnits(input);
  const recurring = units.filter(isBudgetedItem).sort(compareRanked);
  const oneTime = units.filter((item) => !isBudgetedItem(item)).sort(compareRanked);

  const status = budgetStatus(input.budgetMinutes, input.consumedMinutes);
  let remaining = status.available;
  const budgeted: PlannedItem[] = [];
  const furtherDue: PlannedItem[] = [];

  // Vorgezogene Einheiten zuerst – sie belegen Budget, auch wenn es nicht reicht.
  const taken = new Set<PlannedItem>();
  for (const id of input.pulled ?? []) {
    const item = recurring.find((candidate) => !taken.has(candidate) && unitId(candidate) === id);
    if (!item) continue;
    taken.add(item);
    budgeted.push({ ...item, pulled: true });
    remaining = Math.max(0, remaining - item.durationMinutes);
  }

  for (const item of recurring) {
    if (taken.has(item)) continue;
    if (item.durationMinutes <= remaining) {
      budgeted.push(item);
      remaining -= item.durationMinutes;
    } else {
      furtherDue.push(item);
    }
  }

  return {
    day: input.day,
    budgeted,
    oneTime,
    furtherDue,
    budget: status,
    budgetedMinutes: sumMinutes(budgeted),
    oneTimeMinutes: sumMinutes(oneTime),
    freeMinutes: remaining,
  };
}

export interface PreviewInput {
  data: Pick<AppData, 'tasks' | 'completions' | 'budget'> & {
    packages?: AppData['packages'];
    settings?: Pick<Settings, 'pulledForward'>;
  };
  today: IsoDate;
  assumeCompletion: boolean;
  days?: number;
}

/** Simuliert in der Vorschau die Erledigung einer Einheit am Tag `day`. */
function simulateCompletion(
  item: PlannedItem,
  day: IsoDate,
  tasks: readonly Task[],
  simulated: Map<string, UnitState>,
): void {
  if (item.kind === 'task') {
    const { task } = item;
    // Aktueller (ggf. schon simulierter) Stand – mehrere Durchgänge desselben
    // Tages werden nacheinander erledigt.
    const state = stateOf(task, simulated);
    simulated.set(
      task.id,
      isRecurring(task.recurrence)
        ? { dueDate: dueDateAfterIteration(task, state.dueDate, day), done: false }
        : { dueDate: state.dueDate, done: true },
    );
    return;
  }
  const { package: workPackage } = item;
  if (isRecurring(workPackage.recurrence)) {
    // Runde abgeschlossen: neue Fälligkeit, alle Aufgaben wieder offen.
    simulated.set(workPackage.id, {
      dueDate: nextDueDate(workPackage.recurrence, item.dueDate, day),
      done: false,
    });
    for (const member of packageMembers(tasks, workPackage.id)) {
      simulated.set(member.id, { dueDate: member.dueDate, done: false });
    }
  } else {
    simulated.set(workPackage.id, { dueDate: item.dueDate, done: true });
  }
}

/**
 * Vorschau ab heute (heute plus 13 weitere Tage).
 *
 * Modus A (assumeCompletion = true): Budgetiert ausgewählte wiederkehrende
 * Einheiten und angezeigte einmalige Einheiten gelten für die folgenden Tage
 * als am jeweiligen Tag erledigt – nur im simulierten Zustand. „Weitere fällige
 * Aufgaben“ gelten nicht als erledigt.
 *
 * Modus B (assumeCompletion = false): Jeder Tag wird aus dem tatsächlichen
 * Datenstand und seinem eigenen Datum berechnet.
 *
 * Tatsächlich verbrauchtes Budget gibt es nur bis heute; spätere Tage starten
 * mit ihrem vollen Budget.
 */
export function buildPreview(input: PreviewInput): DayPlan[] {
  const { data, today, assumeCompletion } = input;
  const simulated = new Map<string, UnitState>();
  const pulled = pulledIdsFor(data.settings);

  return dayRange(today, input.days ?? PREVIEW_DAYS).map((day) => {
    const plan = planDay({
      tasks: data.tasks,
      packages: data.packages ?? [],
      day,
      budgetMinutes: budgetForDay(data.budget, day),
      consumedMinutes: day === today ? consumedMinutes(data.completions, day) : 0,
      states: assumeCompletion ? simulated : undefined,
      pulled: [...pulled],
    });
    if (assumeCompletion) {
      for (const item of [...plan.budgeted, ...plan.oneTime]) {
        simulateCompletion(item, day, data.tasks, simulated);
        // Simuliert erledigtes Vorgezogenes ist verbraucht (wie bei echter Erledigung).
        const index = pulled.lastIndexOf(unitId(item));
        if (index >= 0) pulled.splice(index, 1);
      }
    }
    return plan;
  });
}

/**
 * Manuell vorgezogene Einheiten. Sie bleiben bestehen, bis sie erledigt,
 * weggeklickt oder zurückgelegt werden – auch über Tageswechsel hinweg.
 * `pulledForward.day` ist nur der Tag der letzten Änderung.
 */
export function pulledIdsFor(settings: Pick<Settings, 'pulledForward'> | undefined): string[] {
  return settings?.pulledForward ? [...settings.pulledForward.ids] : [];
}

/** Plan für heute – in beiden Vorschaumodi identisch. */
export function planToday(data: PreviewInput['data'], today: IsoDate): DayPlan {
  const [plan] = buildPreview({ data, today, assumeCompletion: false, days: 1 });
  if (!plan) throw new Error('Kein Plan berechnet');
  return plan;
}

export function lastPreviewDay(today: IsoDate, days: number = PREVIEW_DAYS): IsoDate {
  return addDays(today, days - 1);
}

/** Anzeigename einer Einheit. */
export function itemName(item: PlannedItem): string {
  return item.kind === 'task' ? item.task.name : item.package.name;
}

/** Anzahl abhakbarer Zeilen einer Einheit. */
export function itemTaskCount(item: PlannedItem): number {
  return item.kind === 'task' ? 1 : item.members.length;
}
