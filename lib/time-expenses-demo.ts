import type { ExpenseRecord, TimeEntryRecord } from './time-expenses-math';

/* In-memory time and expense rows for DEMO_MODE previews. Kept apart so invoice-service can release them without a circular import. */

export const timeExpenseDemo = {
  time: [] as Array<TimeEntryRecord & { userId: string }>,
  expenses: [] as Array<ExpenseRecord & { userId: string }>,
};

export function resetTimeExpenseDemo(): void {
  timeExpenseDemo.time = [];
  timeExpenseDemo.expenses = [];
}

/** When a demo invoice is deleted, its time and expenses go back to unbilled. */
export function releaseDemoBilledWork(invoiceId: string): void {
  for (const row of timeExpenseDemo.time) if (row.invoiceId === invoiceId) row.invoiceId = null;
  for (const row of timeExpenseDemo.expenses) if (row.invoiceId === invoiceId) row.invoiceId = null;
}
