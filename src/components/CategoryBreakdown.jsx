import { useMemo } from 'react';
import { byCategoryGrouped, incomeByCategoryGrouped, sum, trading } from '../lib/data';
import { money, pct, pctLabel } from '../lib/format';
import { Empty } from './ui';

/** Spending by category, grouped, as a list of bars with % of the total. */
export default function CategoryBreakdown({ rows, onPick, income = false }) {
  const groups = useMemo(() => (income ? incomeByCategoryGrouped(rows) : byCategoryGrouped(rows)), [rows, income]);
  // For income, % is of trading income only; money that isn't income shows no %.
  const total = useMemo(() => (income ? sum(trading(rows)) : sum(rows)), [rows, income]);
  const biggest = Math.max(0, ...groups.flatMap((g) => g.items.map((i) => i.total)));

  if (!groups.length)
    return income ? (
      <Empty title="No income in this period">Add income or ask Claude to load the bank deposits.</Empty>
    ) : (
      <Empty title="No spending yet">Nothing to break down for this selection.</Empty>
    );
  const share = (g, v) => (g.trading === false ? 'not counted' : pctLabel(v, total));

  return (
    <div className="divide-y divide-line">
      {groups.map((g) => (
        <div key={g.label} className="px-5 py-4">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h3 className="font-display font-semibold">{g.label}</h3>
            <p className="text-sm text-muted tabular-nums">
              <span className={income && g.trading !== false ? 'font-medium text-moneyin' : 'font-medium text-ink'}>{money(g.total)}</span> · {share(g, g.total)}
            </p>
          </div>
          <ul className="space-y-1">
            {g.items.map((c) => {
              const Tag = onPick ? 'button' : 'div';
              return (
                <li key={c.value}>
                  <Tag
                    {...(onPick ? { type: 'button', onClick: () => onPick(c.value) } : {})}
                    className={
                      'group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-md px-2 py-1.5 text-left hover:bg-page ' +
                      (income ? 'sm:grid-cols-[11rem_minmax(0,1fr)_7.5rem_5.5rem]' : 'sm:grid-cols-[11rem_minmax(0,1fr)_7.5rem_3rem]')
                    }
                  >
                    <span className="truncate text-sm">{c.label}</span>
                    <span className="order-last col-span-2 h-2 rounded-full bg-wash sm:order-none sm:col-span-1">
                      <span
                        className={
                          'block h-full rounded-full ' +
                          (income ? (g.trading === false ? 'bg-muted/50' : 'bg-moneyin') : 'bg-ink/80 group-hover:bg-ink')
                        }
                        style={{ width: `${Math.max(1.5, pct(c.total, biggest))}%` }}
                      />
                    </span>
                    <span className="text-right text-sm tabular-nums">
                      {money(c.total)}
                      <span className="ml-2 text-muted sm:hidden">{share(g, c.total)}</span>
                    </span>
                    <span className="hidden text-right text-sm text-muted tabular-nums sm:block">
                      {share(g, c.total)}
                    </span>
                  </Tag>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
