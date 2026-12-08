import jsPDF from 'jspdf';
import { bizMeta, catLabel, incLabel, isTrading } from './constants';
import {
  byBusiness, byCategoryGrouped, sum, sumGst, isOwing, toPayList, sortRows,
  inOut, inOutByBusiness, incomeByCategoryGrouped, sortIncome,
} from './data';
import { money, dateLabel, pctLabel, todayISO } from './format';

const INK = [18, 52, 59];
const MUTED = [91, 115, 120];
const LINE = [213, 223, 221];
const WASH = [242, 245, 244];
const OWING = [161, 110, 8];
const MONEY_IN = [21, 122, 91];
const RED = [194, 54, 47];

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/**
 * A4 spending report. `period` = { label, from, to }, `bizLabel` = which business.
 */
export function buildReportPdf({ rows, incomeRows = [], period, bizLabel, showBusinessTable }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 16;
  const BOTTOM = H - 18;
  let y = M;

  const font = (size, style = 'normal', color = INK) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const fit = (text, width) => {
    let t = String(text ?? '');
    if (doc.getTextWidth(t) <= width) return t;
    while (t.length > 1 && doc.getTextWidth(`${t}...`) > width) t = t.slice(0, -1);
    return `${t.trimEnd()}...`;
  };
  const newPage = () => {
    doc.addPage();
    y = M;
  };
  const ensure = (h) => {
    if (y + h > BOTTOM) newPage();
  };

  const heading = (text, sub) => {
    ensure(22);
    y += 4;
    font(12.5, 'bold');
    doc.text(text, M, y);
    if (sub) {
      font(9, 'normal', MUTED);
      doc.text(sub, W - M, y, { align: 'right' });
    }
    y += 3;
    doc.setDrawColor(...INK);
    doc.setLineWidth(0.4);
    doc.line(M, y, W - M, y);
    y += 5;
  };

  /** cols: [{ label, w, align }]; body: [{ cells: [...], bold, color, bar }] */
  const table = (cols, body) => {
    const rowH = 6.4;
    const drawHead = () => {
      font(8.5, 'bold', MUTED);
      let x = M;
      for (const c of cols) {
        const tx = c.align === 'right' ? x + c.w - 1.5 : x + 1.5;
        doc.text(c.label, tx, y, { align: c.align === 'right' ? 'right' : 'left' });
        x += c.w;
      }
      y += 2;
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.25);
      doc.line(M, y, W - M, y);
      y += 4.2;
    };
    drawHead();
    for (const r of body) {
      if (y + rowH > BOTTOM) {
        newPage();
        drawHead();
      }
      if (r.shade) {
        doc.setFillColor(...WASH);
        doc.rect(M, y - 4.3, W - 2 * M, rowH, 'F');
      }
      let x = M;
      r.cells.forEach((cell, i) => {
        const c = cols[i];
        font(9, r.bold ? 'bold' : 'normal', (r.colors && r.colors[i]) || INK);
        let pad = 1.5;
        if (i === 0 && r.bar) {
          doc.setFillColor(...hex(r.bar));
          doc.rect(x + 1.5, y - 3, 1.4, 3.6, 'F');
          pad = 4.5;
        }
        const avail = c.w - pad - 1.5;
        const text = fit(cell, avail);
        if (c.align === 'right') doc.text(text, x + c.w - 1.5, y, { align: 'right' });
        else doc.text(text, x + pad, y);
        x += c.w;
      });
      y += 1.9;
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.15);
      doc.line(M, y, W - M, y);
      y += rowH - 1.9;
    }
    y += 2;
  };

  const usable = W - 2 * M; // 178mm

  // ── Title block ─────────────────────────────────
  font(17, 'bold');
  doc.text('Nationwide Projects Investments', M, y + 4);
  y += 10;
  font(10.5, 'normal', MUTED);
  doc.text('Seisia Groceries  |  Seisia Resort & campground  |  Seisia Fuel Station', M, y);
  y += 9;
  font(14, 'bold');
  doc.text('Money in and money out report', M, y);
  y += 6;
  font(10, 'normal');
  doc.text(`${period.label}  (${dateLabel(period.from)} to ${dateLabel(period.to)})`, M, y);
  y += 5;
  font(10, 'normal', MUTED);
  doc.text(`Business: ${bizLabel}`, M, y);
  doc.text(`Made ${dateLabel(todayISO())}`, W - M, y, { align: 'right' });
  y += 8;

  // ── Summary ─────────────────────────────────────
  const owingRows = rows.filter(isOwing);
  const total = sum(rows);
  const owing = sum(owingRows);
  const boxes = [
    ['Total spent', money(total)],
    ['GST in that', money(sumGst(rows))],
    ['Paid', money(total - owing)],
    ['Still owing', money(owing)],
  ];
  const bw = usable / 4;
  doc.setFillColor(...WASH);
  doc.rect(M, y, usable, 19, 'F');
  boxes.forEach(([k, v], i) => {
    const x = M + i * bw + 4;
    font(8.5, 'normal', MUTED);
    doc.text(k, x, y + 6.5);
    font(12.5, 'bold', i === 3 && owing ? OWING : INK);
    doc.text(v, x, y + 14);
  });
  y += 19 + 4;
  font(9, 'normal', MUTED);
  doc.text(`${rows.length} bill${rows.length === 1 ? '' : 's'} in this period`, M, y);
  y += 4;

  // ── Money in vs money out ───────────────────────
  const io = inOut(rows, incomeRows);
  const profitColor = io.profit < -0.004 ? RED : MONEY_IN;
  heading('Money in vs money out', 'Income counts trading money only');
  ensure(22);
  doc.setFillColor(...WASH);
  doc.rect(M, y, usable, 19, 'F');
  [
    ['Money in', money(io.moneyIn), MONEY_IN],
    ['Money out', money(io.out), INK],
    [io.profit < -0.004 ? 'Loss' : 'Profit', money(io.profit), profitColor],
    ['Still to come in', money(io.toCome), io.toCome ? OWING : MUTED],
  ].forEach(([k, v, c], i) => {
    const x = M + i * bw + 4;
    font(8.5, 'normal', MUTED);
    doc.text(k, x, y + 6.5);
    font(12.5, 'bold', c);
    doc.text(v, x, y + 14);
  });
  y += 19 + 4;
  if (io.notIncome > 0) {
    font(9, 'normal', MUTED);
    const lines = doc.splitTextToSize(
      `Also ${money(io.notIncome)} came in from owners, loans, transfers or is not sorted yet. That is not counted as income.`,
      usable,
    );
    doc.text(lines, M, y);
    y += 4 * lines.length;
  }
  if (showBusinessTable) {
    y += 3;
    const per = inOutByBusiness(rows, incomeRows);
    table(
      [
        { label: 'Business', w: 50 },
        { label: 'Money in', w: 33, align: 'right' },
        { label: 'Money out', w: 33, align: 'right' },
        { label: 'Profit or loss', w: 33, align: 'right' },
        { label: 'To come in', w: 29, align: 'right' },
      ],
      [
        ...per.map((b) => ({
          bar: b.color,
          cells: [b.label, money(b.moneyIn), money(b.out), money(b.profit), b.toCome ? money(b.toCome) : '-'],
          colors: [null, MONEY_IN, null, b.profit < -0.004 ? RED : MONEY_IN, b.toCome ? OWING : MUTED],
        })),
        {
          bold: true,
          shade: true,
          cells: ['All', money(io.moneyIn), money(io.out), money(io.profit), io.toCome ? money(io.toCome) : '-'],
          colors: [null, MONEY_IN, null, profitColor],
        },
      ],
    );
  }

  // ── By business ─────────────────────────────────
  if (showBusinessTable) {
    heading('Spending by business');
    const list = byBusiness(rows).filter((b) => b.count);
    table(
      [
        { label: 'Business', w: 58 },
        { label: 'Bills', w: 16, align: 'right' },
        { label: 'Paid', w: 32, align: 'right' },
        { label: 'Owing', w: 32, align: 'right' },
        { label: 'Total', w: 28, align: 'right' },
        { label: 'Share', w: 12, align: 'right' },
      ],
      [
        ...list.map((b) => ({
          bar: b.color,
          cells: [b.label, String(b.count), money(b.total - b.owing), b.owing ? money(b.owing) : '-', money(b.total), pctLabel(b.total, total)],
          colors: [null, null, null, b.owing ? OWING : MUTED],
        })),
        { bold: true, shade: true, cells: ['All', String(rows.length), money(total - owing), money(owing), money(total), '100%'] },
      ],
    );
  }

  // ── By category ─────────────────────────────────
  heading('Spending by category');
  const groups = byCategoryGrouped(rows);
  const catBody = [];
  for (const g of groups) {
    catBody.push({ bold: true, shade: true, cells: [g.label, '', money(g.total), pctLabel(g.total, total)] });
    for (const c of g.items) {
      catBody.push({ cells: [`    ${c.label}`, String(c.count), money(c.total), pctLabel(c.total, total)], colors: [null, MUTED, null, MUTED] });
    }
  }
  table(
    [
      { label: 'Category', w: 100 },
      { label: 'Bills', w: 20, align: 'right' },
      { label: 'Spent', w: 38, align: 'right' },
      { label: 'Share', w: 20, align: 'right' },
    ],
    catBody,
  );

  // ── Still owing ─────────────────────────────────
  heading('Still owing', owingRows.length ? `${owingRows.length} bills, ${money(owing)}` : 'Nothing owing');
  if (owingRows.length) {
    table(
      [
        { label: 'Supplier', w: 54 },
        { label: 'Business', w: 26 },
        { label: 'Bill date', w: 26 },
        { label: 'Due', w: 38 },
        { label: 'Amount', w: 34, align: 'right' },
      ],
      toPayList(rows).map((r) => ({
        bar: bizMeta(r.business_unit).color,
        cells: [
          r.supplier,
          bizMeta(r.business_unit).label,
          dateLabel(r.invoice_date),
          r.status === 'overdue' ? `${dateLabel(r.due_date) || '-'} (overdue)` : dateLabel(r.due_date) || '-',
          money(r.amount),
        ],
        colors: [null, MUTED, MUTED, r.status === 'overdue' ? [194, 54, 47] : MUTED],
      })),
    );
  } else {
    font(9.5, 'normal', MUTED);
    doc.text('Every bill in this period is paid.', M, y);
    y += 6;
  }

  // ── Income by category ──────────────────────────
  heading('Income by category', `${incomeRows.length} entries`);
  const incGroups = incomeByCategoryGrouped(incomeRows);
  if (incGroups.length) {
    const incBody = [];
    for (const g of incGroups) {
      incBody.push({
        bold: true,
        shade: true,
        cells: [g.label, '', money(g.total), g.trading ? pctLabel(g.total, io.moneyIn) : 'not counted'],
        colors: [null, null, g.trading ? MONEY_IN : MUTED, MUTED],
      });
      for (const c of g.items) {
        incBody.push({
          cells: [`    ${c.label}`, String(c.count), money(c.total), g.trading ? pctLabel(c.total, io.moneyIn) : ''],
          colors: [null, MUTED, null, MUTED],
        });
      }
    }
    table(
      [
        { label: 'Category', w: 100 },
        { label: 'Entries', w: 20, align: 'right' },
        { label: 'Amount', w: 38, align: 'right' },
        { label: 'Share', w: 20, align: 'right' },
      ],
      incBody,
    );
  } else {
    font(9.5, 'normal', MUTED);
    doc.text('No income recorded in this period.', M, y);
    y += 6;
  }

  // ── Every bill ──────────────────────────────────
  heading('Every bill in this period', `${rows.length} bills`);
  table(
    [
      { label: 'Date', w: 23 },
      { label: 'Supplier', w: 55 },
      { label: 'Business', w: 25 },
      { label: 'Category', w: 37 },
      { label: 'Status', w: 15 },
      { label: 'Amount', w: 23, align: 'right' },
    ],
    sortRows(rows, 'date', 'asc').map((r) => ({
      cells: [
        dateLabel(r.invoice_date),
        r.supplier,
        bizMeta(r.business_unit).label,
        catLabel(r.category),
        r.status === 'paid' ? 'Paid' : r.status === 'overdue' ? 'Overdue' : 'Owing',
        money(r.amount),
      ],
      colors: [MUTED, null, MUTED, MUTED, r.status === 'paid' ? MUTED : OWING],
    })),
  );
  ensure(8);
  font(9.5, 'bold');
  doc.text('Total', M + 1.5, y);
  doc.text(money(total), W - M - 1.5, y, { align: 'right' });
  y += 6;

  // ── Every income entry ──────────────────────────
  if (incomeRows.length) {
    heading('Every income entry in this period', `${incomeRows.length} entries`);
    table(
      [
        { label: 'Date', w: 23 },
        { label: 'From', w: 55 },
        { label: 'Business', w: 25 },
        { label: 'Category', w: 37 },
        { label: 'Status', w: 15 },
        { label: 'Amount', w: 23, align: 'right' },
      ],
      sortIncome(incomeRows, 'date', 'asc').map((r) => {
        const counts = isTrading(r.category);
        return {
          cells: [
            dateLabel(r.received_date),
            r.source,
            bizMeta(r.business_unit).label,
            counts ? incLabel(r.category) : `${incLabel(r.category)}*`,
            r.status === 'invoiced' ? 'To come' : 'In',
            money(r.amount),
          ],
          colors: [MUTED, null, MUTED, MUTED, r.status === 'invoiced' ? OWING : MUTED, counts ? MONEY_IN : MUTED],
        };
      }),
    );
    ensure(12);
    font(9.5, 'bold');
    doc.text('Income (counted)', M + 1.5, y);
    font(9.5, 'bold', MONEY_IN);
    doc.text(money(io.moneyIn), W - M - 1.5, y, { align: 'right' });
    y += 5;
    font(8.5, 'normal', MUTED);
    doc.text('* Not counted as income (owner money, loans, transfers or not sorted yet).', M + 1.5, y);
  }

  // ── Footers ─────────────────────────────────────
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    font(8, 'normal', MUTED);
    doc.text(`NPI money in and out  |  ${period.label}  |  ${bizLabel}`, M, H - 9);
    doc.text(`Page ${i} of ${n}`, W - M, H - 9, { align: 'right' });
  }

  return doc;
}
