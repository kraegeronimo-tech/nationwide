import { useMemo, useState } from 'react';
import { useApp } from '../lib/store';
import { BUSINESSES, INCOME_GROUPS, bizMeta, incKey, incLabel, isTrading } from '../lib/constants';
import { downloadText, incomeToCsv, isInvoiced, sortIncome, sum, trading } from '../lib/data';
import { dateLabel, money, monthKey, monthLabel, plural, todayISO } from '../lib/format';
import {
  Button, Input, Select, IncomeCategoryOptions, IncomeStatusBadge, BizMark, Empty, PageTitle, Confirm, Spinner, cx,
} from './ui';
import { SortTh, BulkSelect } from './Bills';
import { IconSearch, IconDownload, IconChevron, IconPaperclip, IconPlus } from './Icons';

const PAGE_SIZE = 50;

const BLANK = { search: '', category: 'all', status: 'all', when: 'any', from: '', to: '' };

export default function Income() {
  const { income, visibleIncome: visible, incomeError, isAdmin, actions, notify, openIncome, openIncomeForm, biz, reload } =
    useApp();
  const [flt, setFltState] = useState(BLANK);
  const [sort, setSort] = useState({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const setFlt = (patch) => {
    setFltState((f) => ({ ...f, ...patch }));
    setPage(0);
  };

  const months = useMemo(
    () => [...new Set(visible.map((r) => monthKey(r.received_date)).filter(Boolean))].sort().reverse(),
    [visible],
  );

  const filtered = useMemo(() => {
    const q = flt.search.trim().toLowerCase();
    return visible.filter((r) => {
      if (flt.category === 'trading' && !isTrading(r.category)) return false;
      if (flt.category === 'nontrading' && isTrading(r.category)) return false;
      if (!['all', 'trading', 'nontrading'].includes(flt.category) && incKey(r.category) !== flt.category) return false;
      if (flt.status !== 'all' && (r.status || 'received') !== flt.status) return false;
      if (flt.when === 'custom') {
        if (flt.from && (r.received_date || '') < flt.from) return false;
        if (flt.to && (r.received_date || '') > flt.to) return false;
      } else if (flt.when !== 'any' && monthKey(r.received_date) !== flt.when) return false;
      if (q) {
        const hay = `${r.source || ''} ${r.description || ''} ${r.reference || ''} ${r.notes || ''} ${r.method || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [visible, flt]);

  const sorted = useMemo(() => sortIncome(filtered, sort.key, sort.dir), [filtered, sort]);
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const pageRows = sorted.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const tradingTotal = sum(trading(filtered));
  const notIncome = sum(filtered.filter((r) => !isTrading(r.category)));
  const toCome = sum(trading(filtered).filter(isInvoiced));
  const chosen = filtered.filter((r) => selected.has(r.id));
  const allOnPage = pageRows.length > 0 && pageRows.every((r) => selected.has(r.id));
  const hasFilters = flt.search || flt.category !== 'all' || flt.status !== 'all' || flt.when !== 'any';

  const toggleSort = (key) =>
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'source' || key === 'category' ? 'asc' : 'desc' },
    );
  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const togglePage = () =>
    setSelected((s) => {
      const n = new Set(s);
      if (allOnPage) pageRows.forEach((r) => n.delete(r.id));
      else pageRows.forEach((r) => n.add(r.id));
      return n;
    });

  const runBulk = async (label, fn, done) => {
    const ids = chosen.map((r) => r.id);
    setBulkBusy(label);
    try {
      const failed = await actions.bulk(ids, fn);
      if (failed) notify(`${ids.length - failed} done, ${failed} didn’t save. Try those again.`, 'error');
      else notify(done(ids.length));
      setSelected(new Set());
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBulkBusy('');
      setConfirmDelete(false);
    }
  };

  const removeOne = (id) => {
    setSelected(new Set([id]));
    setConfirmDelete(true);
  };

  const exportCsv = () => {
    const bizPart = biz === 'all' ? 'all' : bizMeta(biz).label.toLowerCase().replace(/\W+/g, '-');
    downloadText(incomeToCsv(sorted), `npi-income-${bizPart}-${todayISO()}.csv`);
  };

  const header = (
    <PageTitle
      title="Income"
      sub={`Money in${biz === 'all' ? ' across all businesses' : ` for ${bizMeta(biz).label}`} · ${plural(visible.length, 'entry', 'entries')}`}
      actions={
        <>
          <Button onClick={exportCsv} disabled={!sorted.length}>
            <IconDownload className="size-4" />
            Download CSV
          </Button>
          {isAdmin && (
            <span className="hidden lg:contents">
              <Button variant="primary" onClick={() => openIncomeForm()}>
                <IconPlus className="size-4" />
                Add income
              </Button>
            </span>
          )}
        </>
      }
    />
  );

  if (incomeError && !income.length) {
    return (
      <div>
        {header}
        <div className="rounded-lg border border-line bg-surface px-6 py-10">
          <p className="font-display text-lg font-semibold">Couldn’t load the income</p>
          <p className="mt-1 text-muted">{incomeError}</p>
          <Button className="mt-4" variant="primary" onClick={reload}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (!income.length) {
    return (
      <div>
        {header}
        <div className="rounded-lg border border-line bg-surface">
          <Empty title="No income added yet">Add income or ask Claude to load the bank deposits.</Empty>
          {isAdmin && (
            <div className="-mt-6 flex justify-center pb-10">
              <Button variant="primary" onClick={() => openIncomeForm()}>
                <IconPlus className="size-4" />
                Add income
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      {header}

      {/* Filters */}
      <div className="space-y-3">
        <div className="relative">
          <IconSearch className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted" />
          <Input
            type="search"
            aria-label="Search income"
            placeholder="Search who paid, description, reference or notes"
            value={flt.search}
            onChange={(e) => setFlt({ search: e.target.value })}
            className="h-11 pl-10"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          <Select aria-label="Category" value={flt.category} onChange={(e) => setFlt({ category: e.target.value })}>
            <option value="all">Every category</option>
            <option value="trading">All trading income</option>
            <option value="nontrading">All money that isn’t income</option>
            <IncomeCategoryOptions />
          </Select>
          <Select aria-label="Status" value={flt.status} onChange={(e) => setFlt({ status: e.target.value })}>
            <option value="all">Received and to come</option>
            <option value="received">Received</option>
            <option value="invoiced">Still to come in</option>
          </Select>
          <Select
            aria-label="When"
            value={flt.when}
            onChange={(e) => setFlt({ when: e.target.value })}
            className="col-span-2 md:col-span-1"
          >
            <option value="any">Any time</option>
            <option value="custom">Pick dates…</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m, true)}
              </option>
            ))}
          </Select>
        </div>
        {flt.when === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label className="flex items-center gap-2">
              From
              <Input type="date" value={flt.from} onChange={(e) => setFlt({ from: e.target.value })} className="w-auto" />
            </label>
            <label className="flex items-center gap-2">
              to
              <Input type="date" value={flt.to} onChange={(e) => setFlt({ to: e.target.value })} className="w-auto" />
            </label>
          </div>
        )}
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setFltState(BLANK);
              setPage(0);
            }}
            className="rounded px-2 py-1 text-sm font-medium text-resort hover:underline"
          >
            Clear all filters
          </button>
        )}
      </div>

      {/* Totals */}
      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line pb-3">
        <p className="text-muted">
          <span className="font-display text-xl font-bold text-moneyin tabular-nums">{money(tradingTotal)}</span> income
          across {plural(filtered.length, 'entry', 'entries')}
        </p>
        <p className="flex flex-wrap gap-x-4 text-sm tabular-nums">
          {toCome > 0 && <span className="text-owing">{money(toCome)} still to come in</span>}
          {notIncome > 0 && <span className="text-muted">{money(notIncome)} not counted as income</span>}
        </p>
      </div>

      {/* Bulk bar */}
      {isAdmin && chosen.length > 0 && !confirmDelete && (
        <div className="sticky top-[65px] z-20 mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-ink bg-ink px-3 py-2.5 text-white lg:top-3">
          <span className="mr-1 text-sm font-medium">
            {chosen.length} picked · {money(sum(chosen))}
          </span>
          <BulkSelect
            label="Move to business"
            disabled={!!bulkBusy}
            onPick={(v) =>
              runBulk(
                'biz',
                (id) => actions.income.update(id, { business_unit: v }),
                (n) => `${plural(n, 'entry', 'entries')} moved to ${bizMeta(v).label}`,
              )
            }
          >
            {BUSINESSES.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </BulkSelect>
          <BulkSelect
            label="Change category"
            disabled={!!bulkBusy}
            onPick={(v) =>
              runBulk(
                'cat',
                (id) => actions.income.update(id, { category: v }),
                (n) => `${plural(n, 'entry', 'entries')} now in ${incLabel(v)}`,
              )
            }
          >
            {INCOME_GROUPS.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.items.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </optgroup>
            ))}
          </BulkSelect>
          <Button size="sm" variant="danger" disabled={!!bulkBusy} onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="ml-auto rounded px-2 py-1 text-sm text-white/80 hover:text-white"
          >
            Clear
          </button>
          {(bulkBusy === 'biz' || bulkBusy === 'cat') && <Spinner className="size-4" />}
        </div>
      )}

      {!sorted.length ? (
        <div className="mt-4 rounded-lg border border-line bg-surface">
          <Empty title="Nothing matches">Try a different search or clear the filters.</Empty>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="mt-4 hidden overflow-x-auto rounded-lg border border-line bg-surface md:block">
            <table className="w-full min-w-[52rem] text-left text-sm">
              <thead className="border-b border-line bg-page/60 text-muted">
                <tr>
                  {isAdmin && (
                    <th className="w-10 py-3 pl-4">
                      <input type="checkbox" aria-label="Pick every entry on this page" checked={allOnPage} onChange={togglePage} className="size-4" />
                    </th>
                  )}
                  <SortTh k="date" sort={sort} onSort={toggleSort} className={isAdmin ? 'pl-2' : 'pl-5'}>Date</SortTh>
                  <SortTh k="source" sort={sort} onSort={toggleSort}>From</SortTh>
                  <th className="px-3 py-3 font-medium">Business</th>
                  <SortTh k="category" sort={sort} onSort={toggleSort}>Category</SortTh>
                  <th className="hidden px-3 py-3 font-medium 2xl:table-cell">Method</th>
                  <SortTh k="status" sort={sort} onSort={toggleSort}>Status</SortTh>
                  <SortTh k="amount" sort={sort} onSort={toggleSort} className="pr-5" align="right">Amount</SortTh>
                  {isAdmin && <th className="w-20 py-3 pr-4"><span className="sr-only">Remove</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pageRows.map((r) => {
                  const on = selected.has(r.id);
                  const counts = isTrading(r.category);
                  return (
                    <tr
                      key={r.id}
                      onClick={() => openIncome(r.id)}
                      className={cx('cursor-pointer align-top hover:bg-page', on && 'bg-[#eef4f3]')}
                    >
                      {isAdmin && (
                        <td className="py-3 pl-4" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" aria-label={`Pick ${r.source}`} checked={on} onChange={() => toggle(r.id)} className="size-4" />
                        </td>
                      )}
                      <td className={cx('py-3 pr-3 whitespace-nowrap tabular-nums', isAdmin ? 'pl-2' : 'pl-5')}>
                        {dateLabel(r.received_date)}
                      </td>
                      <td className="max-w-[18rem] px-3 py-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openIncome(r.id);
                          }}
                          className="flex items-center gap-1.5 text-left font-medium text-ink hover:underline"
                        >
                          {r.source}
                          {r.file_url && <IconPaperclip className="size-3.5 shrink-0 text-muted" aria-label="Has a file" />}
                        </button>
                        {r.description && <p className="mt-0.5 truncate text-muted">{r.description}</p>}
                      </td>
                      <td className="px-3 py-3">
                        <BizMark value={r.business_unit} />
                      </td>
                      <td className="px-3 py-3">
                        {incLabel(r.category)}
                        {!counts && <span className="block text-xs text-muted">Not counted as income</span>}
                      </td>
                      <td className="hidden max-w-[10rem] truncate px-3 py-3 text-muted capitalize 2xl:table-cell">{r.method || '—'}</td>
                      <td className="px-3 py-3">
                        <IncomeStatusBadge status={r.status} />
                      </td>
                      <td
                        className={cx(
                          'py-3 pr-5 pl-3 text-right font-medium whitespace-nowrap tabular-nums',
                          counts ? 'text-moneyin' : 'text-muted',
                        )}
                      >
                        {money(r.amount)}
                      </td>
                      {isAdmin && (
                        <td className="py-2.5 pr-4" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => removeOne(r.id)}
                            className="rounded px-2 py-1 text-sm text-overdue hover:bg-[#fbeceb]"
                          >
                            Remove
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-line bg-page/60">
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="py-3 pl-5 text-muted">
                    Income in the {plural(filtered.length, 'entry', 'entries')} shown
                  </td>
                  <td className="hidden 2xl:table-cell" />
                  <td className="py-3 pr-5 text-right font-semibold text-moneyin tabular-nums">{money(tradingTotal)}</td>
                  {isAdmin && <td />}
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Phone cards */}
          <ul className="mt-4 space-y-2 md:hidden">
            {pageRows.map((r) => {
              const b = bizMeta(r.business_unit);
              const on = selected.has(r.id);
              const counts = isTrading(r.category);
              return (
                <li
                  key={r.id}
                  className={cx('flex rounded-lg border bg-surface', on ? 'border-ink' : 'border-line')}
                  style={{ boxShadow: `inset 4px 0 0 ${b.color}` }}
                >
                  {isAdmin && (
                    <label className="flex items-start py-4 pl-4">
                      <input type="checkbox" aria-label={`Pick ${r.source}`} checked={on} onChange={() => toggle(r.id)} className="size-4" />
                    </label>
                  )}
                  <button type="button" onClick={() => openIncome(r.id)} className="min-w-0 flex-1 px-4 py-3 text-left">
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0 font-medium break-words">{r.source}</span>
                      <span className={cx('shrink-0 font-semibold tabular-nums', counts ? 'text-moneyin' : 'text-muted')}>
                        {money(r.amount)}
                      </span>
                    </span>
                    {r.description && <span className="mt-0.5 block truncate text-sm text-muted">{r.description}</span>}
                    <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                      <span className="tabular-nums">{dateLabel(r.received_date)}</span>
                      <span>{incLabel(r.category)}</span>
                      <IncomeStatusBadge status={r.status} />
                    </span>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => removeOne(r.id)}
                      className="self-start px-3 py-3 text-sm text-overdue"
                    >
                      Remove
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Pages */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
            <p className="tabular-nums">
              Showing {safePage * PAGE_SIZE + 1}–{Math.min(sorted.length, (safePage + 1) * PAGE_SIZE)} of{' '}
              {sorted.length.toLocaleString('en-AU')}
            </p>
            {pages > 1 && (
              <div className="flex items-center gap-2">
                <Button size="sm" disabled={safePage === 0} onClick={() => { setPage(safePage - 1); window.scrollTo({ top: 0 }); }}>
                  <IconChevron dir="left" className="size-4" />
                  Back
                </Button>
                <span className="tabular-nums">
                  Page {safePage + 1} of {pages}
                </span>
                <Button size="sm" disabled={safePage >= pages - 1} onClick={() => { setPage(safePage + 1); window.scrollTo({ top: 0 }); }}>
                  Next
                  <IconChevron dir="right" className="size-4" />
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      <Confirm
        open={confirmDelete}
        title={`Delete ${plural(chosen.length, 'entry', 'entries')}?`}
        confirmLabel={`Delete ${plural(chosen.length, 'entry', 'entries')}`}
        busy={bulkBusy === 'delete'}
        onCancel={() => {
          setConfirmDelete(false);
          if (chosen.length === 1) setSelected(new Set());
        }}
        onConfirm={() => runBulk('delete', (id) => actions.income.remove(id), (n) => `${plural(n, 'entry', 'entries')} deleted`)}
      >
        That’s {money(sum(chosen))} of money in taken off the books. Attached files are deleted too. This can’t be undone.
      </Confirm>
    </div>
  );
}
