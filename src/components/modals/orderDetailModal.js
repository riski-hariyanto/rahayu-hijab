import { openModal } from '../../utils/dom.js';
import { rupiah, fmtDate, statusLabel } from '../../utils/format.js';

// REDESIGN §J — Order Detail dengan timeline.
// PENTING (kejujuran data): Firestore hanya menyimpan SATU `updated_at` yang
// ditimpa setiap transisi status (lihat services/orders.js transitionOrder) —
// tidak ada timestamp per-tahap (kapan tepatnya "Diverifikasi" terjadi, dsb).
// Supaya timeline ini tidak mengarang waktu yang sebenarnya tidak tercatat,
// setiap langkah HANYA ditandai done/current/pending berdasarkan status order
// saat ini. Satu-satunya timestamp asli yang ditampilkan adalah "Pesanan
// Dibuat" (created_at) dan "Terakhir diperbarui" (updated_at).
const FLOW = ['Pending Payment', 'Payment Submitted', 'Processing', 'Shipped', 'Completed'];
const FLOW_LABELS = {
  'Pending Payment': 'Pesanan Dibuat',
  'Payment Submitted': 'Pembayaran Diterima',
  Processing: 'Diverifikasi & Diproses',
  Shipped: 'Dikirim',
  Completed: 'Selesai',
};

function buildTimeline(order) {
  if (order.status === 'Cancelled') {
    return [
      { label: 'Pesanan Dibuat', state: 'done', time: fmtDate(order.created_at) },
      { label: 'Dibatalkan', state: 'cancelled', time: order.cancel_reason || 'Pesanan dibatalkan' },
    ];
  }
  const currentIdx = FLOW.indexOf(order.status);
  return FLOW.map((status, i) => ({
    label: FLOW_LABELS[status],
    state: i < currentIdx ? 'done' : i === currentIdx ? 'current' : 'pending',
    time: i === 0 ? fmtDate(order.created_at) : (i === currentIdx ? fmtDate(order.updated_at) : ''),
  }));
}

export function openOrderDetailModal(order) {
  const timeline = buildTimeline(order);
  const modal = openModal(`
    <h3>${order.order_number}</h3>
    <div class="muted" style="margin-bottom:14px">${fmtDate(order.created_at)}</div>

    <div class="order-timeline" style="margin-bottom:18px">
      ${timeline.map((step, i) => `
        <div class="order-timeline-step ${step.state}">
          <div class="dot-col">
            <div class="dot"></div>
            ${i < timeline.length - 1 ? '<div class="line"></div>' : ''}
          </div>
          <div>
            <div class="step-label">${step.label}</div>
            ${step.time ? `<div class="step-time">${step.time}</div>` : ''}
          </div>
        </div>
      `).join('')}
    </div>

    ${order.tracking_number ? `<div class="field"><label>Nomor Resi</label><div style="font-weight:700">${order.tracking_number}</div></div>` : ''}

    <div class="field">
      <label>Produk</label>
      ${(order.items || []).map(i => `
        <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--color-border-soft)">
          ${i.photo_url ? `<img src="${i.photo_url}" alt="${i.product_name}" style="width:40px;height:40px;border-radius:10px;object-fit:cover">` : `<div class="ph" style="width:40px;height:40px;border-radius:10px;background:var(--color-gold-soft);display:flex;align-items:center;justify-content:center">🧕</div>`}
          <div style="flex:1;min-width:0">
            <div style="font-size:12.5px;font-weight:650">${i.product_name}</div>
            <div class="muted" style="font-size:11px">${i.variant_label} · ${i.qty}× ${rupiah(i.unit_price)}</div>
          </div>
        </div>
      `).join('')}
    </div>

    <div class="cart-summary-row total" style="margin-top:10px"><span>Total</span><span>${rupiah(order.total_amount)}</span></div>

    <div class="field" style="margin-top:12px">
      <label>Alamat Pengiriman</label>
      <div style="font-size:12.5px">${order.shipping_name} · ${order.shipping_phone}</div>
      <div class="muted" style="font-size:12px">${order.shipping_address}</div>
    </div>
  `);
  return modal;
}