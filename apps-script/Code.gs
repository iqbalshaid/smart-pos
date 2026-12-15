/**
 * SmartPOS — Google Sheets API (Google Apps Script web app)
 *
 * One spreadsheet per stage. Paste the 8 spreadsheet IDs below, set TOKEN, then
 * Deploy ▸ New deployment ▸ Web app ▸ Execute as: Me ▸ Who has access: Anyone.
 * The web app URL + TOKEN go into the React app's .env.local (see SHEETS-SETUP.md).
 *
 * The app sends the header row (`cols`) with every request, so this script is generic:
 * it creates / fixes the header row itself and never needs editing when columns change.
 */

// ===== EDIT THESE =====
const TOKEN = 'PUT_A_LONG_RANDOM_SECRET_HERE';

// Spreadsheet ID = the long text in the sheet's URL: docs.google.com/spreadsheets/d/<ID>/edit
// The first tab of each spreadsheet is used.
const SPREADSHEETS = {
  users: '',     // Login authentication (demo login is frontend-only)
  customers: '', // Customers page
  services: '',  // Services & Rates page
  bills: '',     // New Bill (POS), Bill History, Pending Dues
  works: '',     // Work Manager, Pending Work, Pending Documents
  enquiries: '', // Enquiry List
  expenses: '',  // Expenses & Finance
  collegeForms: '', // College Form Records
  profile: '',   // Profile & Invoice
};

// Google Drive folder for customer photos / PDFs (Work Manager → Uploads). Keep the folder PRIVATE:
// files are only ever read back through this script, with the TOKEN. Folder ID = text after /folders/ in its URL.
const DRIVE_FOLDER_ID = '';
// ======================

function doPost(e) {
  let lock;
  try {
    const req = JSON.parse(e.postData.contents);
    if (req.token !== TOKEN) return reply_({ ok: false, error: 'Unauthorized' });

    if (req.resource === 'files') return reply_({ ok: true, data: files_(req) });

    const id = SPREADSHEETS[req.resource] || prop_('sheet_' + req.resource);
    if (!id) return reply_({ ok: false, error: 'No spreadsheet configured for "' + req.resource + '"' });

    // Reads do not change a sheet, so they must never wait behind a save.  The
    // script lock is only for writes: it prevents two devices from adding or
    // editing a row at exactly the same time.
    const isWrite = ['create', 'createMany', 'update', 'upsert', 'delete'].indexOf(req.action) !== -1;
    if (isWrite) {
      lock = LockService.getScriptLock();
      if (!lock.tryLock(5000)) throw new Error('Sheet is busy. Please try again.');
    }

    const sh = SpreadsheetApp.openById(id).getSheets()[0];
    const cols = req.cols;
    // Header formatting is a write operation.  Doing it on every list request
    // makes reads contend with saves and was the source of lock timeouts.
    if (isWrite) prepare_(sh, cols);

    let data;
    switch (req.action) {
      case 'list': data = list_(sh, cols); break;
      case 'create': data = create_(sh, cols, req.resource, req.row); break;
      case 'createMany': data = req.rows.map(function (r) { return create_(sh, cols, req.resource, r); }); break;
      case 'update': data = update_(sh, cols, req.row, false); break;
      case 'upsert': data = update_(sh, cols, req.row, true); break;
      case 'delete': remove_(sh, req.id); data = true; break;
      default: throw new Error('Unknown action: ' + req.action);
    }
    return reply_({ ok: true, data: data });
  } catch (err) {
    return reply_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    // tryLock can fail; only release a lock this execution actually owns.
    if (lock && lock.hasLock()) lock.releaseLock();
  }
}

// ---------- Photos / PDFs in Google Drive ----------
// uploadFile {name, type, data(base64)} -> {id}   getFile {id} -> {type, data(base64)}   deleteFile {id}
// Only files inside DRIVE_FOLDER_ID can be read or deleted through this API.
function files_(req) {
  const folderId = DRIVE_FOLDER_ID || prop_('drive_folder');
  if (!folderId) throw new Error('DRIVE_FOLDER_ID is not set in the script');
  const folder = DriveApp.getFolderById(folderId);

  if (req.action === 'uploadFile') {
    const blob = Utilities.newBlob(Utilities.base64Decode(req.data), req.type || 'application/octet-stream', req.name || 'file');
    const file = folder.createFile(blob);
    return { id: file.getId() };
  }

  const file = DriveApp.getFileById(req.id);
  let inside = false;
  const parents = file.getParents();
  while (parents.hasNext()) if (parents.next().getId() === folderId) inside = true;
  if (!inside) throw new Error('File is not in the documents folder');

  if (req.action === 'getFile') {
    const blob = file.getBlob();
    return { type: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
  }
  if (req.action === 'deleteFile') { file.setTrashed(true); return true; }
  throw new Error('Unknown file action: ' + req.action);
}

// ---------- One-click setup ----------
// Instead of pasting 8 spreadsheet IDs by hand: pick "setupAll" in the toolbar and press Run (once).
// It creates the 8 spreadsheets + the private photo folder in YOUR Drive and remembers their IDs.
// IDs you typed above always win; this only fills the empty ones. Safe to run again.
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k) || ''; }

