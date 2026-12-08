import { render } from 'preact';
import { registerServiceWorker } from './app/serviceWorker';
import { getState, initStore, refreshToday } from './app/store';
import { captureDropboxRedirect } from './dropbox/redirect';
import { startSync } from './sync/instance';
import { App } from './ui/App';
import './ui/styles.css';

// Rücksprung von der Dropbox-Anmeldung sichern, bevor die Oberfläche die URL verwendet.
captureDropboxRedirect();

const root = document.getElementById('app');
if (!root) throw new Error('Element #app fehlt');
render(<App />, root);
void initStore().then(() => {
  if (getState().status === 'ready') startSync();
});

// Tageswechsel erkennen: App über Mitternacht geöffnet oder nach Tagen wieder aufgerufen.
setInterval(refreshToday, 30_000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshToday();
});
window.addEventListener('focus', refreshToday);

if (import.meta.env.PROD) registerServiceWorker();
