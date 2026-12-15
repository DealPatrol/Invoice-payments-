import { isDemoMode } from '@/lib/config';
import { detectAccountKind, roundMoney } from './parse-text';
import type { StatementAccountKind, StatementTransaction } from './types';

const MAX_TEXT = 12000;
const MAX_PDF_BYTES = 3_500_000;

export function statementAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim()) && !isDemoMode();
}

/** Drop long digit runs (account or card numbers) before text leaves the process. */
export function redactStatementText(text: string): string {
  return text.replace(/\d[\d\s-]{7,}\d/g, '[redacted]').slice(0, MAX_TEXT);
}

function parseModelPayload(text: string): { transactions: StatementTransaction[]; accountKind: StatementAccountKind } | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  let payload: { accountKind?: unknown; transactions?: unknown };
  try {
    payload = JSON.parse(text.slice(start, end + 1)) as { accountKind?: unknown; transactions?: unknown };
  } catch {
    return null;
  }
  if (!Array.isArray(payload.transactions)) return null;
  const transactions: StatementTransaction[] = [];
  for (const item of payload.transactions) {
    if (!item || typeof item !== 'object') continue;
    const row = item as { date?: unknown; description?: unknown; amount?: unknown; balance?: unknown };
    if (typeof row.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) continue;
    const [year, month, day] = row.date.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) continue;
    const amount = typeof row.amount === 'number' ? row.amount : Number(row.amount);
    if (!Number.isFinite(amount) || Math.abs(amount) > 1e9) continue;
    const description = String(row.description ?? 'Transaction').replace(/\s+/g, ' ').trim().slice(0, 180) || 'Transaction';
    let balance: number | null = null;
    if (typeof row.balance === 'number' && Number.isFinite(row.balance)) balance = roundMoney(row.balance);
    transactions.push({ date: row.date, description, amount: roundMoney(amount), balance });
    if (transactions.length >= 2000) break;
  }
  if (!transactions.length) return null;
  const accountKind = payload.accountKind === 'credit' || payload.accountKind === 'checking'
    ? payload.accountKind
    : detectAccountKind(transactions.map((row) => row.description).join('\n'));
  return { transactions, accountKind };
}

/**
 * Reads a statement with the Anthropic key already configured for Invoice Jot.
 * Called only after the text parser finds nothing. The bytes stay in memory.
 */
export async function extractStatementWithModel(input: { text?: string; bytes?: Uint8Array }): Promise<{ transactions: StatementTransaction[]; accountKind: StatementAccountKind } | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey || isDemoMode()) return null;
  if (input.bytes && input.bytes.byteLength > MAX_PDF_BYTES) return null;
  const content: Array<Record<string, unknown>> = [];
  if (input.bytes) {
    content.push({
      type: 'document',
      source: {
        type: 'base64',
        media_type: 'application/pdf',
        data: Buffer.from(input.bytes).toString('base64'),
      },
    });
  }
  const statement = input.text ? redactStatementText(input.text) : '';
  content.push({
    type: 'text',
    text: `Extract posted bank or credit card transactions.
Reply with JSON only: {"accountKind":"checking","transactions":[{"date":"YYYY-MM-DD","description":"...","amount":-1.23,"balance":null}]}
Use accountKind "credit" for a card statement and "checking" for a deposit account.
amount is negative for money leaving a bank account or for a card purchase, and positive for money coming in or a payment to the card.
Skip beginning and ending balances, totals, minimum payments, and credit limits.
Do not invent rows. If there are no transactions, reply {"accountKind":"checking","transactions":[]}.
${statement ? `Statement text:\n${statement}` : 'The PDF is attached. Read the statement in it.'}`,
  });
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: AbortSignal.timeout(20000),
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
      max_tokens: 8000,
      messages: [{ role: 'user', content }],
    }),
  });
  if (!response.ok) return null;
  const payload = await response.json() as { content?: Array<{ type?: string; text?: string }> };
  const text = (payload.content ?? []).filter((block) => block.type === 'text').map((block) => block.text ?? '').join('\n');
  return parseModelPayload(text);
}
