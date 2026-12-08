import { useMemo, useState } from 'react';
import { useApp } from '../lib/store';
import { bizMeta, catLabel } from '../lib/constants';
import { byBusiness, bySupplier, isOwing, isPastDue, sum, toPayList } from '../lib/data';
import { dateLabel, money, monthKey, monthLabel, pct, pctLabel, plural, shiftMonth, thisMonthKey } from '../lib/format';
import { go, hrefFor } from '../lib/route';
import MonthlyChart from './MonthlyChart';
import CategoryBreakdown from './CategoryBreakdown';
import InOut from './InOut';
import { Button, Empty, PageTitle, Section, Spinner, StatusBadge, cx } from './ui';
import { IconCheck } from './Icons';

export default function Overview() {
  const { visible, visibleIncome, income, biz, setBiz } = useApp();
  const [chartMode, setChartMode] = useState('spend');
  const b = biz === 'all' ? null : bizMeta(biz);

  const stats = useMemo(() => {
    const now = thisMonthKey();
    const prev = shiftMonth(now, -1);
    const owing = visible.filter(isOwing);
    return {
      now,
      prev,
      total: sum(visible),
      thisMonth: sum(visible.filter((r) => monthKey(r.invoice_date) === now)),
      lastMonth: sum(visible.filter((r) => monthKey(r.invoice_date) === prev)),
      owing: sum(owing),
      owingCount: owing.length,
      overdueCount: owing.filter((r) => r.status === 'overdue').length,
    };
  }, [visible]);

  const diff = stats.thisMonth - stats.lastMonth;

  return (
    <div className="space-y-8">
      <PageTitle
        title={b ? b.long : 'Overview'}
        sub={`Spending since September 2025 · ${plural(visible.length, 'bill')}`}
      />

      {/* Headline figures */}
      <section className="grid rounded-lg border border-line bg-surface sm:grid-cols-3 sm:divide-x sm:divide-line">
        <Figure label="Spent since Sep 2025" value={money(stats.total)} />
        <Figure
          label={`Spent in ${monthLabel(stats.now, true)}`}
          value={money(stats.thisMonth)}
          note={
            <>
              {monthLabel(stats.prev, true)} was {money(stats.lastMonth)}
              {stats.lastMonth > 0 && diff !== 0 && (
                <span className="block text-muted">
                  {money(Math.abs(diff))} {diff > 0 ? 'more' : 'less'} so far
                </span>
              )}
            </>
          }
          className="border-t border-line sm:border-t-0"
        />
        <Figure
          label="Still owing"
          value={stats.owingCount ? money(stats.owing) : 'Nothing owing'}
          valueClass={stats.owingCount ? 'text-owing' : 'text-paid'}
          note={
            stats.owingCount ? (
              <>
                {plural(stats.owingCount, 'bill')} to pay
                {stats.overdueCount > 0 && (
                  <span className="font-medium text-overdue"> · {stats.overdueCount} overdue</span>
                )}
              </>
            ) : (
              'All bills are paid.'
            )
          }
          className="border-t border-line sm:border-t-0"
        />
      </section>

      <InOut bills={visible} income={visibleIncome} biz={biz} hasIncome={income.length > 0} onPick={setBiz} />

      {biz === 'all' && <BusinessSplit rows={visible} onPick={setBiz} />}

      <Section
        title={chartMode === 'inout' ? 'Money in vs out each month' : 'Spending each month'}
        aside={
          <div role="radiogroup" aria-label="Chart shows" className="inline-flex rounded-md bg-page p-0.5">
            {[
              ['spend', 'Spending'],
              ['inout', 'In vs out'],
            ].map(([v, l]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={chartMode === v}
                onClick={() => setChartMode(v)}
                className={cx(
                  'rounded px-3 py-1 text-sm font-medium',
                  chartMode === v ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(18,52,59,0.15)]' : 'text-muted hover:text-ink',
                )}
              >
                {l}
              </button>
            ))}
          </div>
        }
      >
        <MonthlyChart rows={visible} income={visibleIncome} biz={biz} mode={chartMode} />
      </Section>

      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Section title="Where the money went" aside="By category">
          <CategoryBreakdown rows={visible} onPick={(c) => go('bills', { category: c })} />
        </Section>
        <div className="space-y-8">
          <ToPay rows={visible} />
          <TopSuppliers rows={visible} />
        </div>
      </div>
    </div>
  );
}

function Figure({ label, value, note, valueClass, className }) {
  return (
    <div className={cx('px-5 py-5 sm:px-6', className)}>
      <p className="text-sm text-muted">{label}</p>
      <p className={cx('mt-1 font-display text-[2rem] leading-tight font-bold tabular-nums', valueClass)}>{value}</p>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
    </div>
  );
}

