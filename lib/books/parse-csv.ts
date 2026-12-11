/** Parse common bank and credit-card CSV exports. No network. */

export interface ParsedTransaction {
  id: string;
  date: string;
  description: string;
  /** Signed as the file recorded it: negative usually means money out on a bank export. */
  amount: number;
}

const DATE_HEADERS = ['date', 'transaction date', 'trans date', 'posted date', 'posting date', 'post date', 'processed date'];
const DESCRIPTION_HEADERS = ['description', 'memo', 'name', 'payee', 'narrative', 'details', 'transaction description', 'merchant'];
const AMOUNT_HEADERS = ['amount', 'amt', 'transaction amount', 'cad$', 'usd'];
const DEBIT_HEADERS = ['debit', 'withdrawal', 'withdrawals', 'money out', 'charge', 'charges'];
const CREDIT_HEADERS = ['credit', 'deposit', 'deposits', 'money in', 'payment'];
const TYPE_HEADERS = ['type', 'transaction type', 'details'];

function normHeader(value: string): string {
  return value.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[_/]+/g, ' ').replace(/\s+/g, ' ');
}

/** RFC-style CSV split that keeps quoted commas. */
export function splitCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"') {
      quoted = true;
      continue;
    }
    if (ch === ',') {
      row.push(cell);
      cell = '';
      continue;
    }
    if (ch === '\n') {
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
      continue;
    }
    cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

function findHeader(headers: string[], names: string[]): number {
  return headers.findIndex((header) => names.includes(header));
}

export function parseAmount(raw: string): number | null {
  const text = raw.trim();
  if (!text || text === '-' || text === '—') return null;
  let negative = false;
  let body = text.replace(/[$\s]/g, '');
  if (/^\(.*\)$/.test(body)) {
    negative = true;
    body = body.slice(1, -1);
  }
  if (body.endsWith('-')) {
    negative = true;
    body = body.slice(0, -1);
  } else if (body.startsWith('-')) {
    negative = true;
    body = body.slice(1);
  }
  body = body.replace(/,/g, '');
  if (!/^\d+(\.\d+)?$/.test(body)) return null;
  const value = Number(body);
  if (!Number.isFinite(value)) return null;
  return negative ? -value : value;
}

/** US-style bank dates, plus ISO. Slash dates are month/day unless the first number cannot be a month. */
export function parseBankDate(raw: string): string | null {
  const text = raw.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (iso) return stamp(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const slash = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(text);
  if (slash) {
    let year = Number(slash[3]);
    if (year < 100) year += year >= 70 ? 1900 : 2000;
    const a = Number(slash[1]);
    const b = Number(slash[2]);
    const month = a > 12 ? b : a;
    const day = a > 12 ? a : b;
    return stamp(year, month, day);
  }
  const named = /^(\d{1,2})[-\s]([A-Za-z]{3,})[-\s](\d{2,4})$/.exec(text);
  if (named) {
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const month = months.indexOf(named[2].slice(0, 3).toLowerCase()) + 1;
    let year = Number(named[3]);
    if (year < 100) year += 2000;
    if (month > 0) return stamp(year, month, Number(named[1]));
  }
  return null;
}

function stamp(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1990 || year > 2100) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function outflow(type: string, amount: number): number {
  const kind = type.toLowerCase();
  const unsigned = Math.abs(amount);
  if (!kind || amount < 0) return amount;
  if (/(debit|withdrawal|sale|purchase|fee|charge|pos)/.test(kind) && !/credit/.test(kind)) return -unsigned;
  if (/(credit|deposit|payment received|income)/.test(kind)) return unsigned;
  return amount;
}

function headerIndex(headers: string[]): { date: number; description: number; amount: number; debit: number; credit: number; type: number } | null {
  const date = findHeader(headers, DATE_HEADERS);
  const specificDescription = findHeader(headers, DESCRIPTION_HEADERS.filter((name) => name !== 'details'));
  const description = specificDescription >= 0 ? specificDescription : findHeader(headers, DESCRIPTION_HEADERS);
  if (date < 0 || description < 0) return null;
  return {
    date,
    description,
    amount: findHeader(headers, AMOUNT_HEADERS),
    debit: findHeader(headers, DEBIT_HEADERS),
    credit: findHeader(headers, CREDIT_HEADERS),
    type: findHeader(headers, TYPE_HEADERS),
  };
}

export function parseBankCsv(text: string): ParsedTransaction[] {
  const rows = splitCsv(text);
  if (!rows.length) return [];
  const headerAt = rows.findIndex((row) => headerIndex(row.map(normHeader)));
  const mapped = headerAt >= 0 ? headerIndex(rows[headerAt].map(normHeader)) : null;
  const body = headerAt >= 0 ? rows.slice(headerAt + 1) : rows;
  const out: ParsedTransaction[] = [];
  body.forEach((cols, index) => {
    const dateRaw = mapped ? cols[mapped.date] ?? '' : cols[0] ?? '';
    const date = parseBankDate(dateRaw);
    if (!date) return;
    const description = (mapped ? cols[mapped.description] : cols[1] ?? '').trim().replace(/\s+/g, ' ');
    if (!description) return;
    let amount: number | null = null;
    if (mapped && mapped.debit >= 0 && mapped.credit >= 0) {
      const debit = parseAmount(cols[mapped.debit] ?? '') ?? 0;
      const credit = parseAmount(cols[mapped.credit] ?? '') ?? 0;
      if (debit || credit) amount = credit - Math.abs(debit);
    }
    if (amount == null && mapped && mapped.amount >= 0) {
      const parsed = parseAmount(cols[mapped.amount] ?? '');
      if (parsed != null) amount = outflow(mapped.type >= 0 ? cols[mapped.type] ?? '' : '', parsed);
    }
    if (amount == null && !mapped) {
      if (cols.length >= 4) {
        const debit = parseAmount(cols[2] ?? '');
        const credit = parseAmount(cols[3] ?? '');
        if (debit != null || credit != null) amount = (credit ?? 0) - Math.abs(debit ?? 0);
      }
      if (amount == null) amount = parseAmount(cols[2] ?? '');
    }
    if (amount == null || amount === 0) return;
    const cents = Math.round(amount * 100) / 100;
    out.push({
      id: `${date}|${description.slice(0, 80)}|${cents}|${index}`,
      date,
      description,
      amount: cents,
    });
  });
  return out;
}
