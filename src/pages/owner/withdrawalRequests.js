import { $, el, toast } from '../../utils/dom.js';
import { rupiah, fmtDate } from '../../utils/format.js';
import { S } from '../../state/store.js';
import { fetchPendingWithdrawals, approveWithdrawal, rejectWithdrawal } from '../../services/wallet.js';

// PHASE 2: AVAILABLE -> Withdraw Request -> HELD -> Owner Approve -> PAID
// Reseller sudah mengajukan (wallet_held bertambah, wallet_balance TIDAK berubah).
// Di sini Owner memutuskan: tandai sudah transfer (PAID, wallet_balance & wallet_held
// sama-sama berkurang) atau tolak (REJECTED, wallet_held dikembalikan / dilepas saja).
export function renderWithdrawalRequests(content) {
  content.appendChild(el(`<div class="section-title"><h2>💳 Withdrawal Requests</h2></div>`));
  const box = el(`<div class="empty muted">Memuat…</div>`);
  content.appendChild(box);
  fetchPendingWithdrawals().then(snap => {
    box.innerHTML = '';
    if (snap.empty) { box.appendChild(el(`<div class="empty muted">Tidak ada permintaan penarikan yang menunggu.</div>`)); return; }
    snap.forEach(d => {
      const t = d.data();
      const resellerId = d.ref.parent.parent.id;
      const reseller = (S.allUsers || []).find(u => u.id === resellerId);
      const card = el(`<div class="card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div>
            <b style="font-size:13.5px">${reseller ? reseller.name : resellerId}</b>
            <div class="muted" style="font-size:12px">${reseller?.phone || ''}</div>
            <div class="muted" style="font-size:12px">${t.bank_info || '-'}</div>
            <div class="muted" style="font-size:11px">${fmtDate(t.created_at)}</div>
          </div>
          <div style="font-weight:700;font-family:var(--font-body)">${rupiah(t.amount)}</div>
        </div>
        <div class="actions" style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"></div>
      </div>`);
      const actions = $('.actions', card);
      const approveBtn = el(`<button class="btn btn-primary btn-sm">Tandai Sudah Transfer</button>`);
      approveBtn.onclick = async () => {
        if (!confirm(`Konfirmasi sudah transfer ${rupiah(t.amount)} ke ${reseller?.name || resellerId}?`)) return;
        approveBtn.disabled = true;
        try { await approveWithdrawal(resellerId, d.id, t.amount); toast('Penarikan ditandai selesai.'); card.remove(); }
        catch (e) { toast(e.message); approveBtn.disabled = false; }
      };
      const rejectBtn = el(`<button class="btn btn-danger btn-sm">Tolak</button>`);
      rejectBtn.onclick = async () => {
        const reason = prompt('Alasan penolakan (wajib):');
        if (!reason) return;
        rejectBtn.disabled = true;
        try { await rejectWithdrawal(resellerId, d.id, t.amount, reason); toast('Penarikan ditolak, dana dilepas kembali.'); card.remove(); }
        catch (e) { toast(e.message); rejectBtn.disabled = false; }
      };
      actions.appendChild(approveBtn); actions.appendChild(rejectBtn);
      box.appendChild(card);
    });
  }).catch(err => {
    box.innerHTML = '';
    box.appendChild(el(`<div class="empty muted">Gagal memuat: ${err.message}${/index/i.test(err.message) ? ' — buat composite index sesuai link di console browser.' : ''}</div>`));
  });
}
