import { $, openModal, toast } from '../../utils/dom.js';
import { S } from '../../state/store.js';
import { requestWithdrawal } from '../../services/wallet.js';

export function openWithdrawModal() {
  const available = (S.profile.wallet_balance || 0) - (S.profile.wallet_held || 0);
  const modal = openModal(`
    <h3>Tarik Dana</h3>
    <p class="muted">Dana akan ditahan (HELD) sampai Owner memverifikasi & mentransfer. Saldo baru benar-benar berkurang setelah transfer ditandai selesai.</p>
    <div class="field"><label>Jumlah</label><input id="wAmount" type="number" placeholder="Maks ${available}"></div>
    <div class="field"><label>Bank & No. Rekening</label><input id="wBank" placeholder="BCA 1234567890 a.n. Nama"></div>
    <button class="btn btn-primary" id="wSubmit">Ajukan Penarikan</button>
  `);
  $('#wSubmit', modal).onclick = async () => {
    const amount = Number($('#wAmount', modal).value) || 0;
    const bank = $('#wBank', modal).value.trim();
    if (amount <= 0 || amount > available) { toast('Jumlah tidak valid'); return; }
    if (!bank) { toast('Info rekening wajib diisi'); return; }
    const btn = $('#wSubmit', modal); btn.disabled = true; btn.textContent = 'Mengajukan…';
    try {
      await requestWithdrawal(amount, bank);
      toast('Permintaan penarikan diajukan. Owner akan memproses transfer.');
      modal.remove();
    } catch (e) {
      toast(e.message); btn.disabled = false; btn.textContent = 'Ajukan Penarikan';
    }
  };
}
