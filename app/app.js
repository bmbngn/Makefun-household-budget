// DompetKu — router, navigasi, pencarian, dan semua pengendali.
// Halaman dirender ulang dari Store setiap kali data berubah.

const ROUTES = {
  "/dashboard": { title: "Dasbor", render: renderDashboard },
  "/transaksi": { title: "Transaksi", render: renderTransactions },
  "/anggaran": { title: "Anggaran", render: renderBudget },
  "/kategori": { title: "Kategori", render: renderCategories },
  "/tujuan": { title: "Target & Laporan", render: renderGoals },
};

function currentRoute() {
  const h = location.hash.replace(/^#/, "") || "/dashboard";
  return ROUTES[h] ? h : "/dashboard";
}

function render() {
  const route = currentRoute();
  const view = document.getElementById("view");
  view.innerHTML = ROUTES[route].render();
  // Sinkronkan daftar kategori di formulir transaksi dengan jenis yang dipilih.
  const kindSel = document.getElementById("tx-kind");
  if (kindSel) {
    const kind = kindSel.value;
    const catSel = document.getElementById("tx-cat");
    Array.from(catSel.options).forEach((o) => { o.hidden = o.dataset.kind !== kind; });
  }
  document.querySelectorAll("#main-nav a").forEach((a) => {
    a.classList.toggle("active", a.getAttribute("href") === "#" + route);
    if (a.getAttribute("href") === "#" + route) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  document.getElementById("main-nav").classList.remove("open");
  window.scrollTo(0, 0);
}

function rerender() {
  render();
}

function toast(msg) {
  const el = document.getElementById("summary-msg");
  if (el) el.textContent = msg;
}

// ---- pencarian di header: cari transaksi, kategori, dan halaman ----
function doSearch(q) {
  const box = document.getElementById("search-results");
  q = (q || "").trim().toLowerCase();
  if (q.length < 2) { box.innerHTML = ""; box.hidden = true; return; }
  const hits = [];
  for (const [path, r] of Object.entries(ROUTES)) {
    if (r.title.toLowerCase().includes(q)) hits.push({ label: "Halaman: " + r.title, href: "#" + path });
  }
  for (const c of Store.state.categories) {
    if (c.name.toLowerCase().includes(q)) {
      hits.push({ label: "Kategori: " + c.name, href: "#/transaksi", cat: c.id });
    }
  }
  for (const t of Store.state.transactions) {
    if (t.note.toLowerCase().includes(q)) {
      hits.push({ label: t.note + " — " + fmt(t.amount), href: "#/transaksi", q: t.note });
      if (hits.length >= 7) break;
    }
  }
  if (!hits.length) {
    box.innerHTML = '<div class="search-empty">Tidak ada hasil untuk “' + Charts.esc(q) + '”.</div>';
  } else {
    box.innerHTML = hits.map((h, i) =>
      '<button type="button" class="search-hit" data-hit="' + i + '">' + Charts.esc(h.label) + "</button>").join("");
    box._hits = hits;
  }
  box.hidden = false;
}

function bindSearch() {
  const input = document.getElementById("site-search");
  const box = document.getElementById("search-results");
  input.addEventListener("input", () => doSearch(input.value));
  input.addEventListener("keydown", (e) => { if (e.key === "Escape") { box.hidden = true; input.value = ""; } });
  box.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-hit]");
    if (!btn) return;
    const h = box._hits[parseInt(btn.dataset.hit, 10)];
    if (h.cat) { PageState.txCat = h.cat; PageState.txMonth = "all"; PageState.txQ = ""; }
    if (h.q) { PageState.txQ = h.q; PageState.txMonth = "all"; PageState.txCat = "all"; }
    box.hidden = true;
    input.value = "";
    location.hash = h.href;
    if (location.hash === h.href) render();
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-box")) box.hidden = true;
  });
}

