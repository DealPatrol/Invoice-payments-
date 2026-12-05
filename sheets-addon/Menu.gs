/**
 * Invoice Jot for the spreadsheet you have open.
 * Reads the rows you select, writes a Doc and/or PDF that this add-on creates,
 * and (only if you opt in) asks Invoice Jot for a pay link.
 *
 * @OnlyCurrentDoc
 */

var INVOICE_JOT_ORIGIN = 'https://invoice-payments-two.vercel.app';

var SETTINGS_DEFAULTS = {
  businessName: '',
  businessEmail: '',
  phone: '',
  address: '',
  country: 'US',
  currency: 'USD',
  taxPercent: '0',
  prefix: 'INV',
  nextNumber: '1',
  paymentUrl: '',
  paymentNote: '',
  linkKey: '',
  template: 'classic',
};

function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu('Invoice Jot')
    .addItem('Create invoice', 'showSidebar')
    .addSeparator()
    .addItem('Settings', 'showSettings')
    .addToUi();
  try {
    ui.createAddonMenu()
      .addItem('Create invoice', 'showSidebar')
      .addItem('Settings', 'showSettings')
      .addToUi();
  } catch (err) {
    // A container-bound test script has no add-on menu yet. The Invoice Jot menu still works.
  }
}

function onInstall() {
  onOpen();
}

function onHomepage() {
  return buildHomeCard_();
}

function onSheetsHomepage() {
  return buildHomeCard_();
}

function buildHomeCard_() {
  var section = CardService.newCardSection()
    .addWidget(CardService.newTextParagraph().setText(
      'Select the client, email, line items, amounts, and due date. Invoice Jot makes a Doc or PDF in a folder this add-on creates in your Drive.'
    ))
    .addWidget(CardService.newTextButton()
      .setText('Create invoice')
      .setOnClickAction(CardService.newAction().setFunctionName('showSidebarFromCard')))
    .addWidget(CardService.newTextButton()
      .setText('Settings')
      .setOnClickAction(CardService.newAction().setFunctionName('showSettingsFromCard')))
    .addWidget(CardService.newTextButton()
      .setText('About this add-on')
      .setOpenLink(CardService.newOpenLink()
        .setUrl(INVOICE_JOT_ORIGIN + '/sheets')
        .setOpenAs(CardService.OpenAs.FULL_SIZE)
        .setOnClose(CardService.OnClose.NOTHING)));
  return CardService.newCardBuilder()
    .setHeader(CardService.newCardHeader()
      .setTitle('Invoice Jot')
      .setSubtitle('Invoices from the rows you select'))
    .addSection(section)
    .build();
}

function showSidebar() {
  var html = HtmlService.createHtmlOutputFromFile('Sidebar')
    .setTitle('Invoice Jot');
  SpreadsheetApp.getUi().showSidebar(html);
}

function showSidebarFromCard() {
  try {
    showSidebar();
  } catch (err) {
    return CardService.newActionResponseBuilder()
      .setNotification(CardService.newNotification().setText('Open a spreadsheet, then use the Invoice Jot menu.'))
      .build();
  }
  return CardService.newActionResponseBuilder()
    .setNotification(CardService.newNotification().setText('Invoice sidebar opened.'))
    .build();
}

function showSettings() {
  var html = HtmlService.createHtmlOutputFromFile('Settings')
    .setWidth(440)
    .setHeight(640);
  SpreadsheetApp.getUi().showModalDialog(html, 'Invoice Jot settings');
}

function showSettingsFromCard() {
  try {
    showSettings();
  } catch (err) {
    return CardService.newActionResponseBuilder()
      .setNotification(CardService.newNotification().setText('Open a spreadsheet, then use the Invoice Jot menu.'))
      .build();
  }
  return CardService.newActionResponseBuilder()
    .setNotification(CardService.newNotification().setText('Settings opened.'))
    .build();
}

function getSettings() {
  return getSettings_();
}

function getSettings_() {
  return normalizeSettings_(PropertiesService.getUserProperties().getProperties());
}

function normalizeSettings_(stored) {
  stored = stored || {};
  var out = {};
  Object.keys(SETTINGS_DEFAULTS).forEach(function (key) {
    var value = stored[key];
    out[key] = value == null || value === '' ? SETTINGS_DEFAULTS[key] : String(value).trim();
  });
  out.currency = /^[A-Za-z]{3}$/.test(out.currency) ? out.currency.toUpperCase() : 'USD';
  out.template = out.template === 'compact' ? 'compact' : 'classic';
  out.country = out.country.slice(0, 80) || 'US';
  var tax = Number(out.taxPercent);
  if (!isFinite(tax) || tax < 0) tax = 0;
  if (tax > 100) tax = 100;
  out.taxPercent = String(tax);
  out.paymentUrl = safeHttpUrl_(out.paymentUrl);
  out.linkKey = out.linkKey.replace(/\s+/g, '');
  var prefix = String(out.prefix || 'INV').replace(/[^\w-]+/g, '').slice(0, 12);
  out.prefix = prefix || 'INV';
  var next = parseInt(out.nextNumber, 10);
  out.nextNumber = String(isFinite(next) && next > 0 ? next : 1);
  out.businessName = out.businessName.slice(0, 120);
  out.businessEmail = out.businessEmail.slice(0, 200);
  out.phone = out.phone.slice(0, 40);
  out.address = out.address.slice(0, 500);
  out.paymentNote = out.paymentNote.slice(0, 500);
  return out;
}

