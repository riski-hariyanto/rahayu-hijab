import { $, openModal, toast } from '../../utils/dom.js';
import { saveVariant } from '../../services/products.js';

export function openVariantModal(p, v) {
  const editing = !!v;
  const modal = openModal(`
    <h3>${editing ? 'Edit Varian' : 'Varian Baru'} — ${p.name}</h3>
    <div class="field"><label>SKU</label><input id="vSku" value="${v ? v.sku : ''}" placeholder="VA-BLK-01"></div>
    <div class="field"><label>Warna / Varian</label><input id="vColor" value="${v ? v.color || '' : ''}" placeholder="Hitam"></div>
    <div class="field"><label>Stok Fisik</label><input id="vStock" type="number" value="${v ? v.stock_physical || 0 : 0}"></div>
    <button class="btn btn-primary" id="vSave">${editing ? 'Simpan' : 'Tambah Varian'}</button>
  `);
  $('#vSave', modal).onclick = async () => {
    const sku = $('#vSku', modal).value.trim();
    const color = $('#vColor', modal).value.trim();
    const stock = Number($('#vStock', modal).value) || 0;
    if (!sku) { toast('SKU wajib diisi'); return; }
    await saveVariant(p.id, { sku, color, stock_physical: stock }, editing ? v.id : null);
    toast('Varian tersimpan'); modal.remove();
  };
}
