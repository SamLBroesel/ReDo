import { useEffect } from 'preact/hooks';
import { useAppState, useRoute } from '../app/hooks';
import { UNDO_OFFER_MS, actions, dismissNotice, type AppState } from '../app/store';
import { useUpdateAvailable, applyUpdate } from '../app/serviceWorker';
import { useSync } from '../sync/instance';
import { Icon, type IconName } from './components';
import { PreviewView } from './PreviewView';
import { SettingsView } from './SettingsView';
import { StatsView } from './StatsView';
import { TasksView } from './TasksView';
import { TodayView } from './TodayView';

const NAV: { route: string; label: string; icon: IconName }[] = [
  { route: 'heute', label: 'Heute', icon: 'today' },
  { route: 'vorschau', label: 'Vorschau', icon: 'preview' },
  { route: 'aufgaben', label: 'Aufgaben', icon: 'tasks' },
  { route: 'statistik', label: 'Statistik', icon: 'stats' },
  { route: 'einstellungen', label: 'Einstellungen', icon: 'settings' },
];

function Toasts({ state }: { state: AppState }) {
  const { undo, notice } = state;

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => actions.dismissUndo(undo.serial), UNDO_OFFER_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(dismissNotice, notice.kind === 'error' ? 8000 : 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <div class="toasts" aria-live="polite">
      {undo && (
        <div class="toast toast--done" key={undo.serial}>
          <span class="toast__check" aria-hidden="true">
            <Icon name={undo.completion.skipped ? 'close' : 'check'} size={18} />
          </span>
          <span class="toast__text">
            „{undo.completion.taskName}“ {undo.completion.skipped ? 'entfällt' : 'erledigt'}
          </span>
          <button type="button" class="toast__action" onClick={() => actions.undo()}>
            Rückgängig
          </button>
        </div>
      )}
      {notice && (
        <div
          class={`toast toast--${notice.kind}`}
          key={notice.serial}
          role={notice.kind === 'error' ? 'alert' : 'status'}
        >
          <Icon name={notice.kind === 'error' ? 'warn' : 'info'} size={18} />
          <span class="toast__text">{notice.text}</span>
          <button
            type="button"
            class="icon-button icon-button--light"
            aria-label="Meldung schließen"
            onClick={dismissNotice}
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      )}
    </div>
  );
}

function UpdateBanner() {
  const available = useUpdateAvailable();
  if (!available) return null;
  return (
    <div class="update-banner" role="status">
      <span>Eine neue ReDo-Version ist bereit. Deine Daten bleiben erhalten.</span>
      <button type="button" class="button button--lime button--small" onClick={applyUpdate}>
        Aktualisieren
      </button>
    </div>
  );
}

/** Hinweis außerhalb der Einstellungen, wenn der Abgleich eine Entscheidung oder Anmeldung braucht. */
function SyncBanner({ current }: { current: string }) {
  const { state } = useSync();
  if (!state || current === 'einstellungen') return null;
  const needsChoice = state.status === 'needs-choice';
  const needsLogin = state.status === 'error' && state.error?.kind === 'auth';
  if (!needsChoice && !needsLogin) return null;
  return (
    <div class="update-banner" role="status">
      <span>
        {needsChoice
          ? 'Dropbox-Abgleich: Bitte wählen, welche Daten gelten sollen.'
          : 'Dropbox-Abgleich: Bitte neu verbinden.'}
      </span>
      <a class="button button--lime button--small" href="#/einstellungen">
        Öffnen
      </a>
    </div>
  );
}

export function App() {
  const state = useAppState();
  const segments = useRoute();
  const route = segments[0] ?? '';
  const current = NAV.some((item) => item.route === route) ? route : 'heute';

  // Beim Wechsel der Ansicht nach oben scrollen.
  useEffect(() => window.scrollTo(0, 0), [current]);

  let content;
  if (state.status === 'loading') {
    content = <p class="loading">Lade deine Aufgaben …</p>;
  } else if (state.status === 'failed') {
    content = (
      <div class="failure" role="alert">
        <h1>Lokaler Speicher nicht verfügbar</h1>
        <p>{state.failure}</p>
        <p>
          ReDo speichert alle Daten im Browser (IndexedDB). Bitte prüfe, ob privates Surfen aktiv
          ist oder der Speicher für diese Seite blockiert wird, und lade die Seite neu.
        </p>
      </div>
    );
  } else if (current === 'vorschau') {
    content = <PreviewView state={state} />;
  } else if (current === 'aufgaben') {
    content = <TasksView state={state} creating={segments[1] === 'neu'} />;
  } else if (current === 'statistik') {
    content = <StatsView state={state} />;
  } else if (current === 'einstellungen') {
    content = <SettingsView state={state} />;
  } else {
    content = <TodayView state={state} />;
  }

  return (
    <div class="app">
      <a class="skip-link" href="#main">
        Zum Inhalt springen
      </a>
      <header class="app-header">
        <a href="#/heute" class="app-header__logo" aria-label="ReDo – Startseite">
          <img src="./icons/redo-logo-transparent.svg" alt="" width="136" height="60" />
        </a>
      </header>
      <UpdateBanner />
      <SyncBanner current={current} />
      <main id="main" class="app-main" tabIndex={-1}>
        {content}
      </main>
      <Toasts state={state} />
      <nav class="bottom-nav" aria-label="Hauptnavigation">
        {NAV.map((item) => (
          <a
            key={item.route}
            href={`#/${item.route}`}
            class="bottom-nav__item"
            aria-current={current === item.route ? 'page' : undefined}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
