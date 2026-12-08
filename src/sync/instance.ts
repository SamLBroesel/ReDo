import { useEffect, useState } from 'preact/hooks';
import { localToday } from '../domain/dates';
import { DropboxClient } from '../dropbox/api';
import { DropboxSession } from '../dropbox/auth';
import { takeDropboxRedirect } from '../dropbox/redirect';
import {
  getLocalChangedAt,
  getState,
  onLocalChange,
  showNotice,
  syncStorage,
  updateFromSync,
} from '../app/store';
import { SyncController, browserLock, type SyncControllerState } from './controller';
import { DropboxProvider } from './dropboxProvider';
import { SyncEngine, type SyncBase } from './engine';

/**
 * Eine Dropbox-Sitzung und ein Abgleich je Fenster. Ohne App-Key im Build
 * bleibt der Abgleich aus; die lokale Nutzung ist davon unabhängig.
 */

const BASE_KEY = 'base';
const LAST_SYNC_KEY = 'redo.sync.lastAt';

export interface SyncServices {
  session: DropboxSession | null;
  controller: SyncController;
  /** Trennt die Verbindung; lokale Daten bleiben, der Abgleichsstand wird verworfen. */
  disconnect(): Promise<void>;
}

let services: SyncServices | null = null;
const serviceListeners = new Set<() => void>();

function readLastSync(): string | null {
  try {
    return localStorage.getItem(LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

function createEngine(session: DropboxSession): SyncEngine {
  const client = new DropboxClient(session);
  return new SyncEngine({
    provider: new DropboxProvider(client),
    getLocal: () => getState().data,
    getLocalChangedAt,
    updateLocal: updateFromSync,
    loadBase: () => syncStorage.get<SyncBase>(BASE_KEY),
    saveBase: (base) => syncStorage.put(BASE_KEY, base),
    now: () => new Date().toISOString(),
    today: () => localToday(),
  });
}

/** Rücksprungadresse: Verzeichnis der App (muss in der Dropbox-App eingetragen sein). */
export function redirectUri(location: Location = window.location): string {
  return `${location.origin}${location.pathname.replace(/index.html$/, '')}`;
}

/** Einmal je Fenster, sobald die lokale Datenbank bereit ist. */
export function startSync(): SyncServices {
  if (services) return services;
  const appKey = import.meta.env.VITE_DROPBOX_APP_KEY?.trim() ?? '';
  const session = appKey ? new DropboxSession(appKey, redirectUri()) : null;
  const controller = new SyncController({
    available: session !== null,
    lock: browserLock(),
    lastSyncAt: readLastSync(),
    onSynced: (at) => {
      try {
        localStorage.setItem(LAST_SYNC_KEY, at);
      } catch {
        // nur Anzeige
      }
    },
  });

  const disconnect = async () => {
    controller.setEngine(null);
    await syncStorage.put(BASE_KEY, undefined);
    await session?.disconnect();
  };
  services = { session, controller, disconnect };
  serviceListeners.forEach((listener) => listener());
  if (!session) return services;

  const connect = async () => {
    const status = session.getState().status;
    if (status === 'connected') {
      controller.setEngine(createEngine(session));
    } else if (status === 'disconnected') {
      controller.setEngine(null);
      // Ohne Verbindung keinen alten Abgleichsstand behalten (anderes Konto möglich).
      await syncStorage.put(BASE_KEY, undefined);
    }
  };

  session.onAuthEvent((event) => {
    if (event.type === 'error' && event.code !== 'network') {
      showNotice('error', `Dropbox-Anmeldung fehlgeschlagen (${event.code}).`);
    }
    if (event.type === 'connected') showNotice('info', 'Mit Dropbox verbunden.');
  });
  onLocalChange(() => controller.noteLocalChange());

  void (async () => {
    // Rücksprung von der Dropbox-Anmeldung (vor dem Rendern gesichert, siehe main.tsx).
    const redirect = takeDropboxRedirect();
    if (redirect) await session.completeLogin(redirect);
    await connect();
    let previous = session.getState().status;
    session.subscribe(() => {
      const status = session.getState().status;
      if (status === previous) return;
      previous = status;
      void connect();
    });
    controller.attach(window);
  })();
  return services;
}

/** Dienste und Zustand des Abgleichs für die Oberfläche. */
export function useSync(): { services: SyncServices | null; state: SyncControllerState | null } {
  const [current, setCurrent] = useState(services);
  const [state, setState] = useState(services?.controller.getState() ?? null);
  useEffect(() => {
    const update = () => setCurrent(services);
    serviceListeners.add(update);
    update();
    return () => {
      serviceListeners.delete(update);
    };
  }, []);
  useEffect(() => {
    if (!current) return;
    setState(current.controller.getState());
    return current.controller.subscribe(() => setState(current.controller.getState()));
  }, [current]);
  return { services: current, state };
}
