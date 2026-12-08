import { useMemo, useState } from 'react';
import { useApp } from '../lib/store';
import { BUSINESSES, bizMeta, catKey, catLabel, CATEGORY_GROUPS } from '../lib/constants';
import { isOwing, rowsToCsv, downloadText, sortRows, sum } from '../lib/data';
import { dateLabel, money, monthKey, monthLabel, plural, todayISO } from '../lib/format';
import { go } from '../lib/route';
import {
  Button, Input, Select, CategoryOptions, StatusBadge, BizMark, Empty, PageTitle, Confirm, Spinner, cx,
} from './ui';
import { IconSearch, IconDownload, IconClose, IconChevron, IconSort, IconCheck, IconPaperclip, IconPlus } from './Icons';

const PAGE_SIZE = 50;
const NOT_RECORDED = '__none__';

function initialFilters(query) {
  return {
    search: '',
    category: query.category || 'all',
    status: query.status || 'all',
    when: 'any', // 'any' | 'YYYY-MM' | 'custom'
    from: '',
    to: '',
    paidBy: 'all',
    supplier: query.supplier || '',
  };
}

export default function Bills({ query }) {
  const { visible, isAdmin, actions, notify, openBill, openForm, biz } = useApp();
  const [flt, setFltState] = useState(() => initialFilters(query));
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
    () => [...new Set(visible.map((r) => monthKey(r.invoice_date)).filter(Boolean))].sort().reverse(),
    [visible],
  );
  const paidByValues = useMemo(
    () => [...new Set(visible.map((r) => r.paid_by).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [visible],
  );

  const filtered = useMemo(() => {
    const q = flt.search.trim().toLowerCase();
    const sup = flt.supplier.trim().toLowerCase();
    return visible.filter((r) => {
      if (sup && (r.supplier || '').trim().toLowerCase() !== sup) return false;
      if (flt.category !== 'all' && catKey(r.category) !== flt.category) return false;
      if (flt.status === 'owing' && !isOwing(r)) return false;
      if (['paid', 'unpaid', 'overdue'].includes(flt.status) && r.status !== flt.status) return false;
      if (flt.when === 'custom') {
        if (flt.from && (r.invoice_date || '') < flt.from) return false;
        if (flt.to && (r.invoice_date || '') > flt.to) return false;
      } else if (flt.when !== 'any' && monthKey(r.invoice_date) !== flt.when) return false;
      if (flt.paidBy === NOT_RECORDED && r.paid_by) return false;
      if (flt.paidBy !== 'all' && flt.paidBy !== NOT_RECORDED && r.paid_by !== flt.paidBy) return false;
      if (q) {
        const hay = `${r.supplier || ''} ${r.description || ''} ${r.invoice_number || ''} ${r.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [visible, flt]);

  const sorted = useMemo(() => sortRows(filtered, sort.key, sort.dir), [filtered, sort]);
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, pages - 1);
  const pageRows = sorted.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const total = sum(filtered);
  const owing = sum(filtered.filter(isOwing));
  const chosen = filtered.filter((r) => selected.has(r.id));
  const allOnPage = pageRows.length > 0 && pageRows.every((r) => selected.has(r.id));

  const hasFilters =
    flt.search || flt.category !== 'all' || flt.status !== 'all' || flt.when !== 'any' || flt.paidBy !== 'all' || flt.supplier;

  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'supplier' || key === 'category' ? 'asc' : 'desc' }));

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

  const exportCsv = () => {
    const bizPart = biz === 'all' ? 'all' : bizMeta(biz).label.toLowerCase().replace(/\W+/g, '-');
    downloadText(rowsToCsv(sorted), `npi-bills-${bizPart}-${todayISO()}.csv`);
  };

  return (
    <div>
      <PageTitle
        title="Bills"
        sub={`${plural(visible.length, 'bill')}${biz === 'all' ? ' across all businesses' : ` for ${bizMeta(biz).label}`}`}
        actions={
          <>
            <Button onClick={exportCsv} disabled={!sorted.length}>
              <IconDownload className="size-4" />
              Download CSV
            </Button>
            {isAdmin && (
              <span className="hidden lg:contents">
                <Button variant="primary" onClick={() => openForm()}>
                  <IconPlus className="size-4" />
                  Add a bill
                </Button>
              </span>
            )}
          </>
        }
      />

      {/* Filters */}
      <div className="space-y-3">
        <div className="relative">
          <IconSearch className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted" />
          <Input
            type="search"
            aria-label="Search bills"
            placeholder="Search supplier, description, invoice no. or notes"
            value={flt.search}
            onChange={(e) => setFlt({ search: e.target.value })}
            className="h-11 pl-10"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Select aria-label="Category" value={flt.category} onChange={(e) => setFlt({ category: e.target.value })}>
            <option value="all">Every category</option>
            <CategoryOptions />
          </Select>
          <Select aria-label="Status" value={flt.status} onChange={(e) => setFlt({ status: e.target.value })}>
            <option value="all">Paid and owing</option>
            <option value="owing">Still owing (all)</option>
            <option value="overdue">Overdue only</option>
            <option value="unpaid">Owing, not overdue</option>
            <option value="paid">Paid</option>
          </Select>
          <Select aria-label="When" value={flt.when} onChange={(e) => setFlt({ when: e.target.value })}>
            <option value="any">Any time</option>
            <option value="custom">Pick dates…</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m, true)}
              </option>
            ))}
          </Select>
          <Select aria-label="Paid by" value={flt.paidBy} onChange={(e) => setFlt({ paidBy: e.target.value })}>
            <option value="all">Paid by anyone</option>
            {paidByValues.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
            <option value={NOT_RECORDED}>Not recorded</option>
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
        {(flt.supplier || hasFilters) && (
          <div className="flex flex-wrap items-center gap-2">
            {flt.supplier && (
              <span className="inline-flex items-center gap-1 rounded-md border border-line bg-surface py-1 pr-1 pl-3 text-sm">
                Supplier: <span className="font-medium">{flt.supplier}</span>
                <button
                  type="button"
                  aria-label="Show all suppliers"
                  onClick={() => {
                    setFlt({ supplier: '' });
                    go('bills');
                  }}
                  className="grid size-6 place-items-center rounded text-muted hover:bg-wash hover:text-ink"
                >
                  <IconClose className="size-3.5" />
                </button>
              </span>
            )}
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setFltState(initialFilters({}));
                  setPage(0);
                  if (query.supplier || query.category || query.status) go('bills');
                }}
                className="rounded px-2 py-1 text-sm font-medium text-resort hover:underline"
              >
                Clear all filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Totals of what's shown */}
      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line pb-3">
        <p className="text-muted">
          <span className="font-display text-xl font-bold text-ink tabular-nums">{money(total)}</span>{' '}
          across {plural(filtered.length, 'bill')}
        </p>
        <p className={cx('text-sm tabular-nums', owing ? 'text-owing' : 'text-muted')}>
          {owing ? `${money(owing)} still owing` : 'Nothing owing in this list'}
        </p>
      </div>

      {/* Bulk bar */}
      {isAdmin && chosen.length > 0 && (
        <div className="sticky top-[65px] z-20 mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-ink bg-ink px-3 py-2.5 text-white lg:top-3">
          <span className="mr-1 text-sm font-medium">
            {chosen.length} picked · {money(sum(chosen))}
          </span>
          <Button
            size="sm"
            className="border-white/30 bg-white/10 text-white hover:bg-white/20"
            variant="quiet"
            disabled={!!bulkBusy}
            onClick={() => runBulk('paid', (id) => actions.update(id, { status: 'paid' }), (n) => `${plural(n, 'bill')} marked paid`)}
          >
            {bulkBusy === 'paid' ? <Spinner className="size-4" /> : <IconCheck className="size-4" />}
            Mark paid
          </Button>
          <BulkSelect
            label="Move to business"
            disabled={!!bulkBusy}
            onPick={(v) =>
              runBulk('biz', (id) => actions.update(id, { business_unit: v }), (n) => `${plural(n, 'bill')} moved to ${bizMeta(v).label}`)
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
              runBulk('cat', (id) => actions.update(id, { category: v }), (n) => `${plural(n, 'bill')} now in ${catLabel(v)}`)
            }
          >
            {CATEGORY_GROUPS.map((g) => (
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
          <Empty title="No bills match">Try a different search or clear the filters.</Empty>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="mt-4 hidden overflow-x-auto rounded-lg border border-line bg-surface md:block">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <thead className="border-b border-line bg-page/60 text-muted">
                <tr>
                  {isAdmin && (
                    <th className="w-10 py-3 pl-4">
                      <input type="checkbox" aria-label="Pick every bill on this page" checked={allOnPage} onChange={togglePage} className="size-4" />
                    </th>
                  )}
                  <SortTh k="date" sort={sort} onSort={toggleSort} className={isAdmin ? 'pl-2' : 'pl-5'}>Date</SortTh>
                  <SortTh k="supplier" sort={sort} onSort={toggleSort}>Supplier</SortTh>
                  <th className="px-3 py-3 font-medium">Business</th>
                  <SortTh k="category" sort={sort} onSort={toggleSort}>Category</SortTh>
                  <th className="px-3 py-3 font-medium">Paid by</th>
                  <SortTh k="status" sort={sort} onSort={toggleSort}>Status</SortTh>
                  <SortTh k="amount" sort={sort} onSort={toggleSort} className="pr-5" align="right">Amount</SortTh>
                  {isAdmin && <th className="w-20 py-3 pr-4"><span className="sr-only">Remove</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pageRows.map((r) => {
                  const on = selected.has(r.id);
                  return (
                    <tr
                      key={r.id}
                      onClick={() => openBill(r.id)}
                      className={cx('cursor-pointer align-top hover:bg-page', on && 'bg-[#eef4f3]')}
                    >
                      {isAdmin && (
                        <td className="py-3 pl-4" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" aria-label={`Pick ${r.supplier}`} checked={on} onChange={() => toggle(r.id)} className="size-4" />
                        </td>
                      )}
                      <td className={cx('py-3 pr-3 whitespace-nowrap tabular-nums', isAdmin ? 'pl-2' : 'pl-5')}>
                        {dateLabel(r.invoice_date)}
                      </td>
                      <td className="max-w-[22rem] px-3 py-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openBill(r.id);
                          }}
                          className="flex items-center gap-1.5 text-left font-medium text-ink hover:underline"
                        >
                          {r.supplier}
                          {r.file_url && <IconPaperclip className="size-3.5 shrink-0 text-muted" aria-label="Has a file" />}
                        </button>
                        {r.description && <p className="mt-0.5 truncate text-muted">{r.description}</p>}
                      </td>
                      <td className="px-3 py-3">
                        <BizMark value={r.business_unit} />
                      </td>
                      <td className="px-3 py-3">{catLabel(r.category)}</td>
                      <td className="max-w-[10rem] truncate px-3 py-3 text-muted">{r.paid_by || '—'}</td>
                      <td className="px-3 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="py-3 pr-5 pl-3 text-right font-medium whitespace-nowrap tabular-nums">{money(r.amount)}</td>
                      {isAdmin && (
                        <td className="py-2.5 pr-4" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelected(new Set([r.id]));
                              setConfirmDelete(true);
                            }}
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
                  <td colSpan={isAdmin ? 7 : 6} className="py-3 pl-5 text-muted">
                    Total of {plural(filtered.length, 'bill')} shown
                  </td>
                  <td className="py-3 pr-5 text-right font-semibold tabular-nums">{money(total)}</td>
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
              return (
                <li
                  key={r.id}
                  className={cx('flex rounded-lg border bg-surface', on ? 'border-ink' : 'border-line')}
                  style={{ boxShadow: `inset 4px 0 0 ${b.color}` }}
                >
                  {isAdmin && (
                    <label className="flex items-start py-4 pl-4">
                      <input type="checkbox" aria-label={`Pick ${r.supplier}`} checked={on} onChange={() => toggle(r.id)} className="size-4" />
                    </label>
                  )}
                  <button type="button" onClick={() => openBill(r.id)} className="min-w-0 flex-1 px-4 py-3 text-left">
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0 font-medium break-words">{r.supplier}</span>
                      <span className="shrink-0 font-semibold tabular-nums">{money(r.amount)}</span>
                    </span>
                    {r.description && <span className="mt-0.5 block truncate text-sm text-muted">{r.description}</span>}
                    <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                      <span className="tabular-nums">{dateLabel(r.invoice_date)}</span>
                      <span>{catLabel(r.category)}</span>
                      <StatusBadge status={r.status} />
                    </span>
                  </button>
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
        title={`Delete ${plural(chosen.length, 'bill')}?`}
        confirmLabel={`Delete ${plural(chosen.length, 'bill')}`}
        busy={bulkBusy === 'delete'}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => runBulk('delete', (id) => actions.remove(id), (n) => `${plural(n, 'bill')} deleted`)}
      >
        That’s {money(sum(chosen))} of spending taken off the books. Attached files are deleted too. This can’t be undone.
      </Confirm>
    </div>
  );
}

export function SortTh({ k, sort, onSort, children, className, align }) {
  const active = sort.key === k;
  return (
    <th
      className={cx('px-3 py-2 font-medium', className)}
      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort(k)}
        className={cx(
          'inline-flex items-center gap-1 rounded px-1 py-1 hover:text-ink',
          active && 'text-ink',
          align === 'right' && 'ml-auto flex',
        )}
      >
        {children}
        {active ? (
          <IconChevron dir={sort.dir === 'asc' ? 'up' : 'down'} className="size-3.5" />
        ) : (
          <IconSort className="size-3.5 opacity-40" />
        )}
      </button>
    </th>
  );
}

export function BulkSelect({ label, onPick, disabled, children }) {
  return (
    <select
      aria-label={label}
      disabled={disabled}
      value=""
      onChange={(e) => e.target.value && onPick(e.target.value)}
      className="h-8 max-w-[11rem] rounded-md border border-white/30 bg-white/10 px-2 text-sm text-white [&_option]:text-ink [&_optgroup]:text-ink"
    >
      <option value="">{label}…</option>
      {children}
    </select>
  );
}
