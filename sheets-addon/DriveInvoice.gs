/**
 * Creates the invoice as a Google Doc (HTML converted by Drive) and, when asked,
 * a PDF next to it. drive.file only covers files this add-on creates, so the
 * Doc is generated here instead of copied from a template the add-on cannot open.
 */

function buildInvoiceHtml_(invoice, settings, number, pay) {
  var sub = invoiceSubtotal_(invoice);
  var tax = roundMoney_(sub * Number(settings.taxPercent) / 100);
  var total = roundMoney_(sub + tax);
  var rows = invoice.items.map(function (item) {
    var line = roundMoney_(item.quantity * item.rate);
    return '<tr>'
      + '<td style="padding:8px 6px;border-bottom:1px solid #e4dccb;">' + esc_(item.description) + '</td>'
      + '<td style="padding:8px 6px;border-bottom:1px solid #e4dccb;text-align:right;">' + esc_(qtyText_(item.quantity)) + '</td>'
      + '<td style="padding:8px 6px;border-bottom:1px solid #e4dccb;text-align:right;">' + esc_(money_(settings.currency, item.rate)) + '</td>'
      + '<td style="padding:8px 6px;border-bottom:1px solid #e4dccb;text-align:right;">' + esc_(money_(settings.currency, line)) + '</td>'
      + '</tr>';
  }).join('');
  var compact = settings.template === 'compact';
  var titleSize = compact ? '20px' : '28px';
  var business = settings.businessName || 'Invoice';
  var fromLines = [
    settings.address,
    [settings.businessEmail, settings.phone].filter(Boolean).join(' · '),
  ].filter(Boolean).join('<br>');
  var payBlock = payBlock_(settings, pay);
  var noteBlock = invoice.notes
    ? '<p style="margin-top:18px;"><b>Notes</b><br>' + esc_(invoice.notes).replace(/\n/g, '<br>') + '</p>'
    : '';
  var reference = pay && pay.invoiceNumber && pay.invoiceNumber !== number
    ? '<p style="color:#5c554d;">Payment reference ' + esc_(pay.invoiceNumber) + '</p>'
    : '';
  return '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Georgia,serif;color:#1a1814;">'
    + '<table width="100%" cellpadding="0" cellspacing="0"><tr>'
    + '<td style="border-bottom:3px solid #8c4a22;padding-bottom:10px;vertical-align:bottom;">'
    + '<div style="font-size:' + titleSize + ';"><b>' + esc_(business) + '</b></div>'
    + (fromLines ? '<div style="color:#5c554d;font-family:Arial,sans-serif;font-size:12px;margin-top:4px;">' + fromLines + '</div>' : '')
    + '</td>'
    + '<td style="border-bottom:3px solid #8c4a22;padding-bottom:10px;text-align:right;vertical-align:bottom;">'
    + '<div style="font-size:' + titleSize + ';color:#8c4a22;"><b>INVOICE</b></div>'
    + '<div>' + esc_(number) + '</div>'
    + '</td></tr></table>'
    + '<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;"><tr>'
    + '<td style="width:50%;vertical-align:top;font-family:Arial,sans-serif;font-size:13px;">'
    + '<div style="letter-spacing:1px;color:#8c4a22;font-size:11px;"><b>BILL TO</b></div>'
    + '<div style="font-size:16px;margin-top:4px;"><b>' + esc_(invoice.clientName) + '</b></div>'
    + (invoice.clientEmail ? '<div>' + esc_(invoice.clientEmail) + '</div>' : '')
    + '</td>'
    + '<td style="text-align:right;vertical-align:top;font-family:Arial,sans-serif;font-size:13px;">'
    + 'Issued ' + esc_(today_()) + '<br>Due ' + esc_(invoice.dueDate)
    + '</td></tr></table>'
    + '<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px;border-collapse:collapse;font-family:Arial,sans-serif;font-size:13px;">'
    + '<tr>'
    + '<th align="left" style="padding:6px;border-bottom:2px solid #1a1814;">Description</th>'
    + '<th align="right" style="padding:6px;border-bottom:2px solid #1a1814;">Qty</th>'
    + '<th align="right" style="padding:6px;border-bottom:2px solid #1a1814;">Rate</th>'
    + '<th align="right" style="padding:6px;border-bottom:2px solid #1a1814;">Amount</th>'
    + '</tr>'
    + rows
    + '</table>'
    + '<table align="right" cellpadding="0" cellspacing="0" style="margin-top:8px;font-family:Arial,sans-serif;font-size:13px;">'
    + totalRow_('Subtotal', money_(settings.currency, sub), false)
    + (tax ? totalRow_('Tax (' + settings.taxPercent + '%)', money_(settings.currency, tax), false) : '')
    + totalRow_('Total due', money_(settings.currency, total), true)
    + '</table><div style="clear:both;"></div>'
    + payBlock
    + noteBlock
    + reference
    + '<p style="margin-top:22px;color:#5c554d;font-family:Arial,sans-serif;font-size:11px;">Prepared with Invoice Jot. You review this invoice before it is a bill.</p>'
    + '</body></html>';
}

