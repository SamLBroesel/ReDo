import { useState } from 'preact/hooks';
import { actions } from '../app/store';
import { validatePackageInput, type PackageInput } from '../domain/operations';
import type { IsoDate, WorkPackage } from '../domain/types';
import { Dialog } from './components';
import { ScheduleFields, recurrenceOf, scheduleFrom, type ScheduleState } from './ScheduleFields';

interface PackageFormProps {
  workPackage: WorkPackage | null;
  today: IsoDate;
  onClose: () => void;
  /** Nach dem Anlegen: ID des neuen Pakets. */
  onCreated?: (packageId: string) => void;
}

/** Anlegen und Bearbeiten eines Arbeitspakets (Name, Fälligkeit, Wichtigkeit, Wiederholung). */
export function PackageForm({ workPackage, today, onClose, onCreated }: PackageFormProps) {
  const [name, setName] = useState(workPackage?.name ?? '');
  const [schedule, setSchedule] = useState<ScheduleState>(() => scheduleFrom(workPackage, today));
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const submit = async (event: Event) => {
    event.preventDefault();
    const input: PackageInput = {
      name,
      importance: schedule.importance,
      recurrence: recurrenceOf(schedule),
      dueDate: schedule.dueDate,
    };
    const validation = validatePackageInput(input);
    if (validation.length > 0) {
      setErrors(validation);
      return;
    }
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
      onClose();
      onCreated?.(packageId);
    }
  };

  return (
    <Dialog
      open
      title={workPackage ? 'Arbeitspaket bearbeiten' : 'Arbeitspaket anlegen'}
      onClose={onClose}
      footer={
        <>
          <button type="button" class="button button--ghost" onClick={onClose}>
            Abbrechen
          </button>
          <button
            type="submit"
            form="package-form"
            class="button button--primary"
            disabled={saving}
          >
            Speichern
          </button>
        </>
      }
    >
      <form id="package-form" class="form" onSubmit={submit} noValidate>
        <p class="section__note">
          Ein Arbeitspaket fasst Aufgaben zusammen, die nur gemeinsam sinnvoll sind – zum Beispiel
          Fenster putzen, Fensterbrett abwischen und Rahmen putzen. Es wird als Ganzes eingeplant;
          die Aufgaben hakst du einzeln ab. Sind alle erledigt, beginnt die nächste Runde.
        </p>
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
        <ScheduleFields
          name="package"
          value={schedule}
          onChange={(patch) => setSchedule((current) => ({ ...current, ...patch }))}
          dueLabel={workPackage ? 'Nächste Fälligkeit' : 'Erstmals fällig am'}
          onceHint="Einmaliges Paket: erscheint ab Fälligkeit zusätzlich zum Zeitbudget und ist abgeschlossen, wenn alle Aufgaben erledigt sind."
        />
      </form>
    </Dialog>
  );
}
