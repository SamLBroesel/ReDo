import { useEffect, useState } from 'preact/hooks';

/**
 * Registrierung des Service Workers und Update-Hinweis.
 *
 * Eine neue App-Version wird im Hintergrund geladen und wartet, bis der Nutzer
 * „Aktualisieren“ wählt. Nur der App-Cache wird getauscht; IndexedDB mit den
 * Nutzerdaten bleibt unberührt.
 */

let waitingWorker: ServiceWorker | null = null;
const listeners = new Set<(available: boolean) => void>();
let reloadRequested = false;

function setWaiting(worker: ServiceWorker | null): void {
  waitingWorker = worker;
  listeners.forEach((listener) => listener(worker !== null));
}

export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', async () => {
    try {
      // Relativ zur Seite → funktioniert unter jedem GitHub-Pages-Unterpfad.
      const registration = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      if (registration.waiting && navigator.serviceWorker.controller) {
        setWaiting(registration.waiting);
      }
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        installing?.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            setWaiting(installing);
          }
        });
      });
      // Bei längerer Nutzung gelegentlich nach Updates sehen.
      setInterval(() => void registration.update().catch(() => undefined), 60 * 60 * 1000);
    } catch (error) {
      console.warn('ReDo: Service Worker konnte nicht registriert werden', error);
    }
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadRequested) window.location.reload();
  });
}

export function applyUpdate(): void {
  if (!waitingWorker) return;
  reloadRequested = true;
  waitingWorker.postMessage({ type: 'SKIP_WAITING' });
}

export function useUpdateAvailable(): boolean {
  const [available, setAvailable] = useState(waitingWorker !== null);
  useEffect(() => {
    listeners.add(setAvailable);
    return () => {
      listeners.delete(setAvailable);
    };
  }, []);
  return available;
}
