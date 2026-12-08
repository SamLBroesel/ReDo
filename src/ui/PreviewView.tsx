import { useEffect, useState } from 'preact/hooks';
import { usePreview } from '../app/hooks';
import { actions, type AppState } from '../app/store';
import {
  daysBetween,
  formatLongDate,
  formatShortDate,
  weekdayOf,
  weekdayShort,
} from '../domain/dates';
import type { IsoDate } from '../domain/types';
import { itemTaskCount } from '../domain/planner';
import { DayPlanView } from './DayPlanView';
import { minutesLabel } from './format';

export function PreviewView({ state }: { state: AppState }) {
  const { data, today } = state;
  const assumeCompletion = data.settings.assumeCompletion;
  const preview = usePreview(state, assumeCompletion);
  const [selected, setSelected] = useState<IsoDate>(today);

  // Nach Tageswechsel einen nicht mehr sichtbaren Tag auf heute zurücksetzen.
  useEffect(() => {
    if (!preview.some((plan) => plan.day === selected)) setSelected(today);
  }, [preview, selected, today]);

  const plan = preview.find((candidate) => candidate.day === selected) ?? preview[0];

  return (
    <div class="view">
      <header class="view__header">
        <h1>Vorschau</h1>
        <p class="view__sub">14 Tage ab heute</p>
      </header>

      <label class="switch">
        <input
          type="checkbox"
          role="switch"
          checked={assumeCompletion}
          onChange={(event) => actions.setAssumeCompletion(event.currentTarget.checked)}
        />
        <span class="switch__track" aria-hidden="true" />
        <span class="switch__text">
          <strong>Erledigung für die Vorschau annehmen</strong>
          <small>
            {assumeCompletion
              ? 'Spätere Tage gehen davon aus, dass frühere Tagespläne erledigt werden.'
              : 'Jeder Tag zeigt den tatsächlichen Stand – offene Aufgaben können mehrfach erscheinen.'}
          </small>
        </span>
      </label>

      <nav class="day-strip" aria-label="Tag auswählen">
        {preview.map((dayPlan) => {
          const diff = daysBetween(today, dayPlan.day);
          const count = [...dayPlan.budgeted, ...dayPlan.oneTime].reduce(
            (sum, item) => sum + itemTaskCount(item),
            0,
          );
          const isSelected = dayPlan.day === selected;
          return (
            <button
              key={dayPlan.day}
              type="button"
              class="day-chip"
              aria-pressed={isSelected}
              aria-label={`${formatLongDate(dayPlan.day)}, ${count} Aufgaben`}
              onClick={() => setSelected(dayPlan.day)}
            >
              <span class="day-chip__weekday">
                {diff === 0
                  ? 'Heute'
                  : diff === 1
                    ? 'Morgen'
                    : weekdayShort(weekdayOf(dayPlan.day))}
              </span>
              <span class="day-chip__date">{formatShortDate(dayPlan.day).split(', ')[1]}</span>
              <span class="day-chip__count">{count}</span>
            </button>
          );
        })}
      </nav>

      {plan && (
        <>
          <h2 class="preview-day-title">
            {formatLongDate(plan.day)}
            <span> · {minutesLabel(plan.budgetedMinutes)} eingeplant</span>
          </h2>
          <DayPlanView plan={plan} today={today} areas={data.areas} />
        </>
      )}
    </div>
  );
}
