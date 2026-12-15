export interface StatementBank {
  slug: string;
  name: string;
  description: string;
  lead: string;
  download: string;
  layout: string;
  note: string;
  steps: string[];
  faqs: { q: string; a: string }[];
}

export const STATEMENT_BANKS: StatementBank[] = [
  {
    slug: 'chase-statement-to-excel',
    name: 'Chase',
    description: 'Convert a Chase checking or credit card statement PDF to Excel, CSV, QuickBooks, or Xero. The first statement needs no account. Invoice Jot does not log in to Chase.',
    lead: 'Download the monthly PDF from Chase, then turn the rows into a spreadsheet or a QuickBooks file. Invoice Jot reads the text in the statement. It does not ask for your Chase username or password.',
    download: 'Sign in at chase.com, open the account, and choose Statements. Pick the month and download the PDF. Checking and savings statements usually put the date, the description, the amount, and a running balance on each row. A Chase credit card statement adds a transaction date and a post date. Recent activity can also be exported as CSV; that file belongs in Books, which categorizes rows onto Schedule C lines.',
    layout: 'A Chase checking PDF often prints withdrawals with a minus and deposits as a positive amount, followed by the balance. Card statements list sales as positive charges. The converter treats a card purchase as money out and a payment to the card as money in, and you can flip the signs before you download.',
    note: 'Invoice Jot is not affiliated with JPMorgan Chase Bank. “Chase” is used here so you can find the statement you already downloaded.',
    steps: [
      'In Chase, open the account and download one monthly statement as a PDF.',
      'Upload that PDF on the bank statement converter. The first one needs no account.',
      'Download Excel, CSV, a QuickBooks QBO or IIF file, or a Xero CSV.',
    ],
    faqs: [
      { q: 'Does Invoice Jot connect to my Chase account?', a: 'No. You download the PDF yourself and upload it. There is no bank login and the file is not saved.' },
      { q: 'Chase gave me a CSV instead of a PDF. What now?', a: 'Use Books. It reads a Chase-style CSV and suggests a Schedule C category for each row.' },
      { q: 'Why did a photographed Chase statement fail?', a: 'A photo or a scanner image has no text to read. Download the PDF from Chase so the words can be highlighted, then upload that file.' },
    ],
  },
  {
    slug: 'bank-of-america-statement-to-excel',
    name: 'Bank of America',
    description: 'Convert a Bank of America statement PDF to Excel, CSV, QuickBooks, or Xero. Free for the first statement, with no Bank of America login.',
    lead: 'Bank of America eStatements are PDFs. Upload one and download a spreadsheet or a bookkeeping file. Invoice Jot never asks you to sign in to Bank of America.',
    download: 'From the Accounts page, open the account, then Statements & Documents. Choose the month and download the eStatement PDF. The activity tab’s Download button is often a CSV, QFX, or OFX of recent transactions rather than the formal statement. Use the eStatement PDF here. If you already have the CSV, skip the converter and open Books.',
    layout: 'Bank of America deposit statements commonly show a posting date, a description, an amount, and a balance. Card eStatements list the sale and the date it posted. Amounts in parentheses are money out. The converter keeps that sign and still lets you flip every row if your spreadsheet expects the opposite.',
    note: 'Invoice Jot is not affiliated with Bank of America. The name is only here so the statement you downloaded is easy to match.',
    steps: [
      'Open Statements & Documents for the Bank of America account and download the eStatement PDF.',
      'Upload it to the converter. Nothing is stored after the rows are read.',
      'Save Excel, CSV, QuickBooks (QBO or IIF), or Xero CSV.',
    ],
    faqs: [
      { q: 'Is the combined statement different from a single account?', a: 'Upload the PDF for one account when you can. A combined PDF still converts when each row has a date and an amount.' },
      { q: 'Can I send this to QuickBooks?', a: 'Yes. Download the QBO file for QuickBooks Web Connect style import, or the IIF file for the older interchange format. Neither file contains your Bank of America password.' },
      { q: 'Does this add a fee on top of Invoice Jot?', a: 'No. The first conversion is free. Prices shown on the page are the existing Invoice Jot app plans, and this page does not take payment.' },
    ],
  },
  {
    slug: 'wells-fargo-statement-to-excel',
    name: 'Wells Fargo',
    description: 'Convert a Wells Fargo statement PDF to Excel, CSV, QuickBooks, or Xero without a Wells Fargo login. The first conversion needs no signup.',
    lead: 'Wells Fargo monthly statements download as PDFs. Turn one into Excel or a file QuickBooks or Xero can import. Invoice Jot does not connect to Wells Fargo.',
    download: 'Sign in, open the account, and go to Statements and Documents. View the statement and download the PDF. Account activity elsewhere on the site can be exported as CSV for a shorter date range. That CSV is a better fit for Books. The formal monthly PDF is what this converter reads.',
    layout: 'Wells Fargo checking statements often show deposits and withdrawals in one amount column, with parentheses or a minus for money out, plus a running balance. Credit card statements on the same site list a trans date, a post date, and an amount. The converter uses the text, not a screenshot of the page.',
    note: 'Invoice Jot is not affiliated with Wells Fargo. The bank name is used so you can tell which download this page is about.',
    steps: [
      'In Wells Fargo, download the PDF from Statements and Documents for a single month.',
      'Upload it on the Invoice Jot converter. The first statement does not ask you to sign up.',
      'Choose Excel, CSV, QuickBooks QBO, QuickBooks IIF, or Xero CSV.',
    ],
    faqs: [
      { q: 'Will you see my Wells Fargo password?', a: 'No. The converter only sees the PDF you upload, and it does not save that file.' },
      { q: 'The amounts came out backwards. Can I fix them?', a: 'Yes. Use Flip signs on the result, then download again. The file is rebuilt in your browser from the rows already on the page.' },
      { q: 'What if the PDF is a scan of a mailed statement?', a: 'If you cannot highlight the words, the file has no text layer. Download the electronic statement from Wells Fargo instead.' },
    ],
  },
  {
    slug: 'citi-statement-to-excel',
    name: 'Citi',
    description: 'Convert a Citi credit card statement PDF to Excel, CSV, QuickBooks, or Xero. No Citi login. The first statement is free and needs no account.',
    lead: 'Citi card statements are PDFs with a transaction date and a post date. Upload the file and download a spreadsheet or a bookkeeping import. Invoice Jot does not sign in to Citi.',
    download: 'On citi.com, open the card, then Statements. Select the month and download the PDF. The statement lists when you bought something and when Citi posted it, then the merchant and the amount. Payments are usually labeled as payments rather than as another purchase. If Citi also offers a spreadsheet of recent activity, you can send that CSV to Books instead of converting the PDF.',
    layout: 'Two dates on one row are normal for Citi. The converter keeps the first date as the transaction date and does not turn the post date into a second transaction. Unsigned purchase amounts on a card statement become money out. A row described as a payment becomes money in.',
    note: 'Invoice Jot is not affiliated with Citibank or Citi. The name identifies the statement format, nothing more.',
    steps: [
      'Download one Citi statement PDF from the Statements list.',
      'Upload it here. You do not create an account for the first file.',
      'Download Excel, CSV, QBO, IIF, or a Xero CSV.',
    ],
    faqs: [
      { q: 'Which date ends up in the spreadsheet?', a: 'The first date on the row, which on a Citi statement is the transaction date. The post date is not a separate row.' },
      { q: 'Does a Citi payment look like spending?', a: 'A row that says payment is treated as money coming back onto the card. Purchases are treated as money out. Flip signs if you want the other direction.' },
      { q: 'Can I categorize the rows for Schedule C?', a: 'Download the CSV, then open Books and upload it. Books suggests a category. The converter only changes the file format.' },
    ],
  },
  {
    slug: 'capital-one-statement-to-excel',
    name: 'Capital One',
    description: 'Convert a Capital One 360 or credit card statement PDF to Excel, CSV, QuickBooks, or Xero. No Capital One login, and the first conversion needs no signup.',
    lead: 'Capital One statements for 360 Checking and for cards such as Quicksilver, Savor, and Venture download as PDFs. Upload one and take the rows to Excel or into QuickBooks or Xero.',
    download: 'Sign in, select the account, and open Statements. Download the PDF for the month you need. Card statements show the date of the purchase and the date it posted. Checking statements are closer to a deposit account: date, description, amount, and sometimes a balance. Capital One’s transaction export, when it is a CSV, can go straight to Books.',
    layout: 'The converter looks for a date at the start of a line and an amount with cents. A second date on a card row is the post date and is left out of the description’s date column. Card purchases default to negative amounts. Checking deposits that say deposit, payroll, or customer payment stay positive.',
    note: 'Invoice Jot is not affiliated with Capital One. The page is a guide to the PDF you download yourself.',
    steps: [
      'Download the Capital One statement PDF for one account and one month.',
      'Upload it on the converter. The file is read and then discarded.',
      'Save the format you need: Excel, CSV, QuickBooks, or Xero.',
    ],
    faqs: [
      { q: 'Does this work for both 360 Checking and a Capital One card?', a: 'Yes, when the PDF has selectable text. A card is treated as a credit account in the QuickBooks file. A checking statement is treated as a bank account.' },
      { q: 'Are my transactions stored on Invoice Jot’s servers?', a: 'No. The PDF is not written to a database or a file store. Download the result before you leave the page. A refresh clears the rows.' },
      { q: 'What does the second statement cost?', a: 'After the first conversion the page offers a free Invoice Jot account or a link to Invoice Jot. Any price on the page is the existing app plan, shown for reference, with no checkout.' },
    ],
  },
  {
    slug: 'discover-statement-to-excel',
    name: 'Discover',
    description: 'Convert a Discover card statement PDF to Excel, CSV, QuickBooks, or Xero. No Discover login. The first statement needs no account.',
    lead: 'Discover statements list each card purchase with a transaction date and a post date. Upload the PDF and download Excel or a file you can import into QuickBooks or Xero.',
    download: 'In the Discover account, open Statements and download the PDF for that closing period. The statement is a credit card statement even when cash-back or a payment is on it. Payments and credits are labeled. Discover also lets you download recent transactions in other formats from the activity view; a CSV from that screen can be categorized in Books without this converter.',
    layout: 'Discover rows that start with two dates are one purchase, not two. The amount is the card amount. The converter records purchases as negative and rows that say payment, refund, or return as positive, which matches how a bookkeeping file usually wants card spending.',
    note: 'Invoice Jot is not affiliated with Discover Bank or Discover cards. The name is only so you can find this page from the statement you have.',
    steps: [
      'Download the Discover statement PDF for the month you want.',
      'Upload it. Highlightable text is required unless an assistant key is already configured for Invoice Jot.',
      'Download Excel, CSV, QBO, IIF, or Xero CSV.',
    ],
    faqs: [
      { q: 'Will cash-back rewards become a transaction?', a: 'If Discover printed the reward as its own dated row with an amount, it is included. A summary total at the top of the statement is skipped.' },
      { q: 'Can I open the Excel file in Google Sheets?', a: 'Yes. The download is an .xlsx workbook with Date, Description, Amount, and Balance. You can also take the CSV.' },
      { q: 'Does Invoice Jot pull the statement from Discover for me?', a: 'No. You download it, then upload it. There is no Discover connection.' },
    ],
  },
  {
    slug: 'amex-statement-to-excel',
    name: 'American Express',
    description: 'Convert an American Express statement PDF to Excel, CSV, QuickBooks, or Xero. No Amex login. The first conversion is free and needs no signup.',
    lead: 'American Express statements print the date, a description that often includes the city, and a charge amount. Upload the PDF and download a spreadsheet or a QuickBooks or Xero file.',
    download: 'On americanexpress.com, open Statements & Activity, choose the closing period, and download the PDF. Charges are often shown as positive numbers because they increase what you owe. Payments are labeled, commonly as a payment or a thank-you line. Membership fees and credits appear as their own rows when Amex posted them. If you only need recent activity, Amex can also export a CSV, and that file can go to Books.',
    layout: 'Because this is a card statement, an unsigned charge becomes a negative amount in the download, and a payment becomes positive. That is the opposite of the plus signs printed on many Amex PDFs, and it is what a bookkeeping import expects for spending. Flip signs if you would rather keep Amex’s printed direction.',
    note: 'Invoice Jot is not affiliated with American Express. “Amex” on this page means the statement you downloaded from your own account.',
    steps: [
      'Download one American Express statement PDF from Statements & Activity.',
      'Upload it to the converter. The first file does not require an account.',
      'Download Excel, CSV, QuickBooks QBO or IIF, or Xero CSV.',
    ],
    faqs: [
      { q: 'Why are Amex charges negative in the spreadsheet?', a: 'A charge is money you spent. The converter stores spending as a negative amount and a payment to Amex as a positive amount. Flip signs if you want charges to stay positive.' },
      { q: 'Does the city in the merchant name get kept?', a: 'Yes. The description is the text between the date and the amount, so a merchant and city on the same row stay together.' },
      { q: 'What if I uploaded a scan of a paper Amex statement?', a: 'A scan without selectable text cannot be parsed for free. Download the PDF from American Express. A paid reader is used only when an assistant key is already configured for this app.' },
    ],
  },
  {
    slug: 'us-bank-statement-to-excel',
    name: 'U.S. Bank',
    description: 'Convert a U.S. Bank statement PDF to Excel, CSV, QuickBooks, or Xero. No U.S. Bank login. The first statement needs no signup.',
    lead: 'U.S. Bank checking and credit card statements download as PDFs from Documents. Upload one and take the transactions to Excel, QuickBooks, or Xero.',
    download: 'Sign in at usbank.com, open the account, and go to Documents or Statements. Download the PDF for that cycle. Checking statements read like a deposit account: date, description, amount, balance. Card statements add the usual pair of dates. Some U.S. Bank cards are serviced on a separate card site; download the PDF from the site that shows the statement and upload that file. A CSV export of account activity, when you have one, can be categorized in Books.',
    layout: 'The converter does not need a special U.S. Bank template. It keeps rows that start with a date and contain an amount with cents, skips beginning and ending balance lines, and writes a running balance into the Balance column when the statement printed one.',
    note: 'Invoice Jot is not affiliated with U.S. Bancorp or U.S. Bank. The name is here so the right download instructions are easy to find.',
    steps: [
      'In U.S. Bank, download the statement PDF from Documents or Statements.',
      'Upload it on the Invoice Jot converter. The file is not kept.',
      'Download Excel, CSV, a QuickBooks file, or a Xero CSV.',
    ],
    faqs: [
      { q: 'Does this include U.S. Bank credit cards?', a: 'Yes, when you upload the card’s statement PDF and the text can be selected. The QuickBooks file is then a credit-card account rather than checking.' },
      { q: 'Can I import the result into Xero?', a: 'Download the Xero CSV. The columns are Date, Amount, Payee, Description, and Reference, with a signed amount and a US month/day/year date.' },
      { q: 'Do I have to buy Invoice Jot to convert one statement?', a: 'No. The first conversion needs no signup and this page has no checkout. After that, the page offers a free account or a link to Invoice Jot.' },
    ],
  },
];

export function bankBySlug(slug: string): StatementBank | undefined {
  return STATEMENT_BANKS.find((bank) => bank.slug === slug);
}

export function statementSitemapPaths(): string[] {
  return ['/bank-statement-converter', ...STATEMENT_BANKS.map((bank) => `/convert/${bank.slug}`)];
}
