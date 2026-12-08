import { useState } from 'preact/hooks';
import { actions } from '../app/store';
import { validatePackageInput, type PackageInput } from '../domain/operations';
import type { IsoDate, Task, WorkPackage } from '../domain/types';
import { Dialog, Icon } from './components';
import { countLabel, minutesLabel } from './format';
import { ScheduleFields, recurrenceOf, scheduleFrom, type ScheduleState } from './ScheduleFields';

interface PackageFormProps {
  /** Bestehendes Paket; `null`, solange ein neues Paket noch nicht gespeichert ist. */
  workPackage: WorkPackage | null;
  /** Aktuelle Aufgaben des Pakets (live aus dem Datenstand). */
  members: readonly Task[];
  today: IsoDate;
  onClose: () => void;
  /** Nach dem Anlegen: ID des neuen Pakets – das Fenster bleibt offen. */
  onCreated: (packageId: string) => void;
  /** Öffnet das Aufgabenformular für dieses Paket. */
  onAddTask: (packageId: string) => void;
}

/**
 * Anlegen und Bearbeiten eines Arbeitspakets (Name, Fälligkeit, Wichtigkeit,
 * Wiederholung, Budgetbezug). Nach dem ersten Speichern bleibt das Fenster
 * offen: Über „Aufgabe hinzufügen“ lassen sich nacheinander alle Aufgaben anlegen.
 */
export function PackageForm({
  workPackage,
  members,
  today,
  onClose,
  onCreated,
  onAddTask,
}: PackageFormProps) {
  const [name, setName] = useState(workPackage?.name ?? '');
  const [schedule, setSchedule] = useState<ScheduleState>(() => scheduleFrom(workPackage, today));
  const [countsTowardBudget, setCountsTowardBudget] = useState(
    workPackage?.countsTowardBudget ?? true,
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  // Erst in diesem Fenster angelegt: Schließen heißt dann „Fertig“, nicht „Abbrechen“.
  const [createdHere, setCreatedHere] = useState(false);
  const isOnce = schedule.kind === 'once';
  const total = members.reduce((sum, task) => sum + task.durationMinutes, 0);

  const submit = async (event: Event) => {
    event.preventDefault();
    const input: PackageInput = {
      name,
      importance: schedule.importance,
      recurrence: recurrenceOf(schedule),
      dueDate: schedule.dueDate,
      countsTowardBudget,
    };
    const validation = validatePackageInput(input);
    if (validation.length > 0) {
      setErrors(validation);
      return;
    }
    setErrors([]);
    setSaving(true);
    if (workPackage) {
      const ok = await actions.updatePackage(workPackage.id, input);
      setSaving(false);
      if (ok) onClose();
      return;
    }
    const packageId = await actions.createPackage(input);
    setSaving(false);
    if (packageId) {
      setCreatedHere(true);
      onCreated(packageId);
    }
  };

  const title = workPackage
    ? createdHere
      ? 'Aufgaben zum Arbeitspaket hinzufügen'
      : 'Arbeitspaket bearbeiten'
    : 'Arbeitspaket anlegen';

  return (
    <Dialog
      open
      title={title}
      onClose={onClose}
      footer={
        <>
          {!createdHere && (
            <button type="button" class="button button--ghost" onClick={onClose}>
              Abbrechen
            </button>
          )}
          <button
            type="submit"
            form="package-form"
            class="button button--primary"
            disabled={saving}
          >
            {workPackage ? 'Fertig' : 'Speichern und Aufgaben hinzufügen'}
          </button>
        </>
      }
    >
      <form id="package-form" class="form" onSubmit={submit} noValidate>
        {!workPackage && (
          <p class="section__note">
            Ein Arbeitspaket fasst Aufgaben zusammen, die nur gemeinsam sinnvoll sind – zum Beispiel
            Fenster putzen, Fensterbrett abwischen und Rahmen putzen. Es wird als Ganzes eingeplant;
            die Aufgaben hakst du einzeln ab. Nach dem Speichern fügst du die Aufgaben hinzu.
          </p>
        )}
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
          <span class="field__label">Name des Arbeitspakets</span>
          <input
            type="text"
            required
            maxLength={200}
            value={name}
            placeholder="z. B. Fenster"
            onInput={(event) => setName(event.currentTarget.value)}
          />
        </label>

        {workPackage && (
          <section class="package-form__members" aria-label="Aufgaben des Arbeitspakets">
            <header class="section__header">
              <h3>Aufgaben</h3>
              <span class="section__sum">
                {countLabel(members.length, 'Aufgabe', 'Aufgaben')}
                {members.length > 0 && ` · ${minutesLabel(total)}`}
              </span>
            </header>
            {members.length === 0 ? (
              <p class="section__empty">
                Noch keine Aufgaben. Ein leeres Paket wird nicht eingeplant.
              </p>
            ) : (
              <ul class="package-form__list">
                {members.map((task) => (
                  <li key={task.id}>
                    <span class="package-form__name">{task.name}</span>
                    <span class="chip chip--time">{minutesLabel(task.durationMinutes)}</span>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              class="button button--secondary package-form__add"
              onClick={() => onAddTask(workPackage.id)}
            >
              <Icon name="plus" size={18} /> Aufgabe hinzufügen
            </button>
          </section>
        )}

        <ScheduleFields
          name="package"
          value={schedule}
          onChange={(patch) => setSchedule((current) => ({ ...current, ...patch }))}
          dueLabel={workPackage ? 'Nächste Fälligkeit' : 'Erstmals fällig am'}
          onceHint={
            countsTowardBudget
              ? 'Einmaliges Paket: wird ab Fälligkeit als Ganzes im Zeitbudget eingeplant und ist abgeschlossen, wenn alle Aufgaben erledigt sind.'
              : 'Einmaliges Paket: erscheint ab Fälligkeit zusätzlich zum Zeitbudget und ist abgeschlossen, wenn alle Aufgaben erledigt sind.'
          }
        />

        {isOnce && (
          <label class="switch">
            <input
              type="checkbox"
              role="switch"
              checked={countsTowardBudget}
              onChange={(event) => setCountsTowardBudget(event.currentTarget.checked)}
            />
            <span class="switch__track" aria-hidden="true" />
            <span class="switch__text">
              <strong>Zählt zum Tagesbudget</strong>
              <small>
                {countsTowardBudget
                  ? 'Wird ganz oder gar nicht im Zeitbudget eingeplant; passt es nicht, steht es unter „Weitere fällige Aufgaben“.'
                  : 'Erscheint immer zusätzlich, auch bei vollem Zeitbudget, und verbraucht beim Abhaken keine Zeit davon.'}
              </small>
            </span>
          </label>
        )}
      </form>
    </Dialog>
  );
}
