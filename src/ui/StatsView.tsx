import { useMemo, useState } from 'preact/hooks';
import type { AppState } from '../app/store';
import {
  formatLongDate,
  formatShortDate,
  formatRelativeDay,
  weekdayOf,
  weekdayShort,
} from '../domain/dates';
import {
  chartDays,
  chartWeeks,
  rollingAverage,
  weeklyDemand,
  type ChartDay,
  type ChartWeek,
} from '../domain/statistics';
import { EmptyState, Icon } from './components';
import { countLabel, minutesLabel } from './format';

const CHART_DAYS = 14;
const CHART_WEEKS = 8;

type StatsTab = 'days' | 'weeks';

function dayTitle(day: string, today: string): string {
  const relative = formatRelativeDay(day, today);
  return /^(heute|gestern)$/.test(relative)
    ? `${relative.replace(/^./, (c) => c.toUpperCase())}, ${formatLongDate(day)}`
    : formatLongDate(day);
}

/** Gemeinsame Darstellung eines Balkens (Tag oder Woche). */
interface Bar {
  key: string;
  count: number;
  minutes: number;
  target: number;
  reached: boolean;
  title: string;
  top: string;
  bottom: string;
}

function toDayBar(stat: ChartDay, today: string): Bar {
  return {
    key: stat.day,
    count: stat.count,
    minutes: stat.minutes,
    target: stat.target,
    reached: stat.reached,
    title: dayTitle(stat.day, today),
    top: weekdayShort(weekdayOf(stat.day)),
    bottom: `${Number(stat.day.slice(8))}.`,
  };
}

function toWeekBar(stat: ChartWeek, today: string): Bar {
  const current = today >= stat.start && today <= stat.end;
  return {
    key: stat.start,
    count: stat.count,
    minutes: stat.minutes,
    target: stat.target,
    reached: stat.reached,
    title: `${formatShortDate(stat.start)} – ${formatShortDate(stat.end)}${current ? ' (laufende Woche)' : ''}`,
    top: 'ab',
    bottom: `${Number(stat.start.slice(8))}.${Number(stat.start.slice(5, 7))}.`,
  };
}

function barLabel(bar: Bar): string {
  return (
    `${bar.title}: ${minutesLabel(bar.minutes)} erledigt, ` +
    `Sollzeit ${minutesLabel(bar.target)}` +
    (bar.reached ? ', Sollzeit erreicht' : '')
  );
}

/** Rundet die Skalenobergrenze auf volle 30 bzw. 60 Minuten. */
function niceMax(value: number): number {
  if (value <= 0) return 60;
  const step = value > 180 ? 60 : 30;
  return Math.ceil(value / step) * step;
}

/**
 * Balkendiagramm der letzten 14 Tage: X-Achse Tage, Y-Achse Gesamtzeit.
 * Balken, die die Sollzeit (Tagesbudget) erreichen oder überschreiten, sind grün und tragen zusätzlich ein Häkchen.
 */
