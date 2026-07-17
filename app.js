// ==========================================
// APP.JS — Main Application Logic
// Keuangan Keluarga v1.0
// ==========================================

'use strict';

// ==========================================
// STATE
// ==========================================
const S = {
  view:          'dashboard',
  dashMonth:     new Date().getMonth() + 1,
  dashYear:      new Date().getFullYear(),
  budgetMonth:   new Date().getMonth() + 1,
  budgetYear:    new Date().getFullYear(),
  tagihanMonth:  new Date().getMonth() + 1,
  tagihanYear:   new Date().getFullYear(),
  txType:        'expense',
  txMember:      null,
  fundsMember:   null,
  editBudgetCat: null,
  editTargetId:  null,
  deleteType:    null,
  deleteId:      null,
  charts:        {},
  pinInput:      '',
};

// ==========================================
// UTILITIES
// ==========================================
const U = {
  fmt(n) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency', currency: 'IDR', minimumFractionDigits: 0
    }).format(n || 0);
  },
  fmtShort(n) {
    if (Math.abs(n) >= 1e9) return 'Rp ' + (n/1e9).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e6) return 'Rp ' + (n/1e6).toFixed(1) + 'jt';
    return this.fmt(n);
  },
  parse(str) {
    return parseInt(String(str).replace(/\D/g, '')) || 0;
  },
  fmtAmountInput(el) {
    const raw = el.value.replace(/\D/g, '');
    el.value = raw ? parseInt(raw).toLocaleString('id-ID') : '';
  },
  fmtDate(s) {
    return new Date(s).toLocaleDateString('id-ID', { day:'2-digit', month:'short', year:'numeric' });
  },
  monthName(m, y) {
    return new Date(y, m-1).toLocaleDateString('id-ID', { month:'long', year:'numeric' });
  },
  today() { return new Date().toISOString().split('T')[0]; },
  daysLeft(day, month, year) {
    const now = new Date(); now.setHours(0,0,0,0);
    const target = new Date(year, month-1, day);
    return Math.ceil((target - now) / 86400000);
  },
  getWeek(dateStr) {
    const d = new Date(dateStr);
    const first = new Date(d.getFullYear(), d.getMonth(), 1).getDay();
    return Math.ceil((d.getDate() + first) / 7);
  },
  getCategoryById(id, type) {
    const cats = type === 'income' ? CONFIG.INCOME_CATEGORIES : CONFIG.EXPENSE_CATEGORIES;
    return cats.find(c => c.id === id) || { name: id, icon: '❓', color: '#94A3B8' };
  },
  getMemberById(id) {
    return CONFIG.MEMBERS.find(m => m.id === id) || { name: id, avatar: '👤' };
  },
  isDark() { return document.documentElement.dataset.theme === 'dark'; },
  chartColors() {
    const dark = this.isDark();
    return {
      text:   dark ? '#94A3B8' : '#64748B',
      grid:   dark ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.8)',
    };
  },
  toast(msg, type='success') {
    const t = document.getElementById('toast');
    const m = document.getElementById('toast-message');
    m.textContent = msg;
    t.className = `toast toast-${type}`;
    t.classList.remove('hidden');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.add('hidden'), 3000);
  },
};

// ==========================================
// MODAL HELPERS
// ==========================================
function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('hidden');
  requestAnimationFrame(() => el.classList.add('visible'));
  document.body.style.overflow = 'hidden';
}
function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('visible');
  setTimeout(() => { el.classList.add('hidden'); document.body.style.overflow = ''; }, 350);
}
function closeAllModals() {
  document.querySelectorAll('.modal-overlay.visible').forEach(el => {
    el.classList.remove('visible');
    setTimeout(() => { el.classList.add('hidden'); document.body.style.overflow = ''; }, 350);
  });
}

// ==========================================
// PIN SCREEN
// ==========================================
function initPin() {
  document.getElementById('pin-family-name').textContent = CONFIG.FAMILY_NAME;
  const numpad = document.getElementById('pin-numpad');
  const delBtn = document.getElementById('pin-del');

  numpad.addEventListener('click', e => {
    const btn = e.target.closest('.num-btn');
    if (!btn || btn.classList.contains('num-empty')) return;
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 150);
    if (btn === delBtn) {
      S.pinInput = S.pinInput.slice(0, -1);
    } else {
      if (S.pinInput.length >= 6) return;
      S.pinInput += btn.dataset.num;
    }
    updatePinDots();
    if (S.pinInput.length === 6) setTimeout(checkPin, 200);
  });
}
function updatePinDots() {
  for (let i = 0; i < 6; i++) {
    document.getElementById(`dot-${i}`).classList.toggle('filled', i < S.pinInput.length);
  }
}
function checkPin() {
  if (S.pinInput === CONFIG.PIN) {
    document.getElementById('view-pin').classList.add('hidden');
    document.getElementById('main-app').classList.remove('hidden');
    renderCurrentView();
  } else {
    S.pinInput = '';
    updatePinDots();
    const err = document.getElementById('pin-error');
    err.classList.remove('hidden');
    document.getElementById('pin-numpad').classList.add('shake');
    setTimeout(() => {
      document.getElementById('pin-numpad').classList.remove('shake');
      err.classList.add('hidden');
    }, 600);
  }
}

// ==========================================
// ROUTER / NAVIGATION
// ==========================================
const VIEW_TITLES = {
  dashboard: '📊 Dashboard',
  riwayat:   '📋 Riwayat',
  budget:    '💰 Anggaran',
  target:    '🎯 Target Tabungan',
  laporan:   '📈 Laporan Keuangan',
  tagihan:   '🔔 Tagihan Rutin',
};

function navigate(view) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const viewEl = document.getElementById(`view-${view}`);
  if (viewEl) { viewEl.classList.remove('hidden'); viewEl.classList.add('active'); }
  const navEl = document.getElementById(`nav-${view}`);
  if (navEl) navEl.classList.add('active');
  document.getElementById('header-title').textContent = VIEW_TITLES[view] || view;
  S.view = view;
  renderCurrentView();
  document.getElementById('app-content').scrollTo(0, 0);
}

function renderCurrentView() {
  switch(S.view) {
    case 'dashboard': renderDashboard(); break;
    case 'riwayat':   renderRiwayat();   break;
    case 'budget':    renderBudget();    break;
    case 'target':    renderTarget();    break;
    case 'laporan':   renderLaporan();   break;
    case 'tagihan':   renderTagihan();   break;
  }
}

