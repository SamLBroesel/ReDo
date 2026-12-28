import { useEffect, useRef, useState } from 'preact/hooks';
import { actions, showNotice, type AppState } from '../app/store';
import { weeklyDemand } from '../domain/statistics';
import { formatLongDate, weekdayName } from '../domain/dates';
import { WEEKDAYS, type AppData } from '../domain/types';
import { parseBackup, type BackupSummary } from '../storage/backup';
import { ConfirmDialog, Icon, MinutesInput, parseWholeNumber } from './components';
import { countLabel, minutesLabel } from './format';
import { SyncSection } from './SyncSection';
import { downloadBackup } from './download';

function WeeklyBudget({ weekly, data }: { weekly: number[]; data: AppData }) {
  const [values, setValues] = useState(() => weekly.map(String));
  useEffect(() => setValues(weekly.map(String)), [weekly]);
  const parsed = values.map(parseWholeNumber);
  const valid = parsed.every((value) => value !== null && value <= 1440);
  const demand = weeklyDemand(data.tasks, data.packages, {
    weekly: valid ? (parsed as number[]) : weekly,
    exceptions: {},
  });
  const changed = parsed.some((value, index) => value !== weekly[index]);

  const save = async (event: Event) => {
    event.preventDefault();
    if (!valid) return;
    if (await actions.setWeeklyBudget(parsed as number[]))
      showNotice('info', 'Wochenprofil gespeichert.');
  };

  return (
    <form class="card" onSubmit={save}>
      <h2>Wochenprofil</h2>
      <p class="section__note">
        Zeit für wiederkehrende Aufgaben je Wochentag, in Minuten. Gilt jede Woche.
      </p>
      <div class="weekly-grid">
        {WEEKDAYS.map((day, index) => (
          <label key={day} class="field">
            <span class="field__label">{weekdayName(day)}</span>
            <MinutesInput
              value={values[index] ?? ''}
              max={1440}
              onValue={(value) =>
                setValues((current) => current.map((v, i) => (i === index ? value : v)))
              }
            />
          </label>
        ))}
      </div>
      <section class="stat-summary" aria-label="Reicht das Wochenbudget?">
        <div>
          <span class="stat-summary__value">{minutesLabel(demand.budgetPerWeek)}</span>
          <span class="stat-summary__label">Wochenbudget (Summe)</span>
        </div>
        <div>
          <span class="stat-summary__value">{minutesLabel(Math.round(demand.minutesPerWeek))}</span>
          <span class="stat-summary__label">nötig pro Woche (theoretisch)</span>
        </div>
      </section>
      <p class="section__note" role="status">
        {demand.units === 0 ? (
          'Keine wiederkehrenden Aufgaben angelegt.'
        ) : demand.enough ? (
          <>
            <Icon name="check" size={16} /> Das Wochenbudget reicht:{' '}
            {minutesLabel(Math.round(demand.surplus))} Puffer pro Woche.
          </>
        ) : (
          `Das Wochenbudget reicht nicht: Es fehlen ${minutesLabel(Math.round(-demand.surplus))} pro Woche.`
        )}{' '}
        Nötig = Dauer × Anteil je Woche, z. B. alle 2 Wochen ½, alle 6 Monate ca. 1/26. Einmalige
        Aufgaben zählen nicht.
      </p>
      {!valid && (
        <p class="form__inline-error" role="alert">
          Bitte ganze Minuten zwischen 0 und 1440 eingeben.
        </p>
      )}
      <button type="submit" class="button button--primary" disabled={!valid || !changed}>
        Wochenprofil speichern
      </button>
    </form>
  );
}

