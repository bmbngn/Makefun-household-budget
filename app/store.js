// DompetKu — penyimpanan dan hitungan.
// Semua data tinggal di localStorage peramban ini saja; tidak ada yang
// dikirim ke server mana pun. Semua total dihitung dari daftar transaksi,
// jadi angka di semua halaman selalu cocok satu sama lain.

const Store = (function () {
  const KEY = "dompetku-v1";

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function seed() {
    const s = clone(DEMO);
    s.nextTx = 100; // penomoran transaksi baru: t100, t101, ...
    return s;
  }

  let state = null;

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.transactions) && parsed.budgets) {
          state = parsed;
          return state;
        }
      }
    } catch (e) { /* data rusak: mulai dari contoh lagi */ }
    state = seed();
    save();
    return state;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) { /* penyimpanan penuh / diblokir: tetap jalan di memori */ }
  }

  function reset() {
    state = seed();
    save();
  }

  function categoryById(id) {
    return state.categories.find((c) => c.id === id) || null;
  }

  function monthOf(dateStr) {
    return dateStr.slice(0, 7); // "2026-11"
  }

  function txInMonth(tx, monthKey) {
    return monthKey === "all" || monthOf(tx.date) === monthKey;
  }

  function monthsPresent() {
    const keys = new Set(state.transactions.map((t) => monthOf(t.date)));
    return Array.from(keys).sort().reverse();
  }

  function sumTx(list) {
    return list.reduce((s, t) => s + t.amount, 0);
  }

  function incomeTotal(monthKey) {
    return sumTx(state.transactions.filter((t) => t.kind === "income" && txInMonth(t, monthKey)));
  }

  function expenseTotal(monthKey) {
    return sumTx(state.transactions.filter((t) => t.kind === "expense" && txInMonth(t, monthKey)));
  }

  function spentByCategory(monthKey) {
    const out = {};
    for (const t of state.transactions) {
      if (t.kind !== "expense" || !txInMonth(t, monthKey)) continue;
      out[t.category] = (out[t.category] || 0) + t.amount;
    }
    return out;
  }

  function budgetTotal() {
    return Object.values(state.budgets).reduce((s, v) => s + v, 0);
  }

  function addTx(tx) {
    tx.id = "t" + state.nextTx++;
    state.transactions.push(tx);
    save();
    return tx.id;
  }

  function updateTx(id, patch) {
    const t = state.transactions.find((x) => x.id === id);
    if (!t) return false;
    Object.assign(t, patch);
    save();
    return true;
  }

  function deleteTx(id) {
    const i = state.transactions.findIndex((x) => x.id === id);
    if (i < 0) return false;
    state.transactions.splice(i, 1);
    save();
    return true;
  }

  function setBudget(catId, amount) {
    state.budgets[catId] = Math.max(0, Math.round(amount) || 0);
    save();
  }

  function addGoal(id, amount) {
    const g = state.goals.find((x) => x.id === id);
    if (!g) return false;
    g.saved = Math.min(g.target, Math.max(0, g.saved + amount));
    save();
    return true;
  }

  function addGoalFull(goal) {
    goal.id = "g" + Date.now().toString(36);
    state.goals.push(goal);
    save();
    return goal.id;
  }

  function addCategory(cat) {
    cat.id = "c" + Date.now().toString(36);
    state.categories.push(cat);
    if (cat.kind === "expense") state.budgets[cat.id] = 0;
    save();
    return cat.id;
  }

  function renameCategory(id, name) {
    const c = categoryById(id);
    if (!c) return false;
    c.name = name;
    save();
    return true;
  }

  function deleteCategory(id) {
    const used = state.transactions.some((t) => t.category === id);
    if (used) return false;
    const i = state.categories.findIndex((c) => c.id === id);
    if (i < 0) return false;
    state.categories.splice(i, 1);
    delete state.budgets[id];
    save();
    return true;
  }

  function trendSeries() {
    // Bulan lampau dari data tersimpan; bulan berjalan dihitung langsung
    // dari transaksi supaya cocok dengan dasbor.
    const cur = {
      month: state.monthLabel,
      key: state.month,
      income: incomeTotal(state.month),
      expense: expenseTotal(state.month),
    };
    return state.trend.concat([cur]);
  }

  return {
    load, save, reset, categoryById, monthsPresent,
    incomeTotal, expenseTotal, spentByCategory, budgetTotal,
    addTx, updateTx, deleteTx, setBudget,
    addGoal, addGoalFull, addCategory, renameCategory, deleteCategory,
    trendSeries,
    get state() { return state; },
  };
})();
