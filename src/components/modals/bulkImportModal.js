import * as XLSX from 'xlsx';
import { $, openModal, toast } from '../../utils/dom.js';
import { bulkImportStock } from '../../services/products.js';

export function openBulkImportModal() {
  const modal = openModal(`
    <h3>Impor Stok Massal</h3>
    <p class="muted">Unggah file .csv atau .xlsx dengan kolom: <b>sku, stok_fisik</b>. Stok fisik akan ditimpa (overwrite) sesuai SKU yang cocok.</p>
    <div class="field"><input id="bulkFile" type="file" accept=".csv,.xlsx,.xls"></div>
    <div id="bulkPreview" class="muted" style="margin-bottom:12px"></div>
    <button class="btn btn-primary" id="bulkGo" disabled>Proses Impor</button>
  `);
  let rows = [];
  $('#bulkFile', modal).onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const wb = XLSX.read(evt.target.result, { type: 'binary' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(sheet);
      rows = json.map(r => ({
        sku: String(r.sku || r.SKU || '').trim(),
        stok: Number(r.stok_fisik ?? r.stock_fisik ?? r.stok ?? r.stock ?? 0)
      })).filter(r => r.sku);
      $('#bulkPreview', modal).textContent = `${rows.length} baris terbaca.`;
      $('#bulkGo', modal).disabled = rows.length === 0;
    };
    reader.readAsBinaryString(file);
  };
  $('#bulkGo', modal).onclick = async () => {
    const btn = $('#bulkGo', modal); btn.disabled = true; btn.textContent = 'Memproses…';
    const { matched, skipped, total } = await bulkImportStock(rows);
    toast(`Impor selesai: ${matched}/${total} SKU diperbarui${skipped ? `, ${skipped} dilewati (lihat console)` : ''}`, 4500);
    modal.remove();
  };
}
