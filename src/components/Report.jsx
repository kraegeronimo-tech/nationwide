import { useMemo, useState } from 'react';
import { useApp } from '../lib/store';
import { bizMeta, FIRST_MONTH } from '../lib/constants';
import { byBusiness, isOwing, rowsToCsv, incomeToCsv, downloadText, sum, sumGst } from '../lib/data';
import { dateLabel, lastDayOfMonth, money, monthLabel, monthRange, pctLabel, plural, thisMonthKey, todayISO } from '../lib/format';
import CategoryBreakdown from './CategoryBreakdown';
import InOut from './InOut';
import { ToPay } from './Overview';
import { Button, Input, PageTitle, Section, Select, Spinner, cx } from './ui';
import { IconDownload, IconReport } from './Icons';

const MODES = [
  ['month', 'A month'],
  ['quarter', 'A quarter'],
  ['range', 'Pick dates'],
  ['all', 'Since the start'],
];

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function quarterList() {
  const out = [];
  const [fy, fm] = FIRST_MONTH.split('-').map(Number);
  const [ny, nm] = thisMonthKey().split('-').map(Number);
  let y = fy;
  let q = Math.floor((fm - 1) / 3);
  while (y < ny || (y === ny && q <= Math.floor((nm - 1) / 3))) {
    const startM = q * 3 + 1;
    const from = `${y}-${String(startM).padStart(2, '0')}-01`;
    const to = lastDayOfMonth(`${y}-${String(startM + 2).padStart(2, '0')}`);
    // Australian financial year runs Jul to Jun: Jul-Sep is Q1.
    const fyEnd = startM >= 7 ? y + 1 : y;
    const fyQ = ((q + 2) % 4) + 1;
    out.push({
      key: `${y}-Q${q + 1}`,
      from,
      to,
      label: `${MON[startM - 1]} to ${MON[startM + 1]} ${y}`,
      fyLabel: `Q${fyQ} of the ${fyEnd - 1}-${String(fyEnd).slice(2)} financial year`,
    });
    q++;
    if (q > 3) {
      q = 0;
      y++;
    }
  }
  return out.reverse();
}