function saveSettings(input) {
  input = input || {};
  var current = getSettings_();
  var merged = {};
  Object.keys(SETTINGS_DEFAULTS).forEach(function (key) {
    if (Object.prototype.hasOwnProperty.call(input, key) && input[key] != null) {
      merged[key] = String(input[key]);
    } else {
      merged[key] = current[key];
    }
  });
  var cleaned = normalizeSettings_(merged);
  PropertiesService.getUserProperties().setProperties(cleaned, false);
  return { saved: true, businessName: cleaned.businessName, hasLinkKey: Boolean(cleaned.linkKey) };
}

function safeHttpUrl_(value) {
  var v = String(value || '').trim();
  if (!/^https?:\/\/\S+$/i.test(v)) return '';
  if (v.length > 500) return '';
  return v;
}

function previewSelection() {
  var settings = getSettings_();
  var parsed = parseSelection_();
  var taxRate = Number(settings.taxPercent) / 100;
  return {
    warnings: parsed.warnings,
    currency: settings.currency,
    taxPercent: settings.taxPercent,
    hasLinkKey: Boolean(settings.linkKey),
    hasPaymentUrl: Boolean(settings.paymentUrl),
    businessName: settings.businessName,
    template: settings.template,
    invoices: parsed.invoices.map(function (inv) {
      var sub = invoiceSubtotal_(inv);
      var total = roundMoney_(sub + sub * taxRate);
      return {
        clientName: inv.clientName,
        clientEmail: inv.clientEmail,
        dueDate: inv.dueDate,
        lineCount: inv.items.length,
        total: total,
      };
    }),
  };
}

function createInvoices(options) {
  options = options || {};
  var format = options.format === 'doc' || options.format === 'pdf' ? options.format : 'both';
  var settings = getSettings_();
  if (options.template === 'classic' || options.template === 'compact') {
    settings.template = options.template;
    PropertiesService.getUserProperties().setProperty('template', options.template);
  }
  var parsed = parseSelection_();
  if (!parsed.invoices.length) {
    throw new Error(parsed.warnings[0] || 'Select at least one invoice row.');
  }
  var folderId = ensureFolder_();
  var results = [];
  for (var i = 0; i < parsed.invoices.length; i++) {
    var inv = parsed.invoices[i];
    var peeked = peekNumber_(settings);
    var number = inv.number || peeked.label;
    var pay = { url: '', error: '', invoiceNumber: '' };
    if (options.payLink) pay = requestPayLink_(inv, settings, number);
    var html = buildInvoiceHtml_(inv, settings, number, pay);
    var title = number + ' · ' + inv.clientName;
    var files = createInvoiceFiles_(title, html, folderId, format);
    if (!inv.number) commitNumber_(settings, peeked.n);
    results.push({
      clientName: inv.clientName,
      invoiceNumber: number,
      docUrl: files.docUrl || '',
      pdfUrl: files.pdfUrl || '',
      payUrl: pay.url || '',
      payError: pay.error || '',
    });
  }
  return { warnings: parsed.warnings, results: results };
}

function peekNumber_(settings) {
  var n = parseInt(settings.nextNumber, 10);
  if (!isFinite(n) || n < 1) n = 1;
  return { n: n, label: settings.prefix + '-' + ('0000' + n).slice(-4) };
}

function commitNumber_(settings, n) {
  var next = String(n + 1);
  settings.nextNumber = next;
  PropertiesService.getUserProperties().setProperty('nextNumber', next);
}

function insertSample() {
  var sheet = SpreadsheetApp.getActiveSheet();
  var last = sheet.getLastRow();
  var start = last === 0 ? 1 : last + 2;
  var due = defaultDueDate_();
  var rows = [
    ['Client', 'Email', 'Description', 'Qty', 'Rate', 'Due date', 'Notes'],
    ['Northside Cafe', 'owner@example.com', 'Monthly bookkeeping', 1, 180, due, 'Sample only'],
    ['Northside Cafe', 'owner@example.com', 'Sales tax filing', 1, 75, due, ''],
    ['Ridge Plumbing', 'pat@example.com', 'Service call', 1, 95, due, 'Sample only'],
  ];
  sheet.getRange(start, 1, rows.length, rows[0].length).setValues(rows);
  sheet.getRange(start, 1, 1, rows[0].length).setFontWeight('bold');
  sheet.getRange(start + 1, 1, rows.length - 1, rows[0].length).activate();
  return { startRow: start, dueDate: due };
}
