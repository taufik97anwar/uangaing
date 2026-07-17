// ==========================================
// GOOGLE APPS SCRIPT — Keuangan Keluarga
// Copy-paste seluruh file ini ke Apps Script
// Lihat SETUP.md untuk panduan lengkap
// ==========================================

const SPREADSHEET_ID = ''; // Kosong = gunakan spreadsheet aktif (direkomendasikan)

// Sheet names
const SHEETS = {
  TRANSAKSI:   'Transaksi',
  ANGGARAN:    'Anggaran',
  TARGET:      'Target',
  TAGIHAN:     'Tagihan',
  TAGIHAN_LOG: 'TagihanLog',
};

// ---- Setup: jalankan sekali untuk membuat sheet ----
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const defs = {
    Transaksi:   ['id','date','type','category','amount','member','note','timestamp'],
    Anggaran:    ['id','month','year','category','limit'],
    Target:      ['id','name','targetAmount','collected','deadline','status'],
    Tagihan:     ['id','name','icon','estimatedAmount','dueDay','active'],
    TagihanLog:  ['id','tagihanId','month','year','paid','paidDate'],
  };
  Object.entries(defs).forEach(([name, headers]) => {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#6366F1').setFontColor('#FFFFFF');
      sheet.setFrozenRows(1);
    }
  });
  Logger.log('✅ Setup selesai!');
}

// ---- HTTP GET ----
function doGet(e) {
  const action = e?.parameter?.action || 'getAll';
  const result = {};
  try {
    if (action === 'getAll' || action === 'getTransaksi') result.transaksi = readSheet(SHEETS.TRANSAKSI);
    if (action === 'getAll' || action === 'getAnggaran')  result.anggaran  = readSheet(SHEETS.ANGGARAN);
    if (action === 'getAll' || action === 'getTarget')    result.target    = readSheet(SHEETS.TARGET);
    if (action === 'getAll' || action === 'getTagihan')   result.tagihan   = readSheet(SHEETS.TAGIHAN);
    if (action === 'getAll' || action === 'getTagihanLog') result.tagihanLog = readSheet(SHEETS.TAGIHAN_LOG);
    return jsonResp({ success: true, ...result });
  } catch(err) {
    return jsonResp({ success: false, error: err.message });
  }
}

// ---- HTTP POST ----
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const { action, ...payload } = data;
    switch(action) {
      case 'addTransaksi':    addRow(SHEETS.TRANSAKSI, payload, ['id','date','type','category','amount','member','note','timestamp']); break;
      case 'deleteTransaksi': deleteRow(SHEETS.TRANSAKSI, payload.id); break;
      case 'setAnggaran':     upsertRow(SHEETS.ANGGARAN, payload, ['month','year','category']); break;
      case 'addTarget':       addRow(SHEETS.TARGET, payload, ['id','name','targetAmount','collected','deadline','status']); break;
      case 'updateTarget':    updateRow(SHEETS.TARGET, payload.id, payload); break;
      case 'deleteTarget':    deleteRow(SHEETS.TARGET, payload.id); break;
      case 'addTagihan':      addRow(SHEETS.TAGIHAN, payload, ['id','name','icon','estimatedAmount','dueDay','active']); break;
      case 'deleteTagihan':   deleteRow(SHEETS.TAGIHAN, payload.id); break;
      case 'setTagihanLog':   upsertRow(SHEETS.TAGIHAN_LOG, payload, ['tagihanId','month','year']); break;
      default: return jsonResp({ success:false, error:`Unknown action: ${action}` });
    }
    return jsonResp({ success: true });
  } catch(err) {
    return jsonResp({ success: false, error: err.message });
  }
}

// ---- Helpers ----
function getSheet(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(name);
}

function readSheet(name) {
  const sheet = getSheet(name);
  if (!sheet) return [];
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  const headers = data[0];
  return data.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = row[i]; });
    return obj;
  });
}

function addRow(sheetName, data, keys) {
  const sheet = getSheet(sheetName);
  if (!sheet) return;
  const row = keys.map(k => data[k] !== undefined ? data[k] : '');
  sheet.appendRow(row);
}

function deleteRow(sheetName, id) {
  const sheet = getSheet(sheetName);
  if (!sheet) return;
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const idCol = headers.indexOf('id');
  for (let i = data.length-1; i >= 1; i--) {
    if (String(data[i][idCol]) === String(id)) {
      sheet.deleteRow(i+1); break;
    }
  }
}

function updateRow(sheetName, id, updates) {
  const sheet = getSheet(sheetName);
  if (!sheet) return;
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const idCol = headers.indexOf('id');
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][idCol]) === String(id)) {
      headers.forEach((h, j) => {
        if (updates[h] !== undefined) sheet.getRange(i+1, j+1).setValue(updates[h]);
      });
      break;
    }
  }
}

function upsertRow(sheetName, data, matchKeys) {
  const sheet = getSheet(sheetName);
  if (!sheet) return;
  const all = sheet.getDataRange().getValues();
  const headers = all[0];
  const matchCols = matchKeys.map(k => headers.indexOf(k));
  for (let i = 1; i < all.length; i++) {
    const match = matchKeys.every((k, ki) => String(all[i][matchCols[ki]]) === String(data[k]));
    if (match) {
      headers.forEach((h, j) => {
        if (data[h] !== undefined) sheet.getRange(i+1, j+1).setValue(data[h]);
      });
      return;
    }
  }
  const keys = headers;
  sheet.appendRow(keys.map(k => data[k] !== undefined ? data[k] : ''));
}

function jsonResp(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
