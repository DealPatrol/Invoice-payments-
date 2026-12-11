import { isBookCategoryId, BOOK_CATEGORIES, type BookCategoryId } from './categories';
import { suggestCategory } from './categorize';
import { isDemoMode } from '@/lib/config';

export interface CategorizeInput {
  id: string;
  description: string;
  amount: number;
}

export interface CategorizeResult {
  source: 'anthropic' | 'rules';
  categories: { id: string; categoryId: BookCategoryId }[];
}

const MAX_ROWS = 150;

export function booksAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim()) && !isDemoMode();
}

function rulesFor(rows: CategorizeInput[]): CategorizeResult {
  return {
    source: 'rules',
    categories: rows.map((row) => ({ id: row.id, categoryId: suggestCategory(row.description, row.amount) })),
  };
}

/** Drop long digit runs (card or account numbers) before anything leaves the browser process. */
export function redactDescription(description: string): string {
  return description.replace(/\d[\d\s-]{7,}\d/g, '[redacted]').slice(0, 180);
}

function parseModelCategories(text: string): { id: string; categoryId: BookCategoryId }[] {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return [];
  const payload = JSON.parse(text.slice(start, end + 1)) as { items?: { id?: unknown; category?: unknown }[] };
  if (!Array.isArray(payload.items)) return [];
  return payload.items.flatMap((item) => {
    if (typeof item.id !== 'string' || !isBookCategoryId(item.category)) return [];
    return [{ id: item.id, categoryId: item.category }];
  });
}

async function callAnthropic(rows: CategorizeInput[], apiKey: string): Promise<{ id: string; categoryId: BookCategoryId }[]> {
  const allowed = BOOK_CATEGORIES.map((category) => category.id).join(', ');
  const compact = rows.map((row) => ({
    id: row.id,
    description: redactDescription(row.description),
    amount: row.amount,
  }));
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
      max_tokens: 4000,
      messages: [{
        role: 'user',
        content: `Categorize these bank transactions for a US sole proprietor onto IRS Schedule C buckets.
Reply with JSON only: {"items":[{"id":"...","category":"..."}]}
Allowed category values: ${allowed}
Use transfer for moving money between the person's own accounts and for credit-card payments. Use income for customer payments and card payouts. Use personal when unsure. Do not invent categories.
Transactions: ${JSON.stringify(compact)}`,
      }],
    }),
  });
  if (!response.ok) throw new Error(`Categorize model failed (HTTP ${response.status}).`);
  const payload = await response.json() as { content?: Array<{ type?: string; text?: string }> };
  const text = (payload.content ?? []).filter((block) => block.type === 'text').map((block) => block.text ?? '').join('\n');
  return parseModelCategories(text);
}

/**
 * Uses the Anthropic key already configured for Invoice Jot when present and demo mode is off.
 * Any missing or invalid model answer falls back to the keyword rules. Never calls a new paid API.
 */
export async function categorizeBooks(rows: CategorizeInput[]): Promise<CategorizeResult> {
  const limited = rows.slice(0, MAX_ROWS).map((row) => ({
    id: String(row.id).slice(0, 120),
    description: String(row.description ?? '').slice(0, 180),
    amount: Number(row.amount) || 0,
  }));
  const fallback = rulesFor(limited);
  if (!booksAiConfigured()) return fallback;
  try {
    const fromModel = await callAnthropic(limited, process.env.ANTHROPIC_API_KEY!.trim());
    const byId = new Map(fromModel.map((item) => [item.id, item.categoryId]));
    const usedModel = limited.some((row) => byId.has(row.id));
    if (!usedModel) return fallback;
    return {
      source: 'anthropic',
      categories: limited.map((row) => ({
        id: row.id,
        categoryId: byId.get(row.id) ?? suggestCategory(row.description, row.amount),
      })),
    };
  } catch {
    return fallback;
  }
}
