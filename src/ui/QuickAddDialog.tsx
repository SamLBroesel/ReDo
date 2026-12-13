import { useState } from 'preact/hooks';
import { actions } from '../app/store';
import { validateTaskInput, type TaskInput } from '../domain/operations';
import { IMPORTANCES, type Area, type Importance, type IsoDate } from '../domain/types';
import { Dialog, Icon, parseWholeNumber } from './components';
import { IMPORTANCE_LABEL } from './format';

interface QuickAddDialogProps {
  areas: readonly Area[];
  today: IsoDate;
  onClose: () => void;
}

/**
 * Schnellerfassung einer einmaligen Aufgabe: Name und Dauer sofort sichtbar,
 * alles Weitere erst nach Klick auf „Weitere Optionen“. Standard-Wichtigkeit: wichtig.
 */
export function QuickAddDialog({ areas, today, onClose }: QuickAddDialogProps) {
  const [name, setName] = useState('');
  const [duration, setDuration] = useState('15');
  const [areaId, setAreaId] = useState('');
  const [importance, setImportance] = useState<Importance>('important');
  const [dueDate, setDueDate] = useState<IsoDate>(today);
  const [countsTowardBudget, setCountsTowardBudget] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const submit = async (event: Event) => {
    event.preventDefault();
    const input: TaskInput = {
      name,
      areaId: areaId === '' ? null : areaId,
      durationMinutes: parseWholeNumber(duration) ?? Number.NaN,
      importance,
      recurrence: { kind: 'once' },
      dueDate,
      packageId: null,
      stacking: false,
      stackMax: null,
      countsTowardBudget,
    };
    const validation = validateTaskInput(input, areas, []);
    if (validation.length > 0) {
      setErrors(validation);
      return;
    }
    setSaving(true);
    const ok = await actions.createTask(input);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Dialog
      open
      title="Schnell erfassen"
      onClose={onClose}
      footer={
        <>
          <button type="button" class="button button--ghost" onClick={onClose}>
            Abbrechen
          </button>
          <button
            type="submit"
            form="quick-add-form"
            class="button button--primary"
            disabled={saving}
          >
            Hinzufügen
          </button>
        </>
      }
    >
      <form id="quick-add-form" class="form" onSubmit={submit} noValidate>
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
            autofocus
            maxLength={200}
            value={name}
            placeholder="z. B. Paket abholen"
            onInput={(event) => setName(event.currentTarget.value)}
          />
        </label>

        <label class="field">
          <span class="field__label">Geschätzte Dauer (Minuten)</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={duration}
            onInput={(event) => setDuration(event.currentTarget.value)}
          />
        </label>

        <details class="further">
          <summary class="further__summary">
            <Icon name="chevron" size={18} /> Weitere Optionen
          </summary>
          <div class="form">
            <fieldset class="field">
              <legend class="field__label">Wichtigkeit</legend>
              <div class="segmented">
                {IMPORTANCES.map((value) => (
                  <label key={value} class="segmented__option">
                    <input
                      type="radio"
                      name="quick-importance"
                      value={value}
                      checked={importance === value}
                      onChange={() => setImportance(value)}
                    />
                    <span>{IMPORTANCE_LABEL[value]}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <label class="field">
              <span class="field__label">Fällig am</span>
              <input
                type="date"
                value={dueDate}
                onInput={(event) => setDueDate(event.currentTarget.value)}
              />
            </label>

            <label class="field">
              <span class="field__label">Bereich (optional)</span>
              <select value={areaId} onChange={(event) => setAreaId(event.currentTarget.value)}>
                <option value="">Ohne Bereich</option>
                {areas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.name}
                  </option>
                ))}
              </select>
            </label>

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
              </span>
            </label>
          </div>
        </details>
      </form>
    </Dialog>
  );
}
