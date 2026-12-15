export const SCANNED_PDF_MESSAGE = 'This PDF has no selectable text. It looks scanned or photographed. Download the statement again from your bank or card website, and choose the PDF statement rather than a photo or a print scan. Invoice Jot reads the text in the file. It does not run a paid scanner unless an assistant key is already configured for this app, and the file is not saved either way.';

export const UNREADABLE_PDF_MESSAGE = 'Invoice Jot found text in this PDF but could not find transaction rows with a date and an amount. Download the monthly statement PDF from your bank, or export a CSV and categorize it in Books. The file was not saved.';

export const MODEL_MISS_MESSAGE = 'The assistant already configured for Invoice Jot could not find transactions in this file. The file was not saved. Download the monthly statement PDF from your bank, or export a CSV and use Books.';

export const PASSWORD_PDF_MESSAGE = 'This PDF is password protected. Open it with your password, then print or export a new PDF and upload that. The file was not saved.';
