/**
 * Fachliche Datentypen von ReDo.
 *
 * Kalendertage werden durchgehend als ISO-Datumszeichenkette `YYYY-MM-DD`
 * ohne Uhrzeit und ohne Zeitzone geführt (siehe dates.ts).
 */

/** Kalendertag im Format `YYYY-MM-DD`. */
export type IsoDate = string;

/** ISO-Wochentag: 1 = Montag … 7 = Sonntag. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

/** Basis-Wichtigkeit, vom Nutzer gewählt. */
export type Importance = 'normal' | 'important' | 'very-important';

export const IMPORTANCES: readonly Importance[] = ['normal', 'important', 'very-important'];

export type IntervalUnit = 'day' | 'week' | 'month';

/** Wiederholungsregel einer Aufgabe. */
export type Recurrence =
  /** Ohne Rhythmus: einmalige Aufgabe. */
  | { kind: 'once' }
  /** Alle X Tage/Wochen/Monate ab tatsächlicher Erledigung. */
  | { kind: 'interval'; every: number; unit: IntervalUnit }
  /** Feste Wochentage, z. B. Montag und Donnerstag. */
  | { kind: 'weekdays'; days: Weekday[] };

export interface Area {
  id: string;
  name: string;
  createdAt: string;
}

export interface Task {
  id: string;
  name: string;
  /** Optionaler Bereich; `null` = ohne Zuordnung. */
  areaId: string | null;
  /** Geschätzte Dauer in ganzen Minuten. */
  durationMinutes: number;
  importance: Importance;
  recurrence: Recurrence;
  /**
   * Aktuelle offene Fälligkeit. Bei verpassten Terminen bleibt das ursprüngliche
   * offene Datum stehen, damit der Rückstand für die Priorität erkennbar bleibt.
   */
  dueDate: IsoDate;
  /** Nur für einmalige Aufgaben: tatsächlich erledigt. Wiederkehrende Aufgaben sind immer offen. */
  done: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Eine tatsächliche Erledigung. Unabhängig von der Aufgabe gespeichert, damit
 * Verlauf, Statistik und verbrauchtes Budget auch nach Löschen der Aufgabe erhalten bleiben.
 */
export interface Completion {
  id: string;
  /** Bezug auf die Aufgabe; die Aufgabe kann inzwischen gelöscht sein. */
  taskId: string;
  /** Tatsächlicher Erledigungstag (lokaler Kalendertag). */
  day: IsoDate;
  /** Tatsächlicher Zeitpunkt (ISO-Zeitstempel), nur informativ. */
  completedAt: string;
  /** Beim Abhaken festgehaltene geschätzte Minuten. */
  minutes: number;
  /** Wiederkehrende Aufgabe zum Erledigungszeitpunkt → belastet das Tagesbudget. */
  countsTowardBudget: boolean;
  /** Momentaufnahme des Namens zum Erledigungszeitpunkt. */
  taskName: string;
  /** Zustand der Aufgabe vor dem Abhaken – Grundlage für das unmittelbare Rückgängigmachen. */
  previousDueDate: IsoDate;
  previousDone: boolean;
}

export interface BudgetSettings {
  /** Minuten je Wochentag; Index 0 = Montag … 6 = Sonntag. */
  weekly: number[];
  /** Abweichendes Budget für einzelne Kalendertage. Hat Vorrang vor dem Wochenprofil. */
  exceptions: Record<IsoDate, number>;
}

export interface Settings {
  /** Vorschau: Erledigung früherer Tagespläne annehmen (Modus A). Standard: an. */
  assumeCompletion: boolean;
}

export interface AppData {
  tasks: Task[];
  areas: Area[];
  completions: Completion[];
  budget: BudgetSettings;
  settings: Settings;
}

export const MAX_DURATION_MINUTES = 24 * 60;
export const MAX_BUDGET_MINUTES = 24 * 60;
export const MAX_INTERVAL = 999;

export function createEmptyData(): AppData {
  return {
    tasks: [],
    areas: [],
    completions: [],
    budget: { weekly: [0, 0, 0, 0, 0, 0, 0], exceptions: {} },
    settings: { assumeCompletion: true },
  };
}