// ==========================================
// DASHBOARD
// ==========================================
function renderDashboard() {
  document.getElementById('dash-month-label').textContent = U.monthName(S.dashMonth, S.dashYear);
  const txs = DB.getTransaksiByMonth(S.dashMonth, S.dashYear);
  const income  = txs.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount, 0);
  const expense = txs.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount, 0);
  const balance = income - expense;

  document.getElementById('total-income').textContent  = U.fmt(income);
  document.getElementById('total-expense').textContent = U.fmt(expense);
  const balEl = document.getElementById('net-balance');
  balEl.textContent = U.fmt(balance);
  balEl.style.color = balance >= 0 ? 'var(--income)' : 'var(--expense)';

  renderAlertBanner(txs);
  renderDonutChart(txs);
  renderBarChart(txs);
  renderRecentTx(txs.slice(0, 7));
}

function renderAlertBanner(txs) {
  const banner = document.getElementById('alert-banner');
  const alerts = [];

  // Budget alerts
  const budgets = DB.getAnggaran(S.dashMonth, S.dashYear);
  budgets.forEach(b => {
    const spent = txs.filter(t=>t.type==='expense'&&t.category===b.category).reduce((s,t)=>s+t.amount,0);
    const pct = b.limit > 0 ? (spent/b.limit*100) : 0;
    const cat = U.getCategoryById(b.category, 'expense');
    if (pct >= 100) alerts.push({ type:'danger', msg:`${cat.icon} Anggaran ${cat.name} melebihi batas! (${Math.round(pct)}%)` });
    else if (pct >= 80) alerts.push({ type:'warning', msg:`${cat.icon} Anggaran ${cat.name} hampir habis (${Math.round(pct)}%)` });
  });

  // Tagihan alerts
  const tagihans = DB.getTagihan();
  tagihans.forEach(t => {
    const log = DB.getTagihanLog(t.id, S.dashMonth, S.dashYear);
    if (!log || !log.paid) {
      const days = U.daysLeft(t.dueDay, S.dashMonth, S.dashYear);
      if (days <= 3 && days >= 0) alerts.push({ type:'warning', msg:`${t.icon||'🔔'} Tagihan ${t.name} jatuh tempo ${days===0?'hari ini':'dalam '+days+' hari'}` });
      else if (days < 0) alerts.push({ type:'danger', msg:`${t.icon||'🔔'} Tagihan ${t.name} sudah lewat jatuh tempo!` });
    }
  });

  if (alerts.length === 0) { banner.classList.add('hidden'); return; }
  const hasDanger = alerts.some(a => a.type==='danger');
  banner.className = `alert-banner ${hasDanger ? 'danger' : 'warning'}`;
  banner.innerHTML = alerts.map(a => `<div class="alert-item">⚠️ ${a.msg}</div>`).join('');
}

function renderDonutChart(txs) {
  const ctx = document.getElementById('chart-donut').getContext('2d');
  if (S.charts.donut) S.charts.donut.destroy();

  const expenseTxs = txs.filter(t => t.type === 'expense');
  if (expenseTxs.length === 0) {
    S.charts.donut = null;
    const wrapper = document.getElementById('chart-donut').parentElement;
    wrapper.innerHTML = `<canvas id="chart-donut"></canvas><div style="text-align:center;color:var(--text-muted);padding:2rem;font-size:0.85rem">Belum ada pengeluaran bulan ini</div>`;
    return;
  }

  const catMap = {};
  expenseTxs.forEach(t => { catMap[t.category] = (catMap[t.category]||0) + t.amount; });
  const labels = [], data = [], colors = [];
  Object.entries(catMap).forEach(([id, amt]) => {
    const cat = U.getCategoryById(id, 'expense');
    labels.push(`${cat.icon} ${cat.name}`);
    data.push(amt);
    colors.push(cat.color);
  });

  const cc = U.chartColors();
  S.charts.donut = new Chart(ctx, {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: 'var(--bg-card)', hoverOffset: 8 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: { position:'bottom', labels: { color: cc.text, font:{size:11}, padding:10, usePointStyle:true } },
        tooltip: { callbacks: { label: ctx => ` ${U.fmt(ctx.raw)} (${Math.round(ctx.parsed/data.reduce((a,b)=>a+b,0)*100)}%)` } },
      },
    },
  });
}

function renderBarChart(txs) {
  const ctx = document.getElementById('chart-bar').getContext('2d');
  if (S.charts.bar) S.charts.bar.destroy();

  const weeks = [0, 0, 0, 0, 0];
  const weeksExp = [0, 0, 0, 0, 0];
  txs.forEach(t => {
    const w = Math.min(U.getWeek(t.date)-1, 4);
    if (t.type==='income')  weeks[w] += t.amount;
    else                    weeksExp[w] += t.amount;
  });

  const cc = U.chartColors();
  S.charts.bar = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Minggu 1','Minggu 2','Minggu 3','Minggu 4','Minggu 5'],
      datasets: [
        { label:'Pemasukan', data: weeks, backgroundColor:'rgba(16,185,129,0.7)', borderRadius:6, borderSkipped:false },
        { label:'Pengeluaran', data: weeksExp, backgroundColor:'rgba(239,68,68,0.7)', borderRadius:6, borderSkipped:false },
      ],
    },
    options: {
      responsive:true, maintainAspectRatio:false,
      scales: {
        x: { grid:{ color:cc.grid }, ticks:{ color:cc.text, font:{size:10} } },
        y: { grid:{ color:cc.grid }, ticks:{ color:cc.text, font:{size:10}, callback: v => U.fmtShort(v) } },
      },
      plugins: {
        legend: { labels:{ color:cc.text, font:{size:11}, usePointStyle:true } },
        tooltip: { callbacks: { label: ctx => ` ${U.fmt(ctx.raw)}` } },
      },
    },
  });
}

