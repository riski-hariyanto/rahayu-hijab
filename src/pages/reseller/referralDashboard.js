import { el, toast } from '../../utils/dom.js';
import { rupiah, fmtDate, statusLabel } from '../../utils/format.js';
import { S } from '../../state/store.js';
import { db } from '../../firebase/config.js';

// Status komisi per order, diturunkan dari status order — bukan field terpisah,
// supaya tidak ada dua sumber kebenaran yang bisa tidak sinkron:
// - Completed  -> Settled (sudah dikreditkan ke wallet_balance oleh completeOrder() di orders.js)
// - Cancelled  -> Batal (tidak pernah settle)
// - selain itu -> Pending (masih berjalan, komisi belum cair)
function commissionStatus(orderStatus) {
  if (orderStatus === 'Completed') return { label: 'Settled', cls: 'status-success' };
  if (orderStatus === 'Cancelled') return { label: 'Batal', cls: 'status-danger' };
  return { label: 'Pending', cls: 'status-warning' };
}

export function renderReferralDashboard(content) {
  const link = `${location.origin}${location.pathname}?ref=${S.user.uid}`;
  content.appendChild(el(`<div class="section-title"><h2>Referral & Komisi</h2></div>`));

  const linkBox = el(`<div class="card">
    <b style="font-size:13px">🔗 Link Referral Toko Kamu</b>
    <div class="copybox" style="margin-top:8px"><span style="flex:1">${link}</span><button class="btn btn-gold btn-sm">Salin</button></div>
    <div class="muted" style="margin-top:6px">Pembelian buyer via link ini (berlaku 30 hari sejak diklik) menghasilkan komisi untukmu. Komisi dihitung dan dikunci sejak pesanan dibuat — tidak berubah walau harga produk berubah setelahnya.</div>
  </div>`);
  linkBox.querySelector('button').onclick = () => { navigator.clipboard.writeText(link); toast('Link disalin!'); };
  content.appendChild(linkBox);

  const summaryBox = el(`<div class="kpi-grid" style="margin:12px 0"></div>`);
  content.appendChild(summaryBox);

  content.appendChild(el(`<div class="section-title"><h2>Ledger Komisi</h2></div>`));
  const ledgerBox = el(`<div></div>`);
  content.appendChild(ledgerBox);

  db.collection('orders').where('reseller_id', '==', S.user.uid).orderBy('created_at', 'desc').limit(50).get()
    .then(snap => {
      const rows = [];
      snap.forEach(d => {
        const o = d.data();
        const komisi = (o.items || []).reduce((s, i) => s + (i.commission_amount || 0) * i.qty, 0);
        if (komisi <= 0) return; // pesanan reseller untuk dirinya sendiri, bukan hasil referral
        rows.push({ id: d.id, order_number: o.order_number, status: o.status, created_at: o.created_at, komisi });
      });

      const settled = rows.filter(r => r.status === 'Completed').reduce((a, r) => a + r.komisi, 0);
      const pending = rows.filter(r => r.status !== 'Completed' && r.status !== 'Cancelled').reduce((a, r) => a + r.komisi, 0);
      summaryBox.appendChild(el(`<div class="kpi"><div class="n">${rupiah(settled)}</div><div class="l">Komisi Settled</div></div>`));
      summaryBox.appendChild(el(`<div class="kpi"><div class="n">${rupiah(pending)}</div><div class="l">Komisi Pending</div></div>`));
      summaryBox.appendChild(el(`<div class="kpi"><div class="n">${rows.length}</div><div class="l">Total Pesanan Referral</div></div>`));
      summaryBox.appendChild(el(`<div class="kpi"><div class="n">${rows.filter(r => r.status === 'Completed').length}</div><div class="l">Pesanan Selesai</div></div>`));

      if (rows.length === 0) {
        ledgerBox.appendChild(el(`<div class="empty"><div class="big">🔗</div>Belum ada pesanan dari link referral kamu.</div>`));
        return;
      }
      rows.forEach(r => {
        const cs = commissionStatus(r.status);
        ledgerBox.appendChild(el(`<div class="card" style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <b style="font-size:13px">${r.order_number}</b>
            <div class="muted">${fmtDate(r.created_at)} · ${statusLabel(r.status)}</div>
          </div>
          <div style="text-align:right">
            <div style="font-weight:700;color:var(--color-success)">+${rupiah(r.komisi)}</div>
            <span class="badge ${cs.cls}" style="margin-top:4px">${cs.label}</span>
          </div>
        </div>`));
      });
    })
    .catch(err => {
      ledgerBox.appendChild(el(`<div class="empty muted">Gagal memuat ledger komisi: ${err.message}</div>`));
    });
}
