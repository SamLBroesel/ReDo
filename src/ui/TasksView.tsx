import { useMemo, useState } from 'preact/hooks';
import { actions, type AppState } from '../app/store';
import { formatRelativeDay } from '../domain/dates';
import type { Area, Task } from '../domain/types';
import { ConfirmDialog, Dialog, EmptyState, Icon } from './components';
import { IMPORTANCE_LABEL, countLabel, dueLabel, minutesLabel, recurrenceLabel } from './format';
import { TaskForm } from './TaskForm';

type Filter = { kind: 'all' } | { kind: 'none' } | { kind: 'area'; areaId: string };

function TaskCard({
  task,
  areaName,
  today,
  onEdit,
  onDelete,
}: {
  task: Task;
  areaName: string | null;
  today: string;
  onEdit?: () => void;
  onDelete: () => void;
}) {
  const overdue = !task.done && task.dueDate < today;
  const nextLabel = task.done
    ? 'Erledigt'
    : task.dueDate <= today
      ? dueLabel(task.dueDate, today)
      : `Als Nächstes: ${formatRelativeDay(task.dueDate, today)}`;
  return (
    <li class={`task task--manage${task.done ? ' task--done' : ''}`}>
      {task.done && (
        <span class="done-mark" aria-hidden="true">
          <Icon name="check" size={18} />
        </span>
      )}
      <div class="task__body">
        <span class="task__name">{task.name}</span>
        <span class="task__meta">
          <span class="chip chip--time">{minutesLabel(task.durationMinutes)}</span>
          {areaName && <span class="chip">{areaName}</span>}
          {task.importance !== 'normal' && (
            <span class={`chip chip--${task.importance}`}>{IMPORTANCE_LABEL[task.importance]}</span>
          )}
          <span class={`chip${overdue ? ' chip--overdue' : ''}`}>
            {overdue && <Icon name="warn" size={14} />} {nextLabel}
          </span>
        </span>
        <span class="task__recurrence">{recurrenceLabel(task.recurrence)}</span>
      </div>
      <div class="task__actions">
        {onEdit && (
          <button
            type="button"
            class="icon-button"
            aria-label={`„${task.name}“ bearbeiten`}
            onClick={onEdit}
          >
            <Icon name="edit" />
          </button>
        )}
        <button
          type="button"
          class="icon-button"
          aria-label={`„${task.name}“ löschen`}
          onClick={onDelete}
        >
          <Icon name="trash" />
        </button>
      </div>
    </li>
  );
}

function AreasDialog({
  areas,
  tasks,
  onClose,
}: {
  areas: readonly Area[];
  tasks: readonly Task[];
  onClose: () => void;
}) {
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState<Area | null>(null);

  const add = async (event: Event) => {
    event.preventDefault();
    if ((await actions.createArea(newName)) !== null) setNewName('');
  };
  const saveRename = async (event: Event) => {
    event.preventDefault();
    if (editing && (await actions.renameArea(editing.id, editing.name))) setEditing(null);
  };
  const taskCount = (areaId: string) => tasks.filter((task) => task.areaId === areaId).length;

  return (
    <Dialog open title="Bereiche verwalten" onClose={onClose}>
      <form class="inline-form" onSubmit={add}>
        <label class="field field--grow">
          <span class="field__label">Neuer Bereich</span>
          <input
            type="text"
            maxLength={100}
            placeholder="z. B. Küche"
            value={newName}
            onInput={(event) => setNewName(event.currentTarget.value)}
          />
        </label>
        <button type="submit" class="button button--primary">
          Anlegen
        </button>
      </form>
      {areas.length === 0 ? (
        <p class="section__empty">
          Noch keine Bereiche. Bereiche sind optional – Aufgaben ohne Bereich funktionieren genauso.
        </p>
      ) : (
        <ul class="area-list">
          {areas.map((area) =>
            editing?.id === area.id ? (
              <li key={area.id}>
                <form class="inline-form" onSubmit={saveRename}>
                  <input
                    type="text"
                    aria-label="Neuer Name"
                    maxLength={100}
                    value={editing.name}
                    onInput={(event) =>
                      setEditing({ id: area.id, name: event.currentTarget.value })
                    }
                  />
                  <button type="submit" class="button button--primary button--small">
                    Speichern
                  </button>
                  <button
                    type="button"
                    class="button button--ghost button--small"
                    onClick={() => setEditing(null)}
                  >
                    Abbrechen
                  </button>
                </form>
              </li>
            ) : (
              <li key={area.id}>
                <span class="area-list__name">{area.name}</span>
                <span class="area-list__count">
                  {countLabel(taskCount(area.id), 'Aufgabe', 'Aufgaben')}
                </span>
                <button
                  type="button"
                  class="icon-button"
                  aria-label={`Bereich „${area.name}“ umbenennen`}
                  onClick={() => setEditing({ id: area.id, name: area.name })}
                >
                  <Icon name="edit" />
                </button>
                <button
                  type="button"
                  class="icon-button"
                  aria-label={`Bereich „${area.name}“ löschen`}
                  onClick={() => setDeleting(area)}
                >
                  <Icon name="trash" />
                </button>
              </li>
            ),
          )}
        </ul>
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="Bereich löschen?"
        message={
          deleting && (
            <p>
              Der Bereich „{deleting.name}“ wird gelöscht. Seine{' '}
              {countLabel(taskCount(deleting.id), 'Aufgabe bleibt', 'Aufgaben bleiben')} mit Dauer,
              Fälligkeit, Wichtigkeit und Wiederholung erhalten – nur ohne Bereich.
            </p>
          )
        }
        confirmLabel="Bereich löschen"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await actions.deleteArea(deleting.id);
          setDeleting(null);
        }}
      />
    </Dialog>
  );
}

