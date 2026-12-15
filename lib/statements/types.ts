export type StatementAccountKind = 'checking' | 'credit';

export interface StatementTransaction {
  date: string;
  description: string;
  /** Negative is money out of a bank account, or a card purchase. Positive is money in, or a payment to a card. */
  amount: number;
  balance: number | null;
}

export interface StatementSuccess {
  ok: true;
  transactions: StatementTransaction[];
  accountKind: StatementAccountKind;
  source: 'text' | 'llm';
  pages: number;
}

export interface StatementFailure {
  ok: false;
  code: 'scanned' | 'unreadable';
  ai: boolean;
  message: string;
}

export type StatementResult = StatementSuccess | StatementFailure;
