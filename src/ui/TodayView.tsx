import { useMemo, useState } from 'preact/hooks';
import { usePreview } from '../app/hooks';
import type { AppState } from '../app/store';
import { formatLongDate } from '../domain/dates';
import { EmptyState, Icon } from './components';
import { DayPlanView, type DoneEntry } from './DayPlanView';
import { QuickAddDialog } from './QuickAddDialog';

export function TodayView({ state }: { state: AppState }) {
  // Der heutige Plan ist in beiden Vorschaumodi identisch.
  const [plan] = usePreview(state, state.data.settings.assumeCompletion);
  const { data, today } = state;
  const [quickAdd, setQuickAdd] = useState(false);
  const budgetMissing = data.budget.weekly.every((minutes) => minutes === 0);
  // Heute tatsächlich erledigt (ohne Weggeklicktes), in Erledigungsreihenfolge.
  const doneToday = useMemo((): DoneEntry[] => {
    const areaNames = new Map(data.areas.map((area) => [area.id, area.name]));
    const packageNames = new Map(data.packages.map((p) => [p.id, p.name]));
    const tasks = new Map(data.tasks.map((task) => [task.id, task]));
    return data.completions
      .filter((completion) => completion.day === today && !completion.skipped)
      .sort((a, b) => (a.completedAt < b.completedAt ? -1 : a.completedAt > b.completedAt ? 1 : 0))
      .map((completion) => {
        const areaId = tasks.get(completion.taskId)?.areaId ?? null;
        return {
          completion,
          areaName: areaId ? (areaNames.get(areaId) ?? null) : null,
          packageName: completion.packageId
            ? (packageNames.get(completion.packageId) ?? null)
            : null,
        };
      });
  }, [data.completions, data.tasks, data.areas, data.packages, today]);

  return (
    <div class="view">
      <header class="view__header">
        <h1>Heute</h1>
        <p class="view__sub">{formatLongDate(today)}</p>
        <button type="button" class="button button--primary" onClick={() => setQuickAdd(true)}>
          <Icon name="plus" /> Schnell erfassen
        </button>
      </header>
      {quickAdd && (
        <QuickAddDialog areas={data.areas} today={today} onClose={() => setQuickAdd(false)} />
      )}

      {data.tasks.length === 0 ? (
        <EmptyState
          title="Noch keine Aufgaben"
          action={
            <a class="button button--primary" href="#/aufgaben/neu">
              <Icon name="plus" /> Aufgabe hinzufügen
            </a>
          }
        >
          Lege deine erste Aufgabe an – zum Beispiel „Staub wischen“ im Wohnzimmer. ReDo schlägt dir
          dann passend zu deinem Zeitbudget vor, was heute dran ist.
        </EmptyState>
      ) : (
        <>
          {budgetMissing && (
            <p class="hint hint--action">
              <Icon name="info" size={18} />
              <span>
                Dein Wochenprofil hat noch kein Zeitbudget. Wiederkehrende Aufgaben stehen deshalb
                unter „Weitere fällige Aufgaben“. <a href="#/einstellungen">Zeitbudget festlegen</a>
              </span>
            </p>
          )}
          {plan && (
            <DayPlanView
              plan={plan}
              today={today}
              areas={data.areas}
              allowReorder
              doneToday={doneToday}
            />
          )}
        </>
      )}
    </div>
  );
}
