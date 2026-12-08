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
  /**
   * Eigenständige Aufgabe: nur bei einmaligen Aufgaben `true` (tatsächlich erledigt).
   * Aufgabe in einem Arbeitspaket: in der laufenden Runde des Pakets erledigt.
   */
  done: boolean;
  /**
   * Zugehöriges Arbeitspaket oder `null`. Gehört die Aufgabe zu einem Paket,
   * bestimmen dessen Wichtigkeit, Wiederholung und Fälligkeit die Planung;
   * `importance`, `recurrence` und `dueDate` der Aufgabe werden dann nicht verwendet.
   */
  packageId: string | null;
  /**
   * Stapeln: Verpasste Wiederholungen verfallen nicht, sondern kommen als
   * weitere offene Durchgänge hinzu (nur eigenständige wiederkehrende Aufgaben).
   */
  stacking: boolean;
  /** Höchstzahl gleichzeitig offener Durchgänge beim Stapeln; `null` = ohne eigene Grenze. */
  stackMax: number | null;
  /**
   * Zählt zum Tagesbudget. Wiederkehrende Aufgaben immer (`true`). Einmalige
   * Einzelaufgaben wählbar (Standard `true`); ohne Budget erscheinen sie
   * zusätzlich. Bei Paketaufgaben ohne Bedeutung – dort gilt das Paket.
   */
  countsTowardBudget: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Arbeitspaket: mehrere Aufgaben, die nur gemeinsam sinnvoll sind. Das Paket
 * wird als Ganzes fällig und geplant; seine Aufgaben werden einzeln abgehakt.
 * Sind alle erledigt, beginnt die nächste Runde (bzw. ist ein einmaliges Paket abgeschlossen).
 */
export interface WorkPackage {
  id: string;
  name: string;
  importance: Importance;
  recurrence: Recurrence;
  /** Offene Fälligkeit der laufenden Runde. */
  dueDate: IsoDate;
  /** Nur für einmalige Pakete: alle Aufgaben erledigt. */
  done: boolean;
  /**
   * Zählt zum Tagesbudget. Wiederkehrende Pakete immer (`true`). Einmalige
   * Pakete wählbar (Standard für neue Pakete `true`); ohne Budget erscheinen sie zusätzlich.
   */
  countsTowardBudget: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Eine tatsächliche Erledigung – oder ein weggeklickter, nicht nötiger Termin
 * (`skipped`). Unabhängig von der Aufgabe gespeichert, damit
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
  /** Arbeitspaket zum Erledigungszeitpunkt, sonst `null`. */
  packageId: string | null;
  /** Diese Erledigung hat die Runde des Pakets abgeschlossen. */
  completedPackageRound: boolean;
  /** Zustand des Pakets vor dem Abhaken (nur bei Paketaufgaben). */
  previousPackageDueDate: IsoDate | null;
  previousPackageDone: boolean | null;
  /**
   * Weggeklickt („nicht nötig“): Der Termin gilt als abgeschlossen, zählt aber
   * weder zum Budget noch zur Statistik.
   */
  skipped: boolean;
}

export interface BudgetSettings {
  /** Minuten je Wochentag; Index 0 = Montag … 6 = Sonntag. */
  weekly: number[];
  /** Abweichendes Budget für einzelne Kalendertage. Hat Vorrang vor dem Wochenprofil. */
  exceptions: Record<IsoDate, number>;
}

/** Für einen Tag vorgezogene Einheiten (Aufgaben- bzw. Paket-IDs, bei Stapeln ggf. mehrfach). */
export interface PulledForward {
  day: IsoDate;
  ids: string[];
}

export interface Settings {
  /** Vorschau: Erledigung früherer Tagespläne annehmen (Modus A). Standard: an. */
  assumeCompletion: boolean;
  /** Heute aus „Weitere fällige Aufgaben“ vorgezogene Einheiten; gilt nur für `day`. */
  pulledForward: PulledForward | null;
}

export interface AppData {
  tasks: Task[];
  packages: WorkPackage[];
  areas: Area[];
  completions: Completion[];
  budget: BudgetSettings;
  settings: Settings;
}

export const MAX_DURATION_MINUTES = 24 * 60;
export const MAX_BUDGET_MINUTES = 24 * 60;
export const MAX_INTERVAL = 999;
/** Obergrenze gleichzeitig offener Durchgänge einer stapelnden Aufgabe. */
export const MAX_STACK = 99;

export function createEmptyData(): AppData {
  return {
    tasks: [],
    packages: [],
    areas: [],
    completions: [],
    budget: { weekly: [0, 0, 0, 0, 0, 0, 0], exceptions: {} },
    settings: { assumeCompletion: true, pulledForward: null },
  };
}
