import { useMemo, useState } from 'preact/hooks';
import { actions, type AppState } from '../app/store';
import { formatRelativeDay } from '../domain/dates';
import { packageMembers } from '../domain/planner';
import { openIterations, stacks } from '../domain/stacking';
import type { Area, IsoDate, Task, WorkPackage } from '../domain/types';
import { ConfirmDialog, Dialog, EmptyState, Icon } from './components';
import { IMPORTANCE_LABEL, countLabel, dueLabel, minutesLabel, recurrenceLabel } from './format';
import { PackageForm } from './PackageForm';
import { TaskForm } from './TaskForm';

type Filter = { kind: 'all' } | { kind: 'none' } | { kind: 'area'; areaId: string };

function nextLabelFor(dueDate: IsoDate, today: IsoDate): string {
  return dueDate <= today
    ? dueLabel(dueDate, today)
    : `Als Nächstes: ${formatRelativeDay(dueDate, today)}`;
}

function ItemActions({
  name,
  onEdit,
  onDelete,
}: {
  name: string;
  onEdit?: () => void;
  onDelete: () => void;
}) {
  return (
    <div class="task__actions">
      {onEdit && (
        <button
          type="button"
          class="icon-button"
          aria-label={`„${name}“ bearbeiten`}
          onClick={onEdit}
        >
          <Icon name="edit" />
        </button>
      )}
      <button type="button" class="icon-button" aria-label={`„${name}“ löschen`} onClick={onDelete}>
        <Icon name="trash" />
      </button>
    </div>
  );
}

function TaskCard({
  task,
  areaName,
  today,
  inPackage,
  skipped,
  onEdit,
  onDelete,
}: {
  task: Task;
  areaName: string | null;
  today: string;
  inPackage?: boolean;
  /** Erledigte einmalige Aufgabe wurde weggeklickt. */
  skipped?: boolean;
  onEdit?: () => void;
  onDelete: () => void;
}) {
  const overdue = !inPackage && !task.done && task.dueDate < today;
  const stacking = !inPackage && stacks(task);
  const open = stacking ? openIterations(task, task.dueDate, today) : 0;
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
          {!inPackage && task.importance !== 'normal' && (
            <span class={`chip chip--${task.importance}`}>{IMPORTANCE_LABEL[task.importance]}</span>
          )}
          {inPackage ? (
            task.done && <span class="chip">in dieser Runde erledigt</span>
          ) : (
            <span class={`chip${overdue ? ' chip--overdue' : ''}`}>
              {overdue && <Icon name="warn" size={14} />}{' '}
              {task.done ? (skipped ? 'Entfallen' : 'Erledigt') : nextLabelFor(task.dueDate, today)}
            </span>
          )}
          {open > 1 && <span class="chip chip--overdue">{open}× offen</span>}
        </span>
        {!inPackage && (
          <span class="task__recurrence">
            {recurrenceLabel(task.recurrence)}
            {task.recurrence.kind === 'once' &&
              !task.countsTowardBudget &&
              ' · außerhalb des Zeitbudgets'}
            {stacking &&
              ` · stapelt${task.stackMax !== null ? ` (höchstens ${task.stackMax}×)` : ''}`}
          </span>
        )}
      </div>
      <ItemActions name={task.name} onEdit={onEdit} onDelete={onDelete} />
    </li>
  );
}