function renderRecentTx(txs) {
  const el = document.getElementById('recent-transactions');
  if (txs.length === 0) {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div><p>Belum ada transaksi bulan ini.<br>Klik tombol + untuk mulai mencatat.</p></div>`;
    return;
  }
  el.innerHTML = txs.map(t => txHtml(t, false)).join('');
}

function txHtml(t, showDelete=true) {
  const cat = U.getCategoryById(t.category, t.type);
  const mem = U.getMemberById(t.member);
  return `
    <div class="transaction-item" data-id="${t.id}">
      <div class="tx-icon" style="background:${cat.color}22">${cat.icon}</div>
      <div class="tx-info">
        <div class="tx-category">${cat.name}${t.note ? ` — <span style="font-weight:400;color:var(--text-secondary)">${t.note}</span>` : ''}</div>
        <div class="tx-meta">
          ${U.fmtDate(t.date)}
          <span class="tx-member-badge">${mem.avatar} ${mem.name}</span>
        </div>
      </div>
      <div class="tx-right">
        <span class="tx-amount ${t.type}">${t.type==='income'?'+':'-'}${U.fmt(t.amount)}</span>
        ${showDelete ? `<button class="tx-delete-btn" data-delete="${t.id}">🗑 Hapus</button>` : ''}
      </div>
    </div>`;
}

// ==========================================
// RIWAYAT
// ==========================================
function initRiwayat() {
  // Populate month filter (last 24 months)
  const sel = document.getElementById('filter-month');
  const now = new Date();
  sel.innerHTML = '<option value="">Semua Bulan</option>';
  for (let i = 0; i < 24; i++) {
    const d = new Date(now.getFullYear(), now.getMonth()-i);
    const m = d.getMonth()+1, y = d.getFullYear();
    sel.innerHTML += `<option value="${m}-${y}">${U.monthName(m,y)}</option>`;
  }

  // Populate category filter
  const catSel = document.getElementById('filter-category');
  [...CONFIG.INCOME_CATEGORIES, ...CONFIG.EXPENSE_CATEGORIES].forEach(c => {
    catSel.innerHTML += `<option value="${c.id}">${c.icon} ${c.name}</option>`;
  });

  // Member filter
  const memSel = document.getElementById('filter-member');
  CONFIG.MEMBERS.forEach(m => {
    memSel.innerHTML += `<option value="${m.id}">${m.avatar} ${m.name}</option>`;
  });

  ['filter-month','filter-type','filter-category','filter-member'].forEach(id => {
    document.getElementById(id).addEventListener('change', renderRiwayat);
  });
  document.getElementById('search-input').addEventListener('input', renderRiwayat);
}

function renderRiwayat() {
  let txs = DB.getTransaksi();
  const monthVal = document.getElementById('filter-month').value;
  const typeVal  = document.getElementById('filter-type').value;
  const catVal   = document.getElementById('filter-category').value;
  const memVal   = document.getElementById('filter-member').value;
  const search   = document.getElementById('search-input').value.toLowerCase();

  if (monthVal) {
    const [m,y] = monthVal.split('-').map(Number);
    txs = txs.filter(t => { const d=new Date(t.date); return d.getMonth()+1===m && d.getFullYear()===y; });
  }
  if (typeVal) txs = txs.filter(t => t.type===typeVal);
  if (catVal)  txs = txs.filter(t => t.category===catVal);
  if (memVal)  txs = txs.filter(t => t.member===memVal);
  if (search)  txs = txs.filter(t => {
    const cat = U.getCategoryById(t.category, t.type);
    return cat.name.toLowerCase().includes(search) || (t.note||'').toLowerCase().includes(search);
  });

  const income  = txs.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
  const expense = txs.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
  document.getElementById('filter-summary').innerHTML = txs.length > 0
    ? `${txs.length} transaksi &nbsp;|&nbsp; <span class="text-income">+${U.fmt(income)}</span> &nbsp; <span class="text-expense">-${U.fmt(expense)}</span>`
    : '';

  const el = document.getElementById('riwayat-list');
  if (txs.length === 0) {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><p>Tidak ada transaksi yang cocok.</p></div>`;
    return;
  }
  el.innerHTML = `<div class="card"><div class="transaction-list">${txs.map(t => txHtml(t, true)).join('')}</div></div>`;
  el.querySelectorAll('[data-delete]').forEach(btn => {
    btn.addEventListener('click', () => confirmDelete('transaksi', btn.dataset.delete));
  });
}

// ==========================================
// BUDGET
// ==========================================
function renderBudget() {
  document.getElementById('budget-month-label').textContent = U.monthName(S.budgetMonth, S.budgetYear);
  const txs     = DB.getTransaksiByMonth(S.budgetMonth, S.budgetYear);
  const budgets = DB.getAnggaran(S.budgetMonth, S.budgetYear);

  let totalLimit = 0, totalUsed = 0;
  const list = document.getElementById('budget-list');
  list.innerHTML = '';

  CONFIG.EXPENSE_CATEGORIES.forEach(cat => {
    const bud = budgets.find(b => b.category === cat.id);
    const spent = txs.filter(t=>t.type==='expense'&&t.category===cat.id).reduce((s,t)=>s+t.amount,0);
    const limit = bud ? bud.limit : 0;
    if (limit > 0) { totalLimit += limit; totalUsed += spent; }

    const pct = limit > 0 ? Math.min(spent/limit*100, 100) : 0;
    const barClass = pct >= 100 ? 'danger' : pct >= 80 ? 'warning' : 'safe';
    const barWidth = Math.min(Math.round(pct), 100);

    list.innerHTML += `
      <div class="budget-item">
        <div class="budget-item-header">
          <div class="budget-item-left">
            <div class="budget-icon" style="background:${cat.color}22">${cat.icon}</div>
            <div>
              <div class="budget-item-name">${cat.name}</div>
              ${limit>0
                ? `<div class="budget-amounts"><span class="text-expense">${U.fmtShort(spent)}</span> / ${U.fmtShort(limit)}</div>`
                : `<div class="budget-amounts text-muted">Belum diatur</div>`}
            </div>
          </div>
          <button class="budget-edit-btn" data-cat="${cat.id}" data-limit="${limit}">✏️ Atur</button>
        </div>
        ${limit > 0 ? `
          <div class="progress-bar-wrapper">
            <div class="progress-bar ${barClass}" style="width:${barWidth}%"></div>
          </div>
          <div class="progress-label">
            <span class="${barClass==='danger'?'text-expense':barClass==='warning'?'':'text-income'}">${Math.round(pct)}%</span>
            <span>Sisa: ${U.fmt(Math.max(limit-spent,0))}</span>
          </div>` : `<div class="budget-no-limit">— Klik "Atur" untuk set anggaran —</div>`}
      </div>`;
  });

  document.getElementById('budget-total-limit').textContent     = U.fmt(totalLimit);
  document.getElementById('budget-total-used').textContent      = U.fmt(totalUsed);
  document.getElementById('budget-total-remaining').textContent = U.fmt(Math.max(totalLimit-totalUsed,0));

  list.querySelectorAll('.budget-edit-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      S.editBudgetCat = btn.dataset.cat;
      const cat = U.getCategoryById(btn.dataset.cat, 'expense');
      document.getElementById('budget-modal-title').textContent = `${cat.icon} Anggaran ${cat.name}`;
      const limitInput = document.getElementById('budget-limit-input');
      limitInput.value = btn.dataset.limit > 0 ? parseInt(btn.dataset.limit).toLocaleString('id-ID') : '';
      openModal('modal-budget');
    });
  });
}

