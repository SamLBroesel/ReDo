import { useEffect, useMemo, useState } from 'preact/hooks';
import { buildPreview, type DayPlan } from '../domain/planner';
import { getState, subscribe, type AppState } from './store';

/** Abonniert den Anwendungszustand. */
export function useAppState(): AppState {
  const [snapshot, setSnapshot] = useState(getState);
  useEffect(() => {
    setSnapshot(getState());
    return subscribe(() => setSnapshot(getState()));
  }, []);
  return snapshot;
}

/** 14-Tage-Vorschau aus dem echten Datenstand – wird bei jeder Änderung neu berechnet. */
export function usePreview(state: AppState, assumeCompletion: boolean): DayPlan[] {
  const { data, today } = state;
  return useMemo(
    () => buildPreview({ data, today, assumeCompletion }),
    [data, today, assumeCompletion],
  );
}

/** Aktuelle Hash-Route als Segmente, z. B. `#/aufgaben/neu` → `['aufgaben', 'neu']`. */
export function useRoute(): string[] {
  const read = () => window.location.hash.replace(/^#\/?/, '');
  const [path, setRoute] = useState(read);
  const route = useMemo(() => path.split('/'), [path]);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
