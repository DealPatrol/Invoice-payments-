import type { StatementAccountKind, StatementTransaction } from './types';
import { roundMoney } from './parse-text';

function xml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function csvField(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

function label(value: string): string {
  return value.replace(/[\t\r\n<>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
}

function money(value: number): string {
  return roundMoney(value).toFixed(2);
}

function mdy(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${month}/${day}/${year}`;
}

export function withSigns(transactions: StatementTransaction[], flip: boolean): StatementTransaction[] {
  if (!flip) return transactions;
  return transactions.map((row) => ({ ...row, amount: roundMoney(-row.amount) }));
}

export function toCsv(transactions: StatementTransaction[]): string {
  const lines = ['Date,Description,Amount,Balance'];
  for (const row of transactions) {
    lines.push([
      csvField(row.date),
      csvField(label(row.description)),
      money(row.amount),
      row.balance == null ? '' : money(row.balance),
    ].join(','));
  }
  return `${lines.join('\n')}\n`;
}

/** Xero bank-statement CSV: Date, Amount, Payee, Description, Reference. Amount is signed. */
export function toXeroCsv(transactions: StatementTransaction[]): string {
  const lines = ['Date,Amount,Payee,Description,Reference'];
  for (const row of transactions) {
    const name = label(row.description);
    lines.push([csvField(mdy(row.date)), money(row.amount), csvField(name), csvField(name), ''].join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function toIif(transactions: StatementTransaction[], kind: StatementAccountKind): string {
  const account = kind === 'credit' ? 'Credit Card' : 'Checking';
  const header = ['!TRNS\tTRNSTYPE\tDATE\tACCNT\tNAME\tAMOUNT\tMEMO', '!SPL\tTRNSTYPE\tDATE\tACCNT\tNAME\tAMOUNT\tMEMO', '!ENDTRNS'];
  const rows = [header.join('\n')];
  for (const row of transactions) {
    const type = row.amount < 0 ? (kind === 'credit' ? 'CREDIT CARD' : 'CHECK') : 'DEPOSIT';
    const offset = row.amount < 0 ? 'Uncategorized Expense' : 'Uncategorized Income';
    const name = label(row.description);
    rows.push([
      `TRNS\t${type}\t${mdy(row.date)}\t${account}\t${name}\t${money(row.amount)}\t${name}`,
      `SPL\t${type}\t${mdy(row.date)}\t${offset}\t${name}\t${money(-row.amount)}\t${name}`,
      'ENDTRNS',
    ].join('\n'));
  }
  return `${rows.join('\n')}\n`;
}

function ofxDate(iso: string): string {
  return iso.replace(/-/g, '');
}

export function toQbo(transactions: StatementTransaction[], kind: StatementAccountKind): string {
  const dates = transactions.map((row) => row.date).sort();
  const start = dates[0] ? ofxDate(dates[0]) : '19700101';
  const end = dates.length ? ofxDate(dates[dates.length - 1]) : start;
  const now = end + '120000';
  const txns = transactions.map((row, index) => {
    const name = label(row.description).slice(0, 32) || 'Transaction';
    const type = row.amount < 0 ? 'DEBIT' : 'CREDIT';
    return [
      '<STMTTRN>',
      `<TRNTYPE>${type}`,
      `<DTPOSTED>${ofxDate(row.date)}`,
      `<TRNAMT>${money(row.amount)}`,
      `<FITID>IJ${ofxDate(row.date)}${index + 1}`,
      `<NAME>${name}`,
      `<MEMO>${label(row.description) || name}`,
      '</STMTTRN>',
    ].join('\n');
  }).join('\n');
  const account = kind === 'credit'
    ? '<CREDITCARDMSGSRSV1>\n<CCSTMTTRNRS>\n<TRNUID>1\n<STATUS>\n<CODE>0\n<SEVERITY>INFO\n</STATUS>\n<CCSTMTRS>\n<CURDEF>USD\n<CCACCTFROM>\n<ACCTID>statement\n</CCACCTFROM>'
    : '<BANKMSGSRSV1>\n<STMTTRNRS>\n<TRNUID>1\n<STATUS>\n<CODE>0\n<SEVERITY>INFO\n</STATUS>\n<STMTRS>\n<CURDEF>USD\n<BANKACCTFROM>\n<BANKID>000000000\n<ACCTID>statement\n<ACCTTYPE>CHECKING\n</BANKACCTFROM>';
  const close = kind === 'credit'
    ? `</BANKTRANLIST>\n<LEDGERBAL>\n<BALAMT>0.00\n<DTASOF>${now}\n</LEDGERBAL>\n</CCSTMTRS>\n</CCSTMTTRNRS>\n</CREDITCARDMSGSRSV1>`
    : `</BANKTRANLIST>\n<LEDGERBAL>\n<BALAMT>0.00\n<DTASOF>${now}\n</LEDGERBAL>\n</STMTRS>\n</STMTTRNRS>\n</BANKMSGSRSV1>`;
  return [
    'OFXHEADER:100',
    'DATA:OFXSGML',
    'VERSION:102',
    'SECURITY:NONE',
    'ENCODING:USASCII',
    'CHARSET:1252',
    'COMPRESSION:NONE',
    'OLDFILEUID:NONE',
    'NEWFILEUID:NONE',
    '',
    '<OFX>',
    '<SIGNONMSGSRSV1>',
    '<SONRS>',
    '<STATUS>',
    '<CODE>0',
    '<SEVERITY>INFO',
    '</STATUS>',
    `<DTSERVER>${now}`,
    '<LANGUAGE>ENG',
    '</SONRS>',
    '</SIGNONMSGSRSV1>',
    account,
    '<BANKTRANLIST>',
    `<DTSTART>${start}`,
    `<DTEND>${end}`,
    txns,
    close,
    '</OFX>',
    '',
  ].join('\n');
}

function crc32(data: Uint8Array): number {
  let crc = ~0;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

function zipStore(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const crc = crc32(file.data);
    const local = new Uint8Array(30);
    const view = new DataView(local.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint16(8, 0, true);
    view.setUint32(14, crc, true);
    view.setUint32(18, file.data.length, true);
    view.setUint32(22, file.data.length, true);
    view.setUint16(26, name.length, true);
    parts.push(local, name, file.data);
    const cen = new Uint8Array(46);
    const cenView = new DataView(cen.buffer);
    cenView.setUint32(0, 0x02014b50, true);
    cenView.setUint16(4, 20, true);
    cenView.setUint16(6, 20, true);
    cenView.setUint32(16, crc, true);
    cenView.setUint32(20, file.data.length, true);
    cenView.setUint32(24, file.data.length, true);
    cenView.setUint16(28, name.length, true);
    cenView.setUint32(42, offset, true);
    central.push(cen, name);
    offset += local.length + name.length + file.data.length;
  }
  let centralSize = 0;
  for (const part of central) centralSize += part.length;
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((sum, part) => sum + part.length, 0));
  let cursor = 0;
  for (const part of all) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out;
}

function columnName(index: number): string {
  let n = index + 1;
  let name = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

function sheetXml(transactions: StatementTransaction[]): string {
  const header = ['Date', 'Description', 'Amount', 'Balance'];
  const rows = [
    header,
    ...transactions.map((row) => [row.date, label(row.description), money(row.amount), row.balance == null ? '' : money(row.balance)]),
  ];
  const xmlRows = rows.map((row, rowIndex) => {
    const cells = row.map((value, column) => {
      const ref = `${columnName(column)}${rowIndex + 1}`;
      if (column >= 2 && rowIndex > 0 && value !== '') return `<c r="${ref}"><v>${value}</v></c>`;
      const text = column === 1 ? (/^[=+\-@]/.test(value) ? `'${value}` : value) : value;
      return `<c r="${ref}" t="inlineStr"><is><t>${xml(text)}</t></is></c>`;
    }).join('');
    return `<row r="${rowIndex + 1}">${cells}</row>`;
  }).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${xmlRows}</sheetData></worksheet>`;
}

/** A real .xlsx workbook (Office Open XML), built in memory. */
export function toXlsx(transactions: StatementTransaction[]): Uint8Array {
  const encoder = new TextEncoder();
  const files = [
    {
      name: '[Content_Types].xml',
      data: encoder.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
    },
    {
      name: '_rels/.rels',
      data: encoder.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    },
    {
      name: 'xl/workbook.xml',
      data: encoder.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Transactions" sheetId="1" r:id="rId1"/></sheets></workbook>'),
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data: encoder.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
    },
    { name: 'xl/worksheets/sheet1.xml', data: encoder.encode(sheetXml(transactions)) },
  ];
  return zipStore(files);
}
