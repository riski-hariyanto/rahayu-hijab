import { el } from '../../utils/dom.js';
import { rupiah, fmtDate } from '../../utils/format.js';
import { S } from '../../state/store.js';
import { db } from '../../firebase/config.js';
import { openWithdrawModal } from '../../components/modals/withdrawModal.js';

export function renderDompet(content) {
  const balance = S.profile.wallet_balance || 0;
  const held = S.profile.wallet_held || 0;
  const available = balance - held;
  content.appendChild(el(`<div class="section-title"><h2>Dompet Komisi</h2></div>`));
  content.appendChild(el(`<div class="card" style="text-align:center">
    <div class="muted">Saldo Tersedia (bisa ditarik)</div>
    <div style="font-size:28px;font-weight:800;color:var(--color-text);margin:6px 0;letter-spacing:-0.02em">${rupiah(available)}</div>
    ${held > 0 ? `<div class="muted" style="font-size:12px">Total saldo ${rupiah(balance)} · ${rupiah(held)} sedang diproses penarikan</div>` : ''}
  </div>`));
  const wBtn = el(`<button class="btn btn-gold">Tarik Dana (Withdraw)</button>`);
  wBtn.onclick = () => openWithdrawModal();
  content.appendChild(wBtn);

  content.appendChild(el(`<div class="section-title"><h2>Riwayat</h2></div>`));
  const box = el(`<div></div>`); content.appendChild(box);
  const txLabel = { credit: 'Komisi Masuk', pending: 'Penarikan (Diproses)', paid: 'Penarikan (Selesai)', rejected: 'Penarikan (Ditolak)' };
  db.collection('users').doc(S.user.uid).collection('wallet_tx').orderBy('created_at', 'desc').limit(30).get().then(snap => {
    if (snap.empty) { box.appendChild(el(`<div class="empty muted">Belum ada transaksi.</div>`)); return; }
    snap.forEach(d => {
      const t = d.data();
      const isWithdraw = t.type === 'withdraw';
      const label = isWithdraw ? (txLabel[t.status] || 'Penarikan') : txLabel.credit;
      const isDeduct = isWithdraw && t.status === 'paid'; // hanya withdraw yang SUDAH dibayar yang benar-benar mengurangi saldo
      box.appendChild(el(`<div class="card" style="display:flex;justify-content:space-between">
        <div><b style="font-size:13px">${label}</b><div class="muted">${fmtDate(t.created_at)}${t.status === 'rejected' && t.processed_note ? ' · ' + t.processed_note : ''}</div></div>
        <div style="font-weight:700;color:${t.type === 'credit' ? 'var(--color-success)' : (isDeduct ? 'var(--color-danger)' : 'var(--color-muted)')}">${t.type === 'credit' ? '+' : (isDeduct ? '-' : '')}${rupiah(t.amount)}</div>
      </div>`));
    });
  });
}
