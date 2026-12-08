import { useState } from 'preact/hooks';
import { actions } from '../app/store';
import { weekdayName } from '../domain/dates';
import { validateTaskInput, type TaskInput } from '../domain/operations';
import {
  IMPORTANCES,
  WEEKDAYS,
  type Area,
  type Importance,
  type IntervalUnit,
  type IsoDate,
  type Task,
  type Weekday,
} from '../domain/types';
import { Dialog, parseWholeNumber } from './components';
import { IMPORTANCE_LABEL } from './format';

type RecurrenceKind = 'once' | 'interval' | 'weekdays';

interface FormState {
  name: string;
  areaId: string;
  newAreaName: string;
  duration: string;
  importance: Importance;
  kind: RecurrenceKind;
  every: string;
  unit: IntervalUnit;
  days: Weekday[];
  dueDate: IsoDate;
}

const NEW_AREA = '__neu__';

function initialState(task: Task | null, today: IsoDate, presetAreaId: string | null): FormState {
  const recurrence = task?.recurrence ?? { kind: 'interval', every: 1, unit: 'week' };
  return {
    name: task?.name ?? '',
    areaId: task ? (task.areaId ?? '') : (presetAreaId ?? ''),
    newAreaName: '',
    duration: task ? String(task.durationMinutes) : '15',
    importance: task?.importance ?? 'normal',
    kind: recurrence.kind,
    every: recurrence.kind === 'interval' ? String(recurrence.every) : '1',
    unit: recurrence.kind === 'interval' ? recurrence.unit : 'week',
    days: recurrence.kind === 'weekdays' ? [...recurrence.days] : [],
    dueDate: task?.dueDate ?? today,
  };
}

interface TaskFormProps {
  task: Task | null;
  areas: readonly Area[];
  today: IsoDate;
  presetAreaId: string | null;
  onClose: () => void;
}

export function TaskForm({ task, areas, today, presetAreaId, onClose }: TaskFormProps) {
  const [form, setForm] = useState<FormState>(() => initialState(task, today, presetAreaId));
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const update = (patch: Partial<FormState>) => setForm((current) => ({ ...current, ...patch }));

  const toggleDay = (day: Weekday) =>
    update({
      days: form.days.includes(day) ? form.days.filter((d) => d !== day) : [...form.days, day],
    });

  const buildInput = (areaId: string | null): TaskInput => ({
    name: form.name,
    areaId,
    durationMinutes: parseWholeNumber(form.duration) ?? Number.NaN,
    importance: form.importance,
    recurrence:
      form.kind === 'once'
        ? { kind: 'once' }
        : form.kind === 'interval'
          ? { kind: 'interval', every: parseWholeNumber(form.every) ?? Number.NaN, unit: form.unit }
          : { kind: 'weekdays', days: form.days },
    dueDate: form.dueDate,
  });

  const submit = async (event: Event) => {
    event.preventDefault();
    const creatingArea = form.areaId === NEW_AREA;
    // Vorab prüfen, damit kein Bereich ohne Aufgabe entsteht.
    const validation = validateTaskInput(buildInput(null), areas);
    if (creatingArea && form.newAreaName.trim() === '') {
      validation.push('Bitte einen Namen für den neuen Bereich eingeben.');
    }
    if (validation.length > 0) {
      setErrors(validation);
      return;
    }
    setSaving(true);
    let areaId: string | null = form.areaId === '' ? null : form.areaId;
    if (creatingArea) {
      areaId = await actions.createArea(form.newAreaName);
      if (!areaId) {
        setSaving(false);
        return;
      }
      update({ areaId });
    }
    const input = buildInput(areaId);
    const ok = task ? await actions.updateTask(task.id, input) : await actions.createTask(input);
    setSaving(false);
    if (ok) onClose();
  };

  const title = task ? 'Aufgabe bearbeiten' : 'Aufgabe hinzufügen';
  return (
    <Dialog
      open
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" class="button button--ghost" onClick={onClose}>
            Abbrechen
          </button>
          <button type="submit" form="task-form" class="button button--primary" disabled={saving}>
            Speichern
          </button>
        </>
      }
    >
      <form id="task-form" class="form" onSubmit={submit} noValidate>
        {errors.length > 0 && (
          <div class="form__errors" role="alert">
            <ul>
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        )}

        <label class="field">
          <span class="field__label">Name</span>
          <input
            type="text"
            required
            maxLength={200}
            value={form.name}
            placeholder="z. B. Staub wischen"
            onInput={(event) => update({ name: event.currentTarget.value })}
          />
        </label>

        <label class="field">
          <span class="field__label">Bereich (optional)</span>
          <select
            value={form.areaId}
            onChange={(event) => update({ areaId: event.currentTarget.value })}
          >
            <option value="">Ohne Bereich</option>
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
            <option value={NEW_AREA}>+ Neuer Bereich …</option>
          </select>
        </label>
        {form.areaId === NEW_AREA && (
          <label class="field">
            <span class="field__label">Name des neuen Bereichs</span>
            <input
              type="text"
              maxLength={100}
              value={form.newAreaName}
              placeholder="z. B. Bad"
              onInput={(event) => update({ newAreaName: event.currentTarget.value })}
            />
          </label>
        )}

        <div class="field-row">
          <label class="field">
            <span class="field__label">Geschätzte Dauer (Minuten)</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={form.duration}
              onInput={(event) => update({ duration: event.currentTarget.value })}
            />
          </label>
          <label class="field">
            <span class="field__label">{task ? 'Nächste Fälligkeit' : 'Erstmals fällig am'}</span>
            <input
              type="date"
              value={form.dueDate}
              onInput={(event) => update({ dueDate: event.currentTarget.value })}
            />
          </label>
        </div>

        <fieldset class="field">
          <legend class="field__label">Wichtigkeit</legend>
          <div class="segmented">
            {IMPORTANCES.map((importance) => (
              <label key={importance} class="segmented__option">
                <input
                  type="radio"
                  name="importance"
                  value={importance}
                  checked={form.importance === importance}
                  onChange={() => update({ importance })}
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
                  name="kind"
                  value={kind}
                  checked={form.kind === kind}
                  onChange={() => update({ kind })}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          {form.kind === 'once' && (
            <p class="field__hint">
              Einmalige Aufgabe: erscheint ab Fälligkeit zusätzlich zum Zeitbudget.
            </p>
          )}
          {form.kind === 'interval' && (
            <div class="interval">
              <span>alle</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                aria-label="Anzahl"
                value={form.every}
                onInput={(event) => update({ every: event.currentTarget.value })}
              />
              <select
                aria-label="Einheit"
                value={form.unit}
                onChange={(event) => update({ unit: event.currentTarget.value as IntervalUnit })}
              >
                <option value="day">Tage</option>
                <option value="week">Wochen</option>
                <option value="month">Monate</option>
              </select>
              <span>ab Erledigung</span>
            </div>
          )}
          {form.kind === 'weekdays' && (
            <div class="weekdays" role="group" aria-label="Wochentage">
              {WEEKDAYS.map((day) => (
                <label key={day} class="weekday">
                  <input
                    type="checkbox"
                    checked={form.days.includes(day)}
                    onChange={() => toggleDay(day)}
                  />
                  <span title={weekdayName(day)}>{weekdayName(day).slice(0, 2)}</span>
                </label>
              ))}
            </div>
          )}
        </fieldset>
      </form>
    </Dialog>
  );
}