function StatsChart({
  bars,
  initial,
  label,
  groupLabel,
  needed,
}: {
  bars: Bar[];
  initial: string;
  label: string;
  groupLabel: string;
  /** Theoretisch nötige Zeit je Balken (Wochenbedarf bzw. Tagesschnitt); 0 = keine Linie. */
  needed: number;
}) {
  const [selected, setSelected] = useState(initial);
  const max = niceMax(Math.max(...bars.map((stat) => Math.max(stat.minutes, stat.target, needed))));
  const percent = (minutes: number) => `${(minutes / max) * 100}%`;
  const current = bars.find((stat) => stat.key === selected) ?? bars[bars.length - 1];

  return (
    <section class="chart" aria-label={label}>
      <div class="chart__plot">
        <div class="chart__axis" aria-hidden="true">
          <span>{minutesLabel(max)}</span>
          <span>{minutesLabel(max / 2)}</span>
          <span>0</span>
        </div>
        <div class="chart__bars" role="group" aria-label={groupLabel}>
          <span class="chart__grid chart__grid--top" aria-hidden="true" />
          <span class="chart__grid chart__grid--mid" aria-hidden="true" />
          {bars.map((stat) => (
            <button
              key={stat.key}
              type="button"
              class={`chart__col${stat.key === current?.key ? ' chart__col--selected' : ''}`}
              aria-label={barLabel(stat)}
              aria-pressed={stat.key === current?.key}
              onClick={() => setSelected(stat.key)}
            >
              <span class="chart__track" aria-hidden="true">
                {stat.minutes > 0 && (
                  <span
                    class={`chart__bar${stat.reached ? ' chart__bar--reached' : ''}`}
                    style={{ height: percent(stat.minutes) }}
                  >
                    {stat.reached && <Icon name="check" size={12} />}
                  </span>
                )}
                {stat.target > 0 && (
                  <span class="chart__target" style={{ bottom: percent(stat.target) }} />
                )}
                {needed > 0 && (
                  <span class="chart__needed" style={{ bottom: percent(needed) }} />
                )}
              </span>
              <span class="chart__day" aria-hidden="true">
                <span>{stat.top}</span>
                <span>{stat.bottom}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <ul class="chart__legend" aria-hidden="true">
        <li>
          <span class="chart__swatch" /> unter Sollzeit
        </li>
        <li>
          <span class="chart__swatch chart__swatch--reached" /> Sollzeit erreicht
        </li>
        <li>
          <span class="chart__swatch chart__swatch--target" /> Sollzeit
        </li>
        {needed > 0 && (
          <li>
            <span class="chart__swatch chart__swatch--needed" /> theoretisch nötig (
            {minutesLabel(Math.round(needed))})
          </li>
        )}
      </ul>

      {current && (
        <p class={`chart__detail${current.reached ? ' chart__detail--reached' : ''}`}>
          <strong>{current.title}</strong>
          <span>
            {countLabel(current.count, 'Aufgabe', 'Aufgaben')} · {minutesLabel(current.minutes)} ·
            Sollzeit {minutesLabel(current.target)}
          </span>
          {current.reached && (
            <span class="chart__praise">
              <Icon name="check" size={16} /> Sollzeit geschafft – stark!
            </span>
          )}
        </p>
      )}
    </section>
  );
}

export function StatsView({ state }: { state: AppState }) {
  const { data, today } = state;
  const days = useMemo(
    () => chartDays(data.completions, data.budget, today, CHART_DAYS),
    [data.completions, data.budget, today],
  );
  const weeks = useMemo(
    () => chartWeeks(data.completions, data.budget, today, CHART_WEEKS),
    [data.completions, data.budget, today],
  );
  const dayBars = useMemo(() => days.map((stat) => toDayBar(stat, today)), [days, today]);
  const weekBars = useMemo(() => weeks.map((stat) => toWeekBar(stat, today)), [weeks, today]);
  const [tab, setTab] = useState<StatsTab>('days');
  const rolling = useMemo(
    () => rollingAverage(data.completions, data.budget, today, 7),
    [data.completions, data.budget, today],
  );
  const demand = useMemo(
    () => weeklyDemand(data.tasks, data.packages, data.budget),
    [data.tasks, data.packages, data.budget],
  );
  const hasAny = useMemo(
    () => data.completions.some((completion) => !completion.skipped),
    [data.completions],
  );
  const shown = tab === 'days' ? days : weeks;
  const totals = shown.reduce(
    (sum, stat) => ({ count: sum.count + stat.count, minutes: sum.minutes + stat.minutes }),
    { count: 0, minutes: 0 },
  );
  const periodLabel = tab === 'days' ? '14 Tagen' : `${CHART_WEEKS} Wochen`;

  return (
    <div class="view">
      <header class="view__header">
        <h1>Statistik</h1>
        <p class="view__sub">Tatsächlich erledigt, nach Erledigungstag</p>
      </header>

      {!hasAny ? (
        <EmptyState title="Noch nichts erledigt">
          Sobald du Aufgaben abhakst, siehst du hier pro Tag als Balken, wie viele Minuten du
          geschafft hast – und ob du über deiner Sollzeit lagst.
        </EmptyState>
      ) : (
        <>
          <div class="segmented" role="tablist" aria-label="Zeitraum der Statistik">
            {(
              [
                ['days', 'Tagesstatistik'],
                ['weeks', 'Wochenstatistik'],
              ] as const
            ).map(([id, text]) => (
              <button
                key={id}
                type="button"
                role="tab"
                class="segmented__tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
              >
                {text}
              </button>
            ))}
          </div>
          <section class="stat-summary" aria-label={`Letzte ${periodLabel}`}>
            <div>
              <span class="stat-summary__value">{totals.count}</span>
              <span class="stat-summary__label">
                {totals.count === 1 ? 'Aufgabe' : 'Aufgaben'} in {periodLabel}
              </span>
            </div>
            <div>
              <span class="stat-summary__value">{minutesLabel(totals.minutes)}</span>
              <span class="stat-summary__label">geschätzte Minuten</span>
            </div>
          </section>
          {tab === 'days' ? (
            <StatsChart
              key="days"
              bars={dayBars}
              initial={today}
              label="Gesamtzeit der letzten 14 Tage"
              groupLabel="Tage"
              needed={demand.minutesPerWeek / 7}
            />
          ) : (
            <StatsChart
              key="weeks"
              bars={weekBars}
              initial={weekBars[weekBars.length - 1]?.key ?? today}
              label={`Gesamtzeit der letzten ${CHART_WEEKS} Wochen`}
              groupLabel="Wochen"
              needed={demand.minutesPerWeek}
            />
          )}
          <section class="stat-summary" aria-label="Gleitender Durchschnitt der letzten 7 Tage">
            <div>
              <span class="stat-summary__value">{minutesLabel(Math.round(rolling.average))}</span>
              <span class="stat-summary__label">pro Tag im Schnitt (letzte 7 Tage)</span>
            </div>
            <div>
              <span class="stat-summary__value">
                {minutesLabel(Math.round(rolling.targetAverage))}
              </span>
              <span class="stat-summary__label">Soll pro Tag im Schnitt</span>
            </div>
          </section>
          <p class={`chart__detail${rolling.difference >= 0 ? ' chart__detail--reached' : ''}`}>
            {rolling.targetAverage === 0 ? (
              <span>Kein Tagesbudget gesetzt – kein Soll-Vergleich möglich.</span>
            ) : rolling.difference >= 0 ? (
              <span class="chart__praise">
                <Icon name="check" size={16} /> Über Soll:{' '}
                {minutesLabel(Math.round(rolling.difference))} mehr pro Tag als geplant
              </span>
            ) : (
              <span>
                Unter Soll: {minutesLabel(Math.round(-rolling.difference))} weniger pro Tag als
                geplant
              </span>
            )}
          </p>
          <section class="stat-summary" aria-label="Reicht das Wochenbudget?">
            <div>
              <span class="stat-summary__value">
                {minutesLabel(Math.round(demand.minutesPerWeek))}
              </span>
              <span class="stat-summary__label">
                nötig pro Woche für alle wiederkehrenden Aufgaben
              </span>
            </div>
            <div>
              <span class="stat-summary__value">{minutesLabel(demand.budgetPerWeek)}</span>
              <span class="stat-summary__label">Wochenbudget</span>
            </div>
          </section>
          <p class={`chart__detail${demand.enough ? ' chart__detail--reached' : ''}`}>
            {demand.units === 0 ? (
              <span>Keine wiederkehrenden Aufgaben angelegt.</span>
            ) : demand.enough ? (
              <span class="chart__praise">
                <Icon name="check" size={16} /> Das Wochenbudget reicht:{' '}
                {minutesLabel(Math.round(demand.surplus))} Puffer pro Woche
              </span>
            ) : (
              <span>
                Das Wochenbudget reicht im Schnitt nicht: es fehlen{' '}
                {minutesLabel(Math.round(-demand.surplus))} pro Woche
              </span>
            )}
          </p>
          <p class="section__note">
            Gesamtzeit = beim Abhaken hinterlegte Schätzungen aller erledigten Aufgaben, auch
            einmaliger ohne Zeitbudget. Sollzeit = Tages- bzw. Wochenbudget (Summe Montag–Sonntag)
            laut aktuellem Wochenprofil und Tagesausnahmen. Die Wochenstatistik zeigt Kalenderwochen
            (Montag–Sonntag), die letzte ist die laufende. Tippe auf einen Balken für Details. Die
            Linie „theoretisch nötig“ zeigt diesen Wochenbedarf (im Tagesdiagramm als Tagesschnitt). Der
            Wochenbedarf rechnet jede wiederkehrende Aufgabe und jedes Paket auf eine Woche um (z.
            B. alle 6 Monate ≈ 1/26 der Dauer pro Woche); einmalige Aufgaben zählen nicht.
          </p>
        </>
      )}
    </div>
  );
}