export function TasksView({ state, creating }: { state: AppState; creating: boolean }) {
  const { data, today } = state;
  const [filter, setFilter] = useState<Filter>({ kind: 'all' });
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [managingAreas, setManagingAreas] = useState(false);
  const formOpen = creating || editing !== null;

  const areaNames = useMemo(
    () => new Map(data.areas.map((area) => [area.id, area.name])),
    [data.areas],
  );
  const sortedAreas = useMemo(
    () => [...data.areas].sort((a, b) => a.name.localeCompare(b.name, 'de')),
    [data.areas],
  );
  const visible = data.tasks
    .filter((task) =>
      filter.kind === 'all'
        ? true
        : filter.kind === 'none'
          ? task.areaId === null
          : task.areaId === filter.areaId,
    )
    .sort((a, b) =>
      a.dueDate !== b.dueDate
        ? a.dueDate < b.dueDate
          ? -1
          : 1
        : a.name.localeCompare(b.name, 'de'),
    );
  const open = visible.filter((task) => !task.done);
  const done = visible.filter((task) => task.done);

  const closeForm = () => {
    setEditing(null);
    if (creating) window.location.hash = '#/aufgaben';
  };
  const presetAreaId = filter.kind === 'area' ? filter.areaId : null;

  return (
    <div class="view">
      <header class="view__header view__header--row">
        <div>
          <h1>Aufgaben</h1>
          <p class="view__sub">
            {countLabel(
              data.tasks.filter((t) => !t.done).length,
              'offene Aufgabe',
              'offene Aufgaben',
            )}
          </p>
        </div>
        <a class="button button--primary" href="#/aufgaben/neu">
          <Icon name="plus" /> Aufgabe hinzufügen
        </a>
      </header>

      <div class="filter-bar" role="group" aria-label="Nach Bereich filtern">
        <button
          type="button"
          class="filter"
          aria-pressed={filter.kind === 'all'}
          onClick={() => setFilter({ kind: 'all' })}
        >
          Alle
        </button>
        <button
          type="button"
          class="filter"
          aria-pressed={filter.kind === 'none'}
          onClick={() => setFilter({ kind: 'none' })}
        >
          Ohne Bereich
        </button>
        {sortedAreas.map((area) => (
          <button
            key={area.id}
            type="button"
            class="filter"
            aria-pressed={filter.kind === 'area' && filter.areaId === area.id}
            onClick={() => setFilter({ kind: 'area', areaId: area.id })}
          >
            {area.name}
          </button>
        ))}
        <button type="button" class="filter filter--manage" onClick={() => setManagingAreas(true)}>
          <Icon name="edit" size={16} /> Bereiche
        </button>
      </div>

      {data.tasks.length === 0 ? (
        <EmptyState title="Noch keine Aufgaben">
          Aufgaben haben eine geschätzte Dauer, eine Wichtigkeit und auf Wunsch einen Rhythmus.
          Bereiche wie „Bad“ oder „Küche“ sind optional.
        </EmptyState>
      ) : open.length === 0 && done.length === 0 ? (
        <p class="section__empty">In dieser Auswahl gibt es keine Aufgaben.</p>
      ) : (
        <>
          <ul class="task-list">
            {open.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                today={today}
                areaName={task.areaId ? (areaNames.get(task.areaId) ?? null) : null}
                onEdit={() => setEditing(task)}
                onDelete={() => setDeleting(task)}
              />
            ))}
          </ul>
          {done.length > 0 && (
            <details class="section further">
              <summary class="section__header further__summary">
                <Icon name="chevron" size={18} />
                <h2>Erledigte einmalige Aufgaben</h2>
                <span class="section__sum">{done.length}</span>
              </summary>
              <ul class="task-list">
                {done.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    today={today}
                    areaName={task.areaId ? (areaNames.get(task.areaId) ?? null) : null}
                    onDelete={() => setDeleting(task)}
                  />
                ))}
              </ul>
            </details>
          )}
        </>
      )}

      {formOpen && (
        <TaskForm
          key={editing?.id ?? 'neu'}
          task={editing}
          areas={sortedAreas}
          today={today}
          presetAreaId={presetAreaId}
          onClose={closeForm}
        />
      )}
      {managingAreas && (
        <AreasDialog
          areas={sortedAreas}
          tasks={data.tasks}
          onClose={() => setManagingAreas(false)}
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="Aufgabe löschen?"
        message={
          deleting && (
            <p>
              „{deleting.name}“ wird nicht mehr eingeplant. Bisherige Erledigungen bleiben in
              Verlauf, Statistik und Tagesbudget erhalten.
            </p>
          )
        }
        confirmLabel="Löschen"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await actions.deleteTask(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
