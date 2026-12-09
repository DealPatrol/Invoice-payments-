/**
 * Turns the selected rows into one invoice per client and due date.
 * Headers are recognized by name. Without headers, columns are
 * Client, Email, Description, Qty, Rate, Due date, Notes.
 */

var HEADER_FIELDS = {
  client: 'client',
  'client name': 'client',
  customer: 'client',
  'customer name': 'client',
  'bill to': 'client',
  name: 'client',
  email: 'email',
  'e-mail': 'email',
  'client email': 'email',
  'customer email': 'email',
  description: 'description',
  item: 'description',
  'line item': 'description',
  service: 'description',
  details: 'description',
  qty: 'qty',
  quantity: 'qty',
  hours: 'qty',
  rate: 'rate',
  price: 'rate',
  'unit price': 'rate',
  'unit rate': 'rate',
  amount: 'amount',
  'line total': 'amount',
  total: 'amount',
  due: 'due',
  'due date': 'due',
  'date due': 'due',
  notes: 'notes',
  note: 'notes',
  invoice: 'invoice',
  'invoice #': 'invoice',
  'invoice number': 'invoice',
  'inv #': 'invoice',
};

var MAX_DATA_ROWS = 200;

function parseSelection_() {
  var sheet = SpreadsheetApp.getActiveSheet();
  var range = sheet.getActiveRange();
  if (!range) {
    return { invoices: [], warnings: ['Select the rows you want on the invoice.'] };
  }
  var values = range.getValues();
  var warnings = [];
  if (values.length > MAX_DATA_ROWS) {
    values = values.slice(0, MAX_DATA_ROWS);
    warnings.push('Only the first ' + MAX_DATA_ROWS + ' selected rows were read.');
  }
  var header = headerMap_(sheet, range, values);
  if (header.usedFirstRow) values = values.slice(1);
  if (!values.length) {
    return { invoices: [], warnings: ['Select the data rows under the header, not just the header.'] };
  }
  var groups = {};
  var order = [];
  var skipped = 0;
  for (var i = 0; i < values.length; i++) {
    var row = rowToLine_(values[i], header.map);
    if (!row) {
      skipped++;
      continue;
    }
    var key = (row.email || row.client).toLowerCase() + '|' + row.due;
    if (!groups[key]) {
      groups[key] = {
        clientName: row.client,
        clientEmail: row.email,
        dueDate: row.due,
        notes: [],
        number: row.invoice || '',
        items: [],
      };
      order.push(key);
    }
    var group = groups[key];
    if (!group.clientEmail && row.email) group.clientEmail = row.email;
    if (!group.number && row.invoice) group.number = row.invoice;
    if (row.note) group.notes.push(row.note);
    group.items.push({ description: row.description, quantity: row.qty, rate: row.rate });
  }
  if (skipped) warnings.push(skipped + (skipped === 1 ? ' row was skipped' : ' rows were skipped') + ' because it had no client or amount.');
  var invoices = order.map(function (key) {
    var group = groups[key];
    return {
      clientName: group.clientName,
      clientEmail: group.clientEmail,
      dueDate: group.dueDate,
      notes: uniqueNotes_(group.notes),
      number: group.number,
      items: group.items,
    };
  });
  if (!invoices.length && !warnings.length) {
    warnings.push('Those rows did not look like invoice lines. Use a header row: Client, Email, Description, Qty, Rate, Due date.');
  }
  return { invoices: invoices, warnings: warnings };
}

function headerMap_(sheet, range, values) {
  var candidates = [];
  if (range.getRow() > 1) {
    candidates.push(sheet.getRange(range.getRow() - 1, range.getColumn(), 1, range.getNumColumns()).getValues()[0]);
  }
  candidates.push(values[0]);
  var best = null;
  for (var i = 0; i < candidates.length; i++) {
    var mapped = mapHeaders_(candidates[i]);
    if (!best || mapped.score > best.score) best = mapped;
  }
  var usedFirstRow = false;
  if (best && best.score >= 2 && range.getRow() === 1 && candidates.length === 1) {
    usedFirstRow = true;
  }
  if (best && best.score >= 2 && range.getRow() > 1) {
    return { map: best.map, usedFirstRow: false };
  }
  if (best && best.score >= 2 && usedFirstRow) {
    return { map: best.map, usedFirstRow: true };
  }
  if (best && best.score >= 2 && String(values[0][best.clientCol] || '').trim().toLowerCase() === 'client') {
    return { map: best.map, usedFirstRow: true };
  }
  return { map: positionalMap_(range.getNumColumns()), usedFirstRow: false };
}