// ==========================================
// TARGET TABUNGAN
// ==========================================
function renderTarget() {
  const targets = DB.getTarget();
  const el = document.getElementById('target-list');
  if (targets.length === 0) {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">🎯</div><p>Belum ada target tabungan.<br>Mulai rencanakan tujuan keuanganmu!</p></div>`;
    return;
  }
  el.innerHTML = targets.map(t => {
    const pct = t.targetAmount > 0 ? Math.min(t.collected/t.targetAmount*100,100) : 0;
    const done = t.status==='done' || pct>=100;
    const deadlineStr = t.deadline ? `⏰ Deadline: ${U.fmtDate(t.deadline)}` : '';
    const savings = t.targetAmount > 0 && !done ? (() => {
      if (!t.deadline) return '';
      const now = new Date(), dl = new Date(t.deadline);
      const months = Math.max(1, Math.round((dl-now)/2592000000));
      const needed = Math.ceil((t.targetAmount-t.collected)/months);
      return `💡 Tabung ${U.fmtShort(needed)}/bulan untuk mencapai target`;
    })() : '';

    return `
      <div class="target-card ${done?'done':''}" data-target-id="${t.id}">
        <div class="target-card-header">
          <div class="target-name">🎯 ${t.name}</div>
          <span class="target-badge ${done?'done':'active'}">${done?'✅ Selesai':'Aktif'}</span>
        </div>
        <div class="target-amounts">
          <span class="target-collected">${U.fmt(t.collected)}</span>
          <span class="target-goal">dari ${U.fmt(t.targetAmount)}</span>
        </div>
        <div class="target-progress-bar">
          <div class="target-progress-fill" style="width:${Math.round(pct)}%"></div>
        </div>
        <div class="target-info">
          <span>${Math.round(pct)}% tercapai</span>
          <span>${deadlineStr}</span>
        </div>
        ${savings ? `<div style="font-size:0.72rem;color:var(--primary);margin-bottom:0.75rem;background:var(--primary-bg);padding:6px 10px;border-radius:8px">${savings}</div>` : ''}
        <div class="target-actions">
          ${!done ? `<button class="btn btn-income btn-sm" data-add-funds="${t.id}">+ Tambah Dana</button>` : ''}
          ${!done ? `<button class="btn btn-ghost btn-sm" data-done-target="${t.id}">✅ Tandai Selesai</button>` : ''}
          <button class="btn btn-outline btn-sm" data-delete-target="${t.id}" style="color:var(--expense)">🗑 Hapus</button>
        </div>
      </div>`;
  }).join('');

  el.querySelectorAll('[data-add-funds]').forEach(btn => {
    btn.addEventListener('click', () => openAddFundsModal(btn.dataset.addFunds));
  });
  el.querySelectorAll('[data-done-target]').forEach(btn => {
    btn.addEventListener('click', () => {
      DB.updateTarget(btn.dataset.doneTarget, { status:'done' });
      U.toast('Target ditandai selesai! 🎉');
      renderTarget();
    });
  });
  el.querySelectorAll('[data-delete-target]').forEach(btn => {
    btn.addEventListener('click', () => confirmDelete('target', btn.dataset.deleteTarget));
  });
}

function openAddFundsModal(targetId) {
  S.editTargetId = targetId;
  const t = DB.getTarget().find(x => x.id === targetId);
  document.getElementById('add-funds-title').textContent = `Tambah Dana — ${t?.name||'Target'}`;
  document.getElementById('funds-amount').value = '';
  document.getElementById('funds-date').value = U.today();
  S.fundsMember = CONFIG.MEMBERS[0].id;
  renderMemberSelector('funds-member-selector', 'fundsMember');
  openModal('modal-add-funds');
}

// ==========================================
// LAPORAN
// ==========================================
function initLaporan() {
  const now = new Date();
  const mSel = document.getElementById('report-month');
  const ySel = document.getElementById('report-year');
  const yaSel = document.getElementById('report-year-annual');

  const months = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  months.forEach((m, i) => { mSel.innerHTML += `<option value="${i+1}" ${i+1===now.getMonth()+1?'selected':''}>${m}</option>`; });

  for (let y = now.getFullYear(); y >= now.getFullYear()-5; y--) {
    ySel.innerHTML  += `<option value="${y}" ${y===now.getFullYear()?'selected':''}>${y}</option>`;
    yaSel.innerHTML += `<option value="${y}" ${y===now.getFullYear()?'selected':''}>${y}</option>`;
  }

  ['report-month','report-year'].forEach(id => { document.getElementById(id).addEventListener('change', renderLaporanBulanan); });
  document.getElementById('report-year-annual').addEventListener('change', renderLaporanTahunan);

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => { c.classList.remove('active'); c.classList.add('hidden'); });
      btn.classList.add('active');
      const tab = document.getElementById(`tab-${btn.dataset.tab}`);
      tab.classList.remove('hidden'); tab.classList.add('active');
      if (btn.dataset.tab === 'bulanan') renderLaporanBulanan();
      else renderLaporanTahunan();
    });
  });
}

function renderLaporan() {
  renderLaporanBulanan();
}

