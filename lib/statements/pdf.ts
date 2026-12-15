import './iterator-polyfill';
import { extractTextItems, getDocumentProxy } from 'unpdf';
import { extractStatementWithModel, statementAiConfigured } from './ai';
import { MODEL_MISS_MESSAGE, PASSWORD_PDF_MESSAGE, SCANNED_PDF_MESSAGE, UNREADABLE_PDF_MESSAGE } from './messages';
import { letterCount, linesFromTextItems, parseStatementLines } from './parse-text';
import type { StatementResult } from './types';

const MAX_PAGES = 20;
const SCANNED_LETTERS = 20;

/**
 * Read a statement PDF in memory. Text rows are parsed with no model call.
 * A model runs only when a key is already configured and the text parser finds nothing.
 * Nothing is written to disk or a database.
 */
export async function parseStatementPdf(bytes: Uint8Array): Promise<StatementResult> {
  const ai = statementAiConfigured();
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>> | null = null;
  try {
    pdf = await getDocumentProxy(bytes);
    const pageCount = Math.min(pdf.numPages, MAX_PAGES);
    const pages = Array.from({ length: pageCount }, (_, index) => index + 1);
    const extracted = await extractTextItems(pdf, { pages });
    const lines = extracted.items.flatMap((items) => linesFromTextItems(items));
    const parsed = parseStatementLines(lines);
    if (parsed.transactions.length) {
      return {
        ok: true,
        transactions: parsed.transactions,
        accountKind: parsed.accountKind,
        source: 'text',
        pages: extracted.totalPages,
      };
    }
    const scanned = letterCount(lines.join(' ')) < SCANNED_LETTERS;
    if (!ai) {
      return {
        ok: false,
        code: scanned ? 'scanned' : 'unreadable',
        ai: false,
        message: scanned ? SCANNED_PDF_MESSAGE : UNREADABLE_PDF_MESSAGE,
      };
    }
    const fromModel = scanned
      ? await extractStatementWithModel({ bytes })
      : await extractStatementWithModel({ text: lines.join('\n') });
    if (fromModel) {
      return { ok: true, transactions: fromModel.transactions, accountKind: fromModel.accountKind, source: 'llm', pages: extracted.totalPages };
    }
    return { ok: false, code: scanned ? 'scanned' : 'unreadable', ai: true, message: MODEL_MISS_MESSAGE };
  } catch (error) {
    const detail = error instanceof Error ? error.message : '';
    if (/password/i.test(detail)) return { ok: false, code: 'unreadable', ai, message: PASSWORD_PDF_MESSAGE };
    return { ok: false, code: 'unreadable', ai, message: UNREADABLE_PDF_MESSAGE };
  } finally {
    const closable = pdf as { destroy?: () => Promise<void> } | null;
    try {
      await closable?.destroy?.();
    } catch {
      /* The PDF lived in memory for this request only. */
    }
  }
}