// ---- pengendali global (delegasi klik & submit) ----
function bindGlobal() {
  document.getElementById("menu-toggle").addEventListener("click", () => {
    document.getElementById("main-nav").classList.toggle("open");
  });

  document.getElementById("reset-demo").addEventListener("click", () => {
    if (confirm("Kembalikan semua data ke contoh awal? Perubahan Anda akan hilang.")) {
      Store.reset();
      PageState.editingId = null;
      PageState.txMonth = "2026-11";
      PageState.txCat = "all";
      PageState.txQ = "";
      render();
    }
  });

  document.addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.target;
    if (form.id === "tx-form") {
      const kind = document.getElementById("tx-kind").value;
      const date = document.getElementById("tx-date").value;
      const category = document.getElementById("tx-cat").value;
      const amount = parseInt(document.getElementById("tx-amount").value, 10);
      const note = document.getElementById("tx-note").value.trim();
      if (!date || !amount || amount <= 0 || !note) return;
      if (PageState.editingId) {
        Store.updateTx(PageState.editingId, { kind, date, category, amount, note });
        PageState.editingId = null;
      } else {
        Store.addTx({ date, kind, category, amount, note });
      }
      render();
    } else if (form.id === "cat-form") {
      const name = document.getElementById("cat-name").value.trim();
      const kind = document.getElementById("cat-kind").value;
      const color = document.getElementById("cat-color").value;
      if (!name) return;
      Store.addCategory({ name, kind, color, icon: kind === "income" ? "💼" : "🏷️" });
      render();
    } else if (form.id === "goal-form") {
      const name = document.getElementById("goal-name").value.trim();
      const target = parseInt(document.getElementById("goal-target").value, 10);
      const saved = parseInt(document.getElementById("goal-saved").value, 10) || 0;
      if (!name || !target || target <= 0) return;
      Store.addGoalFull({ name, target, saved: Math.min(saved, target), note: "Target baru" });
      render();
    }
  });

  document.addEventListener("click", (e) => {
    const t = e.target;
    const editBtn = t.closest("[data-edit-tx]");
    if (editBtn) {
      PageState.editingId = editBtn.dataset.editTx;
      render();
      const form = document.getElementById("tx-form");
      if (form) form.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const delBtn = t.closest("[data-del-tx]");
    if (delBtn) {
      const tx = Store.state.transactions.find((x) => x.id === delBtn.dataset.delTx);
      if (tx && confirm("Hapus transaksi “" + tx.note + "” (" + fmt(tx.amount) + ")?")) {
        if (PageState.editingId === tx.id) PageState.editingId = null;
        Store.deleteTx(tx.id);
        render();
      }
      return;
    }
    if (t.id === "tx-cancel") {
      PageState.editingId = null;
      render();
      return;
    }
    const saveLimit = t.closest("[data-save-limit]");
    if (saveLimit) {
      const catId = saveLimit.dataset.saveLimit;
      const input = document.querySelector('[data-limit-cat="' + catId + '"]');
      const val = parseInt(input.value, 10);
      if (!isNaN(val) && val >= 0) {
        Store.setBudget(catId, val);
        render();
      }
      return;
    }
    const addGoalBtn = t.closest("[data-add-goal]");
    if (addGoalBtn) {
      const goalId = addGoalBtn.dataset.addGoal;
      const input = document.querySelector('[data-goal-amount="' + goalId + '"]');
      const val = parseInt(input.value, 10);
      if (!isNaN(val) && val > 0) {
        Store.addGoal(goalId, val);
        render();
      } else {
        input.focus();
      }
      return;
    }
    const renameBtn = t.closest("[data-do-rename]");
    if (renameBtn) {
      const catId = renameBtn.dataset.doRename;
      const input = document.querySelector('[data-rename-cat="' + catId + '"]');
      const name = input.value.trim();
      if (name) {
        Store.renameCategory(catId, name);
        render();
      }
      return;
    }
    const delCatBtn = t.closest("[data-del-cat]");
    if (delCatBtn) {
      const catId = delCatBtn.dataset.delCat;
      const cat = Store.categoryById(catId);
      if (cat && confirm("Hapus kategori “" + cat.name + "”?")) {
        if (!Store.deleteCategory(catId)) {
          alert("Kategori ini masih dipakai transaksi, jadi tidak bisa dihapus.");
        }
        render();
      }
      return;
    }
    if (t.id === "make-summary") {
      document.getElementById("summary-out").value = buildSummary();
      toast("Ringkasan dibuat. Salin atau unduh di bawah.");
      return;
    }
    if (t.id === "copy-summary") {
      const ta = document.getElementById("summary-out");
      if (!ta.value) { toast("Buat ringkasan dulu."); return; }
      const done = () => toast("Ringkasan disalin.");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(done, () => { ta.select(); document.execCommand("copy"); done(); });
      } else {
        ta.select();
        document.execCommand("copy");
        done();
      }
      return;
    }
    if (t.id === "dl-summary") {
      const ta = document.getElementById("summary-out");
      if (!ta.value) { toast("Buat ringkasan dulu."); return; }
      const blob = new Blob([ta.value], { type: "text/plain;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "ringkasan-anggaran-november-2026.txt";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast("File ringkasan diunduh.");
      return;
    }
  });

  // Filter transaksi: baca nilai dari DOM lalu render ulang.
  document.addEventListener("change", (e) => {
    if (e.target.id === "f-month") { PageState.txMonth = e.target.value; render(); }
    if (e.target.id === "f-cat") { PageState.txCat = e.target.value; render(); }
    if (e.target.id === "tx-kind") {
      const kind = e.target.value;
      const sel = document.getElementById("tx-cat");
      Array.from(sel.options).forEach((o) => { o.hidden = o.dataset.kind !== kind; });
      const first = Array.from(sel.options).find((o) => !o.hidden);
      if (first) sel.value = first.value;
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "f-q") {
      PageState.txQ = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const again = document.getElementById("f-q");
      if (again) { again.focus(); again.setSelectionRange(pos, pos); }
    }
  });
}

// ---- mulai ----
Store.load();
bindSearch();
bindGlobal();
window.addEventListener("hashchange", render);
render();
