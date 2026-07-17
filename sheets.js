// ==========================================
// SHEETS.JS — Data Layer
// LocalStorage (primary) + Google Sheets (optional sync)
// ==========================================

const DB = {
  KEYS: {
    TRANSAKSI:   'kk_transaksi',
    ANGGARAN:    'kk_anggaran',
    TARGET:      'kk_target',
    TAGIHAN:     'kk_tagihan',
    TAGIHAN_LOG: 'kk_tagihan_log',
    THEME:       'kk_theme',
    SAMPLE_DONE: 'kk_sample_done',
  },

  _get(key)       { return JSON.parse(localStorage.getItem(key) || '[]'); },
  _set(key, data) { localStorage.setItem(key, JSON.stringify(data)); },

  // ---- TRANSAKSI ----
  getTransaksi()          { return this._get(this.KEYS.TRANSAKSI); },
  getTransaksiByMonth(m, y) {
    return this.getTransaksi().filter(t => {
      const d = new Date(t.date);
      return d.getMonth()+1 === m && d.getFullYear() === y;
    });
  },
  getTransaksiByYear(y) {
    return this.getTransaksi().filter(t => new Date(t.date).getFullYear() === y);
  },
  addTransaksi(data) {
    const all = this.getTransaksi();
    const item = { id: _uid(), timestamp: Date.now(), ...data };
    all.unshift(item);
    this._set(this.KEYS.TRANSAKSI, all);
    if (CONFIG.SHEETS_API_URL) _sheetsPost('addTransaksi', item);
    return item;
  },
  deleteTransaksi(id) {
    this._set(this.KEYS.TRANSAKSI, this.getTransaksi().filter(t => t.id !== id));
    if (CONFIG.SHEETS_API_URL) _sheetsPost('deleteTransaksi', { id });
  },

  // ---- ANGGARAN ----
  getAnggaran(m, y) {
    return this._get(this.KEYS.ANGGARAN).filter(a => a.month === m && a.year === y);
  },
  setAnggaran(m, y, category, limit) {
    const all = this._get(this.KEYS.ANGGARAN);
    const idx = all.findIndex(a => a.month===m && a.year===y && a.category===category);
    let item;
    if (idx >= 0) {
      all[idx].limit = limit;
      item = all[idx];
    } else {
      item = { id: _uid(), month: m, year: y, category, limit };
      all.push(item);
    }
    this._set(this.KEYS.ANGGARAN, all);
    if (CONFIG.SHEETS_API_URL) _sheetsPost('setAnggaran', item);
  },

  // ---- TARGET ----
  getTarget()          { return this._get(this.KEYS.TARGET); },
  addTarget(data) {
    const all = this.getTarget();
    const item = { id: _uid(), status: 'active', collected: 0, ...data };
    all.push(item);
    this._set(this.KEYS.TARGET, all);
    if (CONFIG.SHEETS_API_URL) _sheetsPost('addTarget', item);
    return item;
  },
  updateTarget(id, updates) {
    this._set(this.KEYS.TARGET, this.getTarget().map(t => t.id===id ? {...t,...updates} : t));
    if (CONFIG.SHEETS_API_URL) _sheetsPost('updateTarget', { id, ...updates });
  },
  deleteTarget(id) {
    this._set(this.KEYS.TARGET, this.getTarget().filter(t => t.id !== id));
    if (CONFIG.SHEETS_API_URL) _sheetsPost('deleteTarget', { id });
  },

  // ---- TAGIHAN ----
  getTagihan()         { return this._get(this.KEYS.TAGIHAN); },
  addTagihan(data) {
    const all = this.getTagihan();
    const item = { id: _uid(), active: true, ...data };
    all.push(item);
    this._set(this.KEYS.TAGIHAN, all);
    if (CONFIG.SHEETS_API_URL) _sheetsPost('addTagihan', item);
    return item;
  },
  deleteTagihan(id) {
    this._set(this.KEYS.TAGIHAN, this.getTagihan().filter(t => t.id !== id));
    this._set(this.KEYS.TAGIHAN_LOG, this._get(this.KEYS.TAGIHAN_LOG).filter(l => l.tagihanId !== id));
    if (CONFIG.SHEETS_API_URL) _sheetsPost('deleteTagihan', { id });
  },

  // ---- TAGIHAN LOG ----
  getTagihanLog(tagihanId, m, y) {
    return this._get(this.KEYS.TAGIHAN_LOG)
      .find(l => l.tagihanId===tagihanId && l.month===m && l.year===y) || null;
  },
  setTagihanLog(tagihanId, m, y, paid) {
    const all = this._get(this.KEYS.TAGIHAN_LOG);
    const idx = all.findIndex(l => l.tagihanId===tagihanId && l.month===m && l.year===y);
    const entry = { tagihanId, month: m, year: y, paid, paidDate: paid ? _today() : null };
    let finalEntry;
    if (idx >= 0) {
      finalEntry = {...all[idx], ...entry};
      all[idx] = finalEntry;
    } else {
      finalEntry = { id: _uid(), ...entry };
      all.push(finalEntry);
    }
    this._set(this.KEYS.TAGIHAN_LOG, all);
    if (CONFIG.SHEETS_API_URL) _sheetsPost('setTagihanLog', finalEntry);
  },

  // ---- THEME ----
  getTheme() { return localStorage.getItem(this.KEYS.THEME) || 'light'; },
  setTheme(t) { localStorage.setItem(this.KEYS.THEME, t); },

  // ---- SAMPLE DATA ----
  isSampleDone() { return !!localStorage.getItem(this.KEYS.SAMPLE_DONE); },
  markSampleDone() { localStorage.setItem(this.KEYS.SAMPLE_DONE, '1'); },

  seedSampleData() {
    if (this.isSampleDone()) return;
    const now = new Date();
    const m = now.getMonth()+1, y = now.getFullYear();

    const txs = [
      { type:'income', category:'gaji',       amount:8500000, member:'suami', date:`${y}-${String(m).padStart(2,'0')}-01`, note:'Gaji bulan ini' },
      { type:'income', category:'gaji',       amount:5000000, member:'istri', date:`${y}-${String(m).padStart(2,'0')}-01`, note:'Gaji bulan ini' },
      { type:'expense',category:'dapur',      amount:750000,  member:'istri', date:`${y}-${String(m).padStart(2,'0')}-05`, note:'Belanja mingguan' },
      { type:'expense',category:'tagihan_rumah',amount:420000,member:'suami', date:`${y}-${String(m).padStart(2,'0')}-10`, note:'Listrik + air' },
      { type:'expense',category:'makan_luar', amount:180000,  member:'suami', date:`${y}-${String(m).padStart(2,'0')}-08`, note:'Makan sekeluarga' },
      { type:'expense',category:'pendidikan', amount:600000,  member:'istri', date:`${y}-${String(m).padStart(2,'0')}-07`, note:'SPP sekolah anak' },
      { type:'expense',category:'transportasi',amount:350000, member:'suami', date:`${y}-${String(m).padStart(2,'0')}-12`, note:'Bensin motor' },
      { type:'expense',category:'hiburan',    amount:200000,  member:'anak',  date:`${y}-${String(m).padStart(2,'0')}-09`, note:'Buku komik + jajan' },
      { type:'expense',category:'dapur',      amount:620000,  member:'istri', date:`${y}-${String(m).padStart(2,'0')}-13`, note:'Belanja mingguan' },
      { type:'expense',category:'kesehatan',  amount:150000,  member:'anak',  date:`${y}-${String(m).padStart(2,'0')}-11`, note:'Vitamin anak' },
    ];
    txs.forEach(t => this.addTransaksi(t));

    // Sample budgets
    const budgetItems = [
      { category:'dapur',         limit:2000000 },
      { category:'tagihan_rumah', limit:800000  },
      { category:'transportasi',  limit:600000  },
      { category:'makan_luar',    limit:500000  },
      { category:'pendidikan',    limit:1000000 },
      { category:'hiburan',       limit:400000  },
    ];
    budgetItems.forEach(b => this.setAnggaran(m, y, b.category, b.limit));

    // Sample targets
    this.addTarget({ name:'Dana Darurat', targetAmount:30000000, collected:8000000, deadline:`${y+1}-12-31` });
    this.addTarget({ name:'Liburan Akhir Tahun', targetAmount:10000000, collected:3500000, deadline:`${y}-12-01` });
    this.addTarget({ name:'Gadget Baru', targetAmount:5000000, collected:4900000, deadline:`${y}-09-30` });

    // Sample tagihan
    const tagihans = [
      { name:'Listrik PLN', icon:'⚡', estimatedAmount:350000, dueDay:10 },
      { name:'PDAM / Air',  icon:'💧', estimatedAmount:80000,  dueDay:15 },
      { name:'Internet',    icon:'📶', estimatedAmount:300000, dueDay:20 },
      { name:'BPJS Kesehatan', icon:'🏥', estimatedAmount:150000, dueDay:25 },
    ];
    tagihans.forEach(t => this.addTagihan(t));

    this.markSampleDone();
  }
};

// ---- Helpers ----
function _uid() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}
function _today() {
  return new Date().toISOString().split('T')[0];
}

// ---- Optional Google Sheets Sync ----
async function _sheetsPost(action, payload) {
  if (!CONFIG.SHEETS_API_URL) return;
  try {
    await fetch(CONFIG.SHEETS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action, ...payload }),
    });
  } catch(e) {
    console.warn('[Sheets sync failed]', e);
  }
}

async function sheetsSync() {
  if (!CONFIG.SHEETS_API_URL) return;
  try {
    const res = await fetch(`${CONFIG.SHEETS_API_URL}?action=getAll`);
    const data = await res.json();
    if (data.transaksi) DB._set(DB.KEYS.TRANSAKSI, data.transaksi);
    if (data.anggaran)  DB._set(DB.KEYS.ANGGARAN,  data.anggaran);
    if (data.target)    DB._set(DB.KEYS.TARGET,    data.target);
    if (data.tagihan)   DB._set(DB.KEYS.TAGIHAN,   data.tagihan);
    console.log('[Sheets] synced successfully');
  } catch(e) {
    console.warn('[Sheets sync failed]', e);
  }
}
