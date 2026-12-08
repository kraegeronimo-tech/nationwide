import { useMemo, useState } from 'react';
import { BUSINESSES, FIRST_MONTH } from '../lib/constants';
import { byMonth } from '../lib/data';
import { money, moneyAxis, monthLabel, monthRange, monthShort, thisMonthKey, monthKey } from '../lib/format';
import { cx } from './ui';

function niceStep(raw) {
  if (raw <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return m * pow;
}

/** Stacked monthly spend by business, from the first month to now. */
export default function MonthlyChart({ rows, biz }) {
  const data = useMemo(() => byMonth(rows), [rows]);
  const months = useMemo(() => {
    const keys = rows.map((r) => monthKey(r.invoice_date)).filter(Boolean).sort();
    const first = keys[0] && keys[0] < FIRST_MONTH ? keys[0] : FIRST_MONTH;
    const now = thisMonthKey();
    const last = keys.length && keys[keys.length - 1] > now ? keys[keys.length - 1] : now;
    return monthRange(first, last);
  }, [rows]);
  const [active, setActive] = useState(null);

  const max = Math.max(0, ...months.map((m) => data[m]?.total || 0));
  const step = niceStep(max / 4);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks = [];
  for (let v = 0; v <= top + 0.001; v += step) ticks.push(v);

  const shown = active ?? months[months.length - 1];
  const shownData = data[shown] || { total: 0 };
  const series = biz === 'all' ? BUSINESSES : BUSINESSES.filter((b) => b.value === biz);
  const avg = months.length ? months.reduce((s, m) => s + (data[m]?.total || 0), 0) / months.length : 0;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 px-5 pt-4">
        <p className="text-sm text-muted">
          <span className="font-display text-base font-semibold text-ink">{monthLabel(shown, true)}</span>{' '}
          <span className="ml-1 text-ink tabular-nums">{money(shownData.total)}</span>
        </p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {series.map((b) => (
            <li key={b.value} className="flex items-center gap-1.5">
              <span className="inline-block size-2.5 rounded-[2px]" style={{ background: b.color }} />
              <span className="text-muted">{b.label}</span>
              {biz === 'all' && <span className="tabular-nums">{money(shownData[b.value] || 0)}</span>}
            </li>
          ))}
        </ul>
      </div>

      <div className="relative mt-4 mr-4 ml-14 h-56 sm:ml-16">
        {/* grid lines */}
        {ticks.map((t) => (
          <div
            key={t}
            className="absolute inset-x-0 border-t border-line"
            style={{ bottom: `${(t / top) * 100}%`, borderStyle: t === 0 ? 'solid' : 'dashed' }}
          >
            <span className="absolute -top-2.5 -left-14 w-12 text-right text-xs text-muted tabular-nums sm:-left-16 sm:w-14">
              {moneyAxis(t)}
            </span>
          </div>
        ))}
        {/* average line */}
        {avg > 0 && (
          <div
            className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dotted border-ink/45"
            style={{ bottom: `${(avg / top) * 100}%` }}
          >
            <span className="absolute -top-5 right-0 bg-surface/90 px-1 text-xs text-muted">
              monthly average {moneyAxis(avg)}
            </span>
          </div>
        )}
        {/* bars */}
        <div className="absolute inset-0 flex items-end gap-[3px] sm:gap-1.5">
          {months.map((m) => {
            const d = data[m] || { total: 0 };
            const isOn = m === shown;
            return (
              <button
                key={m}
                type="button"
                onMouseEnter={() => setActive(m)}
                onFocus={() => setActive(m)}
                onClick={() => setActive(m)}
                aria-label={`${monthLabel(m, true)}: ${money(d.total)}`}
                aria-pressed={isOn}
                className="group relative flex h-full min-w-0 flex-1 flex-col-reverse rounded-t-[3px] focus-visible:outline-offset-1"
              >
                <span
                  aria-hidden="true"
                  className={cx('absolute inset-0 rounded-t-[3px]', isOn ? 'bg-wash' : 'group-hover:bg-page')}
                />
                {series.map((b) => {
                  const v = d[b.value] || 0;
                  if (!v) return null;
                  return (
                    <span
                      key={b.value}
                      aria-hidden="true"
                      className="relative block w-full last:rounded-t-[3px]"
                      style={{ height: `${(v / top) * 100}%`, background: b.color, opacity: isOn || !active ? 1 : 0.78 }}
                    />
                  );
                })}
              </button>
            );
          })}
        </div>
      </div>

      {/* month labels */}
      <div className="mt-2 mr-4 ml-14 flex gap-[3px] pb-4 sm:ml-16 sm:gap-1.5" aria-hidden="true">
        {months.map((m, i) => {
          const isJan = m.endsWith('-01');
          return (
            <div key={m} className="min-w-0 flex-1 text-center text-[11px] leading-tight text-muted">
              <span className={cx('sm:hidden', m === shown && 'font-semibold text-ink')}>{monthShort(m)[0]}</span>
              <span className={cx('hidden sm:inline', m === shown && 'font-semibold text-ink')}>{monthShort(m)}</span>
              {(isJan || i === 0) && <span className="block font-medium text-ink">{`’${m.slice(2, 4)}`}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
