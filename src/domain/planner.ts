import { budgetForDay, budgetStatus, consumedMinutes, type BudgetStatus } from './budget';
import { addDays, dayRange } from './dates';
import { compareRanked, computePriority, type RankedTask } from './priority';
import { isRecurring, nextDueDate } from './recurrence';
import type { AppData, IsoDate, Task } from './types';

/**
 * Tagesplanung und 14-Tage-Vorschau.
 *
 * Alle Funktionen sind rein: Sie lesen den übergebenen Datenstand und
 * verändern ihn nie. Simulierte Erledigungen der Vorschau leben ausschließlich
 * in einer lokalen Zustandstabelle innerhalb von `buildPreview`.
 */

export const PREVIEW_DAYS = 14;

/** Offener Zustand einer Aufgabe – real oder in der Vorschau simuliert. */
export interface TaskState {
  dueDate: IsoDate;
  done: boolean;
}

export interface PlannedTask extends RankedTask {
  /** Fälligkeit liegt vor dem betrachteten Tag. */
  overdue: boolean;
}

export interface DayPlan {
  day: IsoDate;
  /** Automatisch ausgewählte wiederkehrende Aufgaben innerhalb des Budgets. */
  budgeted: PlannedTask[];
  /** Fällige einmalige Aufgaben, zusätzlich und außerhalb des Budgets. */
  oneTime: PlannedTask[];
  /** Fällige wiederkehrende Aufgaben, die nicht mehr ins Budget passen. */
  furtherDue: PlannedTask[];
  budget: BudgetStatus;
  budgetedMinutes: number;
  oneTimeMinutes: number;
  /** Nach der Auswahl verbleibende freie Minuten. */
  freeMinutes: number;
}

export interface PlanDayInput {
  tasks: readonly Task[];
  day: IsoDate;
  budgetMinutes: number;
  /** Bereits durch tatsächliche Erledigungen an diesem Tag verbrauchte Minuten. */
  consumedMinutes: number;
  /** Optional: abweichender (simulierter) Zustand je Aufgaben-ID. */
  states?: ReadonlyMap<string, TaskState>;
}

function stateOf(task: Task, states?: ReadonlyMap<string, TaskState>): TaskState {
  return states?.get(task.id) ?? { dueDate: task.dueDate, done: task.done };
}

function sumMinutes(items: readonly PlannedTask[]): number {
  return items.reduce((sum, item) => sum + item.task.durationMinutes, 0);
}

/**
 * Plan für einen Tag:
 * 1. verfügbare Aufgaben bestimmen (offen und spätestens an `day` fällig),
 * 2. nach dynamischer Priorität sortieren,
 * 3. wiederkehrende Aufgaben in dieser Reihenfolge übernehmen, solange ihre
 *    gesamte Dauer in die Restzeit passt; nicht passende auslassen und weitersuchen.
 * Einmalige Aufgaben werden unabhängig vom Budget zusätzlich ausgewiesen.
 */
export function planDay(input: PlanDayInput): DayPlan {
  const { tasks, day, states } = input;
  const recurring: PlannedTask[] = [];
  const oneTime: PlannedTask[] = [];

  for (const task of tasks) {
    const state = stateOf(task, states);
    if (state.done || state.dueDate > day) continue;
    const planned: PlannedTask = {
      task,
      dueDate: state.dueDate,
      priority: computePriority(task, state.dueDate, day),
      overdue: state.dueDate < day,
    };
    (isRecurring(task.recurrence) ? recurring : oneTime).push(planned);
  }

  recurring.sort(compareRanked);
  oneTime.sort(compareRanked);

  const status = budgetStatus(input.budgetMinutes, input.consumedMinutes);
  let remaining = status.available;
  const budgeted: PlannedTask[] = [];
  const furtherDue: PlannedTask[] = [];
  for (const planned of recurring) {
    if (planned.task.durationMinutes <= remaining) {
      budgeted.push(planned);
      remaining -= planned.task.durationMinutes;
    } else {
      furtherDue.push(planned);
    }
  }

  return {
    day,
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
  data: Pick<AppData, 'tasks' | 'completions' | 'budget'>;
  today: IsoDate;
  assumeCompletion: boolean;
  days?: number;
}

/**
 * Vorschau ab heute (heute plus 13 weitere Tage).
 *
 * Modus A (assumeCompletion = true): Budgetiert ausgewählte wiederkehrende
 * Aufgaben und angezeigte einmalige Aufgaben gelten für die folgenden Tage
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
  const activeTasks = data.tasks;
  const simulated = new Map<string, TaskState>();

  return dayRange(today, input.days ?? PREVIEW_DAYS).map((day) => {
    const plan = planDay({
      tasks: activeTasks,
      day,
      budgetMinutes: budgetForDay(data.budget, day),
      consumedMinutes: day === today ? consumedMinutes(data.completions, day) : 0,
      states: assumeCompletion ? simulated : undefined,
    });
    if (assumeCompletion) {
      for (const planned of plan.budgeted) {
        simulated.set(planned.task.id, {
          dueDate: nextDueDate(planned.task.recurrence, planned.dueDate, day),
          done: false,
        });
      }
      for (const planned of plan.oneTime) {
        simulated.set(planned.task.id, { dueDate: planned.dueDate, done: true });
      }
    }
    return plan;
  });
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