function renderLaporanBulanan() {
  const m = parseInt(document.getElementById('report-month').value);
  const y = parseInt(document.getElementById('report-year').value);
  const txs = DB.getTransaksiByMonth(m, y);
  const income  = txs.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
  const expense = txs.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);

  // Category breakdown
  const expCats = {}, incCats = {};
  txs.filter(t=>t.type==='expense').forEach(t => { expCats[t.category]=(expCats[t.category]||0)+t.amount; });
  txs.filter(t=>t.type==='income').forEach(t => { incCats[t.category]=(incCats[t.category]||0)+t.amount; });

  const expRows = Object.entries(expCats).sort((a,b)=>b[1]-a[1]).map(([id,amt]) => {
    const cat = U.getCategoryById(id,'expense');
    const pct = expense > 0 ? (amt/expense*100).toFixed(1) : 0;
    return `<tr><td>${cat.icon} ${cat.name}</td><td>${U.fmt(amt)}</td><td>${pct}%</td></tr>`;
  }).join('');

  const incRows = Object.entries(incCats).sort((a,b)=>b[1]-a[1]).map(([id,amt]) => {
    const cat = U.getCategoryById(id,'income');
    const pct = income > 0 ? (amt/income*100).toFixed(1) : 0;
    return `<tr><td>${cat.icon} ${cat.name}</td><td>${U.fmt(amt)}</td><td>${pct}%</td></tr>`;
  }).join('');

  const el = document.getElementById('monthly-report-content');
  el.innerHTML = `
    <div class="report-stats">
      <div class="stat-card">
        <div class="stat-label">Pemasukan</div>
        <div class="stat-value text-income">${U.fmtShort(income)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Pengeluaran</div>
        <div class="stat-value text-expense">${U.fmtShort(expense)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Selisih</div>
        <div class="stat-value" style="color:${income-expense>=0?'var(--income)':'var(--expense)'}">${U.fmtShort(income-expense)}</div>
      </div>
    </div>
    ${txs.length === 0 ? `<div class="empty-state"><div class="empty-icon">📭</div><p>Tidak ada data untuk bulan ini.</p></div>` : `
    <div class="card">
      <h3 class="card-title" style="margin-bottom:0.75rem">📉 Pengeluaran per Kategori</h3>
      <div style="height:200px"><canvas id="chart-lap-donut"></canvas></div>
    </div>
    <div class="card">
      <h3 class="card-title" style="margin-bottom:0.75rem">📊 Rincian Pengeluaran</h3>
      <div class="report-table-wrapper">
        <table class="report-table">
          <thead><tr><th>Kategori</th><th>Jumlah</th><th>%</th></tr></thead>
          <tbody>${expRows || '<tr><td colspan="3" style="text-align:center;color:var(--text-muted)">Tidak ada pengeluaran</td></tr>'}</tbody>
        </table>
      </div>
    </div>
    <div class="card">
      <h3 class="card-title" style="margin-bottom:0.75rem">💰 Rincian Pemasukan</h3>
      <div class="report-table-wrapper">
        <table class="report-table">
          <thead><tr><th>Kategori</th><th>Jumlah</th><th>%</th></tr></thead>
          <tbody>${incRows || '<tr><td colspan="3" style="text-align:center;color:var(--text-muted)">Tidak ada pemasukan</td></tr>'}</tbody>
        </table>
      </div>
    </div>`}`;

  if (txs.length > 0) {
    const catIds   = Object.keys(expCats);
    const catAmts  = catIds.map(id => expCats[id]);
    const catLabels= catIds.map(id => { const c=U.getCategoryById(id,'expense'); return `${c.icon} ${c.name}`; });
    const catColors= catIds.map(id => U.getCategoryById(id,'expense').color);
    const cc = U.chartColors();
    if (S.charts.lapDonut) S.charts.lapDonut.destroy();
    S.charts.lapDonut = new Chart(document.getElementById('chart-lap-donut'), {
      type:'doughnut',
      data:{ labels:catLabels, datasets:[{ data:catAmts, backgroundColor:catColors, borderWidth:2, borderColor:'var(--bg-card)' }] },
      options:{ responsive:true, maintainAspectRatio:false, cutout:'60%',
        plugins:{ legend:{ position:'bottom', labels:{ color:cc.text, font:{size:10}, padding:8, usePointStyle:true } } } },
    });
  }
}

function renderLaporanTahunan() {
  const y = parseInt(document.getElementById('report-year-annual').value);
  const txs = DB.getTransaksiByYear(y);
  const months = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const incomeByMonth  = Array(12).fill(0);
  const expenseByMonth = Array(12).fill(0);
  txs.forEach(t => {
    const mi = new Date(t.date).getMonth();
    if (t.type==='income')  incomeByMonth[mi]  += t.amount;
    else                    expenseByMonth[mi] += t.amount;
  });

  const totalIncome  = incomeByMonth.reduce((a,b)=>a+b,0);
  const totalExpense = expenseByMonth.reduce((a,b)=>a+b,0);
  const avgIncome    = totalIncome/12;
  const avgExpense   = totalExpense/12;

  const bestMonth = expenseByMonth.indexOf(Math.max(...expenseByMonth));
  const el = document.getElementById('annual-report-content');
  el.innerHTML = `
    <div class="report-stats">
      <div class="stat-card"><div class="stat-label">Total Pemasukan</div><div class="stat-value text-income">${U.fmtShort(totalIncome)}</div></div>
      <div class="stat-card"><div class="stat-label">Total Pengeluaran</div><div class="stat-value text-expense">${U.fmtShort(totalExpense)}</div></div>
      <div class="stat-card"><div class="stat-label">Selisih Setahun</div><div class="stat-value" style="color:${totalIncome-totalExpense>=0?'var(--income)':'var(--expense)'}">${U.fmtShort(totalIncome-totalExpense)}</div></div>
    </div>
    <div class="report-stats">
      <div class="stat-card"><div class="stat-label">Rata-rata Masuk/Bln</div><div class="stat-value">${U.fmtShort(avgIncome)}</div></div>
      <div class="stat-card"><div class="stat-label">Rata-rata Keluar/Bln</div><div class="stat-value">${U.fmtShort(avgExpense)}</div></div>
      <div class="stat-card"><div class="stat-label">Bulan Terboros</div><div class="stat-value" style="font-size:0.85rem">${totalExpense>0?months[bestMonth]:'-'}</div></div>
    </div>
    <div class="card">
      <h3 class="card-title" style="margin-bottom:0.75rem">📊 Pemasukan vs Pengeluaran per Bulan</h3>
      <div style="height:220px"><canvas id="chart-annual-bar"></canvas></div>
    </div>
    <div class="card">
      <div class="report-table-wrapper">
        <table class="report-table">
          <thead><tr><th>Bulan</th><th>Pemasukan</th><th>Pengeluaran</th><th>Selisih</th></tr></thead>
          <tbody>
            ${months.map((mn,i)=>`
              <tr>
                <td>${mn}</td>
                <td class="text-income">${incomeByMonth[i]>0?U.fmtShort(incomeByMonth[i]):'-'}</td>
                <td class="text-expense">${expenseByMonth[i]>0?U.fmtShort(expenseByMonth[i]):'-'}</td>
                <td style="color:${incomeByMonth[i]-expenseByMonth[i]>=0?'var(--income)':'var(--expense);font-weight:600'}">${incomeByMonth[i]+expenseByMonth[i]>0?U.fmtShort(incomeByMonth[i]-expenseByMonth[i]):'-'}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;

  const cc = U.chartColors();
  if (S.charts.annualBar) S.charts.annualBar.destroy();
  S.charts.annualBar = new Chart(document.getElementById('chart-annual-bar'), {
    type:'bar',
    data:{
      labels:months,
      datasets:[
        { label:'Pemasukan', data:incomeByMonth, backgroundColor:'rgba(16,185,129,0.75)', borderRadius:5, borderSkipped:false },
        { label:'Pengeluaran', data:expenseByMonth, backgroundColor:'rgba(239,68,68,0.75)', borderRadius:5, borderSkipped:false },
      ],
    },
    options:{
      responsive:true, maintainAspectRatio:false,
      scales:{
        x:{ grid:{color:cc.grid}, ticks:{color:cc.text, font:{size:10}} },
        y:{ grid:{color:cc.grid}, ticks:{color:cc.text, font:{size:10}, callback:v=>U.fmtShort(v)} },
      },
      plugins:{ legend:{labels:{color:cc.text, font:{size:11}, usePointStyle:true}},
        tooltip:{callbacks:{label:ctx=>` ${U.fmt(ctx.raw)}`}} },
    },
  });
}