function totalRow_(label, value, strong) {
  var style = strong
    ? 'padding:6px 0 6px 16px;font-weight:700;border-top:2px solid #1a1814;'
    : 'padding:4px 0 4px 16px;color:#5c554d;';
  return '<tr><td style="' + style + '">' + esc_(label) + '</td>'
    + '<td style="' + style + 'text-align:right;">' + esc_(value) + '</td></tr>';
}

function payBlock_(settings, pay) {
  var parts = [];
  if (pay && pay.url) {
    parts.push('<div><b>Pay online</b><br><a href="' + esc_(pay.url) + '">' + esc_(pay.url) + '</a></div>');
  }
  if (settings.paymentUrl) {
    var label = pay && pay.url ? 'Or pay another way' : 'Pay online';
    parts.push('<div><b>' + label + '</b><br><a href="' + esc_(settings.paymentUrl) + '">' + esc_(settings.paymentUrl) + '</a></div>');
  }
  if (settings.paymentNote) {
    parts.push('<div>' + esc_(settings.paymentNote).replace(/\n/g, '<br>') + '</div>');
  }
  if (!parts.length) return '';
  return '<div style="margin-top:18px;font-family:Arial,sans-serif;font-size:13px;">' + parts.join('<div style="height:8px;"></div>') + '</div>';
}

function requestPayLink_(invoice, settings, number) {
  if (!settings.linkKey) {
    return { url: '', error: 'Add your Invoice Jot link key in Settings to include a pay link. The file was still created.', invoiceNumber: '' };
  }
  var items = invoice.items.map(function (item) {
    return { description: item.description, quantity: item.quantity, unitRate: item.rate };
  });
  var payload = {
    clientName: invoice.clientName,
    clientEmail: invoice.clientEmail || '',
    country: settings.country || 'US',
    currency: settings.currency || 'USD',
    dueDate: invoice.dueDate,
    notes: invoice.notes || '',
    taxRate: Number(settings.taxPercent) / 100,
    sheetNumber: number,
    items: items,
  };
  try {
    var response = UrlFetchApp.fetch(INVOICE_JOT_ORIGIN + '/api/sheets/pay-link', {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + settings.linkKey },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });
    var code = response.getResponseCode();
    var body = {};
    try { body = JSON.parse(response.getContentText() || '{}'); } catch (err) { body = {}; }
    if (code < 200 || code >= 300 || !body.payUrl) {
      var message = body.error || ('Invoice Jot could not make a pay link (' + code + ').');
      if (code === 401) message = 'That link key was rejected. Create a new one in Invoice Jot Settings.';
      return { url: '', error: String(message).slice(0, 280), invoiceNumber: '' };
    }
    return { url: String(body.payUrl), error: '', invoiceNumber: String(body.invoiceNumber || '') };
  } catch (err) {
    return { url: '', error: 'Could not reach Invoice Jot. The file was still created.', invoiceNumber: '' };
  }
}

