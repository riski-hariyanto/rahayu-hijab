import { el } from '../../utils/dom.js';
import { rupiah } from '../../utils/format.js';
import { swatchHTML } from '../../utils/stock.js';
import { LOW_STOCK_THRESHOLD } from '../../utils/constants.js';
import { S } from '../../state/store.js';
import { db } from '../../firebase/config.js';

function orderDateKey(o) {
  const d = o.created_at && o.created_at.toDate ? o.created_at.toDate() : new Date(o.created_at);
  return d.toISOString().slice(0, 10);
}

// 30 hari terakhir (termasuk hari ini), diisi 0 dulu supaya hari tanpa transaksi tetap muncul di grafik.
function buildDailySales(orders, days = 30) {
  const buckets = {};
  const order = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    buckets[key] = 0; order.push(key);
  }
  orders.forEach(o => {
    if (o.status !== 'Completed' || !o.created_at) return;
    const key = orderDateKey(o);
    if (key in buckets) buckets[key] += o.total_amount || 0;
  });
  return order.map(date => ({ date, total: buckets[date] }));
}

function salesChartSVG(data) {
  const w = 300, h = 90, pad = 3;
  const max = Math.max(1, ...data.map(d => d.total));
  const barW = (w - pad * 2) / data.length;
  const bars = data.map((d, i) => {
    const bh = d.total > 0 ? Math.max(2, (d.total / max) * (h - pad * 2)) : 1;
    const x = pad + i * barW;
    const y = h - pad - bh;
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(barW * 0.7).toFixed(1)}" height="${bh.toFixed(1)}" rx="1.2" fill="${d.total > 0 ? 'var(--color-text)' : 'var(--color-border)'}"></rect>`;
  }).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="90" preserveAspectRatio="none">${bars}</svg>`;
}

function topProducts(orders, limit = 5) {
  const map = {};
  orders.filter(o => o.status === 'Completed').forEach(o => {
    (o.items || []).forEach(i => { map[i.product_name] = (map[i.product_name] || 0) + i.qty; });
  });
  return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, limit);
}

function topResellers(orders, users, limit = 5) {
  const map = {};
  orders.forEach(o => {
    if (!o.reseller_id) return;
    const komisi = (o.items || []).reduce((s, i) => s + (i.commission_amount || 0) * i.qty, 0);
    if (komisi <= 0) return;
    if (!map[o.reseller_id]) map[o.reseller_id] = { orders: 0, komisi: 0 };
    map[o.reseller_id].orders += 1;
    map[o.reseller_id].komisi += komisi;
  });
  const nameOf = (uid) => { const u = users.find(x => x.id === uid); return (u && u.name) || uid; };
  return Object.entries(map)
    .sort((a, b) => b[1].komisi - a[1].komisi)
    .slice(0, limit)
    .map(([uid, v]) => ({ uid, name: nameOf(uid), ...v }));
}

export function renderOwnerDashboard(content) {
  const totalOmzet = S.orders.filter(o => o.status === 'Completed').reduce((a, o) => a + o.total_amount, 0);
  const pending = S.orders.filter(o => o.status === 'Pending Payment').length;
  const awaitingVerif = S.orders.filter(o => o.status === 'Payment Submitted').length;
  const processing = S.orders.filter(o => o.status === 'Processing').length;
  const resellerCount = S.allUsers.filter(u => u.role === 'reseller').length;
  const lowStock = [];
  S.products.forEach(p => (S.variantsByProduct[p.id] || []).forEach(v => {
    const avail = (v.stock_physical || 0) - (v.stock_reserved || 0);
    if (avail <= LOW_STOCK_THRESHOLD) lowStock.push({ p, v, avail });
  }));

  content.appendChild(el(`
    <div class="section-title"><h2>Dashboard Owner</h2></div>
    <div class="kpi-grid">
      <div class="kpi"><div class="n">${rupiah(totalOmzet)}</div><div class="l">Omzet (Completed)</div></div>
      <div class="kpi"><div class="n">${S.orders.length}</div><div class="l">Total Pesanan</div></div>
      <div class="kpi"><div class="n">${resellerCount}</div><div class="l">Reseller Aktif</div></div>
      <div class="kpi"><div class="n">${pending}</div><div class="l">Menunggu Bayar</div></div>
      <div class="kpi"><div class="n">${awaitingVerif}</div><div class="l">Menunggu Verifikasi</div></div>
      <div class="kpi"><div class="n">${processing}</div><div class="l">Perlu Diproses Gudang</div></div>
    </div>
  `));

  const dailySales = buildDailySales(S.orders);
  const total30 = dailySales.reduce((a, d) => a + d.total, 0);
  content.appendChild(el(`<div class="section-title"><h2>📈 Penjualan 30 Hari Terakhir</h2></div>`));
  content.appendChild(el(`<div class="card">
    <div class="muted" style="margin-bottom:6px">Total omzet 30 hari: <b style="color:var(--color-text)">${rupiah(total30)}</b></div>
    ${salesChartSVG(dailySales)}
  </div>`));

  const products = topProducts(S.orders);
  content.appendChild(el(`<div class="section-title"><h2>🏆 Produk Terlaris</h2></div>`));
  const prodCard = el(`<div class="card"></div>`);
  if (products.length === 0) {
    prodCard.appendChild(el(`<div class="muted">Belum ada penjualan selesai.</div>`));
  } else {
    products.forEach(([name, qty], i) => {
      prodCard.appendChild(el(`<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;${i > 0 ? 'border-top:1px solid var(--color-border)' : ''}">
        <div style="font-size:13px"><b>${i + 1}.</b> ${name}</div>
        <div class="muted">${qty} terjual</div>
      </div>`));
    });
  }
  content.appendChild(prodCard);

  const resellers = topResellers(S.orders, S.allUsers);
  content.appendChild(el(`<div class="section-title"><h2>⭐ Reseller Teraktif</h2></div>`));
  const resCard = el(`<div class="card"></div>`);
  if (resellers.length === 0) {
    resCard.appendChild(el(`<div class="muted">Belum ada pesanan dari referral reseller.</div>`));
  } else {
    resellers.forEach((r, i) => {
      resCard.appendChild(el(`<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;${i > 0 ? 'border-top:1px solid var(--color-border)' : ''}">
        <div style="font-size:13px"><b>${i + 1}.</b> ${r.name}<div class="muted">${r.orders} pesanan referral</div></div>
        <div style="font-weight:700;color:var(--color-success)">${rupiah(r.komisi)}</div>
      </div>`));
    });
  }
  content.appendChild(resCard);

  const wdBox = el(`<div class="kpi-grid" style="margin-top:8px"><div class="kpi"><div class="n">…</div><div class="l">Withdrawal Menunggu</div></div></div>`);
  content.appendChild(wdBox);
  db.collectionGroup('wallet_tx').where('type', '==', 'withdraw').where('status', '==', 'pending').get()
    .then(snap => { wdBox.querySelector('.n').textContent = snap.size; })
    .catch(() => { wdBox.querySelector('.n').textContent = '-'; });

  const lowBox = el(`<div class="section-title"><h2>⚠️ Peringatan Stok Menipis</h2></div>`);
  content.appendChild(lowBox);
  if (lowStock.length === 0) {
    content.appendChild(el(`<div class="card muted">Semua varian stok aman (di atas ${LOW_STOCK_THRESHOLD} pcs).</div>`));
  } else {
    lowStock.slice(0, 12).forEach(({ p, v, avail }) => {
      content.appendChild(el(`<div class="card" style="display:flex;justify-content:space-between;align-items:center">
        <div><b style="font-size:13.5px">${p.name}</b><div class="muted">${v.color || ''} · SKU ${v.sku}</div></div>
        ${swatchHTML(avail)}
      </div>`));
    });
  }
}
