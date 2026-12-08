import { localToday } from '../domain/dates';
import {
  DomainError,
  completeTask,
  createArea,
  createPackage,
  deletePackage,
  updatePackage,
  type PackageInput,
  createTask,
  deleteArea,
  deleteTask,
  removeBudgetException,
  renameArea,
  setAssumeCompletion,
  setBudgetException,
  setWeeklyBudget,
  pullForward,
  releasePull,
  skipTask,
  undoCompletion,
  updateTask,
  type OperationContext,
  type OperationResult,
  type TaskInput,
} from '../domain/operations';
import { createEmptyData, type AppData, type Completion, type IsoDate } from '../domain/types';
import { openRepository, type Repository } from '../storage/repository';
import { sameData } from '../sync/merge';

/**
 * Anwendungszustand und Aktionen. Verbindet Fachlogik (rein) mit der
 * Speicherung. Jede Änderung wird erst nach erfolgreichem Schreiben in
 * IndexedDB im Zustand übernommen; Schreibvorgänge laufen nacheinander.
 */

export interface UndoOffer {
  completion: Completion;
  /** Fortlaufende Nummer, damit Zeitgeber alte Angebote nicht schließen. */
  serial: number;
}

export interface Notice {
  kind: 'error' | 'info';
  text: string;
  serial: number;
}

export interface AppState {
  status: 'loading' | 'ready' | 'failed';
  data: AppData;
  today: IsoDate;
  undo: UndoOffer | null;
  notice: Notice | null;
  failure: string | null;
}

export const UNDO_OFFER_MS = 10_000;

type Listener = () => void;

let state: AppState = {
  status: 'loading',
  data: createEmptyData(),
  today: localToday(),
  undo: null,
  notice: null,
  failure: null,
};
const listeners = new Set<Listener>();
const changeListeners = new Set<Listener>();
let repository: Repository | null = null;
let queue: Promise<unknown> = Promise.resolve();
let serial = 0;

const context: OperationContext = {
  newId: () => crypto.randomUUID(),
  now: () => new Date().toISOString(),
};

function setState(patch: Partial<AppState>): void {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

export function getState(): AppState {
  return state;
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function errorText(error: unknown): string {
  if (error instanceof DomainError) return error.message;
  console.error('ReDo: unerwarteter Fehler', error);
  return error instanceof Error
    ? `Speichern fehlgeschlagen: ${error.message}`
    : 'Speichern fehlgeschlagen.';
}

export function showNotice(kind: Notice['kind'], text: string): void {
  setState({ notice: { kind, text, serial: ++serial } });
}

export function dismissNotice(): void {
  setState({ notice: null });
}

/** Schlüssel für den Zeitpunkt der letzten lokalen Änderung (Abgleich). */
const CHANGED_AT_KEY = 'redo.sync.changedAt';

/** Zeitpunkt der letzten Änderung durch den Nutzer auf diesem Gerät (ISO), sonst leer. */
export function getLocalChangedAt(): string {
  try {
    return localStorage.getItem(CHANGED_AT_KEY) ?? '';
  } catch {
    return '';
  }
}

/** Benachrichtigt nach jeder gespeicherten Änderung durch den Nutzer (nicht durch den Abgleich). */
export function onLocalChange(listener: Listener): () => void {
  changeListeners.add(listener);
  return () => changeListeners.delete(listener);
}

function localChanged(): void {
  try {
    localStorage.setItem(CHANGED_AT_KEY, context.now());
  } catch {
    // Ohne localStorage gilt die Änderungszeit der Gegenseite.
  }
  changeListeners.forEach((listener) => listener());
}

/** Gerätebezogene Werte des Abgleichs (eigener Store, nicht Teil der Sicherung). */
export const syncStorage = {
  get: <T>(key: string): Promise<T | undefined> =>
    repository ? repository.getSyncValue<T>(key) : Promise.resolve(undefined),
  put: async <T>(key: string, value: T | undefined): Promise<void> => {
    if (!repository) throw new Error('Daten noch nicht geladen.');
    await repository.putSyncValue(key, value);
  },
};

/**
 * Übernimmt einen Stand aus dem Abgleich – in der Schreibwarteschlange, damit
 * keine gleichzeitige Nutzeränderung verloren geht. Gibt den gespeicherten Stand zurück.
 */
export function updateFromSync(update: (current: AppData) => AppData): Promise<AppData> {
  const task = queue.then(async () => {
    if (!repository) throw new Error('Daten noch nicht geladen.');
    const current = state.data;
    const next = update(current);
    if (next === current || sameData(next, current)) return current;
    await repository.replaceAll(next);
    // Rückgängig nur anbieten, solange die Erledigung noch vorhanden ist.
    const undo =
      state.undo &&
      next.completions.some((completion) => completion.id === state.undo?.completion.id)
        ? state.undo
        : null;
    setState({ data: next, undo });
    return next;
  });
  queue = task.catch(() => undefined);
  return task;
}

/** Lädt den lokalen Bestand. */
export async function initStore(): Promise<void> {
  try {
    repository = await openRepository();
    const data = await repository.load();
    setState({ status: 'ready', data, today: localToday() });
    void requestPersistentStorage();
  } catch (error) {
    console.error('ReDo: Datenbank konnte nicht geöffnet werden', error);
    setState({
      status: 'failed',
      failure: error instanceof Error ? error.message : 'Die lokale Datenbank ist nicht verfügbar.',
    });
  }
}

/** Bittet den Browser, die lokalen Daten nicht automatisch zu löschen. */
async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persisted && !(await navigator.storage.persisted())) {
      await navigator.storage.persist?.();
    }
  } catch {
    // Nicht kritisch: Ohne Zusage bleiben die Daten trotzdem lokal gespeichert.
  }
}

