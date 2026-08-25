import { $, el } from '../../utils/dom.js';
import { swatchHTML } from '../../utils/stock.js';
import { S } from '../../state/store.js';
import { stepperDebouncedUpdate } from '../../services/products.js';

export function renderStokGudang(content) {
  content.appendChild(el(`<div class="section-title"><h2>Cek & Sesuaikan Stok</h2></div>`));
  content.appendChild(el(`<div class="field"><input id="skuSearch" placeholder="Cari SKU / nama produk / scan barcode..."></div>`));
  const list = el(`<div></div>`); content.appendChild(list);
  function paint(q) {
    list.innerHTML = '';
    q = (q || '').toLowerCase();
    S.products.forEach(p => {
      (S.variantsByProduct[p.id] || []).forEach(v => {
        const hay = (p.name + ' ' + v.sku + ' ' + (v.color || '')).toLowerCase();
        if (q && !hay.includes(q)) return;
        const avail = (v.stock_physical || 0) - (v.stock_reserved || 0);
        const row = el(`<div class="card" style="display:flex;justify-content:space-between;align-items:center">
          <div><b style="font-size:13px">${p.name}</b><div class="muted">${v.color || ''} · SKU ${v.sku}</div>${swatchHTML(avail)}</div>
          <div class="stepper">
            <button data-d="-1">−</button><input value="${v.stock_physical || 0}" readonly><button data-d="1">+</button>
          </div>
        </div>`);
        const stepInput = $('.stepper input', row);
        row.querySelectorAll('.stepper button').forEach(b => b.onclick = () => {
          stepperDebouncedUpdate(p.id, v.id, Number(b.dataset.d), (delta) => {
            stepInput.value = Number(stepInput.value || 0) + delta;
          });
        });
        list.appendChild(row);
      });
    });
    if (!list.children.length) list.appendChild(el(`<div class="empty muted">Tidak ditemukan.</div>`));
  }
  $('#skuSearch', content).oninput = (e) => paint(e.target.value);
  paint('');
}
