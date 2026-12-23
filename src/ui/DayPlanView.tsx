import { useMemo, useState } from 'preact/hooks';
import { actions } from '../app/store';
import { unitId, type DayPlan, type PlannedItem } from '../domain/planner';
import type { Area, Completion, Importance, IsoDate, Task } from '../domain/types';
import { Icon, RedoCheckMark } from './components';
import {
  IMPORTANCE_LABEL,
  countLabel,
  dueLabel,
  durationText,
  minutesLabel,
  recurrenceLabel,
} from './format';

interface Reorder {
  label: string;
  onUp?: () => void;
  onDown?: () => void;
}

function ReorderButtons({ reorder }: { reorder: Reorder }) {
  return (
    <div class="reorder">
      <button
        type="button"
        class="icon-button"
        aria-label={`„${reorder.label}“ nach oben`}
        disabled={!reorder.onUp}
        onClick={reorder.onUp}
      >
        <Icon name="up" />
      </button>
      <button
        type="button"
        class="icon-button"
        aria-label={`„${reorder.label}“ nach unten`}
        disabled={!reorder.onDown}
        onClick={reorder.onDown}
      >
        <Icon name="down" />
      </button>
    </div>
  );
}

function CheckButton({ task, isToday }: { task: Task; isToday: boolean }) {
  const [busy, setBusy] = useState(false);
  const label = isToday ? `„${task.name}“ erledigen` : `„${task.name}“ schon heute erledigen`;
  return (
    <button
      type="button"
      class="check"
      aria-label={label}
      title={label}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await actions.completeTask(task.id);
        setBusy(false);
      }}
    >
      <RedoCheckMark size={48} />
    </button>
  );
}

/** Wegklicken: Termin ist nicht nötig – keine Erledigung, kein Budget, keine Statistik. */
function SkipButton({ task }: { task: Task }) {
  const [busy, setBusy] = useState(false);
  const label = `„${task.name}“ wegklicken (nicht nötig)`;
  return (
    <button
      type="button"
      class="icon-button"
      aria-label={label}
      title={label}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await actions.skipTask(task.id);
        setBusy(false);
      }}
    >
      <Icon name="close" />
    </button>
  );
}

/** Vorziehen bzw. Zurücklegen einer Einheit für heute. */
function PullButton({ item, label }: { item: PlannedItem; label: string }) {
  const [busy, setBusy] = useState(false);
  const pulled = item.pulled === true;
  const text = pulled ? `„${label}“ nicht mehr vorziehen` : `„${label}“ heute vorziehen`;
  return (
    <button
      type="button"
      class={`icon-button${pulled ? '' : ' icon-button--pull'}`}
      aria-label={text}
      title={text}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await (pulled ? actions.releasePull(unitId(item)) : actions.pullForward(unitId(item)));
        setBusy(false);
      }}
    >
      <Icon name={pulled ? 'down' : 'up'} />
    </button>
  );
}

function PulledChip({ item }: { item: PlannedItem }) {
  if (!item.pulled) return null;
  return <span class="chip chip--pulled">vorgezogen</span>;
}

function ImportanceChip({ importance }: { importance: Importance }) {
  if (importance === 'normal') return null;
  return <span class={`chip chip--${importance}`}>{IMPORTANCE_LABEL[importance]}</span>;
}

function OverdueChip({ item, day }: { item: PlannedItem; day: IsoDate }) {
  if (!item.overdue) return null;
  return (
    <span class="chip chip--overdue">
      <Icon name="warn" size={14} /> {dueLabel(item.dueDate, day)}
    </span>
  );
}

interface ItemProps {
  item: PlannedItem;
  day: IsoDate;
  isToday: boolean;
  areaName: (task: Task) => string | null;
  reorder?: Reorder;
  /** Vorziehen bzw. Zurücklegen anbieten (nur Heute). */
  pullable?: boolean;
}