/** Aktualisiert „heute“ (Tageswechsel bei geöffneter App oder nach langer Pause). */
export function refreshToday(): void {
  const today = localToday();
  if (today !== state.today) setState({ today, undo: null });
}

/**
 * Führt eine fachliche Operation aus und speichert sie. Gibt `true` bei Erfolg
 * zurück. Jede andere Änderung beendet ein offenes Rückgängig-Angebot.
 */
function run(
  operation: (data: AppData) => OperationResult,
  onSuccess?: (result: OperationResult) => Partial<AppState>,
): Promise<boolean> {
  const task = queue.then(async () => {
    if (!repository) throw new Error('Daten noch nicht geladen.');
    let result: OperationResult;
    try {
      result = operation(state.data);
      await repository.apply(result.changes);
    } catch (error) {
      showNotice('error', errorText(error));
      return false;
    }
    setState({ data: result.data, undo: null, ...onSuccess?.(result) });
    localChanged();
    return true;
  });
  queue = task.catch(() => undefined);
  return task;
}

/** Abhaken oder Wegklicken mit anschließendem Rückgängig-Angebot. */
function finish(taskId: string, operation: typeof completeTask): Promise<boolean> {
  let completion: Completion | null = null;
  return run(
    (data) => {
      const result = operation(data, taskId, localToday(), context);
      completion = result.completion;
      return result;
    },
    () => ({
      today: localToday(),
      undo: completion ? { completion, serial: ++serial } : null,
    }),
  );
}

export const actions = {
  createTask: (input: TaskInput) => run((data) => createTask(data, input, context)),
  updateTask: (taskId: string, input: TaskInput) =>
    run((data) => updateTask(data, taskId, input, context, localToday())),
  deleteTask: (taskId: string) => run((data) => deleteTask(data, taskId, context, localToday())),

  createPackage: async (input: PackageInput): Promise<string | null> => {
    let packageId: string | null = null;
    const ok = await run((data) => {
      const result = createPackage(data, input, context);
      packageId = result.package.id;
      return result;
    });
    return ok ? packageId : null;
  },
  updatePackage: (packageId: string, input: PackageInput) =>
    run((data) => updatePackage(data, packageId, input, context)),
  deletePackage: (packageId: string) => run((data) => deletePackage(data, packageId, context)),

  /** Tatsächliche Erledigung heute – auch aus einer zukünftigen Tagesansicht. */
  completeTask: (taskId: string) => finish(taskId, completeTask),

  /** Wegklicken („nicht nötig“): Termin entfällt ohne Budget und Statistik. */
  skipTask: (taskId: string) => finish(taskId, skipTask),

  /** Fällige Einheit aus „Weitere fällige Aufgaben“ für heute vorziehen. */
  pullForward: (unit: string) => run((data) => pullForward(data, unit, localToday())),
  /** Vorziehen für heute zurücknehmen. */
  releasePull: (unit: string) => run((data) => releasePull(data, unit, localToday())),

  undo: () => {
    const offer = state.undo;
    if (!offer) return Promise.resolve(false);
    return run((data) => undoCompletion(data, offer.completion.id, context));
  },

  dismissUndo: (offerSerial: number) => {
    if (state.undo?.serial === offerSerial) setState({ undo: null });
  },

  createArea: async (name: string): Promise<string | null> => {
    let areaId: string | null = null;
    const ok = await run((data) => {
      const result = createArea(data, name, context);
      areaId = result.area.id;
      return result;
    });
    return ok ? areaId : null;
  },
  renameArea: (areaId: string, name: string) => run((data) => renameArea(data, areaId, name)),
  deleteArea: (areaId: string) => run((data) => deleteArea(data, areaId, context)),

  setWeeklyBudget: (weekly: number[]) => run((data) => setWeeklyBudget(data, weekly)),
  setBudgetException: (day: IsoDate, minutes: number) =>
    run((data) => setBudgetException(data, day, minutes)),
  removeBudgetException: (day: IsoDate) => run((data) => removeBudgetException(data, day)),
  setAssumeCompletion: (value: boolean) => run((data) => setAssumeCompletion(data, value)),

  /** Ersetzt den gesamten Bestand durch eine geprüfte Sicherung. */
  replaceAllData: (data: AppData): Promise<boolean> => {
    const task = queue.then(async () => {
      if (!repository) throw new Error('Daten noch nicht geladen.');
      try {
        await repository.replaceAll(data);
      } catch (error) {
        showNotice('error', errorText(error));
        return false;
      }
      setState({ data, undo: null });
      localChanged();
      return true;
    });
    queue = task.catch(() => undefined);
    return task;
  },
};
