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