// ==========================================
// TAGIHAN
// ==========================================
function renderTagihan() {
  document.getElementById('tagihan-month-label').textContent = U.monthName(S.tagihanMonth, S.tagihanYear);
  const tagihans = DB.getTagihan();
  const el = document.getElementById('tagihan-list');

  if (tagihans.length === 0) {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">🔔</div><p>Belum ada tagihan rutin.<br>Tambah tagihan untuk mendapat pengingat!</p></div>`;
    return;
  }

  const paid   = tagihans.filter(t => DB.getTagihanLog(t.id, S.tagihanMonth, S.tagihanYear)?.paid);
  const unpaid = tagihans.filter(t => !DB.getTagihanLog(t.id, S.tagihanMonth, S.tagihanYear)?.paid);

  el.innerHTML = `
    ${unpaid.length>0?`<div class="section-title">⏳ Belum Dibayar (${unpaid.length})</div>`:''}
    ${unpaid.map(t => tagihanHtml(t, false)).join('')}
    ${paid.length>0?`<div class="section-title" style="margin-top:1rem">✅ Sudah Dibayar (${paid.length})</div>`:''}
    ${paid.map(t => tagihanHtml(t, true)).join('')}`;

  el.querySelectorAll('[data-pay]').forEach(btn => {
    btn.addEventListener('click', () => payTagihan(btn.dataset.pay));
  });
  el.querySelectorAll('[data-unpay]').forEach(btn => {
    btn.addEventListener('click', () => { DB.setTagihanLog(btn.dataset.unpay, S.tagihanMonth, S.tagihanYear, false); U.toast('Status diperbarui'); renderTagihan(); });
  });
  el.querySelectorAll('[data-delete-tagihan]').forEach(btn => {
    btn.addEventListener('click', () => confirmDelete('tagihan', btn.dataset.deleteTagihan));
  });
}

function tagihanHtml(t, isPaid) {
  const days = U.daysLeft(t.dueDay, S.tagihanMonth, S.tagihanYear);
  const dueClass = isPaid ? '' : days < 0 ? 'due-past' : days <= 3 ? 'due-soon' : 'due-normal';
  const dueText  = isPaid ? '' : days < 0 ? `Telat ${Math.abs(days)} hari` : days === 0 ? 'Hari ini!' : `${days} hari lagi`;

  return `
    <div class="tagihan-item">
      <div class="tagihan-icon">${t.icon||'🔔'}</div>
      <div class="tagihan-info">
        <div class="tagihan-name">${t.name}</div>
        <div class="tagihan-meta">
          <span>Tgl ${t.dueDay} tiap bulan</span>
          ${!isPaid && dueText ? `<span class="tagihan-due-badge ${dueClass}">${dueText}</span>` : ''}
        </div>
      </div>
      <div class="tagihan-right">
        <span class="tagihan-amount">${t.estimatedAmount > 0 ? U.fmt(t.estimatedAmount) : '-'}</span>
        ${isPaid
          ? `<span class="paid-badge">✅ Lunas</span><button class="tagihan-delete-btn" data-unpay="${t.id}">↩ Batal</button>`
          : `<button class="pay-btn" data-pay="${t.id}">Bayar</button>`}
        <button class="tagihan-delete-btn" data-delete-tagihan="${t.id}">🗑</button>
      </div>
    </div>`;
}

function payTagihan(tagihanId) {
  const t = DB.getTagihan().find(x => x.id === tagihanId);
  if (!t) return;
  DB.setTagihanLog(tagihanId, S.tagihanMonth, S.tagihanYear, true);
  // Also record as transaction
  DB.addTransaksi({
    type: 'expense', category: 'tagihan_rumah',
    amount: t.estimatedAmount || 0,
    member: CONFIG.MEMBERS[0].id, date: U.today(),
    note: `Tagihan ${t.name}`,
  });
  U.toast(`✅ ${t.name} ditandai lunas!`);
  renderTagihan();
}

// ==========================================
// ADD TRANSACTION MODAL
// ==========================================
function initTransaksiModal() {
  document.getElementById('type-expense').addEventListener('click', () => setTxType('expense'));
  document.getElementById('type-income').addEventListener('click', () => setTxType('income'));

  document.getElementById('input-amount').addEventListener('input', e => U.fmtAmountInput(e.target));
  document.getElementById('input-date').value = U.today();

  document.getElementById('save-transaksi').addEventListener('click', saveTx);
  document.getElementById('close-transaksi').addEventListener('click', () => closeModal('modal-transaksi'));

  // Tap outside to close
  document.getElementById('modal-transaksi').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeModal('modal-transaksi');
  });

  setTxType('expense');
  S.txMember = CONFIG.MEMBERS[0].id;
  renderMemberSelector('member-selector', 'txMember');
}

