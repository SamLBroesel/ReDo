import type { OperationContext } from '../src/domain/operations';
import { createEmptyData, type AppData, type Recurrence, type Task } from '../src/domain/types';

/** Deterministischer Kontext: fortlaufende IDs und Zeitstempel. */
export function testContext(prefix = 'id'): OperationContext {
  let idCounter = 0;
  let clock = Date.UTC(2026, 11, 8, 8, 0, 0);
  return {
    newId: () => `${prefix}-${String(++idCounter).padStart(4, '0')}`,
    now: () => new Date((clock += 1000)).toISOString(),
  };
}

let taskCounter = 0;

export function makeTask(overrides: Partial<Task> & { recurrence?: Recurrence } = {}): Task {
  taskCounter += 1;
  const id = overrides.id ?? `task-${String(taskCounter).padStart(4, '0')}`;
  return {
    id,
    name: overrides.name ?? id,
    areaId: null,
    packageId: null,
    stacking: false,
    stackMax: null,
    // Bestandsregel: einmalige Einzelaufgaben ohne Budget, sonst mit Budget
    countsTowardBudget:
      (overrides.recurrence?.kind ?? 'interval') !== 'once' ||
      (overrides.packageId ?? null) !== null,
    durationMinutes: 10,
    importance: 'normal',
    recurrence: { kind: 'interval', every: 7, unit: 'day' },
    dueDate: '2026-12-08',
    done: false,
    createdAt: `2026-12-01T00:00:${String(taskCounter % 60).padStart(2, '0')}.000Z`,
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

export function makeData(overrides: Partial<AppData> = {}, budgetPerDay = 60): AppData {
  const data = createEmptyData();
  data.budget.weekly = [1, 2, 3, 4, 5, 6, 7].map(() => budgetPerDay);
  return { ...data, ...overrides };
}

/** Friert Daten rekursiv ein, damit versehentliche Mutationen im Test auffallen. */
export function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.values(value as Record<string, unknown>).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

export const TUESDAY = '2026-12-08';
export const WEDNESDAY = '2026-12-09';
export const THURSDAY = '2026-12-10';
export const FRIDAY = '2026-12-11';
export const SATURDAY = '2026-12-12';
export const SUNDAY = '2026-12-13';
