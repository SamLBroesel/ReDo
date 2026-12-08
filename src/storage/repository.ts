import type { ChangeSet } from '../domain/operations';
import {
  createEmptyData,
  type AppData,
  type Area,
  type BudgetSettings,
  type Completion,
  type Settings,
  type Task,
  type WorkPackage,
} from '../domain/types';

/**
 * Lokale dauerhafte Speicherung in IndexedDB.
 *
 * Getrennte Object Stores je Entitätstyp mit stabilen IDs erleichtern eine
 * spätere Synchronisation. App-Updates (Service-Worker-Cache) berühren diese
 * Datenbank nicht. Strukturänderungen erfolgen ausschließlich über die
 * fortlaufend nummerierten MIGRATIONS – bestehende Einträge niemals ändern,
 * nur neue anhängen.
 */

export const DB_NAME = 'redo';

/** Version des gespeicherten Datenmodells (auch in Sicherungsdateien). */
export const DATA_SCHEMA_VERSION = 7;

const STORE = {
  tasks: 'tasks',
  packages: 'packages',
  areas: 'areas',
  completions: 'completions',
  meta: 'meta',
  /** Gerätebezogener Abgleichsstand (Dropbox); kein Teil der Nutzerdaten und der Sicherung. */
  sync: 'sync',
} as const;

/** Stores mit Nutzerdaten – Laden, Import und Ersetzen betreffen nur diese. */
const ALL_STORES = [STORE.tasks, STORE.packages, STORE.areas, STORE.completions, STORE.meta];

type Migration = (db: IDBDatabase, tx: IDBTransaction) => void;

const MIGRATIONS: Migration[] = [
  // Version 1: Grundstruktur
  (db) => {
    db.createObjectStore(STORE.tasks, { keyPath: 'id' });
    db.createObjectStore(STORE.areas, { keyPath: 'id' });
    const completions = db.createObjectStore(STORE.completions, { keyPath: 'id' });
    completions.createIndex('day', 'day');
    completions.createIndex('taskId', 'taskId');
    db.createObjectStore(STORE.meta, { keyPath: 'key' });
  },
  // Version 2: Arbeitspakete. Bestehende Aufgaben und Erledigungen erhalten
  // die neuen Felder beim Laden (normalizeTask, normalizeCompletion).
  (db) => {
    db.createObjectStore(STORE.packages, { keyPath: 'id' });
  },
  // Version 3: Stapeln (Aufgaben) und Wegklicken (Erledigungen). Keine neue
  // Struktur; die Felder werden beim Laden ergänzt.
  () => undefined,
  // Version 4: Budgetbezug je Aufgabe. Bestehende einmalige Aufgaben behalten
  // ihr bisheriges Verhalten (kein Budget); ergänzt beim Laden.
  () => undefined,
  // Version 5: vorgezogene Aufgaben in den Einstellungen (Standardwert beim Laden).
  () => undefined,
  // Version 6: eigener Store für den Dropbox-Abgleichsstand des Geräts.
  (db) => {
    db.createObjectStore(STORE.sync, { keyPath: 'key' });
  },
  // Version 7: Budgetbezug je Arbeitspaket. Bestehende einmalige Pakete behalten
  // ihr bisheriges Verhalten (kein Budget); ergänzt beim Laden (normalizePackage).
  () => undefined,
];

/** Ergänzt Felder, die in älteren Datenständen fehlen. */
export function normalizeTask(task: Task): Task {
  return {
    ...task,
    packageId: task.packageId ?? null,
    stacking: task.stacking ?? false,
    stackMax: task.stackMax ?? null,
    countsTowardBudget:
      task.countsTowardBudget ??
      ((task.packageId ?? null) !== null || task.recurrence.kind !== 'once'),
  };
}

export function normalizePackage(workPackage: WorkPackage): WorkPackage {
  return {
    ...workPackage,
    countsTowardBudget: workPackage.countsTowardBudget ?? workPackage.recurrence.kind !== 'once',
  };
}

export function normalizeCompletion(completion: Completion): Completion {
  return {
    ...completion,
    packageId: completion.packageId ?? null,
    completedPackageRound: completion.completedPackageRound ?? false,
    previousPackageDueDate: completion.previousPackageDueDate ?? null,
    previousPackageDone: completion.previousPackageDone ?? null,
    skipped: completion.skipped ?? false,
  };
}

interface MetaRecord<T> {
  key: string;
  value: T;
}

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB-Fehler'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Transaktion fehlgeschlagen'));
    tx.onabort = () => reject(tx.error ?? new Error('Transaktion abgebrochen'));
  });
}

export function openDatabase(factory: IDBFactory, name: string = DB_NAME): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, MIGRATIONS.length);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      const tx = request.transaction;
      if (!tx) throw new Error('Keine Upgrade-Transaktion');
      for (let version = event.oldVersion; version < MIGRATIONS.length; version += 1) {
        MIGRATIONS[version]?.(db, tx);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      // Ein neuerer Tab mit höherer Version darf upgraden; dieser Tab schließt dann.
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () =>
      reject(request.error ?? new Error('Datenbank konnte nicht geöffnet werden'));
    request.onblocked = () =>
      reject(
        new Error(
          'Die Datenbank wird von einem anderen Tab blockiert. Bitte andere ReDo-Tabs schließen.',
        ),
      );
  });
}

