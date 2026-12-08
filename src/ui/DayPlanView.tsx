import { useMemo, useState } from 'preact/hooks';
import { actions } from '../app/store';
import type { DayPlan, PlannedTask } from '../domain/planner';
import type { Area, IsoDate } from '../domain/types';
import { Icon } from './components';
import { IMPORTANCE_LABEL, dueLabel, minutesLabel, recurrenceLabel } from './format';

interface TaskRowProps {
  planned: PlannedTask;
  day: IsoDate;
  isToday: boolean;
  areaName: string | null;
  reorder?: { onUp?: () => void; onDown?: () => void };
}

function TaskRow({ planned, day, isToday, areaName, reorder }: TaskRowProps) {
  const { task } = planned;
  const [busy, setBusy] = useState(false);
  const label = isToday ? `„${task.name}“ erledigen` : `„${task.name}“ schon heute erledigen`;
  const complete = async () => {
    setBusy(true);
    await actions.completeTask(task.id);
    setBusy(false);
  };
  return (
    <li class={`task${planned.overdue ? ' task--overdue' : ''}`}>
      <button
        type="button"
        class="check"
        aria-label={label}
        title={label}
        disabled={busy}
        onClick={complete}
      >
        <Icon name="check" size={24} />
      </button>
      <div class="task__body">
        <span class="task__name">{task.name}</span>
        <span class="task__meta">
          <span class="chip chip--time">{minutesLabel(task.durationMinutes)}</span>
          {areaName && <span class="chip">{areaName}</span>}
          {task.importance !== 'normal' && (
            <span class={`chip chip--${task.importance}`}>{IMPORTANCE_LABEL[task.importance]}</span>
          )}
          {planned.overdue && (
            <span class="chip chip--overdue">
              <Icon name="warn" size={14} /> {dueLabel(planned.dueDate, day)}
            </span>
          )}
        </span>
        <span class="task__recurrence">{recurrenceLabel(task.recurrence)}</span>
      </div>
      {reorder && (
        <div class="reorder">
          <button
            type="button"
            class="icon-button"
            aria-label={`„${task.name}“ nach oben`}
            disabled={!reorder.onUp}
            onClick={reorder.onUp}
          >
            <Icon name="up" />
          </button>
          <button
            type="button"
            class="icon-button"
            aria-label={`„${task.name}“ nach unten`}
            disabled={!reorder.onDown}
            onClick={reorder.onDown}
          >
            <Icon name="down" />
          </button>
        </div>
      )}
    </li>
  );
}

interface DayPlanViewProps {
  plan: DayPlan;
  today: IsoDate;
  areas: readonly Area[];
  /** Persönliche Reihenfolge im budgetierten Plan erlauben (nur Heute). */
  allowReorder?: boolean;
}

/**
 * Darstellung eines Tagesplans: Budgetübersicht, budgetierte wiederkehrende
 * Aufgaben, zusätzliche einmalige Aufgaben und aufklappbare „Weitere fällige Aufgaben“.
 */
export function DayPlanView({ plan, today, areas, allowReorder }: DayPlanViewProps) {
  const isToday = plan.day === today;
  const areaNames = useMemo(() => new Map(areas.map((area) => [area.id, area.name])), [areas]);
  const areaName = (planned: PlannedTask) =>
    planned.task.areaId ? (areaNames.get(planned.task.areaId) ?? null) : null;

  // Persönliche Reihenfolge: nur für die aktuelle Ansicht, nicht gespeichert.
  // Ändert sich die automatische Auswahl, gilt wieder die berechnete Reihenfolge.
  const planKey = plan.day + '|' + plan.budgeted.map((item) => item.task.id).join(',');
  const [order, setOrder] = useState<{ key: string; ids: string[] } | null>(null);
  const [reordering, setReordering] = useState(false);
  const budgeted =
    order && order.key === planKey
      ? order.ids
          .map((id) => plan.budgeted.find((item) => item.task.id === id))
          .filter((item): item is PlannedTask => item !== undefined)
      : plan.budgeted;
  const move = (index: number, delta: number) => {
    const ids = budgeted.map((item) => item.task.id);
    const target = index + delta;
    const [moved] = ids.splice(index, 1);
    if (moved === undefined) return;
    ids.splice(target, 0, moved);
    setOrder({ key: planKey, ids });
  };

  const { budget } = plan;
  const nothingDue =
    plan.budgeted.length === 0 && plan.oneTime.length === 0 && plan.furtherDue.length === 0;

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
          <p class="budget-tile__overrun" role="status">
            <Icon name="warn" size={18} /> {minutesLabel(budget.overrun)} über dem Tagesbudget
          </p>
        )}
      </section>

      {!isToday && (
        <p class="hint">
          <Icon name="info" size={18} /> Abhaken zählt als echte Erledigung <strong>heute</strong>.
        </p>
      )}

      {nothingDue && (
        <p class="day-plan__empty">
          {isToday
            ? 'Für heute ist nichts fällig. Gut gemacht!'
            : 'An diesem Tag ist nichts fällig.'}
        </p>
      )}

      {!nothingDue && (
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
          {plan.budgeted.length === 0 ? (
            <p class="section__empty">
              {budget.available === 0
                ? 'Kein freies Zeitbudget für wiederkehrende Aufgaben.'
                : 'Keine wiederkehrende Aufgabe passt in das freie Zeitbudget.'}
            </p>
          ) : (
            <ul class="task-list">
              {budgeted.map((planned, index) => (
                <TaskRow
                  key={planned.task.id}
                  planned={planned}
                  day={plan.day}
                  isToday={isToday}
                  areaName={areaName(planned)}
                  reorder={
                    allowReorder && reordering
                      ? {
                          onUp: index > 0 ? () => move(index, -1) : undefined,
                          onDown: index < budgeted.length - 1 ? () => move(index, 1) : undefined,
                        }
                      : undefined
                  }
                />
              ))}
            </ul>
          )}
        </section>
      )}

      {plan.oneTime.length > 0 && (
        <section class="section">
          <header class="section__header">
            <h2>Einmalige Aufgaben – zusätzlich</h2>
            <span class="section__sum">{minutesLabel(plan.oneTimeMinutes)}</span>
          </header>
          <p class="section__note">Zählen nicht zum Zeitbudget.</p>
          <ul class="task-list">
            {plan.oneTime.map((planned) => (
              <TaskRow
                key={planned.task.id}
                planned={planned}
                day={plan.day}
                isToday={isToday}
                areaName={areaName(planned)}
              />
            ))}
          </ul>
        </section>
      )}

      {plan.furtherDue.length > 0 && (
        <details class="section further">
          <summary class="section__header further__summary">
            <Icon name="chevron" size={18} />
            <h2>Weitere fällige Aufgaben</h2>
            <span class="section__sum">{plan.furtherDue.length}</span>
          </summary>
          <p class="section__note">
            Passen nicht mehr ins Zeitbudget. Abhaken ist trotzdem möglich – die Minuten zählen dann
            heute.
          </p>
          <ul class="task-list">
            {plan.furtherDue.map((planned) => (
              <TaskRow
                key={planned.task.id}
                planned={planned}
                day={plan.day}
                isToday={isToday}
                areaName={areaName(planned)}
              />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