function mapHeaders_(cells) {
  var map = {};
  var score = 0;
  var clientCol = -1;
  for (var i = 0; i < cells.length; i++) {
    var key = String(cells[i] == null ? '' : cells[i]).trim().toLowerCase().replace(/\s+/g, ' ');
    var field = HEADER_FIELDS[key] || '';
    if (!field || map[field] != null) continue;
    map[field] = i;
    score++;
    if (field === 'client') clientCol = i;
  }
  return { map: map, score: score, clientCol: clientCol };
}

function positionalMap_(width) {
  var fields = ['client', 'email', 'description', 'qty', 'rate', 'due', 'notes'];
  var map = {};
  for (var i = 0; i < fields.length && i < width; i++) map[fields[i]] = i;
  return map;
}

function rowToLine_(cells, map) {
  var client = cellText_(cells, map.client);
  var email = cellText_(cells, map.email).toLowerCase();
  var description = cellText_(cells, map.description);
  var qty = cellNumber_(cells, map.qty);
  var rate = cellNumber_(cells, map.rate);
  var amount = cellNumber_(cells, map.amount);
  var due = cellDate_(cells, map.due) || defaultDueDate_();
  var note = cellText_(cells, map.notes);
  var invoice = cellText_(cells, map.invoice);
  if (isHeaderWord_(client) || isHeaderWord_(description)) return null;
  if (!client && !description && amount == null && rate == null) return null;
  if (!client) client = email || 'Client';
  if (qty == null && rate == null && amount != null) {
    qty = 1;
    rate = amount;
  }
  if (qty == null) qty = 1;
  if (rate == null) rate = 0;
  if (!description) description = 'Services';
  if (qty <= 0) return null;
  if (!isEmail_(email)) email = '';
  return {
    client: client,
    email: email,
    description: description,
    qty: qty,
    rate: rate,
    due: due,
    note: note,
    invoice: invoice,
  };
}

function cellText_(cells, index) {
  if (index == null || index < 0 || index >= cells.length) return '';
  var value = cells[index];
  if (value == null) return '';
  if (value instanceof Date) return dateString_(value);
  return String(value).trim();
}

function cellNumber_(cells, index) {
  if (index == null || index < 0 || index >= cells.length) return null;
  var value = cells[index];
  if (value == null || value === '') return null;
  if (typeof value === 'number') return isFinite(value) ? value : null;
  var cleaned = String(value).replace(/[$,\s]/g, '').replace(/[^0-9.\-]/g, '');
  if (!cleaned) return null;
  var n = Number(cleaned);
  return isFinite(n) ? n : null;
}

function cellDate_(cells, index) {
  if (index == null || index < 0 || index >= cells.length) return '';
  return dateString_(cells[index]);
}

function dateString_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  if (typeof value === 'number' && value > 20000 && value < 80000) {
    var utc = new Date(Date.UTC(1899, 11, 30) + Math.round(value) * 86400000);
    return Utilities.formatDate(utc, 'UTC', 'yyyy-MM-dd');
  }
  var text = String(value || '').trim();
  var iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (iso) return iso[1] + '-' + iso[2] + '-' + iso[3];
  var us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (us) return us[3] + '-' + ('0' + us[1]).slice(-2) + '-' + ('0' + us[2]).slice(-2);
  if (!text) return '';
  var parsed = Date.parse(text);
  if (!isNaN(parsed)) return Utilities.formatDate(new Date(parsed), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return '';
}

function defaultDueDate_() {
  var date = new Date();
  date.setDate(date.getDate() + 14);
  return Utilities.formatDate(date, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function isHeaderWord_(value) {
  var word = String(value || '').trim().toLowerCase();
  return word === 'client' || word === 'customer' || word === 'description' || word === 'item' || word === 'email';
}

function isEmail_(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function uniqueNotes_(notes) {
  var seen = {};
  var out = [];
  for (var i = 0; i < notes.length; i++) {
    var note = notes[i];
    if (!note || seen[note]) continue;
    seen[note] = true;
    out.push(note);
  }
  return out.join('\n');
}

function invoiceSubtotal_(invoice) {
  var sub = 0;
  for (var i = 0; i < invoice.items.length; i++) {
    sub += Number(invoice.items[i].quantity) * Number(invoice.items[i].rate);
  }
  return roundMoney_(sub);
}

function roundMoney_(value) {
  var n = Number(value);
  if (!isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}
