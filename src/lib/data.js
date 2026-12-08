import { BUSINESSES, CATEGORY_GROUPS, INCOME_GROUPS, catKey, catLabel, bizMeta, incKey, incLabel, isTrading } from './constants';
import { num, monthKey, todayISO } from './format';

export const isOwing = (r) => r.status === 'unpaid' || r.status === 'overdue';
export const sum = (rows) => rows.reduce((s, r) => s + num(r.amount), 0);
export const sumGst = (rows) => rows.reduce((s, r) => s + num(r.gst_amount), 0);

/** Totals for each business (always all four, in fixed order). */
export function byBusiness(rows) {
  const out = BUSINESSES.map((b) => ({ ...b, total: 0, owing: 0, gst: 0, count: 0, owingCount: 0 }));
  const idx = Object.fromEntries(out.map((b, i) => [b.value, i]));
  for (const r of rows) {
    const i = idx[r.business_unit];
    if (i === undefined) continue;
    const b = out[i];
    const a = num(r.amount);
    b.total += a;
    b.gst += num(r.gst_amount);
    b.count++;
    if (isOwing(r)) {
      b.owing += a;
      b.owingCount++;
    }
  }
  return out;
}

/** Category totals grouped like CATEGORY_GROUPS; empty categories removed. */
export function byCategoryGrouped(rows) {
  const totals = {};
  const counts = {};
  for (const r of rows) {
    const k = catKey(r.category);
    totals[k] = (totals[k] || 0) + num(r.amount);
    counts[k] = (counts[k] || 0) + 1;
  }
  return CATEGORY_GROUPS.map((g) => {
    const items = g.items
      .filter(([v]) => totals[v])
      .map(([v, label]) => ({ value: v, label, total: totals[v], count: counts[v] }))
      .sort((a, b) => b.total - a.total);
    return { label: g.label, total: items.reduce((s, i) => s + i.total, 0), items };
  }).filter((g) => g.items.length);
}

/** Map of monthKey -> { total, grocery, resort, servo, npi } */
export function byMonth(rows) {
  const out = {};
  for (const r of rows) {
    const k = monthKey(r.invoice_date);
    if (!k) continue;
    if (!out[k]) out[k] = { total: 0 };
    const a = num(r.amount);
    out[k].total += a;
    out[k][r.business_unit] = (out[k][r.business_unit] || 0) + a;
  }
  return out;
}

/** One entry per supplier name (case-insensitive). Buying the businesses is not a supplier, so it is left out. */
export function bySupplier(rows) {
  const map = new Map();
  for (const r of rows) {
    if (r.category === 'acquisition') continue;
    const name = (r.supplier || 'Unknown').trim();
    const key = name.toLowerCase();
    let s = map.get(key);
    if (!s) {
      s = { key, name, total: 0, count: 0, owing: 0, owingCount: 0, last: '', biz: {} };
      map.set(key, s);
    }
    const a = num(r.amount);
    s.total += a;
    s.count++;
    if (isOwing(r)) {
      s.owing += a;
      s.owingCount++;
    }
    if ((r.invoice_date || '') > s.last) s.last = r.invoice_date;
    s.biz[r.business_unit] = (s.biz[r.business_unit] || 0) + a;
  }
  return [...map.values()].map((s) => {
    const main = Object.entries(s.biz).sort((a, b) => b[1] - a[1])[0];
    return { ...s, mainBiz: main ? main[0] : null };
  });
}

/** Owing bills: overdue first, then oldest first. */
export function toPayList(rows) {
  return rows
    .filter(isOwing)
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'overdue' ? -1 : 1;
      const da = a.due_date || a.invoice_date || '';
      const db = b.due_date || b.invoice_date || '';
      return da.localeCompare(db);
    });
}

export function isPastDue(r) {
  return isOwing(r) && r.due_date && r.due_date < todayISO();
}

/** Possible duplicates: same supplier + same amount within 7 days. */
export function findDuplicates(rows, { id, supplier, amount, invoice_date }) {
  const s = (supplier || '').trim().toLowerCase();
  const a = num(amount);
  if (!s || !a || !invoice_date) return [];
  const t = new Date(invoice_date + 'T00:00:00').getTime();
  return rows.filter((r) => {
    if (r.id === id) return false;
    if ((r.supplier || '').trim().toLowerCase() !== s) return false;
    if (Math.abs(num(r.amount) - a) > 0.005) return false;
    const rt = new Date((r.invoice_date || '') + 'T00:00:00').getTime();
    return Math.abs(rt - t) <= 7 * 86400000;
  });
}

