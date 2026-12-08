import { useMemo } from 'preact/hooks';
import type { AppState } from '../app/store';
import { addDays, dayRange, formatRelativeDay, formatShortDate } from '../domain/dates';
import { dailyStatistics, type DayStatistic } from '../domain/statistics';
import { EmptyState } from './components';
import { countLabel, minutesLabel } from './format';

const RECENT_DAYS = 14;

function StatRow({ stat, label, max }: { stat: DayStatistic; label: string; max: number }) {
  const width = max > 0 ? Math.max(stat.minutes > 0 ? 3 : 0, (stat.minutes / max) * 100) : 0;
  return (
    <li class={`stat${stat.count === 0 ? ' stat--empty' : ''}`}>
      <span class="stat__day">{label}</span>
      <span class="stat__values">
        <strong>{countLabel(stat.count, 'Aufgabe', 'Aufgaben')}</strong>
        <span>{minutesLabel(stat.minutes)} geschätzt</span>
        {stat.count > 0 && (
          <small>
            Routine {minutesLabel(stat.routineMinutes)} · einmalig{' '}
            {minutesLabel(stat.oneTimeMinutes)}
          </small>
        )}
      </span>
      <span class="stat__bar" aria-hidden="true">
        <span style={{ width: `${width}%` }} />
      </span>
    </li>
  );
}

export function StatsView({ state }: { state: AppState }) {
  const { data, today } = state;
  const stats = useMemo(() => dailyStatistics(data.completions), [data.completions]);
  const byDay = new Map(stats.map((stat) => [stat.day, stat]));
  const firstRecent = addDays(today, -(RECENT_DAYS - 1));
  const recent = dayRange(firstRecent, RECENT_DAYS)
    .reverse()
    .map(
      (day) =>
        byDay.get(day) ?? { day, count: 0, minutes: 0, routineMinutes: 0, oneTimeMinutes: 0 },
    );
  const older = stats.filter((stat) => stat.day < firstRecent);
  const max = Math.max(0, ...stats.map((stat) => stat.minutes));
  const totals = recent.reduce(
    (sum, stat) => ({ count: sum.count + stat.count, minutes: sum.minutes + stat.minutes }),
    { count: 0, minutes: 0 },
  );

  return (
    <div class="view">
      <header class="view__header">
        <h1>Statistik</h1>
        <p class="view__sub">Tatsächlich erledigt, nach Erledigungstag</p>
      </header>

      {stats.length === 0 ? (
        <EmptyState title="Noch nichts erledigt">
          Sobald du Aufgaben abhakst, siehst du hier pro Tag, wie viele es waren und wie viele
          Minuten sie geschätzt gedauert haben.
        </EmptyState>
      ) : (
        <>
          <section class="stat-summary" aria-label="Letzte 14 Tage">
            <div>
              <span class="stat-summary__value">{totals.count}</span>
              <span class="stat-summary__label">
                {totals.count === 1 ? 'Aufgabe' : 'Aufgaben'} in 14 Tagen
              </span>
            </div>
            <div>
              <span class="stat-summary__value">{minutesLabel(totals.minutes)}</span>
              <span class="stat-summary__label">geschätzte Minuten</span>
            </div>
          </section>
          <p class="section__note">
            Minuten sind die beim Abhaken hinterlegten Schätzungen, keine gemessene Zeit. Einmalige
            Aufgaben zählen mit, belasten aber nicht das Zeitbudget.
          </p>
          <ul class="stat-list">
            {recent.map((stat) => (
              <StatRow
                key={stat.day}
                stat={stat}
                max={max}
                label={
                  stat.day === today || stat.day === addDays(today, -1)
                    ? formatRelativeDay(stat.day, today).replace(/^./, (c) => c.toUpperCase())
                    : formatShortDate(stat.day)
                }
              />
            ))}
          </ul>
          {older.length > 0 && (
            <details class="section further">
              <summary class="section__header further__summary">
                <h2>Ältere Tage</h2>
                <span class="section__sum">{older.length}</span>
              </summary>
              <ul class="stat-list">
                {older.map((stat) => (
                  <StatRow key={stat.day} stat={stat} max={max} label={formatShortDate(stat.day)} />
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
