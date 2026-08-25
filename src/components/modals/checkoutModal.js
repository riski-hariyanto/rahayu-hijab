import { $, openSheet, toast } from '../../utils/dom.js';
import { rupiah } from '../../utils/format.js';
import { RESERVE_MINUTES } from '../../utils/constants.js';
import { S, prependOptimisticOrder } from '../../state/store.js';
import { submitOrder } from '../../services/orders.js';
import { render } from '../../app.js';

// PROPOSAL FLOW #3: Checkout dibangun sebagai bottom sheet full-control (openSheet,
// bukan openModal) supaya tombol "Buat Pesanan" bisa jadi sticky-action-bar yang
// selalu terlihat di bawah layar — konsisten dengan pola productDetailModal.js —
// alih-alih ikut ter-scroll bersama form seperti sebelumnya (openModal generik).
//
// REDESIGN: dokumen redesign meminta checkout bertahap (alamat → pengiriman →
// metode pembayaran → ringkasan → konfirmasi). Sistem ini TIDAK punya payment
// gateway/pilihan metode pembayaran nyata — pembayaran selalu manual transfer +
// verifikasi bukti setelah order dibuat (lihat pesananList.js/orderCard.js &
// paymentModals.js). Membuat langkah "pilih metode pembayaran" akan menjadi UI
// palsu tanpa fungsi di baliknya. Sebagai gantinya, satu sheet ini disusun ulang
// dengan bagian-bagian yang jelas (Alamat Pengiriman → Ringkasan Pesanan) supaya
// terasa terstruktur, sementara "konfirmasi pembayaran" tetap terjadi di tahap
// sesudahnya (tab Pesanan) sesuai alur nyata yang sudah berjalan.
export function openCheckoutModal(role, total) {
  const store = S.profile.store || {};
  const hasStoreProfile = !!store.store_name;

  const backdrop = openSheet(`
    <section class="product-detail-modal" aria-label="Checkout">
      <div class="product-detail-scroll">
        <div class="product-detail-info">
          <h2 class="product-detail-title" style="margin-bottom:4px">Checkout</h2>
          <p class="muted" style="margin-bottom:16px">Stok akan ditahan (reserved) selama ${RESERVE_MINUTES} menit. Selesaikan pembayaran sebelum waktu habis agar tidak dibatalkan otomatis.</p>

          <div class="checkout-section-label">Alamat Pengiriman</div>
          <div class="field"><label>Nama Penerima</label><input id="cName" value="${S.profile.name}"></div>
          <div class="field"><label>No. WhatsApp</label><input id="cPhone" value="${S.profile.phone || ''}"></div>
          <div class="field"><label>Alamat Lengkap</label><textarea id="cAddr" rows="2" placeholder="Alamat lengkap..."></textarea></div>
          <div class="field"><label>Catatan (opsional)</label><textarea id="cNote" rows="1" placeholder="Catatan untuk pesanan..."></textarea></div>
          ${role === 'reseller' ? `<div class="field" style="display:flex;align-items:flex-start;gap:8px">
            <input id="cDropshipOwn" type="checkbox" style="width:auto;margin-top:3px" ${hasStoreProfile ? 'checked' : ''}>
            <label style="margin:0" for="cDropshipOwn">Gunakan identitas toko saya sebagai pengirim (white-label dropship)</label>
          </div>
          ${!hasStoreProfile ? `<div class="muted" style="margin-bottom:12px">Profil toko kamu belum diisi — lengkapi dulu di menu Profil Toko (tab Akun) supaya paket dikirim atas nama tokomu, atau biarkan tidak dicentang untuk dikirim dari gudang Hijab Ayu.</div>` : ''}
          ` : ''}

          <div class="checkout-section-label">Ringkasan Pesanan</div>
          <div class="cart-summary-row"><span>Subtotal</span><span>${rupiah(total)}</span></div>
          <div class="cart-summary-row total"><span>Total</span><span>${rupiah(total)}</span></div>
        </div>
      </div>
      <div class="sticky-action-bar">
        <button type="button" class="btn" id="cSubmit">Buat Pesanan</button>
      </div>
    </section>
  `);

  $('#cSubmit', backdrop).onclick = async () => {
    const addr = $('#cAddr', backdrop).value.trim();
    if (!addr) { toast('Alamat wajib diisi'); return; }
    const useOwnStore = role === 'reseller' && $('#cDropshipOwn', backdrop)?.checked;
    if (useOwnStore && !hasStoreProfile) { toast('Lengkapi profil toko dulu di menu Profil Toko (tab Akun) sebelum pakai identitas toko sendiri.'); return; }
    const btn = $('#cSubmit', backdrop); btn.disabled = true; btn.textContent = 'Memproses…';
    try {
      // PROPOSAL FLOW #1 (state management): tunggu write Firestore selesai — kalau
      // gagal (throw), TIDAK menyentuh S.cart maupun navigasi sama sekali (blok catch
      // di bawah cuma menampilkan error & mengaktifkan lagi tombolnya, keranjang tetap
      // utuh supaya user bisa coba lagi tanpa kehilangan apa-apa).
      const newOrder = await submitOrder(role, {
        name: $('#cName', backdrop).value.trim(),
        phone: $('#cPhone', backdrop).value.trim(),
        address: addr,
        note: $('#cNote', backdrop).value.trim(),
        dropship: useOwnStore ? 'own' : 'normal',
        dropshipIdentity: useOwnStore ? {
          store_name: store.store_name || '',
          store_logo_url: store.store_logo_url || '',
          sender_name: store.sender_name || '',
          sender_phone: store.sender_phone || '',
          sender_address: store.sender_address || ''
        } : null
      });
      // Write berhasil -> update state lokal -> render -> (nanti) sinkronisasi listener.
      // Order baru langsung masuk S.orders sebelum onSnapshot sempat jalan, supaya
      // tab Pesanan tidak pernah terlihat kosong sesaat setelah checkout berhasil.
      prependOptimisticOrder(newOrder);
      toast('Pesanan dibuat! Timer 30 menit dimulai.');
      S.cart = [];
      backdrop.remove();
      S.activeTab = 'pesanan';
      render();
    } catch (err) {
      toast(err.message || 'Gagal membuat pesanan, coba lagi.');
      btn.disabled = false; btn.textContent = 'Buat Pesanan';
    }
  };

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) backdrop.remove();
  });
  const onKeyDown = (event) => {
    if (event.key === 'Escape') { backdrop.remove(); document.removeEventListener('keydown', onKeyDown); }
  };
  document.addEventListener('keydown', onKeyDown);
  const observer = new MutationObserver(() => {
    if (!document.body.contains(backdrop)) {
      document.removeEventListener('keydown', onKeyDown);
      observer.disconnect();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  return backdrop;
}