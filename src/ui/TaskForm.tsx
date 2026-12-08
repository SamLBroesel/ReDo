import { useState } from 'preact/hooks';
import { actions } from '../app/store';
import { validateTaskInput, type TaskInput } from '../domain/operations';
import { MAX_STACK, type Area, type IsoDate, type Task, type WorkPackage } from '../domain/types';
import { Dialog, parseWholeNumber } from './components';
import { ScheduleFields, recurrenceOf, scheduleFrom, type ScheduleState } from './ScheduleFields';

interface FormState {
  name: string;
  areaId: string;
  newAreaName: string;
  packageId: string;
  duration: string;
  schedule: ScheduleState;
  stacking: boolean;
  /** Höchstzahl als Texteingabe; leer = ohne Grenze. */
  stackMax: string;
  /** Einmalige Aufgabe zählt zum Tagesbudget (Standard: ja). */
  countsTowardBudget: boolean;
}

const NEW_AREA = '__neu__';

interface TaskFormProps {
  task: Task | null;
  areas: readonly Area[];
  /** Offene (nicht abgeschlossene) Arbeitspakete zur Auswahl. */
  packages: readonly WorkPackage[];
  today: IsoDate;
  presetAreaId: string | null;
  presetPackageId: string | null;
  onClose: () => void;
}

export function TaskForm({
  task,
  areas,
  packages,
  today,
  presetAreaId,
  presetPackageId,
  onClose,
}: TaskFormProps) {
  const [form, setForm] = useState<FormState>(() => ({
    name: task?.name ?? '',
    areaId: task ? (task.areaId ?? '') : (presetAreaId ?? ''),
    newAreaName: '',
    packageId: task ? (task.packageId ?? '') : (presetPackageId ?? ''),
    duration: task ? String(task.durationMinutes) : '15',
    schedule: scheduleFrom(task, today),
    stacking: task?.stacking ?? false,
    stackMax: task?.stackMax != null ? String(task.stackMax) : '',
    countsTowardBudget: task?.countsTowardBudget ?? true,
  }));
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const update = (patch: Partial<FormState>) => setForm((current) => ({ ...current, ...patch }));
  const inPackage = form.packageId !== '';
  const canStack = !inPackage && form.schedule.kind !== 'once';
  const isOnce = !inPackage && form.schedule.kind === 'once';

  const changePackage = (packageId: string) => {
    // Verlässt die Aufgabe ein Paket, übernimmt sie dessen Rhythmus als Vorschlag.
    const previous = packages.find((candidate) => candidate.id === form.packageId);
    update(
      packageId === '' && previous
        ? { packageId, schedule: scheduleFrom(previous, today) }
        : { packageId },
    );
  };

  const buildInput = (areaId: string | null): TaskInput => ({
    name: form.name,
    areaId,
    durationMinutes: parseWholeNumber(form.duration) ?? Number.NaN,
    importance: form.schedule.importance,
    recurrence: recurrenceOf(form.schedule),
    dueDate: form.schedule.dueDate,
    packageId: inPackage ? form.packageId : null,
    stacking: canStack && form.stacking,
    stackMax:
      canStack && form.stacking && form.stackMax.trim() !== ''
        ? (parseWholeNumber(form.stackMax) ?? Number.NaN)
        : null,
    countsTowardBudget: form.countsTowardBudget,
  });

  const submit = async (event: Event) => {
    event.preventDefault();
    const creatingArea = form.areaId === NEW_AREA;
    // Vorab prüfen, damit kein Bereich ohne Aufgabe entsteht.
    const validation = validateTaskInput(buildInput(null), areas, packages);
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
        </div>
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

        {(packages.length > 0 || inPackage) && (
          <label class="field">
            <span class="field__label">Arbeitspaket (optional)</span>
            <select
              value={form.packageId}
              onChange={(event) => changePackage(event.currentTarget.value)}
            >
              <option value="">Kein Arbeitspaket</option>
              {packages.map((workPackage) => (
                <option key={workPackage.id} value={workPackage.id}>
                  {workPackage.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {inPackage ? (
          <p class="hint">
            Fälligkeit, Wichtigkeit und Wiederholung kommen vom Arbeitspaket. Die Aufgabe wird
            gemeinsam mit den anderen Aufgaben des Pakets eingeplant und einzeln abgehakt.
          </p>
        ) : (
          <ScheduleFields
            name="task"
            value={form.schedule}
            onChange={(patch) => update({ schedule: { ...form.schedule, ...patch } })}
            dueLabel={task ? 'Nächste Fälligkeit' : 'Erstmals fällig am'}
            onceHint={
              form.countsTowardBudget
                ? 'Einmalige Aufgabe: wird ab Fälligkeit im Zeitbudget eingeplant und ist danach abgeschlossen.'
                : 'Einmalige Aufgabe: erscheint ab Fälligkeit zusätzlich zum Zeitbudget und verbraucht keine Zeit davon.'
            }
          />
        )}

        {isOnce && (
          <label class="switch">
            <input
              type="checkbox"
              role="switch"
              checked={form.countsTowardBudget}
              onChange={(event) => update({ countsTowardBudget: event.currentTarget.checked })}
            />
            <span class="switch__track" aria-hidden="true" />
            <span class="switch__text">
              <strong>Zählt zum Tagesbudget</strong>
              <small>
                {form.countsTowardBudget
                  ? 'Wird wie wiederkehrende Aufgaben im Zeitbudget eingeplant; passt sie nicht, steht sie unter „Weitere fällige Aufgaben“.'
                  : 'Erscheint immer zusätzlich, auch bei vollem Zeitbudget, und verbraucht beim Abhaken keine Zeit davon.'}
              </small>
            </span>
          </label>
        )}

        {canStack && (
          <>
            <label class="switch">
              <input
                type="checkbox"
                role="switch"
                checked={form.stacking}
                onChange={(event) => update({ stacking: event.currentTarget.checked })}
              />
              <span class="switch__track" aria-hidden="true" />
              <span class="switch__text">
                <strong>Verpasste Wiederholungen stapeln</strong>
                <small>
                  Nicht Erledigtes verfällt nicht: Jeder verpasste Termin kommt als weiterer
                  Durchgang hinzu (z. B. Wäsche waschen).
                </small>
              </span>
            </label>
            {form.stacking && (
              <label class="field">
                <span class="field__label">Höchstens gleichzeitig offen (optional)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={2}
                  max={MAX_STACK}
                  step={1}
                  value={form.stackMax}
                  placeholder="ohne Grenze"
                  onInput={(event) => update({ stackMax: event.currentTarget.value })}
                />
              </label>
            )}
          </>
        )}
      </form>
    </Dialog>
  );
}
