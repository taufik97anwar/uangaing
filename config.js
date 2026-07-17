// ==========================================
// KONFIGURASI APLIKASI KEUANGAN KELUARGA
// Ubah nilai di bawah sesuai kebutuhan Anda
// ==========================================

const CONFIG = {
  // PIN untuk masuk aplikasi (6 digit)
  PIN: '123456',

  // Nama keluarga (tampil di header & PIN screen)
  FAMILY_NAME: 'Keluarga Sejahtera',

  // Nama anggota keluarga
  MEMBERS: [
    { id: 'suami', name: 'Suami', avatar: '👨' },
    { id: 'istri', name: 'Istri', avatar: '👩' },
    { id: 'anak', name: 'Anak', avatar: '👦' },
  ],

  // =========================================
  // URL Google Apps Script
  // Isi setelah setup — lihat SETUP.md
  // Kosongkan string untuk gunakan localStorage saja
  // =========================================
  SHEETS_API_URL: 'https://script.google.com/macros/s/AKfycbw-xHZ6Wy4_8zl-n1WPnbI_1P6LFI0Og1JQLfKkxN_t82rt1MuFHHai7sMjnhN0jCZEig/exec',

  // Kategori pemasukan
  INCOME_CATEGORIES: [
    { id: 'gaji',         name: 'Gaji',             icon: '💼', color: '#6366F1' },
    { id: 'bonus',        name: 'Bonus',             icon: '🎁', color: '#10B981' },
    { id: 'investasi',    name: 'Investasi',         icon: '📈', color: '#F59E0B' },
    { id: 'sewa',         name: 'Sewa/Kontrak',      icon: '🏠', color: '#3B82F6' },
    { id: 'income_lain',  name: 'Lain-lain',         icon: '💰', color: '#94A3B8' },
  ],

  // Kategori pengeluaran
  EXPENSE_CATEGORIES: [
    { id: 'dapur',          name: 'Belanja & Dapur',   icon: '🛒', color: '#10B981' },
    { id: 'tagihan_rumah',  name: 'Tagihan Rumah',     icon: '💡', color: '#6366F1' },
    { id: 'transportasi',   name: 'Transportasi',      icon: '🚗', color: '#F59E0B' },
    { id: 'makan_luar',     name: 'Makan di Luar',     icon: '🍽️', color: '#EF4444' },
    { id: 'pendidikan',     name: 'Pendidikan Anak',   icon: '🎓', color: '#3B82F6' },
    { id: 'kesehatan',      name: 'Kesehatan',         icon: '🏥', color: '#EC4899' },
    { id: 'hiburan',        name: 'Hiburan & Liburan', icon: '🎭', color: '#8B5CF6' },
    { id: 'pakaian',        name: 'Pakaian',           icon: '👗', color: '#06B6D4' },
    { id: 'tabungan_cat',   name: 'Tabungan',          icon: '🏦', color: '#84CC16' },
    { id: 'expense_lain',   name: 'Lain-lain',         icon: '📦', color: '#94A3B8' },
  ],

  // Preset tagihan cepat
  BILL_PRESETS: [
    { name: 'Listrik PLN',        icon: '⚡' },
    { name: 'PDAM / Air',         icon: '💧' },
    { name: 'Internet / WiFi',    icon: '📶' },
    { name: 'BPJS Kesehatan',     icon: '🏥' },
    { name: 'Cicilan KPR',        icon: '🏠' },
    { name: 'Cicilan Kendaraan',  icon: '🚗' },
    { name: 'Asuransi',           icon: '🛡️' },
    { name: 'Netflix / Streaming',icon: '🎬' },
  ],
};