function TaskItem({ item, day, isToday, areaName, reorder, pullable }: ItemProps) {
  if (item.kind !== 'task') return null;
  const { task } = item;
  const area = areaName(task);
  return (
    <li class={`task${item.overdue ? ' task--overdue' : ''}`}>
      <CheckButton task={task} isToday={isToday} />
      <div class="task__body">
        <span class="task__name">{task.name}</span>
        <span class="task__meta">
          <span class="chip chip--time">{minutesLabel(task.durationMinutes)}</span>
          {area && <span class="chip">{area}</span>}
          <PulledChip item={item} />
          <ImportanceChip importance={task.importance} />
          <OverdueChip item={item} day={day} />
          {item.iterations > 1 && (
            <span class="chip chip--stack">
              Durchgang {item.iteration} von {item.iterations}
            </span>
          )}
        </span>
        <span class="task__recurrence">{recurrenceLabel(task.recurrence)}</span>
      </div>
      {reorder ? (
        <ReorderButtons reorder={reorder} />
      ) : (
        <div class="task__actions">
          {pullable && <PullButton item={item} label={task.name} />}
          <SkipButton task={task} />
        </div>
      )}
    </li>
  );
}

/** Arbeitspaket: gemeinsamer Kopf, darunter die offenen Aufgaben einzeln abhakbar. */
function PackageItem({ item, day, isToday, areaName, reorder, pullable }: ItemProps) {
  if (item.kind !== 'package') return null;
  const { package: workPackage, members, totalMembers } = item;
  const doneCount = totalMembers - members.length;
  return (
    <li class={`package${item.overdue ? ' package--overdue' : ''}`}>
      <div class="package__header">
        <span class="package__badge">Arbeitspaket</span>
        <div class="task__body">
          <span class="package__name">{workPackage.name}</span>
          <span class="task__meta">
            <span class="chip chip--time">{minutesLabel(item.durationMinutes)}</span>
            <span class="chip">
              {doneCount > 0
                ? `${doneCount} von ${totalMembers} erledigt`
                : countLabel(totalMembers, 'Aufgabe', 'Aufgaben')}
            </span>
            <PulledChip item={item} />
            <ImportanceChip importance={workPackage.importance} />
            <OverdueChip item={item} day={day} />
          </span>
          <span class="task__recurrence">{recurrenceLabel(workPackage.recurrence)}</span>
        </div>
        {reorder ? (
          <ReorderButtons reorder={reorder} />
        ) : (
          pullable && <PullButton item={item} label={workPackage.name} />
        )}
      </div>
      <ul class="package__members">
        {members.map((task) => {
          const area = areaName(task);
          return (
            <li key={task.id} class="package__member">
              <CheckButton task={task} isToday={isToday} />
              <div class="task__body">
                <span class="task__name">{task.name}</span>
                <span class="task__meta">
                  <span class="chip chip--time">{minutesLabel(task.durationMinutes)}</span>
                  {area && <span class="chip">{area}</span>}
                </span>
              </div>
              {!reorder && <SkipButton task={task} />}
            </li>
          );
        })}
      </ul>
    </li>
  );
}

/** Heute bereits tatsächlich erledigte Aufgabe – bleibt abgehakt und ausgegraut stehen. */
export interface DoneEntry {
  completion: Completion;
  areaName: string | null;
  packageName: string | null;
}

function DoneItem({ entry }: { entry: DoneEntry }) {
  const { completion, areaName, packageName } = entry;
  return (
    <li class="task task--completed">
      <span class="done-check" role="img" aria-label="erledigt">
        <RedoCheckMark size={48} />
      </span>
      <div class="task__body">
        <span class="task__name">{completion.taskName}</span>
        <span class="task__meta">
          <span class="chip chip--time">{minutesLabel(completion.minutes)}</span>
          {packageName && <span class="chip">{packageName}</span>}
          {areaName && <span class="chip">{areaName}</span>}
          <span class="chip chip--done">erledigt</span>
        </span>
      </div>
    </li>
  );
}

