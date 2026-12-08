const moneyFmt = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' });
const moneyShortFmt = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  maximumFractionDigits: 0,
});
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const num = (v) => {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

/** $1,234.56 */
export const money = (n) => moneyFmt.format(num(n));
/** $1,235 */
export const moneyShort = (n) => moneyShortFmt.format(num(n));
/** $12k style for chart axes */
export function moneyAxis(n) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0)}m`;
  if (n >= 1000) return `$${Math.round(n / 1000)}k`;
  return `$${Math.round(n)}`;
}

/** "2026-12-08" -> "8 Dec 2026" */
export function dateLabel(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return '';
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** Local today as YYYY-MM-DD */
export function todayISO() {
  const t = new Date();
  return toISO(t);
}
export function toISO(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function addDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  return toISO(new Date(y, m - 1, d + days));
}
export function daysBetween(a, b) {
  const pa = a.split('-').map(Number);
  const pb = b.split('-').map(Number);
  return Math.round((new Date(pb[0], pb[1] - 1, pb[2]) - new Date(pa[0], pa[1] - 1, pa[2])) / 86400000);
}

export const monthKey = (iso) => (iso ? String(iso).slice(0, 7) : '');
export const thisMonthKey = () => todayISO().slice(0, 7);

export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** All month keys from `from` to `to` inclusive. */
export function monthRange(from, to) {
  const out = [];
  let k = from;
  let guard = 0;
  while (k <= to && guard++ < 600) {
    out.push(k);
    k = shiftMonth(k, 1);
  }
  return out;
}

/** "2026-10" -> "Oct 2026" (or "October 2026" with long=true) */
export function monthLabel(key, long = false) {
  const [y, m] = key.split('-').map(Number);
  return `${(long ? MONTHS_LONG : MONTHS)[m - 1]} ${y}`;
}
export const monthShort = (key) => MONTHS[Number(key.split('-')[1]) - 1];

export function lastDayOfMonth(key) {
  const [y, m] = key.split('-').map(Number);
  return toISO(new Date(y, m, 0));
}

export const pct = (part, whole) => (whole > 0 ? (part / whole) * 100 : 0);
export const pctLabel = (part, whole) => {
  const p = pct(part, whole);
  if (p === 0) return '0%';
  if (p < 0.1) return '<0.1%';
  return `${p.toFixed(p < 10 ? 1 : 0)}%`;
};

export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-AU')} ${n === 1 ? one : many}`;
