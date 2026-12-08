import { usePreview } from '../app/hooks';
import type { AppState } from '../app/store';
import { formatLongDate } from '../domain/dates';
import { EmptyState, Icon } from './components';
import { DayPlanView } from './DayPlanView';

export function TodayView({ state }: { state: AppState }) {
  // Der heutige Plan ist in beiden Vorschaumodi identisch.
  const [plan] = usePreview(state, state.data.settings.assumeCompletion);
  const { data, today } = state;
  const budgetMissing = data.budget.weekly.every((minutes) => minutes === 0);

  return (
    <div class="view">
      <header class="view__header">
        <h1>Heute</h1>
        <p class="view__sub">{formatLongDate(today)}</p>
      </header>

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
          {plan && <DayPlanView plan={plan} today={today} areas={data.areas} allowReorder />}
        </>
      )}
    </div>
  );
}
