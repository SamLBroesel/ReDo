import { useMemo, useState } from 'preact/hooks';
import type { AppState } from '../app/store';
import { formatLongDate, formatRelativeDay, weekdayOf, weekdayShort } from '../domain/dates';
import { chartDays, rollingAverage, weeklyDemand, type ChartDay } from '../domain/statistics';
import { EmptyState, Icon } from './components';
import { countLabel, minutesLabel } from './format';

const CHART_DAYS = 14;

function dayTitle(day: string, today: string): string {
  const relative = formatRelativeDay(day, today);
  return /^(heute|gestern)$/.test(relative)
    ? `${relative.replace(/^./, (c) => c.toUpperCase())}, ${formatLongDate(day)}`
    : formatLongDate(day);
}

function barLabel(stat: ChartDay, today: string): string {
  return (
    `${dayTitle(stat.day, today)}: ${minutesLabel(stat.minutes)} erledigt, ` +
    `Sollzeit ${minutesLabel(stat.target)}` +
    (stat.reached ? ', Sollzeit erreicht' : '')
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
function StatsChart({ days, today }: { days: ChartDay[]; today: string }) {
  const [selected, setSelected] = useState(today);
  const max = niceMax(Math.max(...days.map((stat) => Math.max(stat.minutes, stat.target))));
  const percent = (minutes: number) => `${(minutes / max) * 100}%`;
  const current = days.find((stat) => stat.day === selected) ?? days[days.length - 1];

  return (
    <section class="chart" aria-label="Gesamtzeit der letzten 14 Tage">
      <div class="chart__plot">
        <div class="chart__axis" aria-hidden="true">
          <span>{minutesLabel(max)}</span>
          <span>{minutesLabel(max / 2)}</span>
          <span>0</span>
        </div>
        <div class="chart__bars" role="group" aria-label="Tage">
          <span class="chart__grid chart__grid--top" aria-hidden="true" />
          <span class="chart__grid chart__grid--mid" aria-hidden="true" />
          {days.map((stat) => (
            <button
              key={stat.day}
              type="button"
              class={`chart__col${stat.day === current?.day ? ' chart__col--selected' : ''}`}
              aria-label={barLabel(stat, today)}
              aria-pressed={stat.day === current?.day}
              onClick={() => setSelected(stat.day)}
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
              </span>
              <span class="chart__day" aria-hidden="true">
                <span>{weekdayShort(weekdayOf(stat.day))}</span>
                <span>{Number(stat.day.slice(8))}.</span>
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
      </ul>

      {current && (
        <p class={`chart__detail${current.reached ? ' chart__detail--reached' : ''}`}>
          <strong>{dayTitle(current.day, today)}</strong>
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
  const totals = days.reduce(
    (sum, stat) => ({ count: sum.count + stat.count, minutes: sum.minutes + stat.minutes }),
    { count: 0, minutes: 0 },
  );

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
          <StatsChart days={days} today={today} />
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
            einmaliger ohne Zeitbudget. Sollzeit = Tagesbudget laut aktuellem Wochenprofil und
            Tagesausnahmen. Tippe auf einen Balken für Details. Der Wochenbedarf rechnet jede
            wiederkehrende Aufgabe und jedes Paket auf eine Woche um (z. B. alle 6 Monate ≈ 1/26 der
            Dauer pro Woche); einmalige Aufgaben zählen nicht.
          </p>
        </>
      )}
    </div>
  );
}
