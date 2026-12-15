/** How many statement conversions a visitor can run before the page offers an account. */
export const FREE_STATEMENT_CONVERSIONS = 1;

export const STATEMENT_CONVERSION_STORAGE_KEY = 'invoicejot.statement.conversions';

export function statementGate(conversionsUsed: number): 'open' | 'offer' {
  if (!Number.isFinite(conversionsUsed) || conversionsUsed < FREE_STATEMENT_CONVERSIONS) return 'open';
  return 'offer';
}
