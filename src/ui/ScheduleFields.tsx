import { weekdayName } from '../domain/dates';
import {
  IMPORTANCES,
  WEEKDAYS,
  type Importance,
  type IntervalUnit,
  type IsoDate,
  type Recurrence,
  type Weekday,
} from '../domain/types';
import { parseWholeNumber } from './components';
import { IMPORTANCE_LABEL } from './format';

/**
 * Gemeinsame Formularfelder für Fälligkeit, Wichtigkeit und Wiederholung –
 * genutzt von eigenständigen Aufgaben und Arbeitspaketen.
 */

export interface ScheduleState {
  importance: Importance;
  kind: Recurrence['kind'];
  every: string;
  unit: IntervalUnit;
  days: Weekday[];
  dueDate: IsoDate;
}

export function scheduleFrom(
  source: { importance: Importance; recurrence: Recurrence; dueDate: IsoDate } | null,
  today: IsoDate,
): ScheduleState {
  const recurrence = source?.recurrence ?? { kind: 'interval', every: 1, unit: 'week' };
  return {
    importance: source?.importance ?? 'normal',
    kind: recurrence.kind,
    every: recurrence.kind === 'interval' ? String(recurrence.every) : '1',
    unit: recurrence.kind === 'interval' ? recurrence.unit : 'week',
    days: recurrence.kind === 'weekdays' ? [...recurrence.days] : [],
    dueDate: source?.dueDate ?? today,
  };
}

export function recurrenceOf(schedule: ScheduleState): Recurrence {
  switch (schedule.kind) {
    case 'once':
      return { kind: 'once' };
    case 'interval':
      return {
        kind: 'interval',
        every: parseWholeNumber(schedule.every) ?? Number.NaN,
        unit: schedule.unit,
      };
    case 'weekdays':
      return { kind: 'weekdays', days: schedule.days };
  }
}

interface ScheduleFieldsProps {
  value: ScheduleState;
  onChange: (patch: Partial<ScheduleState>) => void;
  dueLabel: string;
  /** Hinweis bei „Keine“ Wiederholung. */
  onceHint: string;
  /** Eindeutiger Präfix für Radio-Gruppen. */
  name: string;
}

export function ScheduleFields({ value, onChange, dueLabel, onceHint, name }: ScheduleFieldsProps) {
  const toggleDay = (day: Weekday) =>
    onChange({
      days: value.days.includes(day) ? value.days.filter((d) => d !== day) : [...value.days, day],
    });

  return (
    <>
      <label class="field">
        <span class="field__label">{dueLabel}</span>
        <input
          type="date"
          value={value.dueDate}
          onInput={(event) => onChange({ dueDate: event.currentTarget.value })}
        />
      </label>

      <fieldset class="field">
        <legend class="field__label">Wichtigkeit</legend>
        <div class="segmented">
          {IMPORTANCES.map((importance) => (
            <label key={importance} class="segmented__option">
              <input
                type="radio"
                name={`${name}-importance`}
                value={importance}
                checked={value.importance === importance}
                onChange={() => onChange({ importance })}
              />
              <span>{IMPORTANCE_LABEL[importance]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset class="field">
        <legend class="field__label">Wiederholung</legend>
        <div class="segmented">
          {(
            [
              ['once', 'Keine'],
              ['interval', 'Intervall'],
              ['weekdays', 'Wochentage'],
            ] as const
          ).map(([kind, label]) => (
            <label key={kind} class="segmented__option">
              <input
                type="radio"
                name={`${name}-kind`}
                value={kind}
                checked={value.kind === kind}
                onChange={() => onChange({ kind })}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        {value.kind === 'once' && <p class="field__hint">{onceHint}</p>}
        {value.kind === 'interval' && (
          <div class="interval">
            <span>alle</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              aria-label="Anzahl"
              value={value.every}
              onInput={(event) => onChange({ every: event.currentTarget.value })}
            />
            <select
              aria-label="Einheit"
              value={value.unit}
              onChange={(event) => onChange({ unit: event.currentTarget.value as IntervalUnit })}
            >
              <option value="day">Tage</option>
              <option value="week">Wochen</option>
              <option value="month">Monate</option>
            </select>
            <span>ab Erledigung</span>
          </div>
        )}
        {value.kind === 'weekdays' && (
          <div class="weekdays" role="group" aria-label="Wochentage">
            {WEEKDAYS.map((day) => (
              <label key={day} class="weekday">
                <input
                  type="checkbox"
                  checked={value.days.includes(day)}
                  onChange={() => toggleDay(day)}
                />
                <span title={weekdayName(day)}>{weekdayName(day).slice(0, 2)}</span>
              </label>
            ))}
          </div>
        )}
      </fieldset>
    </>
  );
}