function createInvoiceFiles_(title, html, folderId, format) {
  var safeTitle = String(title || 'Invoice').slice(0, 180);
  var doc = uploadMultipart_({
    name: safeTitle,
    mimeType: 'application/vnd.google-apps.document',
    parents: [folderId],
  }, Utilities.newBlob(html, 'text/html', 'invoice.html'));
  var docUrl = doc.webViewLink || ('https://docs.google.com/document/d/' + doc.id + '/edit');
  if (format === 'doc') return { docUrl: docUrl, pdfUrl: '' };
  var pdf = exportPdf_(doc.id, safeTitle, folderId);
  if (format === 'pdf') {
    trashFile_(doc.id);
    return { docUrl: '', pdfUrl: pdf.url };
  }
  return { docUrl: docUrl, pdfUrl: pdf.url };
}

function ensureFolder_() {
  var props = PropertiesService.getUserProperties();
  var existing = props.getProperty('folderId');
  if (existing && folderIsOpen_(existing)) return existing;
  var created = driveJson_('post', 'https://www.googleapis.com/drive/v3/files?fields=id', {
    name: 'Invoice Jot',
    mimeType: 'application/vnd.google-apps.folder',
  });
  if (!created.id) throw new Error('Drive did not return a folder for the invoices.');
  props.setProperty('folderId', created.id);
  return created.id;
}

function folderIsOpen_(id) {
  try {
    var file = driveJson_('get', 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?fields=id,trashed', null);
    return Boolean(file.id) && !file.trashed;
  } catch (err) {
    return false;
  }
}

function exportPdf_(docId, title, folderId) {
  var response = UrlFetchApp.fetch(
    'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(docId) + '/export?mimeType=application/pdf',
    {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      muteHttpExceptions: true,
    }
  );
  if (response.getResponseCode() !== 200) {
    throw new Error('The Doc was created, but Drive could not export the PDF (' + response.getResponseCode() + ').');
  }
  var blob = response.getBlob().setName(title + '.pdf').setContentType('application/pdf');
  var file = uploadMultipart_({
    name: title + '.pdf',
    mimeType: 'application/pdf',
    parents: [folderId],
  }, blob);
  return { url: file.webViewLink || ('https://drive.google.com/file/d/' + file.id + '/view') };
}

function trashFile_(id) {
  try {
    driveJson_('patch', 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id), { trashed: true });
  } catch (err) {
    // The PDF is already saved. A leftover Doc is still the user's file.
  }
}

function uploadMultipart_(metadata, blob) {
  var boundary = 'ij' + Utilities.getUuid().replace(/-/g, '');
  var head = Utilities.newBlob(
    '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(metadata) + '\r\n'
    + '--' + boundary + '\r\nContent-Type: ' + (blob.getContentType() || 'application/octet-stream') + '\r\n\r\n'
  );
  var tail = Utilities.newBlob('\r\n--' + boundary + '--');
  var bytes = head.getBytes().concat(blob.getBytes(), tail.getBytes());
  var response = UrlFetchApp.fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'post',
      contentType: 'multipart/related; boundary=' + boundary,
      payload: bytes,
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      muteHttpExceptions: true,
    }
  );
  return parseDrive_(response, 'Drive could not save the invoice');
}

function driveJson_(method, url, body) {
  var params = {
    method: method,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true,
  };
  if (body) {
    params.contentType = 'application/json';
    params.payload = JSON.stringify(body);
  }
  return parseDrive_(UrlFetchApp.fetch(url, params), 'Drive could not finish that step');
}

function parseDrive_(response, label) {
  var code = response.getResponseCode();
  var text = response.getContentText() || '';
  var parsed = {};
  try { parsed = text ? JSON.parse(text) : {}; } catch (err) { parsed = {}; }
  if (code < 200 || code >= 300) {
    var message = (parsed.error && parsed.error.message) || text.slice(0, 220) || ('HTTP ' + code);
    throw new Error(label + ': ' + message);
  }
  return parsed;
}

function esc_(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function money_(currency, amount) {
  var fixed = roundMoney_(amount).toFixed(2);
  var parts = fixed.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return currency + ' ' + parts.join('.');
}

function qtyText_(value) {
  var n = roundMoney_(value);
  if (Math.abs(n - Math.round(n)) < 0.001) return String(Math.round(n));
  return String(n);
}

function today_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}
