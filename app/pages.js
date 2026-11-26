// DompetKu — tampilan tiap halaman (dirender ke #view).
// Semua angka dihitung dari Store, jadi semua halaman selalu sepakat.

const MONTHS_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function fmt(n) {
  const neg = n < 0;
  const abs = Math.abs(Math.round(n));
  return (neg ? "-Rp " : "Rp ") + abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function fmtDate(d) {
  const parts = d.split("-");
  return parseInt(parts[2], 10) + " " + MONTHS_SHORT[parseInt(parts[1], 10) - 1] + " " + parts[0];
}

function monthLabel(key) {
  const parts = key.split("-");
  return MONTHS_ID[parseInt(parts[1], 10) - 1] + " " + parts[0];
}

function pct(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

// Filter transaksi yang sedang aktif (dipertahankan saat halaman dirender ulang).
const PageState = { txMonth: "2026-11", txCat: "all", txQ: "", editingId: null };

function budgetBadge(spent, limit) {
  const p = limit > 0 ? spent / limit : 0;
  if (p > 1) return '<span class="badge danger">Lewat batas</span>';
  if (p >= 0.9) return '<span class="badge warn">Hampir habis</span>';
  if (p === 1) return '<span class="badge ok">Pas anggaran</span>';
  return '<span class="badge ok">Aman</span>';
}

function budgetBar(spent, limit, color) {
  const p = limit > 0 ? Math.min(spent / limit, 1) * 100 : 0;
  const over = limit > 0 && spent > limit;
  return '<div class="bar"><div class="bar-fill' + (over ? " over" : "") + '" style="width:' + p.toFixed(1) + "%;background:" + color + '"></div></div>';
}

function catChip(cat) {
  return '<span class="chip"><span class="dot" style="background:' + cat.color + '"></span>' + Charts.esc(cat.name) + "</span>";
}

function txRow(t) {
  const cat = Store.categoryById(t.category);
  const sign = t.kind === "income" ? "+" : "−";
  const cls = t.kind === "income" ? "amt in" : "amt out";
  return "<tr>" +
    "<td>" + fmtDate(t.date) + "</td>" +
    "<td>" + (cat ? catChip(cat) : "?") + "</td>" +
    "<td>" + Charts.esc(t.note) + "</td>" +
    '<td class="' + cls + '">' + sign + " " + fmt(t.amount) + "</td>" +
    '<td class="row-actions"><button class="btn small" data-edit-tx="' + t.id + '">Ubah</button> ' +
    '<button class="btn small danger" data-del-tx="' + t.id + '">Hapus</button></td>' +
    "</tr>";
}

function renderDashboard() {
  const s = Store.state;
  const m = s.month;
  const income = Store.incomeTotal(m);
  const expense = Store.expenseTotal(m);
  const left = income - expense;
  const spent = Store.spentByCategory(m);
  const saved = spent.tabungan || 0;
  const saveRate = pct(saved, income);

  const cats = s.categories.filter((c) => c.kind === "expense");
  const donutItems = cats
    .map((c) => ({ label: c.name, value: spent[c.id] || 0, color: c.color }))
    .filter((i) => i.value > 0)
    .sort((a, b) => b.value - a.value);
  const top = donutItems.slice(0, 6);
  const rest = donutItems.slice(6).reduce((sum, i) => sum + i.value, 0);
  if (rest > 0) top.push({ label: "Lainnya", value: rest, color: "#9b938a" });

  const legend = top.map((i) =>
    '<li><span class="dot" style="background:' + i.color + '"></span>' + Charts.esc(i.label) +
    ' <b>' + fmt(i.value) + "</b> (" + pct(i.value, expense) + "%)</li>").join("");

  const budgetRows = cats.map((c) => {
    const sp = spent[c.id] || 0;
    const lim = s.budgets[c.id] || 0;
    return { c, sp, lim, p: lim > 0 ? sp / lim : 0 };
  }).sort((a, b) => b.p - a.p).slice(0, 4).map((r) =>
    '<div class="budget-line"><div class="budget-head"><span>' + Charts.esc(r.c.name) + "</span><span>" +
    fmt(r.sp) + " / " + fmt(r.lim) + " " + budgetBadge(r.sp, r.lim) + "</span></div>" +
    budgetBar(r.sp, r.lim, r.c.color) + "</div>").join("");

  const recent = s.transactions.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)
    .map(txRow).join("");

  const goalMini = s.goals.map((g) =>
    '<div class="goal-mini"><span>' + Charts.esc(g.name) + "</span><b>" + pct(g.saved, g.target) + "%</b>" +
    budgetBar(g.saved, g.target, "#0f766e") + "</div>").join("");

  return '<section class="page-head"><h1>Dasbor ' + s.monthLabel + '</h1>' +
    '<p class="lede">' + Charts.esc(s.household.name) + " · " + Charts.esc(s.household.city) + " · " +
    s.household.members + " anggota keluarga · Data contoh</p></section>" +
    '<div class="kpis">' +
    '<div class="kpi"><span>Pemasukan</span><b class="in">' + fmt(income) + '</b><small>2 sumber: gaji &amp; usaha</small></div>' +
    '<div class="kpi"><span>Pengeluaran</span><b class="out">' + fmt(expense) + '</b><small>' + s.transactions.filter((t) => t.kind === "expense").length + " transaksi bulan ini</small></div>" +
    '<div class="kpi"><span>Sisa bulan ini</span><b>' + fmt(left) + '</b><small>' + pct(left, income) + "% dari pemasukan</small></div>" +
    '<div class="kpi"><span>Ditabung</span><b>' + fmt(saved) + '</b><small>Rasio tabungan ' + saveRate + "%</small></div>" +
    "</div>" +
    '<div class="grid-2">' +
    '<div class="card"><h2>Pengeluaran per kategori</h2><div class="donut-wrap">' + Charts.donut(top, 180) +
    '<ul class="legend">' + legend + "</ul></div></div>" +
    '<div class="card"><h2>Anggaran paling ketat</h2>' + budgetRows +
    '<p class="card-link"><a href="#/anggaran">Lihat semua anggaran →</a></p></div>' +
    "</div>" +
    '<div class="grid-2">' +
    '<div class="card"><h2>Transaksi terakhir</h2><div class="table-wrap"><table class="tx"><tbody>' + recent + '</tbody></table></div>' +
    '<p class="card-link"><a href="#/transaksi">Semua transaksi →</a></p></div>' +
    '<div class="card"><h2>Target tabungan</h2>' + goalMini +
    '<p class="card-link"><a href="#/tujuan">Target &amp; laporan →</a></p></div>' +
    "</div>";
}

function filteredTx() {
  const s = Store.state;
  let list = s.transactions.slice();
  if (PageState.txMonth !== "all") list = list.filter((t) => t.date.slice(0, 7) === PageState.txMonth);
  if (PageState.txCat !== "all") list = list.filter((t) => t.category === PageState.txCat);
  if (PageState.txQ) {
    const q = PageState.txQ.toLowerCase();
    list = list.filter((t) => {
      const cat = Store.categoryById(t.category);
      return t.note.toLowerCase().includes(q) || (cat && cat.name.toLowerCase().includes(q));
    });
  }
  return list.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

function renderTransactions() {
  const s = Store.state;
  const months = Store.monthsPresent();
  const monthOpts = '<option value="all">Semua bulan</option>' + months.map((k) =>
    '<option value="' + k + '"' + (PageState.txMonth === k ? " selected" : "") + ">" + monthLabel(k) + "</option>").join("");
  const catOpts = '<option value="all">Semua kategori</option>' + s.categories.map((c) =>
    '<option value="' + c.id + '"' + (PageState.txCat === c.id ? " selected" : "") + ">" + Charts.esc(c.name) + "</option>").join("");
  const editing = PageState.editingId ? s.transactions.find((t) => t.id === PageState.editingId) : null;

  const list = filteredTx();
  const inc = list.filter((t) => t.kind === "income").reduce((a, t) => a + t.amount, 0);
  const exp = list.filter((t) => t.kind === "expense").reduce((a, t) => a + t.amount, 0);

  const formCats = s.categories.map((c) =>
    '<option value="' + c.id + '" data-kind="' + c.kind + '"' + (editing && editing.category === c.id ? " selected" : "") + ">" + Charts.esc(c.name) + "</option>").join("");

  return '<section class="page-head"><h1>Transaksi</h1>' +
    '<p class="lede">Catat pemasukan dan pengeluaran. Semua perubahan tersimpan otomatis di peramban ini.</p></section>' +
    '<div class="card"><h2>' + (editing ? "Ubah transaksi" : "Tambah transaksi") + "</h2>" +
    '<form id="tx-form" class="form-grid">' +
    '<label>Jenis<select id="tx-kind"><option value="expense"' + (!editing || editing.kind === "expense" ? " selected" : "") + '>Pengeluaran</option>' +
    '<option value="income"' + (editing && editing.kind === "income" ? " selected" : "") + '>Pemasukan</option></select></label>' +
    '<label>Tanggal<input id="tx-date" type="date" value="' + (editing ? editing.date : "2026-11-26") + '" required></label>' +
    '<label>Kategori<select id="tx-cat">' + formCats + "</select></label>" +
    '<label>Jumlah (Rp)<input id="tx-amount" type="number" min="0" step="500" value="' + (editing ? editing.amount : "") + '" placeholder="cth 150000" required></label>' +
    '<label class="wide">Keterangan<input id="tx-note" type="text" maxlength="80" value="' + (editing ? Charts.esc(editing.note) : "") + '" placeholder="cth Beli sayur di pasar" required></label>' +
    '<div class="form-actions"><button class="btn primary" type="submit">' + (editing ? "Simpan perubahan" : "Tambah") + "</button>" +
    (editing ? ' <button class="btn" type="button" id="tx-cancel">Batal</button>' : "") + "</div>" +
    "</form></div>" +
    '<div class="card"><div class="filters">' +
    '<label>Bulan <select id="f-month">' + monthOpts + "</select></label>" +
    '<label>Kategori <select id="f-cat">' + catOpts + "</select></label>" +
    '<label>Cari <input id="f-q" type="search" placeholder="cari keterangan…" value="' + Charts.esc(PageState.txQ) + '"></label>' +
    "</div>" +
    '<p class="totals">Menampilkan <b>' + list.length + '</b> transaksi · Pemasukan <b class="in">' + fmt(inc) +
    "</b> · Pengeluaran <b class='out'>" + fmt(exp) + "</b> · Sisa <b>" + fmt(inc - exp) + "</b></p>" +
    (list.length ? '<div class="table-wrap"><table class="tx"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th>Jumlah</th><th></th></tr></thead><tbody>' +
      list.map(txRow).join("") + "</tbody></table></div>" :
      '<p class="empty">Tidak ada transaksi yang cocok dengan filter ini.</p>') +
    "</div>";
}

function renderBudget() {
  const s = Store.state;
  const m = s.month;
  const spent = Store.spentByCategory(m);
  const income = Store.incomeTotal(m);
  const totalLimit = Store.budgetTotal();
  const totalSpent = Store.expenseTotal(m);
  const over = s.categories.filter((c) => c.kind === "expense" && (spent[c.id] || 0) > (s.budgets[c.id] || 0));

  const rows = s.categories.filter((c) => c.kind === "expense").map((c) => {
    const sp = spent[c.id] || 0;
    const lim = s.budgets[c.id] || 0;
    return '<div class="budget-row"><div class="budget-info">' + catChip(c) +
      '<div class="budget-nums"><b>' + fmt(sp) + "</b> dari " + fmt(lim) + " " + budgetBadge(sp, lim) + "</div>" +
      budgetBar(sp, lim, c.color) + "</div>" +
      '<label class="limit-edit">Batas (Rp)<input type="number" min="0" step="50000" value="' + lim + '" data-limit-cat="' + c.id + '">' +
      '<button class="btn small" data-save-limit="' + c.id + '">Simpan</button></label></div>';
  }).join("");

  return '<section class="page-head"><h1>Perencana Anggaran</h1>' +
    '<p class="lede">Tetapkan batas bulanan tiap kategori untuk ' + s.monthLabel + ". Total batas " + fmt(totalLimit) +
    " dari pemasukan " + fmt(income) + " — anggaran seimbang.</p></section>" +
    (over.length ? '<p class="alert">⚠️ ' + over.map((c) => Charts.esc(c.name)).join(", ") + " sudah lewat batas bulan ini. Cek lagi pengeluarannya.</p>" : "") +
    '<div class="kpis"><div class="kpi"><span>Total batas</span><b>' + fmt(totalLimit) + '</b><small>8 kategori</small></div>' +
    '<div class="kpi"><span>Total terpakai</span><b class="out">' + fmt(totalSpent) + '</b><small>' + pct(totalSpent, totalLimit) + "% dari batas</small></div>" +
    '<div class="kpi"><span>Sisa anggaran</span><b>' + fmt(totalLimit - totalSpent) + '</b><small>di semua kategori</small></div></div>' +
    '<div class="card">' + rows + "</div>";
}

function renderCategories() {
  const s = Store.state;
  const spent = Store.spentByCategory("all");
  const incomeByCat = {};
  for (const t of s.transactions) {
    if (t.kind === "income") incomeByCat[t.category] = (incomeByCat[t.category] || 0) + t.amount;
  }
  const cards = s.categories.map((c) => {
    const n = s.transactions.filter((t) => t.category === c.id).length;
    const total = c.kind === "income" ? (incomeByCat[c.id] || 0) : (spent[c.id] || 0);
    return '<div class="cat-card"><div class="cat-top"><span class="cat-icon" style="background:' + c.color + '">' + c.icon + "</span>" +
      '<div><b>' + Charts.esc(c.name) + "</b><small>" + (c.kind === "income" ? "Pemasukan" : "Pengeluaran") + " · " + n + " transaksi</small></div></div>" +
      '<p class="cat-total">' + fmt(total) + "</p>" +
      '<div class="cat-actions"><input type="text" value="' + Charts.esc(c.name) + '" data-rename-cat="' + c.id + '" maxlength="40" aria-label="Nama kategori">' +
      '<button class="btn small" data-do-rename="' + c.id + '">Ganti nama</button> ' +
      '<button class="btn small danger" data-del-cat="' + c.id + '">Hapus</button></div></div>';
  }).join("");

  return '<section class="page-head"><h1>Kategori</h1>' +
    '<p class="lede">Kelola kategori pemasukan dan pengeluaran. Kategori yang masih dipakai transaksi tidak bisa dihapus.</p></section>' +
    '<div class="cat-grid">' + cards + "</div>" +
    '<div class="card"><h2>Tambah kategori baru</h2><form id="cat-form" class="form-grid">' +
    '<label>Nama<input id="cat-name" type="text" maxlength="40" placeholder="cth Langganan" required></label>' +
    '<label>Jenis<select id="cat-kind"><option value="expense">Pengeluaran</option><option value="income">Pemasukan</option></select></label>' +
    '<label>Warna<input id="cat-color" type="color" value="#2f6fb2"></label>' +
    '<div class="form-actions"><button class="btn primary" type="submit">Tambah kategori</button></div>' +
    "</form></div>";
}

function buildSummary() {
  const s = Store.state;
  const m = s.month;
  const income = Store.incomeTotal(m);
  const expense = Store.expenseTotal(m);
  const spent = Store.spentByCategory(m);
  const lines = [];
  lines.push("RINGKASAN ANGGARAN — " + s.household.name.toUpperCase() + " (" + s.monthLabel + ")");
  lines.push("Pemasukan: " + fmt(income));
  lines.push("Pengeluaran: " + fmt(expense));
  lines.push("Sisa: " + fmt(income - expense));
  lines.push("");
  lines.push("Per kategori (terpakai / batas):");
  for (const c of s.categories.filter((x) => x.kind === "expense")) {
    lines.push("- " + c.name + ": " + fmt(spent[c.id] || 0) + " / " + fmt(s.budgets[c.id] || 0));
  }
  lines.push("");
  lines.push("Target tabungan:");
  for (const g of s.goals) {
    lines.push("- " + g.name + ": " + fmt(g.saved) + " dari " + fmt(g.target) + " (" + pct(g.saved, g.target) + "%)");
  }
  lines.push("");
  lines.push("Dibuat dengan DompetKu — data contoh, tersimpan di peramban Anda.");
  return lines.join("\n");
}

function renderGoals() {
  const s = Store.state;
  const series = Store.trendSeries();
  const bars = series.map((p) => ({ label: p.month.replace(" 2026", ""), a: p.income, b: p.expense }));
  const sisa = series.map((p) => ({ label: p.month.replace(" 2026", ""), value: p.income - p.expense }));

  const goalCards = s.goals.map((g) =>
    '<div class="goal-card"><div class="goal-head"><b>' + Charts.esc(g.name) + "</b><span>" + pct(g.saved, g.target) + "%</span></div>" +
    '<p class="goal-note">' + Charts.esc(g.note) + "</p>" +
    '<p><b>' + fmt(g.saved) + "</b> dari " + fmt(g.target) + " · kurang " + fmt(g.target - g.saved) + "</p>" +
    budgetBar(g.saved, g.target, "#0f766e") +
    '<div class="goal-add"><input type="number" min="0" step="50000" placeholder="Tambah tabungan (Rp)" data-goal-amount="' + g.id + '">' +
    '<button class="btn small primary" data-add-goal="' + g.id + '">Tambah</button></div></div>').join("");

  return '<section class="page-head"><h1>Target &amp; Laporan</h1>' +
    '<p class="lede">Pantau target tabungan dan tren keuangan keluarga enam bulan terakhir.</p></section>' +
    '<div class="card"><h2>Target tabungan</h2><div class="goal-grid">' + goalCards + "</div>" +
    '<form id="goal-form" class="form-grid"><label>Target baru<input id="goal-name" type="text" maxlength="60" placeholder="cth Dana pendidikan" required></label>' +
    '<label>Jumlah target (Rp)<input id="goal-target" type="number" min="0" step="100000" placeholder="cth 10000000" required></label>' +
    '<label>Sudah terkumpul (Rp)<input id="goal-saved" type="number" min="0" step="100000" value="0"></label>' +
    '<div class="form-actions"><button class="btn primary" type="submit">Tambah target</button></div></form></div>' +
    '<div class="card"><h2>Tren 6 bulan: pemasukan vs pengeluaran</h2>' + Charts.groupedBars(bars) +
    '<p class="legend-line"><span class="swatch" style="background:#1b7f5a"></span> Pemasukan &nbsp; <span class="swatch" style="background:#c0392b"></span> Pengeluaran</p></div>' +
    '<div class="card"><h2>Sisa tiap bulan</h2>' + Charts.lineChart(sisa) + "</div>" +
    '<div class="card"><h2>Bagikan ringkasan</h2>' +
    '<p>Buat ringkasan teks bulan ini untuk dibagikan ke pasangan atau keluarga.</p>' +
    '<div class="form-actions"><button class="btn primary" id="make-summary">Buat ringkasan</button> ' +
    '<button class="btn" id="copy-summary">Salin</button> ' +
    '<button class="btn" id="dl-summary">Unduh .txt</button></div>' +
    '<textarea id="summary-out" rows="12" readonly placeholder="Ringkasan akan muncul di sini…"></textarea>' +
    '<p id="summary-msg" class="msg" aria-live="polite"></p></div>';
}
