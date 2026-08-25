import * as XLSX from 'xlsx';
import { $, el } from '../../utils/dom.js';
import { rupiah, fmtDate } from '../../utils/format.js';
import { S } from '../../state/store.js';

function resellerName(resellerId) {
  if (!resellerId) return '-';
  const u = S.allUsers.find(x => x.id === resellerId);
  return (u && u.name) || resellerId;
}

function exportExcel(completed) {
  const rows = completed.map(o => {
    const komisi = (o.items || []).reduce((s, i) => s + (i.commission_amount || 0) * i.qty, 0);
    return {
      'No. Order': o.order_number,
      'Tanggal': fmtDate(o.created_at),
      'Reseller': resellerName(o.reseller_id),
      'Total Pesanan': o.total_amount,
      'Komisi': komisi,
      'Mode Kirim': o.dropship_mode === 'own' ? 'Dropship (Toko Sendiri)' : 'Gudang Hijab Ayu'
    };
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Laporan Transaksi');
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `laporan-hijab-ayu-${stamp}.xlsx`);
}

export function renderLaporan(content) {
  content.appendChild(el(`<div class="section-title"><h2>Laporan Finansial</h2></div>`));
  const completed = S.orders.filter(o => o.status === 'Completed');
  const totalOmzet = completed.reduce((a, o) => a + o.total_amount, 0);
  const totalKomisi = completed.reduce((a, o) => a + (o.items || []).reduce((s, i) => s + (i.commission_amount || 0) * i.qty, 0), 0);
  content.appendChild(el(`<div class="kpi-grid">
    <div class="kpi"><div class="n">${rupiah(totalOmzet)}</div><div class="l">Total Omzet Selesai</div></div>
    <div class="kpi"><div class="n">${rupiah(totalKomisi)}</div><div class="l">Total Komisi Reseller</div></div>
  </div>`));

  const exportBtn = el(`<button class="btn btn-gold btn-sm" style="margin:12px 0" ${completed.length === 0 ? 'disabled' : ''}>📊 Export Excel</button>`);
  exportBtn.onclick = () => exportExcel(completed);
  content.appendChild(exportBtn);

  content.appendChild(el(`<div class="section-title"><h2>Riwayat Transaksi Selesai</h2></div>`));
  if (completed.length === 0) { content.appendChild(el(`<div class="empty muted">Belum ada transaksi selesai.</div>`)); return; }
  const tbl = el(`<div class="card" style="overflow-x:auto"><table><thead><tr><th>No. Order</th><th>Tanggal</th><th>Reseller</th><th>Total</th><th>Komisi</th></tr></thead><tbody></tbody></table></div>`);
  const tb = $('tbody', tbl);
  completed.forEach(o => {
    const komisi = (o.items || []).reduce((s, i) => s + (i.commission_amount || 0) * i.qty, 0);
    tb.appendChild(el(`<tr><td>${o.order_number}</td><td>${fmtDate(o.created_at)}</td><td>${resellerName(o.reseller_id)}</td><td>${rupiah(o.total_amount)}</td><td>${rupiah(komisi)}</td></tr>`));
  });
  content.appendChild(tbl);
}
