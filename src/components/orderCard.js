import { $, el, toast } from '../utils/dom.js';
import { rupiah, fmtDate, statusLabel, statusClass } from '../utils/format.js';
import { RESERVE_MINUTES } from '../utils/constants.js';
import { S } from '../state/store.js';
import { render } from '../app.js';
import { addToCart } from '../services/cart.js';
import { cancelOrder, approvePayment, completeOrder } from '../services/orders.js';
import { openConfirmPaymentModal, openRejectPaymentModal, openResiModal } from './modals/paymentModals.js';
import { openOrderDetailModal } from './modals/orderDetailModal.js';

// REDESIGN — thumbnail produk (sampai 3 + overflow chip) menggantikan daftar
// teks polos, sesuai mockup Pesanan. photo_url diambil dari item.photo_url
// (di-snapshot saat order dibuat — lihat services/orders.js submitOrder);
// order lama yang belum punya field ini otomatis fallback ke placeholder,
// tidak ada foto yang dikarang.
function renderOrderThumbs(items) {
  const shown = items.slice(0, 3);
  const overflow = items.length - shown.length;
  const thumbs = shown.map(i => i.photo_url
    ? `<img src="${i.photo_url}" alt="${i.product_name}">`
    : `<div class="ph">🧕</div>`
  ).join('');
  return `<div class="order-thumbs">${thumbs}${overflow > 0 ? `<div class="more">+${overflow}</div>` : ''}</div>`;
}

export function orderCard(o, role) {
  const c = el(`<div class="card">
    <div style="display:flex;justify-content:space-between;align-items:flex-start">
      <div><b style="font-size:13.5px">${o.order_number}</b><div class="muted">${fmtDate(o.created_at)}</div></div>
      <span class="tag ${statusClass(o.status)}">${statusLabel(o.status)}</span>
    </div>
    ${renderOrderThumbs(o.items || [])}
    <div class="muted" style="margin-bottom:6px;font-size:11px">${(o.items || []).length} produk</div>
    <div style="font-weight:700;font-family:var(--font-body)">${rupiah(o.total_amount)}</div>
    <div class="actions" style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"></div>
  </div>`);
  const actions = $('.actions', c);

  const detailBtn = el(`<button class="btn btn-outline btn-sm">Lihat Detail</button>`);
  detailBtn.onclick = () => openOrderDetailModal(o);
  actions.appendChild(detailBtn);

  if (o.status === 'Pending Payment') {
    c.insertBefore(el(`<div class="timer-band"><span>⏳ Batas pembayaran</span><span class="t" data-until="${(o.reservedAt?.toMillis ? o.reservedAt.toMillis() : Date.now()) + RESERVE_MINUTES * 60000}">--:--</span></div>`), c.firstChild);
    if (role === 'reseller' || role === 'buyer') {
      const b = el(`<button class="btn btn-gold btn-sm">Bayar Sekarang</button>`);
      b.onclick = () => openConfirmPaymentModal(o);
      actions.appendChild(b);
      const cancelBtn = el(`<button class="btn btn-danger btn-sm">Batalkan Pesanan</button>`);
      cancelBtn.onclick = async () => {
        if (!confirm('Batalkan pesanan ini? Stok yang ditahan akan dilepas.')) return;
        try { await cancelOrder(o.id, 'Dibatalkan manual oleh pembeli'); toast('Pesanan dibatalkan.'); }
        catch (e) { toast(e.message); }
      };
      actions.appendChild(cancelBtn);
    }
  }
  if (o.status === 'Payment Submitted') {
    actions.appendChild(el(`<div class="muted" style="font-size:12px">
      Nominal: <b>${rupiah(o.payment_proof?.amount || 0)}</b> · ${o.payment_proof?.note ? o.payment_proof.note : ''}
    </div>`));
    // #7 (lanjutan payment proof): tampilkan foto bukti transfer yang diupload buyer/reseller
    // supaya owner (dan pembeli sendiri, sebagai konfirmasi apa yang terkirim) tidak cuma
    // melihat angka nominal yang diketik manual — klik foto untuk lihat ukuran penuh di tab baru.
    if (o.payment_proof?.photo_url) {
      actions.appendChild(el(`<a href="${o.payment_proof.photo_url}" target="_blank" rel="noopener">
        <img src="${o.payment_proof.photo_url}" alt="Bukti transfer" style="width:56px;height:56px;object-fit:cover;border-radius:8px;border:1px solid var(--color-border)">
      </a>`));
    }
    if (role === 'owner') {
      const approveBtn = el(`<button class="btn btn-primary btn-sm">Setujui & Proses</button>`);
      approveBtn.onclick = async () => {
        try { await approvePayment(o); toast('Pembayaran disetujui, order diproses'); }
        catch (e) { toast(e.message); }
      };
      const rejectBtn = el(`<button class="btn btn-danger btn-sm">Tolak</button>`);
      rejectBtn.onclick = () => openRejectPaymentModal(o);
      actions.appendChild(approveBtn);
      actions.appendChild(rejectBtn);
    } else {
      actions.appendChild(el(`<div class="muted" style="font-size:12px">Menunggu verifikasi Owner…</div>`));
    }
  }
  if (o.status === 'Processing' && (role === 'gudang' || role === 'owner')) {
    const b = el(`<button class="btn btn-primary btn-sm">Input No. Resi & Kirim</button>`);
    b.onclick = () => openResiModal(o);
    actions.appendChild(b);
  }
  if (o.status === 'Shipped') {
    actions.appendChild(el(`<div class="muted" style="font-size:12px">No. Resi: <b>${o.tracking_number || '-'}</b></div>`));
    if (role === 'buyer' || role === 'reseller' || role === 'owner') {
      const b = el(`<button class="btn btn-ghost btn-sm">Tandai Pesanan Selesai (Diterima)</button>`);
      b.onclick = async () => {
        try { await completeOrder(o.id); toast('Pesanan selesai. Komisi reseller ditambahkan ke dompet.'); }
        catch (e) { toast(e.message); }
      };
      actions.appendChild(b);
    }
  }
  if (o.status === 'Completed' && (role === 'buyer' || role === 'reseller')) {
    const b = el(`<button class="btn btn-ghost btn-sm">Beli Lagi</button>`);
    // "Beli Lagi" menambahkan item persis dari order ini ke keranjang. Stok tidak
    // divalidasi di sini (bisa saja sudah habis/produk nonaktif sejak order lama
    // dibuat) — validasi tetap terjadi di submitOrder() saat checkout, sama seperti
    // alur tambah-ke-keranjang manapun. Bukan fungsi dekoratif.
    b.onclick = () => {
      (o.items || []).forEach(i => addToCart(i.product_id, i.variant_id, i.qty));
      toast('Item ditambahkan ke keranjang');
      S.activeTab = 'keranjang';
      S.activeSubTab = null;
      render();
    };
    actions.appendChild(b);
  }
  if (o.status === 'Cancelled') {
    actions.appendChild(el(`<div class="muted" style="font-size:12px">${o.cancel_reason || 'Dibatalkan'}</div>`));
  }
  return c;
}

// live countdown ticker untuk semua timer batas pembayaran yang sedang tampil
setInterval(() => {
  document.querySelectorAll('.t[data-until]').forEach(t => {
    const until = Number(t.dataset.until);
    let diff = Math.max(0, until - Date.now());
    const m = Math.floor(diff / 60000), s = Math.floor((diff % 60000) / 1000);
    t.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  });
}, 1000);