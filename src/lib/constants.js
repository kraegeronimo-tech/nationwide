// Businesses, categories and other fixed lists used across the app.

export const BUSINESSES = [
  { value: 'grocery', label: 'Grocery', long: 'Seisia Groceries', color: '#3F8F4E' },
  { value: 'resort', label: 'Resort', long: 'Seisia Resort & campground', color: '#1F7A8C' },
  { value: 'servo', label: 'Fuel Station', long: 'Seisia Fuel Station', color: '#E0762B' },
  { value: 'npi', label: 'Shared (NPI)', long: 'Shared costs across all three', color: '#6B5CA5' },
];

const BIZ_MAP = Object.fromEntries(BUSINESSES.map((b) => [b.value, b]));
const UNKNOWN_BIZ = { value: 'unknown', label: 'Not set', long: 'Not set', color: '#5B7378' };

export function bizMeta(value) {
  return BIZ_MAP[value] || UNKNOWN_BIZ;
}

export const CATEGORY_GROUPS = [
  {
    label: 'Buying & moving stock',
    items: [
      ['stock', 'Stock'],
      ['freight', 'Freight (Sea Swift etc.)'],
      ['transport', 'Truck & transport'],
      ['fuel', 'Vehicle fuel'],
    ],
  },
  {
    label: 'People',
    items: [
      ['wages', 'Wages'],
      ['travel', 'Travel & accommodation'],
      ['visas', 'Visas & sponsorship'],
    ],
  },
  {
    label: 'Property',
    items: [
      ['utilities', 'Power & utilities'],
      ['repairs', 'Repairs & contractors'],
      ['cleaning', 'Cleaning & grounds'],
      ['rent', 'Rent'],
    ],
  },
  {
    label: 'Running the business',
    items: [
      ['equipment', 'POS, equipment & software'],
      ['phone_internet', 'Phone & internet'],
      ['bank_fees', 'Bank & card fees'],
      ['licences', 'Licences & permits'],
      ['accounting', 'Accountant'],
      ['legal', 'Legal'],
      ['tax', 'Tax (ATO)'],
      ['insurance', 'Insurance'],
      ['marketing', 'Marketing'],
      ['supplies', 'Supplies'],
    ],
  },
  {
    label: 'Other',
    items: [
      ['acquisition', 'Business purchase & setup'],
      ['refunds', 'Guest refunds'],
      ['other', 'Other'],
    ],
  },
];

const CAT_MAP = {};
for (const g of CATEGORY_GROUPS) {
  for (const [value, label] of g.items) CAT_MAP[value] = { value, label, group: g.label };
}

/** Any category we don't know about is treated as "other". */
export function catKey(value) {
  return CAT_MAP[value] ? value : 'other';
}
export function catLabel(value) {
  return CAT_MAP[catKey(value)].label;
}
export function catGroup(value) {
  return CAT_MAP[catKey(value)].group;
}

export const PAID_BY_OPTIONS = [
  'Harry',
  'Harry - Amex',
  'Harry - Visa',
  'Harry - Altitude Black Mastercard',
  'Harry - Bank Transfer',
  'Sunny',
  'Sunny - Amex',
  'Sunny - Bank Transfer',
  'Harry & Sunny',
  'NPI Account',
  'NPI Card',
  'Cash',
  'Other',
];

export const STATUSES = [
  { value: 'unpaid', label: 'Owing', color: '#C98A0B' },
  { value: 'overdue', label: 'Overdue', color: '#C2362F' },
  { value: 'paid', label: 'Paid', color: '#3F8F4E' },
];

export function statusMeta(value) {
  return STATUSES.find((s) => s.value === value) || STATUSES[0];
}

export const FIRST_MONTH = '2025-09';

// ─── Income (money in) ──────────────────────────────────

export const MONEY_IN = '#157A5B';

export const INCOME_GROUPS = [
  {
    label: 'Trading income',
    trading: true,
    items: [
      ['card_sales', 'Card & EFTPOS takings'],
      ['stripe', 'Stripe (online bookings)'],
      ['bookings', 'Guest payments & deposits'],
      ['cash_deposit', 'Cash banked'],
      ['grant', 'Grants & subsidies'],
      ['public_trustee', 'Public Trustee'],
      ['refund_in', 'Refunds from suppliers'],
      ['other', 'Other income'],
    ],
  },
  {
    label: 'Not income (money put in or moved)',
    trading: false,
    items: [
      ['owner_funds', 'Money put in by owners'],
      ['loan_in', 'Loans in'],
      ['transfer_in', 'Transfers between NPI accounts'],
      ['unclear', 'Not sure yet (not counted)'],
    ],
  },
];

const INC_MAP = {};
for (const g of INCOME_GROUPS) {
  for (const [value, label] of g.items) INC_MAP[value] = { value, label, group: g.label, trading: g.trading };
}

/** Unknown income categories are treated as "other" (Other income). */
export const incKey = (value) => (INC_MAP[value] ? value : 'other');
export const incLabel = (value) => INC_MAP[incKey(value)].label;
export const incGroup = (value) => INC_MAP[incKey(value)].group;
/** True when the money counts as income for profit (not owner money, loans or transfers). */
export const isTrading = (value) => INC_MAP[incKey(value)].trading;

export const INCOME_STATUSES = [
  { value: 'received', label: 'Received', color: MONEY_IN },
  { value: 'invoiced', label: 'Still to come in', color: '#C98A0B' },
];
export const incomeStatusMeta = (v) => INCOME_STATUSES.find((s) => s.value === v) || INCOME_STATUSES[0];

export const METHOD_OPTIONS = [
  'EFTPOS / card',
  'Stripe',
  'Bank transfer',
  'Cash',
  'Cheque',
  'Direct deposit',
  'Other',
];