export interface Repository {
  load(): Promise<AppData>;
  /** Schreibt eine Änderungsmenge atomar. */
  apply(changes: ChangeSet): Promise<void>;
  /** Ersetzt den gesamten Bestand atomar (Import). */
  replaceAll(data: AppData): Promise<void>;
  /** Gerätebezogenen Wert des Abgleichs lesen (`undefined`, wenn nicht vorhanden). */
  getSyncValue<T>(key: string): Promise<T | undefined>;
  /** Gerätebezogenen Wert des Abgleichs speichern; `undefined` löscht ihn. */
  putSyncValue<T>(key: string, value: T | undefined): Promise<void>;
  close(): void;
}

export async function openRepository(
  factory: IDBFactory = indexedDB,
  name: string = DB_NAME,
): Promise<Repository> {
  const db = await openDatabase(factory, name);

  async function load(): Promise<AppData> {
    const tx = db.transaction(ALL_STORES, 'readonly');
    const [tasks, packages, areas, completions, budget, settings] = await Promise.all([
      promisify(tx.objectStore(STORE.tasks).getAll() as IDBRequest<Task[]>),
      promisify(tx.objectStore(STORE.packages).getAll() as IDBRequest<WorkPackage[]>),
      promisify(tx.objectStore(STORE.areas).getAll() as IDBRequest<Area[]>),
      promisify(tx.objectStore(STORE.completions).getAll() as IDBRequest<Completion[]>),
      promisify(
        tx.objectStore(STORE.meta).get('budget') as IDBRequest<
          MetaRecord<BudgetSettings> | undefined
        >,
      ),
      promisify(
        tx.objectStore(STORE.meta).get('settings') as IDBRequest<MetaRecord<Settings> | undefined>,
      ),
    ]);
    const defaults = createEmptyData();
    return {
      tasks: tasks.map(normalizeTask),
      packages: packages.map(normalizePackage),
      areas,
      completions: completions.map(normalizeCompletion),
      budget: budget?.value ?? defaults.budget,
      settings: { ...defaults.settings, ...settings?.value },
    };
  }

  async function apply(changes: ChangeSet): Promise<void> {
    const tx = db.transaction(ALL_STORES, 'readwrite');
    const done = transactionDone(tx);
    const tasks = tx.objectStore(STORE.tasks);
    const packages = tx.objectStore(STORE.packages);
    const areas = tx.objectStore(STORE.areas);
    const completions = tx.objectStore(STORE.completions);
    const meta = tx.objectStore(STORE.meta);
    changes.putTasks?.forEach((task) => tasks.put(task));
    changes.deleteTaskIds?.forEach((id) => tasks.delete(id));
    changes.putPackages?.forEach((workPackage) => packages.put(workPackage));
    changes.deletePackageIds?.forEach((id) => packages.delete(id));
    changes.putAreas?.forEach((area) => areas.put(area));
    changes.deleteAreaIds?.forEach((id) => areas.delete(id));
    changes.putCompletions?.forEach((completion) => completions.put(completion));
    changes.deleteCompletionIds?.forEach((id) => completions.delete(id));
    if (changes.budget) meta.put({ key: 'budget', value: changes.budget });
    if (changes.settings) meta.put({ key: 'settings', value: changes.settings });
    meta.put({ key: 'dataVersion', value: DATA_SCHEMA_VERSION });
    await done;
  }

  async function getSyncValue<T>(key: string): Promise<T | undefined> {
    const tx = db.transaction(STORE.sync, 'readonly');
    const record = await promisify(
      tx.objectStore(STORE.sync).get(key) as IDBRequest<MetaRecord<T> | undefined>,
    );
    return record?.value;
  }

  async function putSyncValue<T>(key: string, value: T | undefined): Promise<void> {
    const tx = db.transaction(STORE.sync, 'readwrite');
    const done = transactionDone(tx);
    if (value === undefined) tx.objectStore(STORE.sync).delete(key);
    else tx.objectStore(STORE.sync).put({ key, value });
    await done;
  }

  async function replaceAll(data: AppData): Promise<void> {
    const tx = db.transaction(ALL_STORES, 'readwrite');
    const done = transactionDone(tx);
    for (const store of ALL_STORES) tx.objectStore(store).clear();
    data.tasks.forEach((task) => tx.objectStore(STORE.tasks).put(task));
    data.packages.forEach((workPackage) => tx.objectStore(STORE.packages).put(workPackage));
    data.areas.forEach((area) => tx.objectStore(STORE.areas).put(area));
    data.completions.forEach((completion) => tx.objectStore(STORE.completions).put(completion));
    const meta = tx.objectStore(STORE.meta);
    meta.put({ key: 'budget', value: data.budget });
    meta.put({ key: 'settings', value: data.settings });
    meta.put({ key: 'dataVersion', value: DATA_SCHEMA_VERSION });
    await done;
  }

  return { load, apply, replaceAll, getSyncValue, putSyncValue, close: () => db.close() };
}
