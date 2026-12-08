import { render } from 'preact';
import { registerServiceWorker } from './app/serviceWorker';
import { initStore, refreshToday } from './app/store';
import { App } from './ui/App';
import './ui/styles.css';

const root = document.getElementById('app');
if (!root) throw new Error('Element #app fehlt');
render(<App />, root);
void initStore();

// Tageswechsel erkennen: App über Mitternacht geöffnet oder nach Tagen wieder aufgerufen.
setInterval(refreshToday, 30_000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshToday();
});
window.addEventListener('focus', refreshToday);

if (import.meta.env.PROD) registerServiceWorker();
