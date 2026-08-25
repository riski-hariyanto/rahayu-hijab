import { $, el, openModal, toast } from '../../utils/dom.js';
import { submitPaymentProof, uploadPaymentProofPhoto, rejectPayment, markShipped } from '../../services/orders.js';

export function openConfirmPaymentModal(o) {
  let photoFile = null;
  const modal = openModal(`
    <h3>Konfirmasi Pembayaran — ${o.order_number}</h3>
    <p class="muted">Isi detail transfer kamu. Owner akan memverifikasi sebelum pesanan diproses.</p>
    <div class="field"><label>Nominal Ditransfer</label><input id="payAmount" type="number" value="${o.total_amount}"></div>
    <div class="field"><label>Kirim ke Rekening/Bank</label><input id="payDest" placeholder="BCA 1234567890 a.n. Hijab Ayu"></div>
    <div class="field"><label>Tanggal/Jam Transfer</label><input id="payDate" type="datetime-local"></div>
    <div class="field"><label>Catatan (opsional)</label><textarea id="payNote" rows="2" placeholder="Transfer dari rekening a.n..."></textarea></div>
    <div class="field">
      <label>Foto Bukti Transfer (wajib)</label>
      <div id="payPhotoPreview" style="margin-bottom:6px"></div>
      <input id="payPhoto" type="file" accept="image/*">
      <div class="muted" style="margin-top:4px">Owner butuh ini untuk memverifikasi — konfirmasi tanpa foto akan ditolak.</div>
    </div>
    <button class="btn btn-gold" id="paySubmit">Kirim Konfirmasi</button>
  `);
  const preview = $('#payPhotoPreview', modal);
  $('#payPhoto', modal).onchange = (e) => {
    photoFile = e.target.files[0] || null;
    preview.innerHTML = '';
    if (photoFile) {
      preview.appendChild(el(`<img src="${URL.createObjectURL(photoFile)}" style="width:90px;height:90px;object-fit:cover;border-radius:8px;border:1px solid var(--color-border)">`));
    }
  };
  $('#paySubmit', modal).onclick = async () => {
    const amount = Number($('#payAmount', modal).value) || 0;
    const dest = $('#payDest', modal).value.trim();
    const dateStr = $('#payDate', modal).value;
    const note = $('#payNote', modal).value.trim();
    if (amount <= 0) { toast('Nominal tidak valid'); return; }
    if (!dest) { toast('Tujuan transfer wajib diisi'); return; }
    if (!photoFile) { toast('Foto bukti transfer wajib diupload'); return; }
    const btn = $('#paySubmit', modal); btn.disabled = true; btn.textContent = 'Mengupload foto…';
    try {
      // foto diupload dulu SEBELUM transition status order — kalau upload gagal
      // (mis. koneksi putus), order tetap di status lama & buyer bisa coba lagi,
      // bukannya kepindah ke Payment Submitted dengan photo_url kosong.
      const photoUrl = await uploadPaymentProofPhoto(o.id, photoFile);
      btn.textContent = 'Mengirim…';
      await submitPaymentProof(o.id, { amount, dest, note, photo_url: photoUrl, paid_at: dateStr ? new Date(dateStr) : new Date() });
      toast('Konfirmasi terkirim! Owner akan memverifikasi pembayaranmu segera.');
      modal.remove();
    } catch (e) {
      toast(e.message); btn.disabled = false; btn.textContent = 'Kirim Konfirmasi';
    }
  };
}

export function openRejectPaymentModal(o) {
  const modal = openModal(`
    <h3>Tolak Pembayaran — ${o.order_number}</h3>
    <div class="field"><label>Alasan Penolakan</label><textarea id="rejReason" rows="2" placeholder="Nominal tidak sesuai / bukti tidak jelas..."></textarea></div>
    <button class="btn btn-danger" id="rejSubmit">Tolak & Kembalikan ke Menunggu Bayar</button>
  `);
  $('#rejSubmit', modal).onclick = async () => {
    const reason = $('#rejReason', modal).value.trim();
    if (!reason) { toast('Alasan wajib diisi'); return; }
    try {
      await rejectPayment(o.id, reason);
      toast('Pembayaran ditolak, buyer diminta konfirmasi ulang.');
      modal.remove();
    } catch (e) { toast(e.message); }
  };
}

export function openResiModal(o) {
  const di = o.dropship_identity;
  const shippingInfoHTML = `
    <div class="card" style="margin-bottom:14px">
      <b style="font-size:13px">📦 Alamat Tujuan</b>
      <div class="muted" style="margin-top:4px">${o.shipping_name} · ${o.shipping_phone}</div>
      <div class="muted" style="margin-top:2px">${o.shipping_address}</div>
    </div>
    ${o.dropship_mode === 'own' && di ? `
    <div class="card" style="margin-bottom:14px;border-color:var(--color-text)">
      <b style="font-size:13px">🏪 Kirim Sebagai Toko Reseller (White Label)</b>
      <div class="muted" style="margin-top:4px">Label paket & pengirim PAKAI identitas ini, BUKAN identitas Hijab Ayu:</div>
      <div style="margin-top:6px;font-size:13px"><b>${di.store_name || '-'}</b></div>
      <div class="muted">Pengirim: ${di.sender_name || '-'} · ${di.sender_phone || '-'}</div>
      <div class="muted">${di.sender_address || '-'}</div>
    </div>
    ` : `<div class="muted" style="margin-bottom:14px">Kirim dari gudang Hijab Ayu (bukan dropship toko sendiri).</div>`}
  `;
  const modal = openModal(`
    <h3>Input Nomor Resi — ${o.order_number}</h3>
    ${shippingInfoHTML}
    <div class="field"><label>Nomor Resi</label><input id="resiInput" placeholder="JNE-0123456789"></div>
    <button class="btn btn-primary" id="resiSave">Kirim & Notifikasi Buyer</button>
  `);
  $('#resiSave', modal).onclick = async () => {
    const resi = $('#resiInput', modal).value.trim();
    if (!resi) { toast('Nomor resi wajib diisi'); return; }
    const btn = $('#resiSave', modal); btn.disabled = true;
    try {
      await markShipped(o.id, resi);
      toast('Pesanan ditandai dikirim');
      modal.remove();
    } catch (e) { toast(e.message); btn.disabled = false; }
  };
}
