/**
 * Intenza 2027 新品體驗回饋 — Google Apps Script 後端
 *
 * 填寫頁（給團隊掃 QR）：  網頁應用程式網址?p=產品代碼
 * 即時儀表板（主持人）：    網頁應用程式網址?page=dash&key=管理密碼
 * QR 立牌列印頁：           網頁應用程式網址?page=qr&key=管理密碼
 */

const SHEET_NAME = '回饋資料';
const ADMIN_KEY = 'intenza2027';   // ← 請改成你自己的密碼（儀表板與 QR 列印頁使用）
const HEADERS = ['時間', '姓名', '代碼', '產品', '類別', 'Q1', 'Q2', 'Q3', 'Q4', '最打動的點', '建議', '裝置ID', 'AI功能排序', '不列入計算'];

/** GitHub Pages 版：送出回饋（POST JSON） */
function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.action === 'delete') return json_({ ok: true, deleted: deleteRows(d.key, d.items) });
    if (d.action === 'exclude') return json_({ ok: true, updated: setExcluded(d.key, d.items, !!d.on) });
    return json_(submit(d));
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  // GitHub Pages 版：儀表板讀取資料
  if (p.api === 'results') {
    try { return json_({ ok: true, rows: getResults(p.key) }); }
    catch (err) { return json_({ ok: false, error: String(err && err.message || err) }); }
  }
  let page = String(p.page || 'form');
  const isAdmin = String(p.key || '') === ADMIN_KEY;
  if ((page === 'dash' || page === 'qr') && !isAdmin) page = 'form';
  if (['form', 'dash', 'qr'].indexOf(page) < 0) page = 'form';

  const t = HtmlService.createTemplateFromFile('Index');
  t.boot = JSON.stringify({
    page: page,
    code: String(p.p || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12),
    base: ScriptApp.getService().getUrl(),
    key: isAdmin ? ADMIN_KEY : ''
  }).replace(/</g, '\\u003c');

  return t.evaluate()
    .setTitle('Intenza 2027 新品體驗回饋')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** 填寫頁送出 */
function submit(d) {
  if (!d || typeof d !== 'object') throw new Error('資料格式錯誤');
  const name = clean_(d.name, 40);
  const code = String(d.code || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12);
  if (!name || !code) throw new Error('缺少姓名或產品');
  const cat = d.cat === 'concept' ? 'concept' : 'sample';
  const r = function (k) {
    const n = Number(d[k]);
    return (Number.isInteger(n) && n >= 1 && n <= 10) ? n : '';
  };
  const row = [new Date(), name, code, clean_(d.product, 60), cat,
    r('q1'), r('q2'), r('q3'), r('q4'),
    clean_(d.opts, 300), clean_(d.comment, 1000), clean_(d.device, 40), clean_(d.rank, 300)];

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    sheet_().appendRow(row);
  } finally {
    lock.releaseLock();
  }
  return { ok: true };
}

/** 儀表板讀取（需要管理密碼） */
function getResults(key) {
  if (String(key || '') !== ADMIN_KEY) throw new Error('沒有權限');
  const sh = sheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const num = function (v) { return (v === '' || v === null) ? null : Number(v); };
  const txt = function (v) { return String(v == null ? '' : v).replace(/^'/, ''); };
  return sh.getRange(2, 1, last - 1, HEADERS.length).getValues().map(function (r, i) {
    return {
      row: i + 2,
      t: r[0] instanceof Date ? r[0].getTime() : 0,
      name: txt(r[1]), code: txt(r[2]), product: txt(r[3]), cat: txt(r[4]),
      q1: num(r[5]), q2: num(r[6]), q3: num(r[7]), q4: num(r[8]),
      opts: txt(r[9]), comment: txt(r[10]), device: txt(r[11]), rank: txt(r[12]),
      ex: r[13] === true || String(r[13]).trim() === '是'
    };
  });
}

/** 儀表板刪除（需要管理密碼）：items = [{row, t}]，時間對得上才刪，避免刪錯列 */
function deleteRows(key, items) {
  if (String(key || '') !== ADMIN_KEY) throw new Error('沒有權限');
  if (!Array.isArray(items) || !items.length) return 0;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_();
    const last = sh.getLastRow();
    if (last < 2) return 0;
    const times = sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) {
      return r[0] instanceof Date ? r[0].getTime() : 0;
    });
    const want = {};
    items.forEach(function (it) { want[Number(it && it.t)] = true; });
    const rows = [];
    times.forEach(function (t, i) { if (t && want[t]) rows.push(i + 2); });
    rows.sort(function (a, b) { return b - a; }).forEach(function (r) { sh.deleteRow(r); });
    return rows.length;
  } finally {
    lock.releaseLock();
  }
}

/** 儀表板「不列入計算」：只標記第 14 欄，不刪資料（on=false 為恢復） */
function setExcluded(key, items, on) {
  if (String(key || '') !== ADMIN_KEY) throw new Error('沒有權限');
  if (!Array.isArray(items) || !items.length) return 0;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_();
    const last = sh.getLastRow();
    if (last < 2) return 0;
    const want = {};
    items.forEach(function (it) { want[Number(it && it.t)] = true; });
    const times = sh.getRange(2, 1, last - 1, 1).getValues();
    const col = HEADERS.indexOf('不列入計算') + 1;
    let n = 0;
    times.forEach(function (r, i) {
      const t = r[0] instanceof Date ? r[0].getTime() : 0;
      if (t && want[t]) { sh.getRange(i + 2, col).setValue(on ? '是' : ''); n++; }
    });
    return n;
  } finally {
    lock.releaseLock();
  }
}

/** 第一次請手動執行一次：授權並建立工作表 */
function setup() {
  sheet_();
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  } else if (sh.getLastColumn() < HEADERS.length) {
    // 新增欄位時補上標題列
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
  }
  return sh;
}

function clean_(v, max) {
  let s = String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;   // 防止被當成試算表公式
  return s;
}
