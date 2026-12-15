import type { StatementAccountKind, StatementTransaction } from './types';

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const AMOUNT_RE = /(?<![\d.])(\()?(-)?\$?(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})(\))?(?:\s*(CR|DR)|-(?![\d/]))?(?![\d])/gi;

interface FoundAmount {
  raw: string;
  value: number;
  explicit: boolean;
}

interface Draft {
  date: string;
  description: string;
  amounts: FoundAmount[];
}

export interface TextItemLike {
  x: number;
  y: number;
  str: string;
  width: number;
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function monthNumber(name: string): number | null {
  const token = name.toLowerCase().replace(/\./g, '');
  if (token.length < 3) return null;
  const index = MONTHS.findIndex((month) => month.startsWith(token));
  return index >= 0 ? index + 1 : null;
}

function isoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

function expandYear(year: number): number {
  if (year >= 100) return year;
  return year < 70 ? 2000 + year : 1900 + year;
}

export function inferStatementYear(text: string): number {
  const found = [...text.matchAll(/\b(20\d{2})\b/g)].map((match) => Number(match[1]));
  if (!found.length) return new Date().getFullYear();
  const counts = new Map<number, number>();
  for (const year of found) counts.set(year, (counts.get(year) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
}

export function detectAccountKind(text: string): StatementAccountKind {
  if (/\b(credit card|cardmember|card member|american express|minimum payment|payment due date|credit limit|revolving|discover it|discover card)\b/i.test(text)) {
    return 'credit';
  }
  return 'checking';
}

function parseLeadingDate(line: string, fallbackYear: number): { iso: string; rest: string } | null {
  const patterns: Array<{ re: RegExp; read: (match: RegExpMatchArray) => string | null }> = [
    {
      re: /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/,
      read: (match) => {
        const first = Number(match[1]);
        const second = Number(match[2]);
        const year = expandYear(Number(match[3]));
        const month = first > 12 ? second : first;
        const day = first > 12 ? first : second;
        return isoDate(year, month, day);
      },
    },
    {
      re: /^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/,
      read: (match) => {
        const month = monthNumber(match[1]);
        return month ? isoDate(Number(match[3]), month, Number(match[2])) : null;
      },
    },
    {
      re: /^(\d{1,2})\s+([A-Za-z]{3,9})\.?\s+(\d{4})\b/,
      read: (match) => {
        const month = monthNumber(match[2]);
        return month ? isoDate(Number(match[3]), month, Number(match[1])) : null;
      },
    },
    {
      re: /^(\d{1,2})[\/\-.](\d{1,2})(?![\/\-.\d])/,
      read: (match) => isoDate(fallbackYear, Number(match[1]), Number(match[2])),
    },
    {
      re: /^([A-Za-z]{3,9})\.?\s+(\d{1,2})\b(?!\s*,?\s*\d{4})/,
      read: (match) => {
        const month = monthNumber(match[1]);
        return month ? isoDate(fallbackYear, month, Number(match[2])) : null;
      },
    },
  ];
  for (const pattern of patterns) {
    const match = line.match(pattern.re);
    if (!match) continue;
    const iso = pattern.read(match);
    if (!iso) continue;
    return { iso, rest: line.slice(match[0].length).trim() };
  }
  return null;
}

function stripExtraDates(rest: string, year: number): string {
  let next = rest.trim();
  for (let i = 0; i < 2; i++) {
    const again = parseLeadingDate(next, year);
    if (!again) break;
    next = again.rest.trim();
  }
  return next;
}

function findAmounts(text: string): FoundAmount[] {
  const found: FoundAmount[] = [];
  for (const match of text.matchAll(AMOUNT_RE)) {
    const raw = match[0];
    const negative = Boolean(match[1] || match[2] || match[5] || /DR/i.test(match[6] ?? '') || /-(?![\d/])/.test(raw));
    const credit = /CR/i.test(match[6] ?? '');
    const magnitude = Number(`${match[3].replace(/,/g, '')}.${match[4]}`);
    if (!Number.isFinite(magnitude)) continue;
    const explicit = negative || credit;
    let value = magnitude;
    if (negative) value = -magnitude;
    else if (credit) value = magnitude;
    found.push({ raw, value: roundMoney(value), explicit });
  }
  return found;
}

function cleanDescription(value: string): string {
  return value
    .replace(/[*$]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:.\-–—]+|[\s,;:.\-–—]+$/g, '')
    .slice(0, 180)
    .trim();
}

function descriptionFrom(text: string, amounts: FoundAmount[]): string {
  let left = text;
  for (const amount of amounts) left = left.replace(amount.raw, ' ');
  return cleanDescription(left);
}

function isSummary(description: string): boolean {
  return /^(beginning|ending|opening|closing|previous|new|statement|available|ledger|current)\s+balance\b/i.test(description)
    || /^(total|subtotal)\b/i.test(description)
    || /^(minimum payment|payment due|credit limit|credit line|new balance|previous balance)\b/i.test(description)
    || /^page\b/i.test(description);
}

function inferUnsigned(amount: number, description: string, kind: StatementAccountKind): number {
  const abs = Math.abs(amount);
  if (kind === 'credit') {
    if (/\b(payment|thank you|autopay|refund|return|statement credit)\b/i.test(description)) return abs;
    return -abs;
  }
  if (/\b(debit|withdrawal|purchase|pos\b|fee|charge|check|payment to|ach debit|bill pay)\b/i.test(description)) return -abs;
  if (/\b(deposit|payroll|payment from|customer payment|direct dep|ach credit|refund|interest paid|stripe)\b/i.test(description)) return abs;
  return abs;
}

function applySigns(drafts: Draft[], kind: StatementAccountKind): StatementTransaction[] {
  let previousBalance: number | null = null;
  const transactions: StatementTransaction[] = [];
  for (const draft of drafts) {
    const description = cleanDescription(draft.description) || 'Transaction';
    if (isSummary(description)) continue;
    const txn = draft.amounts[0];
    const balance = draft.amounts[1] ? draft.amounts[1].value : null;
    let amount = txn.value;
    if (!txn.explicit && balance != null && previousBalance != null) {
      const delta = roundMoney(balance - previousBalance);
      if (Math.abs(Math.abs(delta) - Math.abs(amount)) < 0.02) amount = delta;
    } else if (!txn.explicit) {
      amount = inferUnsigned(amount, description, kind);
    }
    if (balance != null) previousBalance = balance;
    transactions.push({ date: draft.date, description, amount: roundMoney(amount), balance });
    if (transactions.length >= 2000) break;
  }
  return transactions;
}

export function parseStatementLines(lines: string[]): { transactions: StatementTransaction[]; accountKind: StatementAccountKind } {
  const text = lines.join('\n');
  const kind = detectAccountKind(text);
  const year = inferStatementYear(text);
  const drafts: Draft[] = [];
  let current: Draft | null = null;

  const flush = () => {
    if (current?.amounts.length) drafts.push(current);
    current = null;
  };

  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    const leading = parseLeadingDate(line, year);
    if (leading) {
      flush();
      const rest = stripExtraDates(leading.rest, year);
      const amounts = findAmounts(rest);
      current = { date: leading.iso, description: descriptionFrom(rest, amounts), amounts };
      continue;
    }
    if (!current) continue;
    const amounts = findAmounts(line);
    if (amounts.length) current.amounts.push(...amounts);
    const extra = descriptionFrom(line, amounts);
    if (extra) current.description = cleanDescription(`${current.description} ${extra}`);
  }
  flush();
  return { transactions: applySigns(drafts, kind), accountKind: kind };
}

export function parseStatementText(text: string): { transactions: StatementTransaction[]; accountKind: StatementAccountKind } {
  return parseStatementLines(text.split(/\r?\n/));
}

/** Rebuild visual lines from positioned PDF text, top to bottom. */
export function linesFromTextItems(items: TextItemLike[]): string[] {
  const usable = items.filter((item) => item.str.trim());
  if (!usable.length) return [];
  const sorted = [...usable].sort((a, b) => b.y - a.y || a.x - b.x);
  const groups: TextItemLike[][] = [];
  for (const item of sorted) {
    const current = groups[groups.length - 1];
    if (!current || Math.abs(current[0].y - item.y) > 2) groups.push([item]);
    else current.push(item);
  }
  return groups.map((group) => {
    const row = [...group].sort((a, b) => a.x - b.x);
    let line = '';
    let cursor = -Infinity;
    for (const item of row) {
      const gap = item.x - cursor;
      if (line && gap > 12) line += '  ';
      else if (line && gap > 1 && !line.endsWith(' ')) line += ' ';
      line += item.str;
      cursor = item.x + (item.width > 0 ? item.width : item.str.length * 6);
    }
    return line.replace(/[ \t]+/g, ' ').trim();
  }).filter(Boolean);
}

export function letterCount(text: string): number {
  return text.replace(/[^A-Za-z0-9]/g, '').length;
}
