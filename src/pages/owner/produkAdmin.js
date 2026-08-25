import { $, el } from '../../utils/dom.js';
import { rupiah } from '../../utils/format.js';
import { swatchHTML } from '../../utils/stock.js';
import { S } from '../../state/store.js';
import { openProductModal } from '../../components/modals/productModal.js';
import { openVariantModal } from '../../components/modals/variantModal.js';
import { openBulkImportModal } from '../../components/modals/bulkImportModal.js';

export function renderProdukAdmin(content) {
  content.appendChild(el(`<div class="section-title"><h2>Manajemen Produk</h2></div>`));
  const actions = el(`<div class="row" style="margin-bottom:14px">
    <button class="btn btn-primary btn-sm" id="btnAddProduct">+ Produk Baru</button>
    <button class="btn btn-ghost btn-sm" id="btnBulkImport">📄 Impor Stok (CSV/XLSX)</button>
  </div>`);
  content.appendChild(actions);
  $('#btnAddProduct', actions).onclick = () => openProductModal();
  $('#btnBulkImport', actions).onclick = () => openBulkImportModal();

  if (S.products.length === 0) {
    content.appendChild(el(`<div class="empty"><div class="big">🧵</div>Belum ada produk. Tambahkan produk pertama kamu.</div>`));
    return;
  }
  S.products.forEach(p => {
    const variants = S.variantsByProduct[p.id] || [];
    const totalStock = variants.reduce((a, v) => a + (v.stock_physical || 0) - (v.stock_reserved || 0), 0);
    const mainPhoto = Array.isArray(p.photo_urls) && p.photo_urls.length > 0 ? p.photo_urls[0] : null;
    const photoCount = Array.isArray(p.photo_urls) ? p.photo_urls.length : 0;
    const thumbHTML = mainPhoto
      ? `<img src="${mainPhoto}" alt="${p.name}" onerror="this.parentElement.textContent='🧵'">`
      : '🧵';
    const c = el(`<div class="card">
      <div style="display:flex;justify-content:space-between;gap:8px">
        <div style="display:flex;gap:10px">
          <div class="admin-thumb" style="width:52px;height:52px;border-radius:10px;background:#F1F5F9;flex-shrink:0;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:20px">${thumbHTML}</div>
          <div>
            <b style="font-size:14.5px">${p.name}</b>
            <div class="muted">${variants.length} varian · Total stok tersedia: ${totalStock} pcs</div>
            <div style="margin-top:4px" class="muted">Retail ${rupiah(p.retail_price)} · Reseller ${rupiah(p.reseller_price)}</div>
            <div style="margin-top:2px" class="muted">${photoCount > 0 ? `📷 ${photoCount} foto` : '⚠️ Belum ada foto'}</div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          <button class="btn btn-outline btn-sm" data-e="1">Edit</button>
          <button class="btn btn-ghost btn-sm" data-v="1">+ Varian</button>
        </div>
      </div>
      <div class="vlist" style="margin-top:10px"></div>
    </div>`);
    const vlist = $('.vlist', c);
    if (variants.length === 0) { vlist.appendChild(el(`<div class="muted" style="font-size:12px">Belum ada varian.</div>`)); }
    variants.forEach(v => {
      const avail = (v.stock_physical || 0) - (v.stock_reserved || 0);
      const row = el(`<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-top:1px solid var(--color-border)">
        <div style="font-size:12.5px"><b>${v.color || '-'}</b> <span class="muted">SKU ${v.sku}</span><div class="muted">Fisik:${v.stock_physical || 0} · Reserved:${v.stock_reserved || 0}</div></div>
        <div style="display:flex;align-items:center;gap:8px">${swatchHTML(avail)}<button class="btn btn-outline btn-sm" style="padding:6px 9px">✎</button></div>
      </div>`);
      row.querySelector('button').onclick = () => openVariantModal(p, v);
      vlist.appendChild(row);
    });
    c.querySelector('[data-e]').onclick = () => openProductModal(p);
    c.querySelector('[data-v]').onclick = () => openVariantModal(p, null);
    content.appendChild(c);
  });
}
