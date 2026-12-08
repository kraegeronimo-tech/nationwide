import { useMemo } from 'react';
import { byCategoryGrouped, sum } from '../lib/data';
import { money, pct, pctLabel } from '../lib/format';
import { Empty } from './ui';

/** Spending by category, grouped, as a list of bars with % of the total. */
export default function CategoryBreakdown({ rows, onPick }) {
  const groups = useMemo(() => byCategoryGrouped(rows), [rows]);
  const total = useMemo(() => sum(rows), [rows]);
  const biggest = Math.max(0, ...groups.flatMap((g) => g.items.map((i) => i.total)));

  if (!groups.length) return <Empty title="No spending yet">Nothing to break down for this selection.</Empty>;

  return (
    <div className="divide-y divide-line">
      {groups.map((g) => (
        <div key={g.label} className="px-5 py-4">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h3 className="font-display font-semibold">{g.label}</h3>
            <p className="text-sm text-muted tabular-nums">
              <span className="font-medium text-ink">{money(g.total)}</span> · {pctLabel(g.total, total)}
            </p>
          </div>
          <ul className="space-y-1">
            {g.items.map((c) => {
              const Tag = onPick ? 'button' : 'div';
              return (
                <li key={c.value}>
                  <Tag
                    {...(onPick ? { type: 'button', onClick: () => onPick(c.value) } : {})}
                    className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-md px-2 py-1.5 text-left hover:bg-page sm:grid-cols-[11rem_minmax(0,1fr)_7.5rem_3rem]"
                  >
                    <span className="truncate text-sm">{c.label}</span>
                    <span className="order-last col-span-2 h-2 rounded-full bg-wash sm:order-none sm:col-span-1">
                      <span
                        className="block h-full rounded-full bg-ink/80 group-hover:bg-ink"
                        style={{ width: `${Math.max(1.5, pct(c.total, biggest))}%` }}
                      />
                    </span>
                    <span className="text-right text-sm tabular-nums">
                      {money(c.total)}
                      <span className="ml-2 text-muted sm:hidden">{pctLabel(c.total, total)}</span>
                    </span>
                    <span className="hidden text-right text-sm text-muted tabular-nums sm:block">
                      {pctLabel(c.total, total)}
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
