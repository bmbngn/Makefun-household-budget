// DompetKu — grafik SVG yang digambar sendiri, tanpa pustaka.
// Semua fungsi mengembalikan string SVG yang bisa disisipkan ke halaman.

const Charts = (function () {
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // Donat pengeluaran per kategori. items: [{label, value, color}]
  function donut(items, size) {
    size = size || 180;
    const total = items.reduce((s, i) => s + i.value, 0) || 1;
    const cx = size / 2, cy = size / 2, r = size / 2 - 14;
    const C = 2 * Math.PI * r;
    let offset = 0;
    let arcs = "";
    for (const it of items) {
      const frac = it.value / total;
      if (frac <= 0) continue;
      const len = Math.max(frac * C - 2, 1);
      arcs += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' +
        it.color + '" stroke-width="26" stroke-dasharray="' + len.toFixed(1) + " " +
        (C - len).toFixed(1) + '" stroke-dashoffset="' + (-offset).toFixed(1) + '"/>';
      offset += frac * C;
    }
    const hole = '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r - 16) + '" fill="var(--card)"/>';
    return '<svg viewBox="0 0 ' + size + " " + size + '" width="' + size + '" height="' + size +
      '" role="img" aria-label="Diagram donat pengeluaran per kategori">' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#e8e4dc" stroke-width="26"/>' +
      arcs + hole + "</svg>";
  }

  // Batang vertikal berkelompok: series = [{label, a, b}] (a = pemasukan, b = pengeluaran)
  function groupedBars(series, width, height) {
    width = width || 560;
    height = height || 220;
    const max = Math.max.apply(null, series.map((s) => Math.max(s.a, s.b)).concat([1]));
    const padL = 8, padB = 26, padT = 8;
    const plotH = height - padB - padT;
    const groupW = (width - padL * 2) / series.length;
    const barW = Math.min(26, groupW / 3);
    let out = '<svg viewBox="0 0 ' + width + " " + height + '" width="100%" role="img" aria-label="Grafik batang pemasukan dan pengeluaran per bulan">';
    series.forEach(function (s, i) {
      const x0 = padL + i * groupW + (groupW - barW * 2 - 6) / 2;
      const ha = (s.a / max) * plotH;
      const hb = (s.b / max) * plotH;
      out += '<rect x="' + x0.toFixed(1) + '" y="' + (padT + plotH - ha).toFixed(1) + '" width="' + barW +
        '" height="' + ha.toFixed(1) + '" rx="3" fill="#1b7f5a"><title>Pemasukan ' + esc(s.label) + ": " + fmt(s.a) + "</title></rect>";
      out += '<rect x="' + (x0 + barW + 6).toFixed(1) + '" y="' + (padT + plotH - hb).toFixed(1) + '" width="' + barW +
        '" height="' + hb.toFixed(1) + '" rx="3" fill="#c0392b"><title>Pengeluaran ' + esc(s.label) + ": " + fmt(s.b) + "</title></rect>";
      out += '<text x="' + (padL + i * groupW + groupW / 2).toFixed(1) + '" y="' + (height - 8) +
        '" text-anchor="middle" font-size="11" fill="#6b6560">' + esc(s.label) + "</text>";
    });
    out += '<line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (width - padL) + '" y2="' + (padT + plotH) + '" stroke="#d8d2c8"/>';
    return out + "</svg>";
  }

  // Garis sederhana untuk sisa bulanan (pemasukan − pengeluaran) per bulan.
  function lineChart(points, width, height) {
    width = width || 560;
    height = height || 140;
    const padL = 8, padB = 24, padT = 12;
    const plotH = height - padB - padT;
    const plotW = width - padL * 2;
    const vals = points.map((p) => p.value);
    const min = Math.min.apply(null, vals.concat([0]));
    const max = Math.max.apply(null, vals.concat([1]));
    const span = max - min || 1;
    const x = (i) => padL + (i / Math.max(points.length - 1, 1)) * plotW;
    const y = (v) => padT + (1 - (v - min) / span) * plotH;
    let d = "";
    points.forEach(function (p, i) {
      d += (i === 0 ? "M" : "L") + x(i).toFixed(1) + " " + y(p.value).toFixed(1) + " ";
    });
    let dots = "";
    points.forEach(function (p, i) {
      dots += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.value).toFixed(1) + '" r="4" fill="#0f766e"><title>' +
        esc(p.label) + ": " + fmt(p.value) + "</title></circle>";
      dots += '<text x="' + x(i).toFixed(1) + '" y="' + (height - 6) + '" text-anchor="middle" font-size="11" fill="#6b6560">' + esc(p.label) + "</text>";
    });
    return '<svg viewBox="0 0 ' + width + " " + height + '" width="100%" role="img" aria-label="Grafik garis sisa bulanan">' +
      '<path d="' + d + '" fill="none" stroke="#0f766e" stroke-width="2.5" stroke-linejoin="round"/>' + dots + "</svg>";
  }

  return { donut, groupedBars, lineChart, esc };
})();
