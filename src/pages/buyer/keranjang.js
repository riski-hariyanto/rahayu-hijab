import { el, toast } from '../../utils/dom.js';
import { rupiah } from '../../utils/format.js';
import { icon } from '../../utils/icons.js';
import { S } from '../../state/store.js';
import { render } from '../../app.js';
import { RESERVE_MINUTES } from '../../utils/constants.js';
import { openCheckoutModal } from '../../components/modals/checkoutModal.js';

// PROPOSAL FLOW #2: keranjang difokuskan pada produk, varian, jumlah, harga, dan
// total — SKU, stok fisik, dan stok reserved (data inventory internal) TIDAK lagi
// ditampilkan ke Buyer/Reseller. `avail` masih dihitung di sini untuk validasi
// stepper (supaya tidak bisa menambah melebihi stok), hanya saja tidak dirender
// sebagai angka mentah — cuma jadi catatan singkat kalau sisa stok sudah menipis.
//
// REDESIGN: mockup menampilkan countdown reservasi DI DALAM keranjang (sebelum
// checkout). Itu tidak sesuai alur nyata — reservasi stok baru benar-benar mulai
// setelah order dibuat (lihat services/orders.js submitOrder & timer asli di
// pesananList.js/orderCard.js). Supaya tidak membuat timer palsu yang berjalan
// sebelum stok benar-benar ditahan, di sini hanya ditampilkan catatan informatif
// statis, bukan angka mundur yang mengarang waktu.
export function renderKeranjang(content, role) {
  content.appendChild(el(`<div class="section-title"><h2>Keranjang</h2></div>`));
  if (S.cart.length === 0) { content.appendChild(el(`<div class="empty"><div class="big">🛍️</div>Keranjang masih kosong.</div>`)); return; }

  content.appendChild(el(`<div class="cart-reserve-note" style="display:flex;align-items:center;gap:8px;padding:10px 14px;margin-bottom:14px;border-radius:var(--radius-md);background:var(--color-gold-soft);color:var(--color-primary);font-size:11.5px;font-weight:650">${icon('clock')} Stok akan ditahan selama ${RESERVE_MINUTES} menit setelah kamu checkout.</div>`));

  let total = 0;
  let itemCount = 0;
  let resellerDiscount = 0;

  S.cart.forEach((c, idx) => {
    const p = S.products.find(x => x.id === c.productId);
    const v = (S.variantsByProduct[c.productId] || []).find(x => x.id === c.variantId);
    if (!p || !v) return;
    const avail = (v.stock_physical || 0) - (v.stock_reserved || 0);
    const price = role === 'reseller' ? p.reseller_price : p.retail_price;
    total += price * c.qty;
    itemCount += c.qty;
    if (role === 'reseller') resellerDiscount += Math.max(0, (p.retail_price || 0) - (p.reseller_price || 0)) * c.qty;

    const mainPhoto = Array.isArray(p.photo_urls) && p.photo_urls.length > 0 ? p.photo_urls[0] : null;
    const thumbHTML = mainPhoto
      ? `<img src="${mainPhoto}" alt="${p.name}" onerror="this.parentElement.textContent='🧕'">`
      : '🧕';
    // Catatan singkat hanya kalau sisa stok setelah qty di keranjang ini sudah tipis —
    // tidak pernah menampilkan angka stok fisik/reserved yang sebenarnya.
    const remainingAfterCart = avail - c.qty;
    const lowStockNote = remainingAfterCart <= 2
      ? `<div class="cart-stock-note">⚠️ Sisa stok terbatas untuk varian ini</div>`
      : '';

    const row = el(`<div class="card">
      <div class="cart-item">
        <div class="cart-item-thumb">${thumbHTML}</div>
        <div class="cart-item-body">
          <div class="cart-item-name">${p.name}</div>
          <div class="cart-item-variant">${v.color || v.sku || ''}</div>
          <div class="cart-item-price">${rupiah(price)}</div>
          <div class="cart-item-footer">
            <div class="qty-stepper">
              <button data-d="-1" aria-label="Kurangi jumlah">−</button>
              <span>${c.qty}</span>
              <button data-d="1" aria-label="Tambah jumlah">+</button>
            </div>
            <button class="cart-item-remove" data-remove aria-label="Hapus dari keranjang">${icon('trash')}</button>
          </div>
          ${lowStockNote}
        </div>
      </div>
    </div>`);

    row.querySelectorAll('.qty-stepper button').forEach(b => b.onclick = () => {
      const d = Number(b.dataset.d);
      c.qty += d;
      if (c.qty > avail) { c.qty -= d; toast('Stok tidak mencukupi'); return; }
      if (c.qty <= 0) { S.cart.splice(idx, 1); }
      render();
    });
    row.querySelector('[data-remove]').onclick = () => {
      S.cart.splice(idx, 1);
      render();
    };
    content.appendChild(row);
  });

  // Ringkasan: hanya Total — belum ada perhitungan ongkir/kurir sungguhan di sistem
  // ini, jadi baris "Biaya Pengiriman" tidak ditampilkan daripada menampilkan angka
  // yang dikarang. Kalau nanti ongkir riil (integrasi kurir) ditambahkan, baris itu
  // tinggal disisipkan di antara Subtotal dan Total di sini.
  content.appendChild(el(`
    <div class="card">
      <div class="cart-summary-row"><span>Subtotal (${itemCount} item)</span><span>${rupiah(total)}</span></div>
      ${role === 'reseller' && resellerDiscount > 0 ? `<div class="cart-summary-row" style="color:var(--color-success)"><span>Potensi Profit Reseller</span><span>${rupiah(resellerDiscount)}</span></div>` : ''}
      <div class="cart-summary-row total"><span>Total</span><span>${rupiah(total)}</span></div>
    </div>
  `));
  const checkoutBtn = el(`<button class="btn btn-gold">Checkout (${itemCount})</button>`);
  checkoutBtn.onclick = () => openCheckoutModal(role, total);
  content.appendChild(checkoutBtn);
}