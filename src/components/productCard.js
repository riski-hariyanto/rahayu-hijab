import { el } from '../utils/dom.js';
import { rupiah } from '../utils/format.js';
import { toast } from '../utils/dom.js';
import { S } from '../state/store.js';
import { addToCart } from '../services/cart.js';
import { openProductDetail } from './modals/productDetailModal.js';

// REDESIGN — kartu produk dipakai ulang di semua bagian Beranda (Rekomendasi,
// Terbaru, grid Semua Produk) supaya konsisten & tidak duplikasi kode seperti
// sebelumnya. Business logic (stok, harga per role) TIDAK berubah — hanya
// dipindah ke satu fungsi.
export function renderProductCard(p, role) {
  const variants = S.variantsByProduct[p.id] || [];
  const availableVariants = variants.filter(v => ((v.stock_physical || 0) - (v.stock_reserved || 0)) > 0);
  const isAvailable = availableVariants.length > 0;
  const price = role === 'reseller' ? p.reseller_price : p.retail_price;
  const mainPhoto = Array.isArray(p.photo_urls) && p.photo_urls.length > 0 ? p.photo_urls[0] : null;
  const thumbHTML = mainPhoto
    ? `<img src="${mainPhoto}" alt="${p.name}" loading="lazy" onerror="this.parentElement.textContent='🧕'">`
    : '🧕';
  const profit = role === 'reseller' ? Math.max(0, (p.retail_price || 0) - (p.reseller_price || 0)) : 0;

  // Stok fisik/reserved tetap tidak pernah ditampilkan ke buyer/reseller —
  // hanya status tersedia/menipis/habis (sama seperti sebelumnya).
  let stockBadge = '';
  if (!isAvailable) {
    stockBadge = `<span class="pcard-stock-badge habis">Habis</span>`;
  } else if (availableVariants.length === 1 && variants.length === 1) {
    // Tidak menampilkan level stok persis; badge "Terbatas" hanya heuristik
    // sederhana saat semua varian yang ada tinggal satu opsi tersedia.
    stockBadge = '';
  }

  // JANGAN memalsukan rating — hanya tampilkan jika field rating memang ada.
  const ratingHTML = p.rating ? `<div class="product-rating">★ ${Number(p.rating).toFixed(1)}</div>` : '';

  const card = el(`<div class="pcard">
    <div class="thumb">
      ${thumbHTML}
      ${stockBadge}
      <button type="button" class="pcard-quick-add" aria-label="Tambah ke keranjang" ${isAvailable ? '' : 'disabled'}>+</button>
    </div>
    <div class="pbody">
      <div class="pname">${p.name}</div>
      ${ratingHTML}
      <div class="pprice">${rupiah(price)}</div>
      ${role === 'reseller' && profit > 0 ? `<div class="text-profit">Potensi profit ${rupiah(profit)}</div>` : ''}
      ${!isAvailable ? `<div class="muted" style="font-size:10.5px;margin-top:4px;font-weight:700">Stok habis</div>` : ''}
    </div>
  </div>`);

  const open = () => openProductDetail(p, role);
  card.querySelector('.thumb').addEventListener('click', (e) => {
    if (e.target.closest('.pcard-quick-add')) return;
    open();
  });
  card.querySelector('.pname').addEventListener('click', open);

  card.querySelector('.pcard-quick-add').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!isAvailable) return;
    if (availableVariants.length === 1) {
      // Satu varian tersedia — langsung tambah ke keranjang (quick add).
      addToCart(p.id, availableVariants[0].id, 1);
      toast(`${p.name} ditambahkan ke keranjang`);
    } else {
      // Banyak varian — buka detail supaya user memilih warna/varian dulu.
      open();
    }
  });

  return card;
}