function Item(props: ItemProps) {
  return props.item.kind === 'task' ? <TaskItem {...props} /> : <PackageItem {...props} />;
}

const itemLabel = (item: PlannedItem) =>
  item.kind === 'task' ? item.task.name : item.package.name;

const NO_AREA = '__none';

interface Filter {
  /** '' = alle Bereiche, NO_AREA = ohne Bereich, sonst Bereichs-ID. */
  area: string;
  /** Kleingeschriebener, getrimmter Suchtext. */
  text: string;
}

/** Filtert eine Einheit; bei Paketen bleiben nur passende Aufgaben stehen. */
function applyFilter(
  item: PlannedItem,
  filter: Filter,
  areaNames: ReadonlyMap<string, string>,
): PlannedItem | null {
  const taskMatches = (task: Task, extraText = '') => {
    if (filter.area === NO_AREA ? task.areaId : filter.area && task.areaId !== filter.area) {
      return false;
    }
    if (!filter.text) return true;
    const area = task.areaId ? (areaNames.get(task.areaId) ?? '') : '';
    return `${task.name} ${area} ${extraText}`.toLowerCase().includes(filter.text);
  };
  if (item.kind === 'task') return taskMatches(item.task) ? item : null;
  const members = item.members.filter((task) => taskMatches(task, item.package.name));
  return members.length > 0 ? { ...item, members } : null;
}

interface DayPlanViewProps {
  plan: DayPlan;
  today: IsoDate;
  areas: readonly Area[];
  /** Persönliche Reihenfolge im budgetierten Plan erlauben (nur Heute). */
  allowReorder?: boolean;
  /** Heute tatsächlich erledigte Aufgaben (nur Heute) – stehen unter den offenen. */
  doneToday?: readonly DoneEntry[];
}

/**
 * Darstellung eines Tagesplans: Budgetübersicht, budgetierte wiederkehrende
 * Aufgaben und Pakete, zusätzliche einmalige Einheiten und aufklappbare
 * „Weitere fällige Aufgaben“.
 */
