import { $, openSheet, toast } from '../../utils/dom.js';
import { rupiah } from '../../utils/format.js';
import { S } from '../../state/store.js';
import { addToCart } from '../../services/cart.js';
import { render } from '../../app.js';

/**
 * Product Detail — Mobile Bottom Sheet
 *
 * Buyer   : hanya melihat harga retail + informasi produk.
 * Reseller: melihat harga reseller + harga retail sebagai pembanding.
 * Data stok fisik / reserved / SKU tidak ditampilkan ke customer.
 */
export function openProductDetail(product, role = S.profile?.role || 'buyer') {
  const variants = S.variantsByProduct?.[product.id] || [];
  const photos = Array.isArray(product.photo_urls) ? product.photo_urls.filter(Boolean) : [];
  // JANGAN memalsukan rating — hanya tampilkan blok rating jika field rating
  // memang ada di data produk (lihat catatan audit: sebelumnya fallback ke 5).
  const rating = product.rating ? Number(product.rating).toFixed(1) : null;
  const isReseller = role === 'reseller';
  const primaryPrice = isReseller ? product.reseller_price : product.retail_price;
  const secondaryPrice = isReseller ? product.retail_price : product.reseller_price;

  const backdrop = openSheet(`
    <section class="product-detail-sheet" aria-label="Detail ${escapeHtml(product.name || 'Produk')}">
      <div class="product-detail-scroll">
        <div class="product-detail-gallery">
          <div id="pdMainPhoto">${renderMainPhoto(photos[0], product.name)}</div>
          ${photos.length > 1 ? `
            <div class="product-detail-thumbs" id="pdThumbs" aria-label="Galeri produk">
              ${photos.map((photo, index) => `
                <button type="button" class="product-detail-thumb ${index === 0 ? 'active' : ''}" data-photo-index="${index}" aria-label="Foto ${index + 1}">
                  <img src="${escapeHtml(photo)}" alt="${escapeHtml(product.name || 'Produk')} ${index + 1}" loading="lazy">
                </button>
              `).join('')}
            </div>
          ` : ''}
        </div>

        <div class="product-detail-info">
          ${rating ? `<div class="product-detail-rating" aria-label="Rating ${rating} dari 5">★★★★★ <span>${rating}</span></div>` : ''}
          <h2 class="product-detail-title">${escapeHtml(product.name || 'Produk')}</h2>
          <div class="product-detail-price">${rupiah(primaryPrice)}</div>
          ${secondaryPrice ? `
            <div class="product-detail-reseller-price">${isReseller ? `Harga retail ${rupiah(secondaryPrice)}` : `Reseller mulai ${rupiah(secondaryPrice)}`}</div>
          ` : ''}
          ${product.description ? `<p class="product-detail-description">${escapeHtml(product.description)}</p>` : ''}

          <div class="product-detail-variants">
            <div class="product-detail-variants-label">Pilih warna</div>
            <div class="product-detail-variant-list" id="pdVariants" role="group" aria-label="Pilihan warna">
              ${variants.length
                ? variants.map((variant, index) => renderVariantChip(variant, index === 0)).join('')
                : '<span class="muted" style="font-size:12px">Belum ada varian tersedia.</span>'}
            </div>
            <div class="product-detail-selected" id="pdSelected" aria-live="polite">
              ${renderSelectedVariant(variants.find(available) || null)}
            </div>
          </div>
        </div>
      </div>

      <div class="product-detail-action">
        <button type="button" class="btn btn-outline" id="pdCartBtn" ${variants.some(available) ? '' : 'disabled'}>+ Keranjang</button>
        <button type="button" class="btn" id="pdBuyBtn" ${variants.some(available) ? '' : 'disabled'}>Beli Sekarang</button>
      </div>
    </section>
  `);

  const sheet = $('.product-detail-sheet', backdrop);
  const mainPhoto = $('#pdMainPhoto', backdrop);
  const thumbs = $('#pdThumbs', backdrop);
  const variantList = $('#pdVariants', backdrop);
  const selectedVariant = $('#pdSelected', backdrop);
  const cartButton = $('#pdCartBtn', backdrop);
  const buyButton = $('#pdBuyBtn', backdrop);

  if (!sheet) return backdrop;

  let selected = variants.find(available) || null;

  function selectVariant(variant) {
    if (!variant || !available(variant)) return;
    selected = variant;
    variantList?.querySelectorAll('.product-detail-variant').forEach((button) => {
      button.classList.toggle('active', button.dataset.variantId === variant.id);
    });
    if (selectedVariant) selectedVariant.innerHTML = renderSelectedVariant(variant);
    if (cartButton) cartButton.disabled = false;
    if (buyButton) buyButton.disabled = false;
  }

  variantList?.addEventListener('click', (event) => {
    const button = event.target.closest('.product-detail-variant');
    if (!button || button.disabled) return;
    selectVariant(variants.find((item) => item.id === button.dataset.variantId));
  });

  thumbs?.addEventListener('click', (event) => {
    const button = event.target.closest('.product-detail-thumb');
    if (!button || !mainPhoto) return;
    const photo = photos[Number(button.dataset.photoIndex)];
    if (!photo) return;
    mainPhoto.innerHTML = renderMainPhoto(photo, product.name);
    thumbs.querySelectorAll('.product-detail-thumb').forEach((item) => item.classList.toggle('active', item === button));
  });

  cartButton?.addEventListener('click', () => {
    if (!selected || !available(selected)) return;
    addToCart(product.id, selected.id, 1);
    toast(`${product.name} (${selected.color || selected.sku || 'Varian'}) ditambahkan ke keranjang`);
    backdrop.remove();
  });

  // "Beli Sekarang" — menambahkan ke keranjang lalu langsung membuka
  // Keranjang supaya user meninjau & checkout. Tidak membuat alur checkout
  // satu-item terpisah (yang akan mendobel logic submitOrder() berbasis
  // S.cart) — cukup arahkan user ke Keranjang yang sudah berfungsi penuh.
  buyButton?.addEventListener('click', () => {
    if (!selected || !available(selected)) return;
    addToCart(product.id, selected.id, 1);
    backdrop.remove();
    S.activeTab = 'keranjang';
    S.activeSubTab = null;
    render();
  });

  // Klik di luar sheet (area gelap) menutup bottom sheet.
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) backdrop.remove();
  });

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      backdrop.remove();
      document.removeEventListener('keydown', onKeyDown);
    }
  };
  document.addEventListener('keydown', onKeyDown);

  const observer = new MutationObserver(() => {
    if (!document.body.contains(backdrop)) {
      document.removeEventListener('keydown', onKeyDown);
      observer.disconnect();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  return backdrop;
}

function available(variant) {
  if (!variant) return false;
  return (Number(variant.stock_physical) || 0) - (Number(variant.stock_reserved) || 0) > 0;
}

function renderVariantChip(variant, initiallySelected = false) {
  const isAvailable = available(variant);
  const label = variant.color || variant.name || variant.sku || 'Varian';
  return `
    <button
      type="button"
      class="product-detail-variant ${isAvailable && initiallySelected ? 'active' : ''} ${!isAvailable ? 'is-out' : ''}"
      data-variant-id="${escapeHtml(variant.id || '')}"
      ${!isAvailable ? 'disabled aria-disabled="true"' : `aria-pressed="${initiallySelected ? 'true' : 'false'}"`}
      title="${!isAvailable ? 'Varian habis' : escapeHtml(label)}"
    >${escapeHtml(label)}</button>
  `;
}

function renderSelectedVariant(variant) {
  if (!variant) return '<span class="muted-label">Pilih warna yang tersedia</span>';
  return `<span class="muted-label">Warna</span><strong>${escapeHtml(variant.color || variant.name || variant.sku || 'Varian')}</strong>`;
}

function renderMainPhoto(photo, name) {
  if (!photo) return `<div class="product-detail-photo-placeholder" aria-label="Foto produk tidak tersedia">🧕</div>`;
  return `<img class="product-image" src="${escapeHtml(photo)}" alt="${escapeHtml(name || 'Produk')}" onerror="this.replaceWith(document.createRange().createContextualFragment('<div class=&quot;product-detail-photo-placeholder&quot;>🧕</div>'))">`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}