function setTxType(type) {
  S.txType = type;
  document.getElementById('type-expense').classList.toggle('active', type==='expense');
  document.getElementById('type-income').classList.toggle('active', type==='income');
  document.getElementById('type-expense').classList.toggle('expense', true);
  document.getElementById('type-income').classList.toggle('income', true);
  populateCategorySelect(type);
}

function populateCategorySelect(type) {
  const sel = document.getElementById('input-category');
  const cats = type==='income' ? CONFIG.INCOME_CATEGORIES : CONFIG.EXPENSE_CATEGORIES;
  sel.innerHTML = cats.map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join('');
}

function renderMemberSelector(containerId, stateKey) {
  const el = document.getElementById(containerId);
  el.innerHTML = CONFIG.MEMBERS.map(m => `
    <button class="member-chip ${S[stateKey]===m.id?'selected':''}" data-member="${m.id}" data-state="${stateKey}">
      <span class="member-avatar">${m.avatar}</span>${m.name}
    </button>`).join('');
  el.querySelectorAll('.member-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      S[btn.dataset.state] = btn.dataset.member;
      renderMemberSelector(containerId, stateKey);
    });
  });
}

function openTxModal() {
  document.getElementById('input-amount').value = '';
  document.getElementById('input-date').value = U.today();
  document.getElementById('input-note').value = '';
  setTxType('expense');
  S.txMember = CONFIG.MEMBERS[0].id;
  renderMemberSelector('member-selector', 'txMember');
  openModal('modal-transaksi');
}

function saveTx() {
  const amount = U.parse(document.getElementById('input-amount').value);
  const date   = document.getElementById('input-date').value;
  const cat    = document.getElementById('input-category').value;
  const note   = document.getElementById('input-note').value.trim();

  if (!amount) { U.toast('Masukkan jumlah terlebih dahulu', 'error'); return; }
  if (!date)   { U.toast('Pilih tanggal', 'error'); return; }
  if (!S.txMember) { U.toast('Pilih anggota keluarga', 'error'); return; }

  DB.addTransaksi({ type:S.txType, category:cat, amount, member:S.txMember, date, note });
  closeModal('modal-transaksi');
  U.toast('Transaksi berhasil disimpan! 💾');
  renderCurrentView();
}

// ==========================================
// ADD TARGET MODAL
// ==========================================
function initTargetModal() {
  document.getElementById('target-amount').addEventListener('input', e => U.fmtAmountInput(e.target));
  document.getElementById('target-collected').addEventListener('input', e => U.fmtAmountInput(e.target));
  document.getElementById('close-target').addEventListener('click', () => closeModal('modal-target'));
  document.getElementById('modal-target').addEventListener('click', e => { if(e.target===e.currentTarget) closeModal('modal-target'); });

  document.getElementById('save-target').addEventListener('click', () => {
    const name      = document.getElementById('target-name').value.trim();
    const targetAmt = U.parse(document.getElementById('target-amount').value);
    const collected = U.parse(document.getElementById('target-collected').value);
    const deadline  = document.getElementById('target-deadline').value;
    if (!name)       { U.toast('Masukkan nama target', 'error'); return; }
    if (!targetAmt)  { U.toast('Masukkan jumlah target', 'error'); return; }
    DB.addTarget({ name, targetAmount:targetAmt, collected, deadline });
    closeModal('modal-target');
    U.toast('Target baru dibuat! 🎯');
    renderTarget();
  });
}

// ==========================================
// ADD FUNDS MODAL
// ==========================================
function initAddFundsModal() {
  document.getElementById('funds-amount').addEventListener('input', e => U.fmtAmountInput(e.target));
  document.getElementById('close-add-funds').addEventListener('click', () => closeModal('modal-add-funds'));
  document.getElementById('modal-add-funds').addEventListener('click', e => { if(e.target===e.currentTarget) closeModal('modal-add-funds'); });

  document.getElementById('save-funds').addEventListener('click', () => {
    const amount = U.parse(document.getElementById('funds-amount').value);
    const date   = document.getElementById('funds-date').value;
    if (!amount) { U.toast('Masukkan jumlah dana', 'error'); return; }
    if (!S.editTargetId) return;
    const t = DB.getTarget().find(x => x.id === S.editTargetId);
    if (!t) return;
    const newCollected = Math.min(t.collected + amount, t.targetAmount);
    DB.updateTarget(S.editTargetId, {
      collected: newCollected,
      status: newCollected >= t.targetAmount ? 'done' : 'active',
    });
    DB.addTransaksi({ type:'expense', category:'tabungan_cat', amount, member:S.fundsMember||CONFIG.MEMBERS[0].id, date, note:`Tabungan: ${t.name}` });
    closeModal('modal-add-funds');
    U.toast(`+${U.fmt(amount)} ditambahkan ke ${t.name}! 💰`);
    renderTarget();
  });
}

// ==========================================
// TAGIHAN MODAL
// ==========================================
function initTagihanModal() {
  document.getElementById('tagihan-amount').addEventListener('input', e => U.fmtAmountInput(e.target));
  document.getElementById('close-tagihan-modal').addEventListener('click', () => closeModal('modal-tagihan'));
  document.getElementById('modal-tagihan').addEventListener('click', e => { if(e.target===e.currentTarget) closeModal('modal-tagihan'); });

  // Populate day select
  const daySel = document.getElementById('tagihan-due-day');
  for (let i=1; i<=28; i++) { daySel.innerHTML += `<option value="${i}">Tanggal ${i}</option>`; }

  // Preset chips
  const presets = document.getElementById('tagihan-presets');
  CONFIG.BILL_PRESETS.forEach(p => {
    const chip = document.createElement('button');
    chip.className = 'preset-chip';
    chip.textContent = `${p.icon} ${p.name}`;
    chip.addEventListener('click', () => {
      document.getElementById('tagihan-name').value = p.name;
    });
    presets.appendChild(chip);
  });

  document.getElementById('save-tagihan').addEventListener('click', () => {
    const name   = document.getElementById('tagihan-name').value.trim();
    const amount = U.parse(document.getElementById('tagihan-amount').value);
    const dueDay = parseInt(document.getElementById('tagihan-due-day').value);
    if (!name) { U.toast('Masukkan nama tagihan', 'error'); return; }
    const preset = CONFIG.BILL_PRESETS.find(p => p.name === name);
    DB.addTagihan({ name, icon: preset?.icon || '🔔', estimatedAmount: amount, dueDay });
    closeModal('modal-tagihan');
    U.toast('Tagihan berhasil ditambahkan! 🔔');
    renderTagihan();
  });
}

