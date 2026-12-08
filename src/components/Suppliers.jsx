import { useMemo, useState } from 'react';
import { useApp } from '../lib/store';
import { bySupplier, sum } from '../lib/data';
import { dateLabel, money, plural } from '../lib/format';
import { go } from '../lib/route';
import { BizMark, Empty, Input, PageTitle, Select, cx } from './ui';
import { IconSearch, IconChevron } from './Icons';

const SORTS = {
  total: { label: 'Most spent', fn: (a, b) => b.total - a.total },
  owing: { label: 'Most owing', fn: (a, b) => b.owing - a.owing || b.total - a.total },
  count: { label: 'Most bills', fn: (a, b) => b.count - a.count },
  last: { label: 'Latest bill', fn: (a, b) => b.last.localeCompare(a.last) },
  name: { label: 'Name A to Z', fn: (a, b) => a.name.localeCompare(b.name) },
};

export default function Suppliers() {
  const { visible } = useApp();
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState('total');

  const all = useMemo(() => bySupplier(visible), [visible]);
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter((s) => !q || s.key.includes(q)).sort(SORTS[sortKey].fn);
  }, [all, search, sortKey]);
  const grand = sum(visible);

  const open = (s) => go('bills', { supplier: s.name });

  return (
    <div>
      <PageTitle title="Suppliers" sub={`${plural(all.length, 'supplier')} · ${money(grand)} spent in total`} />

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <IconSearch className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted" />
          <Input
            type="search"
            aria-label="Find a supplier"
            placeholder="Find a supplier"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 pl-10"
          />
        </div>
        <Select aria-label="Sort suppliers" value={sortKey} onChange={(e) => setSortKey(e.target.value)} className="h-11 sm:w-48">
          {Object.entries(SORTS).map(([k, s]) => (
            <option key={k} value={k}>
              {s.label}
            </option>
          ))}
        </Select>
      </div>

      {!list.length ? (
        <div className="mt-4 rounded-lg border border-line bg-surface">
          <Empty title="No suppliers found">Check the spelling, or pick a different business above.</Empty>
        </div>
      ) : (
        <>
          <div className="mt-4 hidden overflow-x-auto rounded-lg border border-line bg-surface md:block">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="border-b border-line bg-page/60 text-muted">
                <tr>
                  <th className="py-3 pl-5 font-medium">Supplier</th>
                  <th className="px-3 py-3 font-medium">Mostly for</th>
                  <th className="px-3 py-3 text-right font-medium">Bills</th>
                  <th className="px-3 py-3 font-medium">Last bill</th>
                  <th className="px-3 py-3 text-right font-medium">Owing</th>
                  <th className="py-3 pr-5 pl-3 text-right font-medium">Total spent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.map((s) => (
                  <tr key={s.key} onClick={() => open(s)} className="cursor-pointer hover:bg-page">
                    <td className="py-3 pl-5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          open(s);
                        }}
                        className="text-left font-medium hover:underline"
                      >
                        {s.name}
                      </button>
                    </td>
                    <td className="px-3 py-3">
                      <BizMark value={s.mainBiz} />
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{s.count}</td>
                    <td className="px-3 py-3 whitespace-nowrap tabular-nums">{dateLabel(s.last)}</td>
                    <td className={cx('px-3 py-3 text-right tabular-nums', s.owing ? 'text-owing' : 'text-muted')}>
                      {s.owing ? money(s.owing) : '—'}
                    </td>
                    <td className="py-3 pr-5 pl-3 text-right font-medium tabular-nums">{money(s.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="mt-4 divide-y divide-line rounded-lg border border-line bg-surface md:hidden">
            {list.map((s) => (
              <li key={s.key}>
                <button type="button" onClick={() => open(s)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium break-words">{s.name}</span>
                    <span className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted">
                      <BizMark value={s.mainBiz} />
                      <span>{plural(s.count, 'bill')}</span>
                      <span>last {dateLabel(s.last)}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="block font-semibold">{money(s.total)}</span>
                    {s.owing > 0 && <span className="block text-sm text-owing">{money(s.owing)} owing</span>}
                  </span>
                  <IconChevron dir="right" className="size-4 shrink-0 text-muted" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
