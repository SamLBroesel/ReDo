import { useEffect, useState } from 'preact/hooks';
import type { AppState } from '../app/store';
import type { DropboxAuthState } from '../dropbox/auth';
import type { SyncControllerState } from '../sync/controller';
import { redirectUri, useSync } from '../sync/instance';
import { ConfirmDialog, Dialog, Icon } from './components';
import { downloadBackup } from './download';
import { countLabel } from './format';

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

function useAuthState(
  session: { subscribe(l: () => void): () => void; getState(): DropboxAuthState } | null,
) {
  const [auth, setAuth] = useState<DropboxAuthState | null>(() => session?.getState() ?? null);
  useEffect(() => {
    if (!session) return;
    setAuth(session.getState());
    return session.subscribe(() => setAuth(session.getState()));
  }, [session]);
  return auth;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusLine({ sync, online }: { sync: SyncControllerState; online: boolean }) {
  if (sync.status === 'syncing') {
    return (
      <p class="sync-status" role="status">
        <Icon name="sync" size={18} /> Gleiche ab …
      </p>
    );
  }
  if (sync.status === 'error' && sync.error) {
    return (
      <p class="sync-status sync-status--error" role="alert">
        <Icon name="warn" size={18} /> {sync.error.message}
      </p>
    );
  }
  return (
    <p class="sync-status" role="status">
      <Icon name={online ? 'check' : 'info'} size={18} />{' '}
      {!online
        ? 'Offline – Änderungen werden abgeglichen, sobald wieder eine Verbindung besteht.'
        : sync.lastSyncAt
          ? `Zuletzt abgeglichen: ${formatTime(sync.lastSyncAt)}`
          : 'Noch nicht abgeglichen.'}
    </p>
  );
}

/** Abschnitt „Dropbox-Abgleich“ in den Einstellungen. */
export function SyncSection({ state }: { state: AppState }) {
  const { services, state: sync } = useSync();
  const auth = useAuthState(services?.session ?? null);
  const online = useOnline();
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  if (!services || !sync) return null;

  if (sync.status === 'unavailable') {
    return (
      <section class="card">
        <h2>Dropbox-Abgleich</h2>
        <p class="section__note">
          In dieser Version ist kein Dropbox-Zugang hinterlegt, daher ist der Abgleich nicht
          verfügbar. Die App funktioniert unverändert lokal; Sicherungen gehen über die
          Datensicherung.
        </p>
      </section>
    );
  }

  const session = services.session;
  const connected = auth?.status === 'connected';
  const choice = sync.choice;

  return (
    <section class="card">
      <h2>Dropbox-Abgleich</h2>
      {!connected ? (
        <>
          <p class="section__note">
            Verbinde ReDo mit deiner Dropbox, um mehrere Geräte auf demselben Stand zu halten. ReDo
            speichert nur eine Datei im eigenen App-Ordner (<code>Apps/ReDo</code>) und sieht keine
            anderen Dateien.
          </p>
          <button
            type="button"
            class="button button--primary"
            disabled={auth?.status === 'connecting' || !online}
            onClick={() => void session?.startLogin()}
          >
            <Icon name="sync" size={18} />
            {auth?.status === 'connecting' ? 'Verbinde …' : 'Mit Dropbox verbinden'}
          </button>
          {!online && (
            <p class="section__empty">Zum Verbinden wird eine Internetverbindung benötigt.</p>
          )}
        </>
      ) : (
        <>
          <p class="section__note">
            Verbunden. Änderungen werden automatisch abgeglichen: beim Öffnen, wenn die App wieder
            sichtbar oder online ist und wenige Sekunden nach jeder Änderung. Offline arbeitest du
            ganz normal weiter.
          </p>
          <StatusLine sync={sync} online={online} />
          <div class="button-row">
            <button
              type="button"
              class="button button--primary"
              disabled={sync.status === 'syncing' || !online}
              onClick={() => void services.controller.syncNow()}
            >
              <Icon name="sync" size={18} /> Jetzt abgleichen
            </button>
            <button
              type="button"
              class="button button--secondary"
              onClick={() => setConfirmDisconnect(true)}
            >
              Verbindung trennen
            </button>
          </div>
        </>
      )}
      <p class="section__empty">Rücksprungadresse dieser Installation: {redirectUri()}</p>

      <ConfirmDialog
        open={confirmDisconnect}
        title="Dropbox-Verbindung trennen?"
        confirmLabel="Trennen"
        onCancel={() => setConfirmDisconnect(false)}
        onConfirm={() => {
          setConfirmDisconnect(false);
          void services.disconnect();
        }}
        message={
          <p>
            Die Daten auf diesem Gerät und in der Dropbox bleiben erhalten. Änderungen werden nicht
            mehr abgeglichen, bis du erneut verbindest.
          </p>
        }
      />

      <Dialog
        open={choice !== null}
        title="Welche Daten sollen gelten?"
        onClose={() => services.controller.cancelChoice()}
        footer={
          <>
            <button
              type="button"
              class="button button--ghost"
              onClick={() => services.controller.cancelChoice()}
            >
              Später
            </button>
            <button
              type="button"
              class="button button--secondary"
              onClick={() => void services.controller.resolveChoice('use-local')}
            >
              Dieses Gerät hochladen
            </button>
            <button
              type="button"
              class="button button--danger"
              onClick={() => void services.controller.resolveChoice('use-remote')}
            >
              Daten aus der Dropbox übernehmen
            </button>
          </>
        }
      >
        {choice && (
          <div class="confirm-message">
            <p>Auf diesem Gerät und in der Dropbox liegen unterschiedliche Daten:</p>
            <ul>
              <li>
                <strong>Dieses Gerät:</strong>{' '}
                {countLabel(choice.local.tasks, 'Aufgabe', 'Aufgaben')},{' '}
                {countLabel(choice.local.completions, 'Erledigung', 'Erledigungen')}
              </li>
              <li>
                <strong>Dropbox:</strong> {countLabel(choice.remote.tasks, 'Aufgabe', 'Aufgaben')},{' '}
                {countLabel(choice.remote.completions, 'Erledigung', 'Erledigungen')}
                {choice.remote.changedAt &&
                  ` (zuletzt geändert ${formatTime(choice.remote.changedAt)})`}
              </li>
            </ul>
            <p>
              <strong>„Daten aus der Dropbox übernehmen“</strong> ersetzt alles auf diesem Gerät.{' '}
              <strong>„Dieses Gerät hochladen“</strong> ersetzt die Daten in der Dropbox. Danach
              werden Änderungen beider Seiten zusammengeführt.
            </p>
            <button
              type="button"
              class="button button--secondary button--small"
              onClick={() => downloadBackup(state.data, state.today)}
            >
              Vorher Sicherung dieses Geräts exportieren
            </button>
          </div>
        )}
      </Dialog>
    </section>
  );
}
