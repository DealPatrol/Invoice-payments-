/** IRS Schedule C buckets used by Books. Line numbers are the common sole-proprietor form. */

export const BOOK_CATEGORIES = [
  { id: 'advertising', label: 'Advertising', scheduleC: 'Line 8', kind: 'expense', examples: 'Google Ads, Facebook ads, Thumbtack, mailers' },
  { id: 'car', label: 'Car and truck', scheduleC: 'Line 9', kind: 'expense', examples: 'Fuel, parking, tolls, oil changes' },
  { id: 'contract', label: 'Contract labor', scheduleC: 'Line 11', kind: 'expense', examples: 'Subcontractors, 1099 labor' },
  { id: 'insurance', label: 'Insurance', scheduleC: 'Line 15', kind: 'expense', examples: 'Liability, truck, or tools insurance' },
  { id: 'legal', label: 'Legal and professional', scheduleC: 'Line 17', kind: 'expense', examples: 'Attorney, CPA, bookkeeper' },
  { id: 'office', label: 'Office expense', scheduleC: 'Line 18', kind: 'expense', examples: 'Postage, office supplies, shipping' },
  { id: 'rent', label: 'Rent', scheduleC: 'Line 20b', kind: 'expense', examples: 'Shop rent, storage unit, booth' },
  { id: 'repairs', label: 'Repairs', scheduleC: 'Line 21', kind: 'expense', examples: 'Equipment or vehicle repairs' },
  { id: 'supplies', label: 'Supplies', scheduleC: 'Line 22', kind: 'expense', examples: 'Home Depot, materials, small tools' },
  { id: 'taxes', label: 'Taxes and licenses', scheduleC: 'Line 23', kind: 'expense', examples: 'Business license, permits, estimated tax' },
  { id: 'travel', label: 'Travel', scheduleC: 'Line 24a', kind: 'expense', examples: 'Airfare, hotels, out-of-town lodging' },
  { id: 'meals', label: 'Meals', scheduleC: 'Line 24b', kind: 'expense', examples: 'Coffee with a client, job-site meals' },
  { id: 'utilities', label: 'Utilities', scheduleC: 'Line 25', kind: 'expense', examples: 'Shop electric, phone, internet, trash' },
  { id: 'software', label: 'Software / subscriptions', scheduleC: 'Line 27a', kind: 'expense', examples: 'Adobe, QuickBooks, hosting, phone apps' },
  { id: 'bank', label: 'Bank fees', scheduleC: 'Line 27a', kind: 'expense', examples: 'Monthly fee, overdraft, ATM fee' },
  { id: 'income', label: 'Income', scheduleC: 'Part I', kind: 'income', examples: 'Customer payments, card payouts' },
  { id: 'transfer', label: 'Transfer', scheduleC: 'Not on Schedule C', kind: 'exclude', examples: 'Moving money between your own accounts' },
  { id: 'personal', label: 'Personal / uncategorized', scheduleC: 'Not on Schedule C', kind: 'exclude', examples: 'Groceries, streaming, anything you still need to sort' },
] as const;

export type BookCategoryId = (typeof BOOK_CATEGORIES)[number]['id'];
export type BookCategory = (typeof BOOK_CATEGORIES)[number];

const BY_ID = new Map(BOOK_CATEGORIES.map((category) => [category.id, category]));

export function isBookCategoryId(value: unknown): value is BookCategoryId {
  return typeof value === 'string' && BY_ID.has(value as BookCategoryId);
}

export function bookCategory(id: BookCategoryId): BookCategory {
  const category = BY_ID.get(id);
  if (!category) throw new Error(`Unknown category ${id}`);
  return category;
}