function BudgetExceptions({
  exceptions,
  today,
}: {
  exceptions: Record<string, number>;
  today: string;
}) {
  const [day, setDay] = useState(today);
  const [minutes, setMinutes] = useState('');
  const parsedMinutes = parseWholeNumber(minutes);
  const entries = Object.entries(exceptions).sort(([a], [b]) => (a < b ? -1 : 1));
  const upcoming = entries.filter(([date]) => date >= today);
  const past = entries.filter(([date]) => date < today);

  const add = async (event: Event) => {
    event.preventDefault();
    if (parsedMinutes === null) return;
    if (await actions.setBudgetException(day, parsedMinutes)) setMinutes('');
  };

  return (
    <section class="card">
      <h2>Abweichende Tage</h2>
      <p class="section__note">
        Für einzelne Kalendertage ein anderes Budget festlegen. Die Ausnahme hat Vorrang vor dem
        Wochenprofil.
      </p>
      <form class="inline-form" onSubmit={add}>
        <label class="field">
          <span class="field__label">Datum</span>
          <input type="date" value={day} onInput={(event) => setDay(event.currentTarget.value)} />
        </label>
        <label class="field">
          <span class="field__label">Minuten</span>
          <MinutesInput value={minutes} max={1440} onValue={setMinutes} />
        </label>
        <button
          type="submit"
          class="button button--primary"
          disabled={parsedMinutes === null || parsedMinutes > 1440 || !day}
        >
          Festlegen
        </button>
      </form>
      {upcoming.length === 0 ? (
        <p class="section__empty">Keine abweichenden Tage geplant.</p>
      ) : (
        <ul class="exception-list">
          {upcoming.map(([date, value]) => (
            <li key={date}>
              <span>{formatLongDate(date)}</span>
              <strong>{minutesLabel(value)}</strong>
              <button
                type="button"
                class="icon-button"
                aria-label={`Ausnahme am ${formatLongDate(date)} entfernen`}
                onClick={() => actions.removeBudgetException(date)}
              >
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {past.length > 0 && (
        <p class="section__note">{past.length} vergangene Ausnahme(n) bleiben gespeichert.</p>
      )}
    </section>
  );
}

function Backup({ state }: { state: AppState }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{
    data: AppData;
    summary: BackupSummary;
    fileName: string;
  } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  const exportData = () => downloadBackup(state.data, state.today);

  const chooseFile = async (event: Event) => {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setErrors([]);
    if (file.size > 20 * 1024 * 1024) {
      setErrors(['Die Datei ist zu groß für eine ReDo-Sicherung.']);
      return;
    }
    const result = parseBackup(await file.text());
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setPending({ data: result.data, summary: result.summary, fileName: file.name });
  };

  const confirmImport = async () => {
    if (!pending) return;
    const ok = await actions.replaceAllData(pending.data);
    setPending(null);
    if (ok) showNotice('info', 'Sicherung wiederhergestellt.');
  };

  return (
    <section class="card">
      <h2>Datensicherung</h2>
      <p class="section__note">
        Deine Daten liegen auf diesem Gerät (und, falls verbunden, in deiner Dropbox). Eine
        Sicherungsdatei enthält Aufgaben, Bereiche, Verlauf, Budgets und Einstellungen und
        funktioniert auch offline.
      </p>
      <div class="button-row">
        <button type="button" class="button button--primary" onClick={exportData}>
          Sicherung exportieren
        </button>
        <button
          type="button"
          class="button button--secondary"
          onClick={() => fileInput.current?.click()}
        >
          Sicherung importieren …
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          class="visually-hidden"
          tabIndex={-1}
          aria-label="Sicherungsdatei auswählen"
          onChange={chooseFile}
        />
      </div>
      {errors.length > 0 && (
        <div class="form__errors" role="alert">
          <p>
            <strong>Die Datei wurde nicht importiert.</strong> Deine Daten sind unverändert.
          </p>
          <ul>
            {errors.slice(0, 8).map((error) => (
              <li key={error}>{error}</li>
            ))}
            {errors.length > 8 && <li>… und {errors.length - 8} weitere Fehler</li>}
          </ul>
        </div>
      )}
      <ConfirmDialog
        open={pending !== null}
        title="Daten ersetzen?"
        confirmLabel="Ersetzen"
        danger
        onCancel={() => setPending(null)}
        onConfirm={confirmImport}
        message={
          pending && (
            <>
              <p>
                Die Datei <strong>{pending.fileName}</strong> ist gültig
                {pending.summary.exportedAt &&
                  ` (gesichert am ${new Date(pending.summary.exportedAt).toLocaleString('de-DE')})`}
                :
              </p>
              <ul>
                <li>
                  {countLabel(pending.summary.tasks, 'Aufgabe', 'Aufgaben')} (
                  {pending.summary.openTasks} offen)
                </li>
                <li>{countLabel(pending.summary.packages, 'Arbeitspaket', 'Arbeitspakete')}</li>
                <li>{countLabel(pending.summary.areas, 'Bereich', 'Bereiche')}</li>
                <li>
                  {countLabel(pending.summary.completions, 'Erledigung', 'Erledigungen')} im Verlauf
                </li>
                <li>
                  {countLabel(
                    pending.summary.budgetExceptions,
                    'abweichender Tag',
                    'abweichende Tage',
                  )}
                </li>
              </ul>
              <p>
                <strong>Alle aktuellen Daten auf diesem Gerät werden vollständig ersetzt</strong>,
                nicht zusammengeführt. Ist die Dropbox verbunden, wird der neue Stand anschließend
                abgeglichen.
              </p>
              <button
                type="button"
                class="button button--secondary button--small"
                onClick={exportData}
              >
                Vorher aktuellen Stand exportieren
              </button>
            </>
          )
        }
      />
    </section>
  );
}

export function SettingsView({ state }: { state: AppState }) {
  const { data, today } = state;
  return (
    <div class="view">
      <header class="view__header">
        <h1>Einstellungen</h1>
        <p class="view__sub">Zeitbudget, Vorschau, Abgleich und Datensicherung</p>
      </header>
      <WeeklyBudget weekly={data.budget.weekly} data={data} />
      <BudgetExceptions exceptions={data.budget.exceptions} today={today} />
      <section class="card">
        <h2>Vorschau</h2>
        <label class="switch">
          <input
            type="checkbox"
            role="switch"
            checked={data.settings.assumeCompletion}
            onChange={(event) => actions.setAssumeCompletion(event.currentTarget.checked)}
          />
          <span class="switch__track" aria-hidden="true" />
          <span class="switch__text">
            <strong>Erledigung für die Vorschau annehmen</strong>
            <small>Ändert keine echten Daten.</small>
          </span>
        </label>
      </section>
      <SyncSection state={state} />
      <Backup state={state} />
      <section class="card card--quiet">
        <h2>Über ReDo</h2>
        <p class="section__note">
          Version {__APP_VERSION__}. Funktioniert nach dem ersten Laden auch offline. Ohne
          Dropbox-Verbindung bleiben alle Daten auf diesem Gerät.
        </p>
      </section>
    </div>
  );
}