function BusinessSplit({ rows, onPick }) {
  const list = useMemo(() => byBusiness(rows), [rows]);
  const total = list.reduce((s, b) => s + b.total, 0);
  return (
    <section aria-label="Spending by business">
      <div className="flex h-3 overflow-hidden rounded-full bg-wash" aria-hidden="true">
        {list.map((b) =>
          b.total > 0 ? (
            <span key={b.value} style={{ width: `${pct(b.total, total)}%`, background: b.color }} className="h-full" />
          ) : null,
        )}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-y-4 lg:grid-cols-4">
        {list.map((b, i) => (
          <li
            key={b.value}
            className={cx(
              'min-w-0 border-line',
              ['pr-4', 'border-l pl-4 sm:pl-5', 'pr-4 lg:border-l lg:pl-5', 'border-l pl-4 sm:pl-5'][i],
            )}
          >
            <button type="button" onClick={() => onPick(b.value)} className="w-full rounded-md text-left hover:opacity-80">
              <span className="flex items-center gap-2 text-sm font-medium">
                <span className="inline-block h-3 w-1.5 rounded-[2px]" style={{ background: b.color }} />
                {b.label}
                <span className="font-normal text-muted">{pctLabel(b.total, total)}</span>
              </span>
              <span className="mt-1 block font-display text-xl font-bold tabular-nums sm:text-2xl">{money(b.total)}</span>
              <span className={cx('block text-sm tabular-nums', b.owing ? 'text-owing' : 'text-muted')}>
                {b.owing ? `${money(b.owing)} owing` : 'Nothing owing'}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ToPay({ rows, limit = 8, title = 'To pay' }) {
  const { isAdmin, actions, notify, openBill } = useApp();
  const [busy, setBusy] = useState(null);
  const list = useMemo(() => toPayList(rows), [rows]);

  const markPaid = async (id) => {
    setBusy(id);
    try {
      await actions.update(id, { status: 'paid' });
      notify('Marked as paid');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Section
      title={title}
      aside={list.length ? `${plural(list.length, 'bill')} · ${money(sum(list))}` : null}
    >
      {!list.length ? (
        <Empty title="Nothing owing">Every bill here is paid.</Empty>
      ) : (
        <>
          <ul className="divide-y divide-line">
            {list.slice(0, limit).map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                <button type="button" onClick={() => openBill(r.id)} className="min-w-0 flex-1 rounded text-left">
                  <span className="flex items-center gap-2">
                    <span
                      className="inline-block h-3 w-1.5 shrink-0 rounded-[2px]"
                      style={{ background: bizMeta(r.business_unit).color }}
                    />
                    <span className="truncate font-medium">{r.supplier}</span>
                  </span>
                  <span className="mt-0.5 flex flex-wrap gap-x-2 text-sm text-muted">
                    <StatusBadge status={r.status} className="text-sm" />
                    <span>
                      {r.due_date ? `due ${dateLabel(r.due_date)}` : `billed ${dateLabel(r.invoice_date)}`}
                      {isPastDue(r) && r.status !== 'overdue' && <span className="text-overdue"> · past due</span>}
                    </span>
                  </span>
                </button>
                <span className="shrink-0 text-right font-medium tabular-nums">{money(r.amount)}</span>
                {isAdmin && (
                  <Button
                    size="sm"
                    variant="paid"
                    onClick={() => markPaid(r.id)}
                    disabled={busy === r.id}
                    aria-label={`Mark ${r.supplier} ${money(r.amount)} as paid`}
                  >
                    {busy === r.id ? <Spinner className="size-4" /> : <IconCheck className="size-4" />}
                    <span className="hidden sm:inline">Mark paid</span>
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {list.length > limit && (
            <div className="border-t border-line px-5 py-3 text-sm">
              <a href={hrefFor('bills', { status: 'owing' })} className="font-medium text-resort hover:underline">
                See all {list.length} bills still owing
              </a>
            </div>
          )}
        </>
      )}
    </Section>
  );
}

// The 10 biggest single expenses (buying the businesses left out — that's set-up, shown in its own category).
function TopSuppliers({ rows }) {
  const { openBill } = useApp();
  const list = useMemo(
    () => rows.filter((r) => r.category !== 'acquisition').sort((a, b) => Number(b.amount) - Number(a.amount)).slice(0, 10),
    [rows],
  );
  const top = Number(list[0]?.amount) || 0;
  return (
    <Section title="Top 10 expenses" aside={<a href={hrefFor('bills')} className="text-resort hover:underline">All bills</a>}>
      {!list.length ? (
        <Empty title="No expenses yet" />
      ) : (
        <ol className="divide-y divide-line">
          {list.map((r, i) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => openBill(r.id)}
                className="flex w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-page"
              >
                <span className="w-5 shrink-0 text-right text-sm text-muted tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.supplier}</span>
                  <span className="block truncate text-xs text-muted">
                    {catLabel(r.category)} · {dateLabel(r.invoice_date)}
                  </span>
                  <span className="mt-1 block h-1.5 rounded-full bg-wash">
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${pct(Number(r.amount), top)}%`, background: bizMeta(r.business_unit).color }}
                    />
                  </span>
                </span>
                <span className="shrink-0 text-right tabular-nums">
                  <span className="block font-medium">{money(r.amount)}</span>
                  <StatusBadge status={r.status} />
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}