export function DayPlanView({
  plan,
  today,
  areas,
  allowReorder,
  doneToday = [],
}: DayPlanViewProps) {
  const isToday = plan.day === today;
  const areaNames = useMemo(() => new Map(areas.map((area) => [area.id, area.name])), [areas]);
  const areaName = (task: Task) => (task.areaId ? (areaNames.get(task.areaId) ?? null) : null);

  // Persönliche Reihenfolge je Tag, lokal im Browser gemerkt (nicht synchronisiert).
  // Sie bleibt bei Neuberechnung, Abgleich und Ansichtswechsel erhalten: bekannte Aufgaben
  // behalten ihre Position, neu hinzugekommene folgen in berechneter Reihenfolge.
  const orderKey = 'redo.order.' + plan.day;
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(orderKey) ?? '[]');
      return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  const [reordering, setReordering] = useState(false);
  const budgeted = useMemo(() => {
    const byId = new Map(plan.budgeted.map((item) => [item.id, item]));
    const known = savedIds.flatMap((id) => {
      const item = byId.get(id);
      return item ? [item] : [];
    });
    const knownIds = new Set(known.map((item) => item.id));
    return [...known, ...plan.budgeted.filter((item) => !knownIds.has(item.id))];
  }, [plan.budgeted, savedIds]);
  const move = (id: string, delta: number) => {
    const ids = budgeted.map((item) => item.id);
    const index = ids.indexOf(id);
    if (index < 0 || index + delta < 0 || index + delta >= ids.length) return;
    ids.splice(index, 1);
    ids.splice(index + delta, 0, id);
    setSavedIds(ids);
    try {
      localStorage.setItem(orderKey, JSON.stringify(ids));
    } catch {
      // Ohne localStorage gilt die Reihenfolge nur für diese Ansicht.
    }
  };

  // Filter nach Bereich und Suchtext – wirkt nur auf die Anzeige, nicht auf Planung und Budget.
  const [areaFilter, setAreaFilter] = useState('');
  const [search, setSearch] = useState('');
  const filter: Filter = { area: areaFilter, text: search.trim().toLowerCase() };
  const filtering = filter.area !== '' || filter.text !== '';
  const keep = (items: readonly PlannedItem[]) =>
    filtering
      ? items.flatMap((item) => {
          const kept = applyFilter(item, filter, areaNames);
          return kept ? [kept] : [];
        })
      : items;
  const shownBudgeted = keep(budgeted);
  const shownOneTime = keep(plan.oneTime);
  const shownFurther = keep(plan.furtherDue);
  const doneMatches = (entry: DoneEntry) => {
    if (!filtering) return true;
    if (
      filter.area === NO_AREA
        ? entry.areaName
        : filter.area && entry.areaName !== areaNames.get(filter.area)
    ) {
      return false;
    }
    return `${entry.completion.taskName} ${entry.areaName ?? ''} ${entry.packageName ?? ''}`
      .toLowerCase()
      .includes(filter.text);
  };

  const { budget } = plan;
  const nothingDue =
    plan.budgeted.length === 0 && plan.oneTime.length === 0 && plan.furtherDue.length === 0;
  const doneBudgeted = isToday
    ? doneToday.filter((entry) => entry.completion.countsTowardBudget && doneMatches(entry))
    : [];
  const doneExtra = isToday
    ? doneToday.filter((entry) => !entry.completion.countsTowardBudget && doneMatches(entry))
    : [];
  const anyDone = doneBudgeted.length + doneExtra.length > 0;

  return (
    <div class="day-plan">
      <section class="budget-tile" aria-label="Zeitbudget">
        <div class="budget-tile__main">
          <span class="budget-tile__label">Zeitbudget</span>
          <span class="budget-tile__value">{minutesLabel(budget.budget)}</span>
        </div>
        <dl class="budget-tile__stats">
          {isToday && (
            <div>
              <dt>erledigt</dt>
              <dd>{minutesLabel(budget.consumed)}</dd>
            </div>
          )}
          <div>
            <dt>eingeplant</dt>
            <dd>{minutesLabel(plan.budgetedMinutes)}</dd>
          </div>
          <div>
            <dt>frei</dt>
            <dd>{minutesLabel(plan.freeMinutes)}</dd>
          </div>
        </dl>
        {budget.overrun > 0 && (
          <p class="budget-tile__praise" role="status">
            <Icon name="check" size={18} /> Stark! {minutesLabel(budget.overrun)} mehr geschafft als
            geplant.
          </p>
        )}
      </section>

      {!isToday && (
        <p class="hint">
          <Icon name="info" size={18} /> Abhaken zählt als echte Erledigung <strong>heute</strong>.
          Wegklicken (✕) gilt ebenfalls ab heute.
        </p>
      )}

      {!nothingDue && (
        <div class="filter-bar" role="search">
          {areas.length > 0 && (
            <label class="field">
              <span class="field__label">Bereich</span>
              <select
                value={areaFilter}
                onChange={(event) => setAreaFilter((event.target as HTMLSelectElement).value)}
              >
                <option value="">Alle Bereiche</option>
                {areas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.name}
                  </option>
                ))}
                <option value={NO_AREA}>Ohne Bereich</option>
              </select>
            </label>
          )}
          <label class="field field--grow">
            <span class="field__label">Suche</span>
            <input
              type="text"
              value={search}
              placeholder="Aufgabe suchen …"
              autocomplete="off"
              onInput={(event) => setSearch((event.target as HTMLInputElement).value)}
            />
          </label>
          {filtering && (
            <button
              type="button"
              class="button button--small button--ghost"
              onClick={() => {
                setAreaFilter('');
                setSearch('');
              }}
            >
              Filter zurücksetzen
            </button>
          )}
        </div>
      )}

      {filtering &&
        !nothingDue &&
        shownBudgeted.length +
          shownOneTime.length +
          shownFurther.length +
          doneBudgeted.length +
          doneExtra.length ===
          0 && <p class="day-plan__empty">Keine Aufgabe passt zum Filter.</p>}

      {nothingDue && !anyDone && (
        <p class="day-plan__empty">
          {isToday
            ? 'Für heute ist nichts fällig. Gut gemacht!'
            : 'An diesem Tag ist nichts fällig.'}
        </p>
      )}

      {(!nothingDue || doneBudgeted.length > 0) &&
        (!filtering || shownBudgeted.length + doneBudgeted.length > 0) && (
          <section class="section">
            <header class="section__header">
              <h2>Im Zeitbudget</h2>
              <span class="section__sum">{minutesLabel(plan.budgetedMinutes)}</span>
              {allowReorder && plan.budgeted.length > 1 && (
                <button
                  type="button"
                  class="button button--small button--ghost"
                  aria-pressed={reordering}
                  onClick={() => setReordering(!reordering)}
                >
                  {reordering ? 'Fertig' : 'Reihenfolge ändern'}
                </button>
              )}
            </header>
            {plan.budgeted.length === 0 && !filtering && (
              <p class="section__empty">
                {plan.furtherDue.length === 0 && doneBudgeted.length > 0
                  ? 'Alles im Zeitbudget erledigt. Gut gemacht!'
                  : budget.available === 0
                    ? 'Kein freies Zeitbudget mehr.'
                    : 'Keine fällige Aufgabe passt in das freie Zeitbudget.'}
              </p>
            )}
            {shownBudgeted.length + doneBudgeted.length > 0 && (
              <ul class="task-list">
                {shownBudgeted.map((item, index) => (
                  <Item
                    key={item.id}
                    item={item}
                    day={plan.day}
                    isToday={isToday}
                    areaName={areaName}
                    pullable={isToday && item.pulled === true}
                    reorder={
                      allowReorder && reordering
                        ? {
                            label: itemLabel(item),
                            onUp: index > 0 ? () => move(item.id, -1) : undefined,
                            onDown:
                              index < shownBudgeted.length - 1 ? () => move(item.id, 1) : undefined,
                          }
                        : undefined
                    }
                  />
                ))}
                {doneBudgeted.map((entry) => (
                  <DoneItem key={entry.completion.id} entry={entry} />
                ))}
              </ul>
            )}
          </section>
        )}

      {shownOneTime.length + doneExtra.length > 0 && (
        <section class="section">
          <header class="section__header">
            <h2>Einmalige Aufgaben – zusätzlich</h2>
            <span class="section__sum">{minutesLabel(plan.oneTimeMinutes)}</span>
          </header>
          <p class="section__note">Zählen nicht zum Zeitbudget.</p>
          <ul class="task-list">
            {shownOneTime.map((item) => (
              <Item
                key={item.id}
                item={item}
                day={plan.day}
                isToday={isToday}
                areaName={areaName}
              />
            ))}
            {doneExtra.map((entry) => (
              <DoneItem key={entry.completion.id} entry={entry} />
            ))}
          </ul>
        </section>
      )}

      {shownFurther.length > 0 && (
        <details class="section further" open={filtering || undefined}>
          <summary class="section__header further__summary">
            <Icon name="chevron" size={18} />
            <h2>Weitere fällige Aufgaben</h2>
            <span class="section__sum">
              {shownFurther.length} ·{' '}
              {durationText(shownFurther.reduce((sum, item) => sum + item.durationMinutes, 0))}
            </span>
          </summary>
          <p class="section__note">
            Passen nicht mehr ins Zeitbudget. Abhaken ist trotzdem möglich – die Minuten zählen dann
            heute.
            {isToday &&
              ' Mit dem Pfeil nach oben ziehst du eine Aufgabe vor; sie kommt vor die automatische Auswahl.'}
          </p>
          <ul class="task-list">
            {shownFurther.map((item) => (
              <Item
                key={item.id}
                item={item}
                day={plan.day}
                isToday={isToday}
                areaName={areaName}
                pullable={isToday}
              />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