export default function Report() {
  const { visible, visibleIncome, income, biz, notify } = useApp();
  const months = useMemo(() => monthRange(FIRST_MONTH, thisMonthKey()).reverse(), []);
  const quarters = useMemo(quarterList, []);
  const [mode, setMode] = useState('month');
  const [month, setMonth] = useState(months[0]);
  const [quarter, setQuarter] = useState(quarters[0]?.key);
  const [from, setFrom] = useState(`${FIRST_MONTH}-01`);
  const [to, setTo] = useState(todayISO());
  const [making, setMaking] = useState(false);

  const period = useMemo(() => {
    if (mode === 'month') return { from: `${month}-01`, to: lastDayOfMonth(month), label: monthLabel(month, true) };
    if (mode === 'quarter') {
      const q = quarters.find((x) => x.key === quarter) || quarters[0];
      return { from: q.from, to: q.to, label: q.label, note: q.fyLabel };
    }
    if (mode === 'range') {
      const a = from || `${FIRST_MONTH}-01`;
      const b = to || todayISO();
      return { from: a, to: b, label: `${dateLabel(a)} to ${dateLabel(b)}` };
    }
    return { from: `${FIRST_MONTH}-01`, to: todayISO(), label: 'Since the start' };
  }, [mode, month, quarter, quarters, from, to]);

  const rows = useMemo(
    () => visible.filter((r) => r.invoice_date && r.invoice_date >= period.from && r.invoice_date <= period.to),
    [visible, period],
  );
  const incRows = useMemo(
    () => visibleIncome.filter((r) => r.received_date && r.received_date >= period.from && r.received_date <= period.to),
    [visibleIncome, period],
  );
  const total = sum(rows);
  const owing = sum(rows.filter(isOwing));
  const bizLabel = biz === 'all' ? 'All businesses' : bizMeta(biz).label;
  const fileBase = `npi-report-${period.from}-to-${period.to}-${biz === 'all' ? 'all' : biz}`;

  const downloadPdf = async () => {
    setMaking(true);
    try {
      const { buildReportPdf } = await import('../lib/pdf');
      const doc = buildReportPdf({ rows, incomeRows: incRows, period, bizLabel, showBusinessTable: biz === 'all' });
      doc.save(`${fileBase}.pdf`);
    } catch (err) {
      notify(`Couldn’t make the PDF: ${err.message}`, 'error');
    } finally {
      setMaking(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageTitle
        title="Report"
        sub="Money in and money out for a period. The business tags above choose which business."
        actions={
          <>
            <Button onClick={() => downloadText(rowsToCsv(rows), `${fileBase}-bills.csv`)} disabled={!rows.length}>
              <IconDownload className="size-4" />
              Bills CSV
            </Button>
            <Button onClick={() => downloadText(incomeToCsv(incRows), `${fileBase}-income.csv`)} disabled={!incRows.length}>
              <IconDownload className="size-4" />
              Income CSV
            </Button>
            <Button variant="primary" onClick={downloadPdf} disabled={making}>
              {making ? <Spinner className="size-4" /> : <IconReport className="size-4" />}
              Download PDF
            </Button>
          </>
        }
      />

      {/* Period picker */}
      <div className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <div role="radiogroup" aria-label="Period type" className="flex flex-wrap gap-1 rounded-md bg-page p-1 sm:inline-flex">
          {MODES.map(([v, l]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={mode === v}
              onClick={() => setMode(v)}
              className={cx(
                'flex-1 rounded px-3.5 py-1.5 text-sm font-medium whitespace-nowrap sm:flex-none',
                mode === v ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(18,52,59,0.15)]' : 'text-muted hover:text-ink',
              )}
            >
              {l}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          {mode === 'month' && (
            <Select aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} className="sm:w-60">
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m, true)}
                </option>
              ))}
            </Select>
          )}
          {mode === 'quarter' && (
            <Select aria-label="Quarter" value={quarter} onChange={(e) => setQuarter(e.target.value)} className="sm:w-72">
              {quarters.map((q) => (
                <option key={q.key} value={q.key}>
                  {q.label}
                </option>
              ))}
            </Select>
          )}
          {mode === 'range' && (
            <>
              <label className="text-sm">
                <span className="mb-1 block text-muted">From</span>
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-muted">To</span>
                <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </label>
            </>
          )}
          <p className="text-sm text-muted sm:pb-2.5">
            {dateLabel(period.from)} to {dateLabel(period.to)}
            {period.note && <span className="block sm:inline sm:before:content-['_·_']">{period.note}</span>}
          </p>
        </div>
      </div>

      {/* Summary */}
      <section aria-label="Summary">
        <h2 className="font-display text-2xl font-bold">
          {period.label}
          <span className="font-normal text-muted"> · {bizLabel}</span>
        </h2>
        <dl className="mt-4 grid grid-cols-2 gap-y-5 border-y border-line py-5 sm:grid-cols-4">
          <Stat k="Total spent" v={money(total)} />
          <Stat k="GST in that" v={money(sumGst(rows))} />
          <Stat k="Paid" v={money(total - owing)} />
          <Stat k="Still owing" v={owing ? money(owing) : 'Nothing'} tone={owing ? 'text-owing' : 'text-paid'} />
        </dl>
        <p className="mt-2 text-sm text-muted">
          {plural(rows.length, 'bill')} and {plural(incRows.length, 'income entry', 'income entries')} in this period
        </p>
      </section>

      <InOut bills={rows} income={incRows} biz={biz} hasIncome={income.length > 0} title="Money in vs money out in this period" />

      {biz === 'all' && <BusinessTable rows={rows} />}

      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Section title="Spending by category">
          <CategoryBreakdown rows={rows} />
        </Section>
        <ToPay rows={rows} limit={Infinity} title="Still owing from this period" />
      </div>

      <Section title="Income by category" aside="Owner money, loans and transfers are shown but not counted">
        <CategoryBreakdown rows={incRows} income />
      </Section>
    </div>
  );
}

function Stat({ k, v, tone }) {
  return (
    <div className="min-w-0 pr-3">
      <dt className="text-sm text-muted">{k}</dt>
      <dd className={cx('mt-0.5 font-display text-xl font-bold tabular-nums sm:text-2xl', tone)}>{v}</dd>
    </div>
  );
}

function BusinessTable({ rows }) {
  const list = byBusiness(rows);
  const total = sum(rows);
  const owing = sum(rows.filter(isOwing));
  return (
    <Section title="Spending by business">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead className="border-b border-line text-muted">
            <tr>
              <th className="py-3 pl-5 font-medium">Business</th>
              <th className="px-3 py-3 text-right font-medium">Bills</th>
              <th className="px-3 py-3 text-right font-medium">Owing</th>
              <th className="px-3 py-3 text-right font-medium">Total</th>
              <th className="py-3 pr-5 pl-3 text-right font-medium">Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((b) => (
              <tr key={b.value}>
                <td className="py-3 pl-5">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="inline-block h-3 w-1.5 rounded-[2px]" style={{ background: b.color }} />
                    {b.label}
                  </span>
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{b.count}</td>
                <td className={cx('px-3 py-3 text-right tabular-nums', b.owing ? 'text-owing' : 'text-muted')}>
                  {b.owing ? money(b.owing) : '—'}
                </td>
                <td className="px-3 py-3 text-right font-medium tabular-nums">{money(b.total)}</td>
                <td className="py-3 pr-5 pl-3 text-right text-muted tabular-nums">{pctLabel(b.total, total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-line bg-page/60 font-semibold">
            <tr>
              <td className="py-3 pl-5">All</td>
              <td className="px-3 py-3 text-right tabular-nums">{rows.length}</td>
              <td className="px-3 py-3 text-right tabular-nums">{money(owing)}</td>
              <td className="px-3 py-3 text-right tabular-nums">{money(total)}</td>
              <td className="py-3 pr-5 pl-3 text-right tabular-nums">100%</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Section>
  );
}