function PackageCard({
  workPackage,
  members,
  allMembers,
  today,
  areaName,
  onAddTask,
  onEdit,
  onDelete,
  onEditTask,
  onDeleteTask,
}: {
  workPackage: WorkPackage;
  members: Task[];
  allMembers: Task[];
  today: string;
  areaName: (task: Task) => string | null;
  onAddTask?: () => void;
  onEdit?: () => void;
  onDelete: () => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
}) {
  const overdue = !workPackage.done && workPackage.dueDate < today;
  const total = allMembers.reduce((sum, task) => sum + task.durationMinutes, 0);
  const doneCount = allMembers.filter((task) => task.done).length;
  return (
    <li class={`package package--manage${workPackage.done ? ' task--done' : ''}`}>
      <div class="package__header">
        <span class="package__badge">Arbeitspaket</span>
        <div class="task__body">
          <span class="package__name">{workPackage.name}</span>
          <span class="task__meta">
            <span class="chip chip--time">{minutesLabel(total)}</span>
            <span class="chip">
              {doneCount > 0 && !workPackage.done
                ? `${doneCount} von ${allMembers.length} erledigt`
                : countLabel(allMembers.length, 'Aufgabe', 'Aufgaben')}
            </span>
            {workPackage.importance !== 'normal' && (
              <span class={`chip chip--${workPackage.importance}`}>
                {IMPORTANCE_LABEL[workPackage.importance]}
              </span>
            )}
            <span class={`chip${overdue ? ' chip--overdue' : ''}`}>
              {overdue && <Icon name="warn" size={14} />}{' '}
              {workPackage.done ? 'Abgeschlossen' : nextLabelFor(workPackage.dueDate, today)}
            </span>
          </span>
          <span class="task__recurrence">
            {recurrenceLabel(workPackage.recurrence)}
            {workPackage.recurrence.kind === 'once' &&
              !workPackage.countsTowardBudget &&
              ' · außerhalb des Zeitbudgets'}
          </span>
        </div>
        <ItemActions name={workPackage.name} onEdit={onEdit} onDelete={onDelete} />
      </div>
      {allMembers.length === 0 ? (
        <p class="package__empty">Noch keine Aufgaben. Ein leeres Paket wird nicht eingeplant.</p>
      ) : (
        <ul class="package__members package__members--manage">
          {members.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              today={today}
              inPackage
              areaName={areaName(task)}
              onEdit={workPackage.done ? undefined : () => onEditTask(task)}
              onDelete={() => onDeleteTask(task)}
            />
          ))}
        </ul>
      )}
      {onAddTask && (
        <button
          type="button"
          class="button button--small button--ghost package__add"
          onClick={onAddTask}
        >
          <Icon name="plus" size={18} /> Aufgabe zum Paket hinzufügen
        </button>
      )}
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
  // Einmalige Aufgaben, deren letzte Erledigung ein Wegklicken war
  const skippedTaskIds = useMemo(() => {
    const latest = new Map<string, { at: string; skipped: boolean }>();
    for (const completion of data.completions) {
      const current = latest.get(completion.taskId);
      if (!current || completion.completedAt > current.at) {
        latest.set(completion.taskId, { at: completion.completedAt, skipped: completion.skipped });
      }
    }
    return new Set([...latest].filter(([, value]) => value.skipped).map(([id]) => id));
  }, [data.completions]);
  const [filter, setFilter] = useState<Filter>({ kind: 'all' });
  const [editing, setEditing] = useState<Task | null>(null);
  const [addingToPackage, setAddingToPackage] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  /** Offenes Paketfenster: `packageId` null = neues, noch nicht gespeichertes Paket. */
  const [packageForm, setPackageForm] = useState<{ packageId: string | null } | null>(null);
  const [deletingPackage, setDeletingPackage] = useState<WorkPackage | null>(null);
  const [managingAreas, setManagingAreas] = useState(false);
  const formOpen = creating || editing !== null || addingToPackage !== null;

  const areaNames = useMemo(
    () => new Map(data.areas.map((area) => [area.id, area.name])),
    [data.areas],
  );
  const areaName = (task: Task) => (task.areaId ? (areaNames.get(task.areaId) ?? null) : null);
  const sortedAreas = useMemo(
    () => [...data.areas].sort((a, b) => a.name.localeCompare(b.name, 'de')),
    [data.areas],
  );
  const matches = (task: Task) =>
    filter.kind === 'all'
      ? true
      : filter.kind === 'none'
        ? task.areaId === null
        : task.areaId === filter.areaId;
  // Alphabetisch nach Name; bei gleichem Namen die frühere Fälligkeit zuerst.
  const byName = <T extends { dueDate: string; name: string }>(a: T, b: T) =>
    a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }) ||
    (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0);

  const standalone = data.tasks
    .filter((task) => task.packageId === null && matches(task))
    .sort(byName);
  const open = standalone.filter((task) => !task.done);
  const done = standalone.filter((task) => task.done);
  const packageViews = data.packages.flatMap((workPackage) => {
    const allMembers = packageMembers(data.tasks, workPackage.id);
    const members = allMembers.filter(matches);
    if (filter.kind !== 'all' && members.length === 0) return [];
    // Bereich des Pakets: gemeinsamer Bereich aller Aufgaben, sonst „Ohne Bereich“.
    const areaIds = new Set(allMembers.map((task) => task.areaId));
    const [onlyArea] = [...areaIds];
    const areaId = areaIds.size === 1 && onlyArea && areaNames.has(onlyArea) ? onlyArea : null;
    return [{ workPackage, allMembers, members, areaId }];
  });
  const openPackages = packageViews.filter((view) => !view.workPackage.done);
  const donePackages = packageViews.filter((view) => view.workPackage.done);

  // Aufgaben und Pakete gemeinsam alphabetisch einreihen.
  type Entry =
    | { kind: 'task'; task: Task; name: string; dueDate: string; areaId: string | null }
    | {
        kind: 'package';
        view: (typeof packageViews)[number];
        name: string;
        dueDate: string;
        areaId: string | null;
      };
  const taskEntry = (task: Task): Entry => ({
    kind: 'task',
    task,
    name: task.name,
    dueDate: task.dueDate,
    areaId: task.areaId !== null && areaNames.has(task.areaId) ? task.areaId : null,
  });
  const packageEntry = (view: (typeof packageViews)[number]): Entry => ({
    kind: 'package',
    view,
    name: view.workPackage.name,
    dueDate: view.workPackage.dueDate,
    areaId: view.areaId,
  });
  const openEntries = [...open.map(taskEntry), ...openPackages.map(packageEntry)].sort(byName);
  const doneEntries = [...done.map(taskEntry), ...donePackages.map(packageEntry)].sort(byName);
  // Nach Bereich gruppiert: Bereiche alphabetisch, „Ohne Bereich“ zuletzt.
  const openGroups = [
    ...sortedAreas.map((area) => ({ key: area.id, title: area.name, areaId: area.id })),
    { key: 'ohne-bereich', title: 'Ohne Bereich', areaId: null },
  ]
    .map((group) => ({
      ...group,
      entries: openEntries.filter((entry) => entry.areaId === group.areaId),
    }))
    .filter((group) => group.entries.length > 0);
  const openPackageList = data.packages.filter((workPackage) => !workPackage.done);

  const closeForm = () => {
    setEditing(null);
    setAddingToPackage(null);
    if (creating) window.location.hash = '#/aufgaben';
  };
  const presetAreaId = filter.kind === 'area' ? filter.areaId : null;
  const openCount = data.tasks.filter((t) => !t.done).length;
  const isEmpty = data.tasks.length === 0 && data.packages.length === 0;

  const renderPackage = (view: (typeof packageViews)[number]) => (
    <PackageCard
      key={view.workPackage.id}
      workPackage={view.workPackage}
      members={view.members}
      allMembers={view.allMembers}
      today={today}
      areaName={areaName}
      onAddTask={view.workPackage.done ? undefined : () => setAddingToPackage(view.workPackage.id)}
      onEdit={
        view.workPackage.done ? undefined : () => setPackageForm({ packageId: view.workPackage.id })
      }
      onDelete={() => setDeletingPackage(view.workPackage)}
      onEditTask={setEditing}
      onDeleteTask={setDeleting}
    />
  );

  return (
    <div class="view">
      <header class="view__header view__header--row">
        <div>
          <h1>Aufgaben</h1>
          <p class="view__sub">{countLabel(openCount, 'offene Aufgabe', 'offene Aufgaben')}</p>
        </div>
        <div class="button-row">
          <a class="button button--primary" href="#/aufgaben/neu">
            <Icon name="plus" /> Aufgabe hinzufügen
          </a>
          <button
            type="button"
            class="button button--secondary"
            onClick={() => setPackageForm({ packageId: null })}
          >
            <Icon name="plus" /> Arbeitspaket
          </button>
        </div>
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

      {isEmpty ? (
        <EmptyState title="Noch keine Aufgaben">
          Aufgaben haben eine geschätzte Dauer, eine Wichtigkeit und auf Wunsch einen Rhythmus.
          Bereiche wie „Bad“ oder „Küche“ sind optional. Aufgaben, die nur gemeinsam sinnvoll sind,
          kannst du in einem Arbeitspaket bündeln.
        </EmptyState>
      ) : open.length + done.length + packageViews.length === 0 ? (
        <p class="section__empty">In dieser Auswahl gibt es keine Aufgaben.</p>
      ) : (
        <>
          {openGroups.map((group) => (
            <section key={group.key} class="section area-group">
              <header class="section__header">
                <h2>{group.title}</h2>
                <span class="section__sum">{group.entries.length}</span>
              </header>
              <ul class="task-list">
                {group.entries.map((entry) =>
                  entry.kind === 'package' ? (
                    renderPackage(entry.view)
                  ) : (
                    <TaskCard
                      key={entry.task.id}
                      task={entry.task}
                      today={today}
                      areaName={null}
                      onEdit={() => setEditing(entry.task)}
                      onDelete={() => setDeleting(entry.task)}
                    />
                  ),
                )}
              </ul>
            </section>
          ))}
          {doneEntries.length > 0 && (
            <details class="section further">
              <summary class="section__header further__summary">
                <Icon name="chevron" size={18} />
                <h2>Erledigte einmalige Aufgaben</h2>
                <span class="section__sum">{doneEntries.length}</span>
              </summary>
              <ul class="task-list">
                {doneEntries.map((entry) =>
                  entry.kind === 'package' ? (
                    renderPackage(entry.view)
                  ) : (
                    <TaskCard
                      key={entry.task.id}
                      task={entry.task}
                      today={today}
                      areaName={areaName(entry.task)}
                      skipped={skippedTaskIds.has(entry.task.id)}
                      onDelete={() => setDeleting(entry.task)}
                    />
                  ),
                )}
              </ul>
            </details>
          )}
        </>
      )}

      {formOpen && (
        <TaskForm
          key={editing?.id ?? addingToPackage ?? 'neu'}
          task={editing}
          areas={sortedAreas}
          packages={openPackageList}
          today={today}
          presetAreaId={presetAreaId}
          presetPackageId={addingToPackage}
          onClose={closeForm}
        />
      )}
      {packageForm && (
        <PackageForm
          key="package-form"
          workPackage={
            packageForm.packageId === null
              ? null
              : (data.packages.find((candidate) => candidate.id === packageForm.packageId) ?? null)
          }
          members={
            packageForm.packageId === null ? [] : packageMembers(data.tasks, packageForm.packageId)
          }
          today={today}
          onClose={() => setPackageForm(null)}
          onCreated={(packageId) => setPackageForm({ packageId })}
          onAddTask={(packageId) => setAddingToPackage(packageId)}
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
      <ConfirmDialog
        open={deletingPackage !== null}
        title="Arbeitspaket auflösen?"
        message={
          deletingPackage && (
            <p>
              Das Arbeitspaket „{deletingPackage.name}“ wird aufgelöst. Seine Aufgaben bleiben als
              einzelne Aufgaben mit Wichtigkeit und Wiederholung des Pakets erhalten. Bisherige
              Erledigungen bleiben in Verlauf und Statistik.
            </p>
          )
        }
        confirmLabel="Auflösen"
        danger
        onCancel={() => setDeletingPackage(null)}
        onConfirm={async () => {
          if (deletingPackage) await actions.deletePackage(deletingPackage.id);
          setDeletingPackage(null);
        }}
      />
    </div>
  );
}