function setupAll() {
  const props = PropertiesService.getScriptProperties();
  const names = { users: 'SmartPOS Users', customers: 'SmartPOS Customers', services: 'SmartPOS Services', bills: 'SmartPOS Bills', works: 'SmartPOS Works', enquiries: 'SmartPOS Enquiries', expenses: 'SmartPOS Expenses', collegeForms: 'SmartPOS College Forms', profile: 'SmartPOS Profile' };
  Object.keys(names).forEach(function (k) {
    if (SPREADSHEETS[k] || props.getProperty('sheet_' + k)) return;
    const ss = SpreadsheetApp.create(names[k]);
    props.setProperty('sheet_' + k, ss.getId());
    Logger.log(names[k] + ' created: ' + ss.getUrl());
  });
  if (!DRIVE_FOLDER_ID && !props.getProperty('drive_folder')) {
    const f = DriveApp.createFolder('SmartPOS Photos'); // private by default
    props.setProperty('drive_folder', f.getId());
    Logger.log('Folder created: ' + f.getUrl());
  }
  Logger.log('Setup finished. Now do Deploy > Manage deployments > Edit > New version > Deploy.');
}

// Quick check from the browser: open the web app URL — it should say "API is running".
function doGet() {
  return ContentService.createTextOutput('SmartPOS API is running');
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Header row + plain-text cells (so dates like 2026-12-10 and numbers are not auto-converted by Sheets).
function prepare_(sh, cols) {
  const n = cols.length;
  const current = sh.getLastRow() > 0 ? sh.getRange(1, 1, 1, n).getValues()[0] : [];
  const same = current.length === n && cols.every(function (c, i) { return String(current[i]) === c; });
  if (same) return;
  sh.getRange(1, 1, sh.getMaxRows(), n).setNumberFormat('@');
  sh.getRange(1, 1, 1, n).setValues([cols]).setFontWeight('bold').setBackground('#e8e6ff');
  sh.setFrozenRows(1);
}

function text_(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return String(v);
}

function list_(sh, cols) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, cols.length).getValues()
    .filter(function (r) { return text_(r[0]) !== ''; })
    .map(function (r) {
      const o = {};
      cols.forEach(function (c, i) { o[c] = text_(r[i]); });
      return o;
    });
}

function findRow_(sh, id) {
  const last = sh.getLastRow();
  if (last < 2) return -1;
  const ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (text_(ids[i][0]) === String(id)) return i + 2;
  return -1;
}

function nextBillNo_(sh, cols) {
  const last = sh.getLastRow();
  let max = 0;
  if (last >= 2) {
    const col = cols.indexOf('no') + 1;
    sh.getRange(2, col, last - 1, 1).getValues().forEach(function (r) {
      const n = parseInt(String(r[0]).replace(/\D/g, ''), 10);
      if (n > max) max = n;
    });
  }
  return 'SP-' + ('0000' + (max + 1)).slice(-4);
}

function toRow_(cols, row) {
  return cols.map(function (c) { return row[c] === undefined || row[c] === null ? '' : String(row[c]); });
}

function create_(sh, cols, resource, row) {
  if (!row.id) throw new Error('Row has no id');
  if (findRow_(sh, row.id) !== -1) throw new Error('A row with this id already exists');
  if (resource === 'bills') row.no = nextBillNo_(sh, cols); // numbering is decided here so two devices never clash
  const r = sh.getLastRow() + 1;
  sh.getRange(r, 1, 1, cols.length).setNumberFormat('@').setValues([toRow_(cols, row)]);
  return row;
}

function update_(sh, cols, row, upsert) {
  const r = findRow_(sh, row.id);
  if (r === -1) {
    if (upsert) return create_(sh, cols, '', row);
    throw new Error('Row not found (it may have been deleted on another device)');
  }
  sh.getRange(r, 1, 1, cols.length).setNumberFormat('@').setValues([toRow_(cols, row)]);
  return row;
}

function remove_(sh, id) {
  const r = findRow_(sh, id);
  if (r !== -1) sh.deleteRow(r); // already gone = fine
}