// ==========================================
// BUDGET MODAL
// ==========================================
function initBudgetModal() {
  document.getElementById('budget-limit-input').addEventListener('input', e => U.fmtAmountInput(e.target));
  document.getElementById('close-budget-modal').addEventListener('click', () => closeModal('modal-budget'));
  document.getElementById('modal-budget').addEventListener('click', e => { if(e.target===e.currentTarget) closeModal('modal-budget'); });

  document.getElementById('save-budget-modal').addEventListener('click', () => {
    const limit = U.parse(document.getElementById('budget-limit-input').value);
    if (!limit) { U.toast('Masukkan batas anggaran', 'error'); return; }
    DB.setAnggaran(S.budgetMonth, S.budgetYear, S.editBudgetCat, limit);
    closeModal('modal-budget');
    U.toast('Anggaran berhasil diatur! ✅');
    renderBudget();
  });
}

// ==========================================
// CONFIRM DELETE
// ==========================================
function confirmDelete(type, id) {
  S.deleteType = type;
  S.deleteId   = id;
  const msgs = { transaksi:'Hapus transaksi ini?', target:'Hapus target tabungan ini?', tagihan:'Hapus tagihan ini?' };
  document.getElementById('confirm-title').textContent   = msgs[type] || 'Hapus?';
  document.getElementById('confirm-message').textContent = 'Tindakan ini tidak dapat dibatalkan.';
  openModal('modal-confirm');
}

// ==========================================
// THEME
// ==========================================
function initTheme() {
  const theme = DB.getTheme();
  applyTheme(theme);
  document.getElementById('theme-toggle').addEventListener('click', () => {
    const next = U.isDark() ? 'light' : 'dark';
    applyTheme(next);
    DB.setTheme(next);
  });
}
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.getElementById('theme-toggle').textContent = theme==='dark' ? '☀️' : '🌙';
  // Refresh charts to update colors
  if (S.view === 'dashboard') {
    setTimeout(() => { renderDonutChart(DB.getTransaksiByMonth(S.dashMonth,S.dashYear)); renderBarChart(DB.getTransaksiByMonth(S.dashMonth,S.dashYear)); }, 50);
  }
}

// ==========================================
// INIT
// ==========================================
function init() {
  // Seed sample data for first-time users
  DB.seedSampleData();

  // Theme
  initTheme();

  // PIN
  initPin();

  // Navigation
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.view));
  });
  document.getElementById('fab-btn').addEventListener('click', openTxModal);
  document.getElementById('see-all-btn').addEventListener('click', () => navigate('riwayat'));
  document.getElementById('logout-btn').addEventListener('click', () => {
    S.pinInput = '';
    updatePinDots();
    document.getElementById('view-pin').classList.remove('hidden');
    document.getElementById('main-app').classList.add('hidden');
  });

  // Dashboard month nav
  document.getElementById('dash-prev-month').addEventListener('click', () => {
    S.dashMonth--; if (S.dashMonth<1){S.dashMonth=12;S.dashYear--;}
    if (S.view==='dashboard') renderDashboard();
  });
  document.getElementById('dash-next-month').addEventListener('click', () => {
    S.dashMonth++; if (S.dashMonth>12){S.dashMonth=1;S.dashYear++;}
    if (S.view==='dashboard') renderDashboard();
  });

  // Budget month nav
  document.getElementById('budget-prev-month').addEventListener('click', () => {
    S.budgetMonth--; if(S.budgetMonth<1){S.budgetMonth=12;S.budgetYear--;}
    if(S.view==='budget') renderBudget();
  });
  document.getElementById('budget-next-month').addEventListener('click', () => {
    S.budgetMonth++; if(S.budgetMonth>12){S.budgetMonth=1;S.budgetYear++;}
    if(S.view==='budget') renderBudget();
  });

  // Tagihan month nav
  document.getElementById('tagihan-prev-month').addEventListener('click', () => {
    S.tagihanMonth--; if(S.tagihanMonth<1){S.tagihanMonth=12;S.tagihanYear--;}
    if(S.view==='tagihan') renderTagihan();
  });
  document.getElementById('tagihan-next-month').addEventListener('click', () => {
    S.tagihanMonth++; if(S.tagihanMonth>12){S.tagihanMonth=1;S.tagihanYear++;}
    if(S.view==='tagihan') renderTagihan();
  });

  // Modals
  initTransaksiModal();
  initTargetModal();
  initAddFundsModal();
  initTagihanModal();
  initBudgetModal();
  initRiwayat();
  initLaporan();

  // Target add button
  document.getElementById('add-target-btn').addEventListener('click', () => {
    document.getElementById('target-name').value = '';
    document.getElementById('target-amount').value = '';
    document.getElementById('target-collected').value = '';
    document.getElementById('target-deadline').value = '';
    openModal('modal-target');
  });

  // Tagihan add button
  document.getElementById('add-tagihan-btn').addEventListener('click', () => {
    document.getElementById('tagihan-name').value = '';
    document.getElementById('tagihan-amount').value = '';
    document.getElementById('tagihan-due-day').value = '10';
    openModal('modal-tagihan');
  });

  // Confirm delete
  document.getElementById('confirm-cancel').addEventListener('click', () => closeModal('modal-confirm'));
  document.getElementById('modal-confirm').addEventListener('click', e => { if(e.target===e.currentTarget) closeModal('modal-confirm'); });
  document.getElementById('confirm-ok').addEventListener('click', () => {
    if (S.deleteType==='transaksi') { DB.deleteTransaksi(S.deleteId); U.toast('Transaksi dihapus'); }
    if (S.deleteType==='target')    { DB.deleteTarget(S.deleteId); U.toast('Target dihapus'); }
    if (S.deleteType==='tagihan')   { DB.deleteTagihan(S.deleteId); U.toast('Tagihan dihapus'); }
    closeModal('modal-confirm');
    renderCurrentView();
  });

  // Escape key closes modals
  document.addEventListener('keydown', e => { if (e.key==='Escape') closeAllModals(); });

  // Sync with Google Sheets if configured
  if (CONFIG.SHEETS_API_URL) sheetsSync().then(() => renderCurrentView());
}

document.addEventListener('DOMContentLoaded', init);
