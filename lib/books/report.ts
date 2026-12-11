import { BOOK_CATEGORIES, bookCategory, type BookCategoryId } from './categories';

export interface BookRow {
  date: string;
  description: string;
  amount: number;
  categoryId: BookCategoryId;
  approved: boolean;
}

export interface ProfitAndLoss {
  income: number;
  expenses: { id: BookCategoryId; label: string; scheduleC: string; total: number }[];
  expenseTotal: number;
  net: number;
  excluded: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Income is money in. Expense categories sum money out (a positive amount in an expense category is a refund). Transfers and personal stay off the P&L. */
export function profitAndLoss(rows: BookRow[]): ProfitAndLoss {
  let income = 0;
  let excluded = 0;
  const spent = new Map<BookCategoryId, number>();
  for (const row of rows) {
    const category = bookCategory(row.categoryId);
    if (category.kind === 'income') income += row.amount;
    else if (category.kind === 'expense') spent.set(row.categoryId, (spent.get(row.categoryId) ?? 0) - row.amount);
    else excluded += row.amount;
  }
  const expenses = BOOK_CATEGORIES.filter((category) => category.kind === 'expense' && spent.has(category.id)).map((category) => ({
    id: category.id,
    label: category.label,
    scheduleC: category.scheduleC,
    total: round2(spent.get(category.id) ?? 0),
  }));
  const expenseTotal = round2(expenses.reduce((sum, line) => sum + line.total, 0));
  return {
    income: round2(income),
    expenses,
    expenseTotal,
    net: round2(income - expenseTotal),
    excluded: round2(excluded),
  };
}

function csvCell(value: string | number): string {
  const text = String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function transactionsCsv(rows: BookRow[]): string {
  const header = ['Date', 'Description', 'Amount', 'Category', 'Schedule C', 'Approved'];
  const lines = rows.map((row) => {
    const category = bookCategory(row.categoryId);
    return [row.date, row.description, row.amount.toFixed(2), category.label, category.scheduleC, row.approved ? 'yes' : 'no'].map(csvCell).join(',');
  });
  return [header.join(','), ...lines].join('\n');
}

export function summaryCsv(rows: BookRow[]): string {
  const report = profitAndLoss(rows);
  const header = ['Category', 'Schedule C', 'Total'];
  const lines = [
    ['Income', 'Part I', report.income.toFixed(2)],
    ...report.expenses.map((line) => [line.label, line.scheduleC, line.total.toFixed(2)]),
    ['Total expenses', '', report.expenseTotal.toFixed(2)],
    ['Net', '', report.net.toFixed(2)],
  ];
  return [header.join(','), ...lines.map((line) => line.map(csvCell).join(','))].join('\n');
}