const csvCell = (v) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function rowsToCsv(rows) {
  const head = [
    'Date', 'Supplier', 'Invoice no', 'Description', 'Business', 'Category',
    'Amount (incl GST)', 'GST', 'Paid by', 'Status', 'Due date', 'Notes', 'File link',
  ];
  const lines = [head.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.invoice_date, r.supplier, r.invoice_number, r.description,
        bizMeta(r.business_unit).label, catLabel(r.category),
        num(r.amount).toFixed(2), r.gst_amount === null || r.gst_amount === undefined ? '' : num(r.gst_amount).toFixed(2),
        r.paid_by, r.status === 'unpaid' ? 'owing' : r.status, r.due_date, r.notes, r.file_url,
      ].map(csvCell).join(','),
    );
  }
  return '﻿' + lines.join('\r\n');
}

export function downloadText(text, filename, type = 'text/csv;charset=utf-8') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Default sort for bills: newest first. */
export function sortRows(rows, key, dir) {
  const m = dir === 'asc' ? 1 : -1;
  const get = {
    date: (r) => r.invoice_date || '',
    supplier: (r) => (r.supplier || '').toLowerCase(),
    amount: (r) => num(r.amount),
    category: (r) => catLabel(r.category),
    status: (r) => ({ overdue: 0, unpaid: 1, paid: 2 })[r.status] ?? 3,
  }[key] || ((r) => r.invoice_date || '');
  return [...rows].sort((a, b) => {
    const va = get(a);
    const vb = get(b);
    if (va < vb) return -1 * m;
    if (va > vb) return 1 * m;
    return (b.created_at || '').localeCompare(a.created_at || '');
  });
}

// ─── Income (money in) ──────────────────────────────────

export const trading = (rows) => rows.filter((r) => isTrading(r.category));
export const isInvoiced = (r) => r.status === 'invoiced';

/** Profit summary for a set of bills + income. Income counts trading money only. */
export function inOut(bills, income) {
  const t = trading(income);
  // Money in = only money actually received. Invoices not yet paid are shown separately as "still to come in".
  const moneyIn = sum(t.filter((r) => !isInvoiced(r)));
  const out = sum(bills);
  return {
    moneyIn,
    received: sum(t.filter((r) => !isInvoiced(r))),
    toCome: sum(t.filter(isInvoiced)),
    out,
    profit: moneyIn - out,
    notIncome: sum(income.filter((r) => !isTrading(r.category))),
  };
}

/** Per business: income (trading), spending, profit, still to come in. */
export function inOutByBusiness(bills, income) {
  return BUSINESSES.map((b) => {
    const s = inOut(
      bills.filter((r) => r.business_unit === b.value),
      income.filter((r) => r.business_unit === b.value),
    );
    return { ...b, ...s };
  });
}

/** Income grouped like INCOME_GROUPS; empty categories removed. */
export function incomeByCategoryGrouped(rows) {
  const totals = {};
  const counts = {};
  for (const r of rows) {
    const k = incKey(r.category);
    totals[k] = (totals[k] || 0) + num(r.amount);
    counts[k] = (counts[k] || 0) + 1;
  }
  return INCOME_GROUPS.map((g) => {
    const items = g.items
      .filter(([v]) => totals[v])
      .map(([v, label]) => ({ value: v, label, total: totals[v], count: counts[v] }))
      .sort((a, b) => b.total - a.total);
    return { label: g.label, trading: g.trading, total: items.reduce((s, i) => s + i.total, 0), items };
  }).filter((g) => g.items.length);
}

/** Map of monthKey -> trading income total, by received_date. */
export function incomeByMonth(rows) {
  const out = {};
  for (const r of trading(rows)) {
    if (isInvoiced(r)) continue;
    const k = monthKey(r.received_date);
    if (!k) continue;
    out[k] = (out[k] || 0) + num(r.amount);
  }
  return out;
}

export function incomeToCsv(rows) {
  const head = [
    'Date', 'From', 'Reference', 'Description', 'Business', 'Category', 'Counts as income',
    'Amount (incl GST)', 'GST', 'Method', 'Status', 'Notes', 'File link',
  ];
  const lines = [head.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.received_date, r.source, r.reference, r.description,
        bizMeta(r.business_unit).label, incLabel(r.category), isTrading(r.category) ? 'yes' : 'no',
        num(r.amount).toFixed(2), r.gst_amount === null || r.gst_amount === undefined ? '' : num(r.gst_amount).toFixed(2),
        r.method, r.status === 'invoiced' ? 'still to come in' : 'received', r.notes, r.file_url,
      ].map(csvCell).join(','),
    );
  }
  return '﻿' + lines.join('\r\n');
}

export function sortIncome(rows, key, dir) {
  const m = dir === 'asc' ? 1 : -1;
  const get = {
    date: (r) => r.received_date || '',
    source: (r) => (r.source || '').toLowerCase(),
    amount: (r) => num(r.amount),
    category: (r) => incLabel(r.category),
    status: (r) => (r.status === 'invoiced' ? 0 : 1),
  }[key] || ((r) => r.received_date || '');
  return [...rows].sort((a, b) => {
    const va = get(a);
    const vb = get(b);
    if (va < vb) return -1 * m;
    if (va > vb) return 1 * m;
    return (b.created_at || '').localeCompare(a.created_at || '');
  });
}
