import { db, FieldValue, Timestamp } from '../firebase/config.js';
import { S } from '../state/store.js';
import { statusLabel, uid8 } from '../utils/format.js';
import { getReferral } from './referral.js';
import { uploadImageToCloudinary } from './cloudinary.js';

// ================= ORDER STATE MACHINE =================
// PHASE 1: satu titik kebenaran untuk transisi status order yang diizinkan.
// Setiap fungsi yang mengubah status order (bayar, verifikasi, kirim, selesai, batal)
// WAJIB lewat transitionOrder() supaya tidak ada jalur yang bisa lompat status
// (misal Pending Payment -> Completed langsung) atau menimpa status dari race condition.
// CATATAN: ini validasi sisi klien untuk mencegah bug logika. Untuk mencegah manipulasi
// yang sengaja (misal lewat browser console), transisi yang sama JUGA harus ditegakkan
// di Firestore Security Rules — lihat firestore.rules di root project.
export const ORDER_TRANSITIONS = {
  'Pending Payment':   ['Payment Submitted', 'Cancelled'],
  'Payment Submitted': ['Processing', 'Pending Payment', 'Cancelled'], // Pending Payment = ditolak owner
  'Processing':         ['Shipped'],
  'Shipped':             ['Completed'],
  'Completed':            [],
  'Cancelled':            []
};

/**
 * Jalankan transisi status order di dalam Firestore transaction.
 * @param {string} orderId
 * @param {string} toStatus
 * @param {(tx, ref, data)=>void} [extraWrites] - tambahan tx.update/tx.set lain (mis. stok, wallet)
 * @param {string} [errorMsgIfInvalid]
 */
export async function transitionOrder(orderId, toStatus, extraWrites, errorMsgIfInvalid) {
  const ref = db.collection('orders').doc(orderId);
  return db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error('Order tidak ditemukan');
    const data = snap.data();
    const allowed = ORDER_TRANSITIONS[data.status] || [];
    if (!allowed.includes(toStatus)) {
      throw new Error(errorMsgIfInvalid || `Order tidak bisa dipindah dari "${statusLabel(data.status)}" ke "${statusLabel(toStatus)}"`);
    }
    if (extraWrites) await extraWrites(tx, ref, data);
    tx.update(ref, { status: toStatus, updated_at: FieldValue.serverTimestamp() });
    return data;
  });
}

export async function releaseReservedStock(tx, order) {
  for (const item of order.items) {
    const vref = db.collection('products').doc(item.product_id).collection('variants').doc(item.variant_id);
    tx.update(vref, { stock_reserved: FieldValue.increment(-item.qty) });
  }
}

// BR-02: auto-release stok jika timer 30 menit habis tanpa pembayaran — dipanggil dari services/sync.js
export async function cancelExpiredOrder(orderId) {
  try {
    await transitionOrder(orderId, 'Cancelled', async (tx, ref, data) => {
      await releaseReservedStock(tx, data);
      tx.update(ref, { cancel_reason: 'Timer 30 menit habis' });
    });
  } catch (e) {
    // wajar: order sudah diverifikasi/dibatalkan manual tepat sebelum timer ini jalan — bukan bug.
    if (!/tidak bisa dipindah/.test(e.message)) console.error('cancel expired failed', e);
  }
}

// Pembatalan manual oleh buyer/reseller (mis. salah input) selama status masih Pending Payment.
export async function cancelOrder(orderId, reason) {
  await transitionOrder(orderId, 'Cancelled', async (tx, ref, data) => {
    await releaseReservedStock(tx, data);
    tx.update(ref, { cancel_reason: reason || 'Dibatalkan oleh pembeli' });
  }, 'Pesanan ini sudah tidak bisa dibatalkan (mungkin sudah diverifikasi/dikirim)');
}

// Upload foto bukti transfer ke Cloudinary (bukan Firebase Storage — project ini
// belum upgrade ke plan Blaze) — dipanggil dari paymentModals.js SEBELUM
// submitPaymentProof(), supaya photo_url sudah siap saat payment_proof ditulis.
// orderId dipertahankan di signature (dipakai pemanggil untuk konteks/log), walau
// tidak lagi dipakai untuk membangun path seperti versi Storage sebelumnya.
export async function uploadPaymentProofPhoto(orderId, file) {
  return uploadImageToCloudinary(file);
}

// PHASE 1: buyer/reseller mengisi bukti pembayaran (nominal, rekening tujuan, tanggal, catatan)
// alih-alih tombol yang cuma menampilkan toast tanpa mengubah status order sama sekali (bug lama).
// PHASE 2 lanjutan: proof.photo_url (opsional dari sisi fungsi ini — validasi wajib/tidaknya
// dilakukan di paymentModals.js) sekarang ikut disimpan, supaya owner tidak cuma percaya
// nominal yang diketik manual saat memverifikasi.
export async function submitPaymentProof(orderId, proof) {
  await transitionOrder(orderId, 'Payment Submitted', async (tx, ref) => {
    tx.update(ref, {
      payment_proof: { amount: proof.amount, dest: proof.dest, note: proof.note || '', photo_url: proof.photo_url || null, paid_at: proof.paid_at, submitted_at: FieldValue.serverTimestamp() }
    });
  });
}

export async function rejectPayment(orderId, reason) {
  await transitionOrder(orderId, 'Pending Payment', async (tx, ref) => {
    tx.update(ref, { payment_reject_reason: reason, payment_proof: FieldValue.delete() });
  });
}

export async function approvePayment(o) {
  await transitionOrder(o.id, 'Processing', async (tx, ref, data) => {
    for (const item of data.items) {
      const vref = db.collection('products').doc(item.product_id).collection('variants').doc(item.variant_id);
      tx.update(vref, { stock_physical: FieldValue.increment(-item.qty), stock_reserved: FieldValue.increment(-item.qty) });
    }
    tx.update(ref, { payment_status: 'Paid' });
  });
}

export async function markShipped(orderId, resi) {
  await transitionOrder(orderId, 'Shipped', async (tx, ref) => { tx.update(ref, { tracking_number: resi }); });
}

export async function completeOrder(orderId) {
  await transitionOrder(orderId, 'Completed', async (tx, ref, data) => {
    if (data.reseller_id) {
      const komisi = (data.items || []).reduce((s, i) => s + (i.commission_amount || 0) * i.qty, 0);
      if (komisi > 0) {
        const uref = db.collection('users').doc(data.reseller_id);
        tx.update(uref, { wallet_balance: FieldValue.increment(komisi) });
        const txref = uref.collection('wallet_tx').doc();
        tx.set(txref, { order_id: orderId, amount: komisi, type: 'credit', status: 'settled', created_at: FieldValue.serverTimestamp() });
        // #4: tandai komisi order ini sudah dicairkan ke wallet, terpisah dari order.status
        // (order.status jadi 'Completed' lewat transitionOrder di bawah tetap jalan meski
        // reseller_id null / komisi 0 — commission_status khusus melacak status pencairannya).
        tx.update(ref, { commission_status: 'settled' });
      }
    }
  });
}

export async function submitOrder(role, shipInfo) {
  // SECURITY FIX: hanya kirim {productId, variantId, qty} dari keranjang klien.
  // Harga & nama TIDAK dipercaya dari S.products/S.variantsByProduct (state memori
  // browser bisa dimodifikasi lewat console) — semua field harga dibaca ulang dari
  // dokumen Firestore di dalam transaction di bawah.
  const cartRefs = [];
  for (const c of S.cart) {
    if (!c.productId || !c.variantId || !(c.qty > 0)) continue;
    cartRefs.push({
      qty: c.qty,
      productRef: db.collection('products').doc(c.productId),
      variantRef: db.collection('products').doc(c.productId).collection('variants').doc(c.variantId)
    });
  }
  if (cartRefs.length === 0) throw new Error('Keranjang kosong');

  let resellerId = null, resellerRef = null, refCode = null;
  if (role === 'reseller') resellerId = S.user.uid;
  else {
    refCode = getReferral();
    // FIX: kode referral (uid reseller dari link ?ref=) divalidasi terhadap dokumen
    // users di dalam transaction — bukan langsung dipakai sebagai reseller_id mentah,
    // supaya referral yang salah ketik/dipalsukan tidak mencatat komisi ke akun asal.
    if (refCode) resellerRef = db.collection('users').doc(refCode);
  }

  const orderRef = db.collection('orders').doc();
  let createdOrder = null;
  await db.runTransaction(async tx => {
    // atomic pessimistic check + reserve — SEMUA read (produk, varian, reseller referral)
    // harus terjadi sebelum write manapun, sesuai aturan Firestore transaction.
    const productSnaps = await Promise.all(cartRefs.map(c => tx.get(c.productRef)));
    const variantSnaps = await Promise.all(cartRefs.map(c => tx.get(c.variantRef)));
    const resellerSnap = resellerRef ? await tx.get(resellerRef) : null;
    if (resellerSnap && resellerSnap.exists && resellerSnap.data().role === 'reseller') {
      resellerId = resellerRef.id;
    }

    const items = [];
    for (let k = 0; k < cartRefs.length; k++) {
      const pd = productSnaps[k].data();
      const vd = variantSnaps[k].data();
      if (!pd || !vd) throw new Error('Produk atau varian tidak ditemukan (mungkin sudah dihapus)');
      if (pd.is_active === false) throw new Error(`Produk ${pd.name} sudah tidak aktif`);

      const avail = (vd.stock_physical || 0) - (vd.stock_reserved || 0);
      if (avail < cartRefs[k].qty) throw new Error(`Stok ${pd.name} (${vd.color || vd.sku}) tidak mencukupi`);

      // Harga & komisi diambil dari dokumen Firestore saat transaction berjalan (source of truth),
      // bukan dari objek S.products/S.variantsByProduct yang ada di memori browser.
      const unitPrice = role === 'reseller' ? pd.reseller_price : pd.retail_price;
      const commission = pd.retail_price - pd.reseller_price;
      items.push({
        product_id: cartRefs[k].productRef.id, product_name: pd.name,
        variant_id: cartRefs[k].variantRef.id, variant_label: vd.color || vd.sku, sku: vd.sku,
        qty: cartRefs[k].qty, unit_price: unitPrice,
        commission_amount: role === 'reseller' ? 0 : commission,
        // REDESIGN: foto produk di-snapshot ke item order (nullable, backward-compatible —
        // order lama tanpa field ini tetap valid) supaya kartu Pesanan bisa menampilkan
        // thumbnail nyata tanpa perlu join ulang ke products/{id} yang mungkin sudah berubah
        // atau terhapus setelah order dibuat.
        photo_url: (Array.isArray(pd.photo_urls) && pd.photo_urls[0]) || null
      });
    }
    const total = items.reduce((a, i) => a + i.unit_price * i.qty, 0);
    // #4: commission_rate di level order = ringkasan (bukan pengganti commission_amount
    // per item) — total komisi dibagi total_amount, untuk laporan/laporan.js tanpa perlu
    // loop items setiap kali. 0 kalau tidak ada reseller yang berhak dapat komisi.
    const totalCommission = items.reduce((a, i) => a + (i.commission_amount || 0) * i.qty, 0);
    const commissionRate = (resellerId && total > 0) ? +(totalCommission / total * 100).toFixed(2) : 0;

    variantSnaps.forEach((snap, k) => tx.update(cartRefs[k].variantRef, { stock_reserved: FieldValue.increment(cartRefs[k].qty) }));

    // PROPOSAL FLOW #1: field yang biasanya FieldValue.serverTimestamp() (reservedAt,
    // created_at, updated_at) di-set dulu sebagai objek Date LOKAL di sini — bukan
    // FieldValue.serverTimestamp() yang tidak bisa dibaca isinya sampai server resolve.
    // Firestore Timestamp yang sesungguhnya tetap ditulis di dokumen (variabel `now`
    // dipakai untuk kedua tujuan: nilai yang ditulis ke Firestore DAN nilai yang
    // langsung dikembalikan ke pemanggil untuk optimistic UI update — lihat
    // components/modals/checkoutModal.js). Konsekuensinya: reservedAt yang tersimpan
    // sedikit lebih awal (waktu klien) dibanding kalau pakai serverTimestamp(), bedanya
    // cuma dalam orde milidetik-detik jaringan, tidak berdampak ke timer 30 menit (BR-02).
    const now = new Date();
    const orderData = {
      order_number: 'HA-' + Date.now().toString().slice(-8) + '-' + uid8().slice(0, 4).toUpperCase(),
      user_id: S.user.uid,
      reseller_id: resellerId,
      // #4: referral_id menyimpan kode mentah dari cookie ?ref= apa adanya (audit trail),
      // terpisah dari reseller_id yang sudah divalidasi di atas — supaya kode yang salah
      // ketik/kadaluarsa/milik akun terhapus tetap bisa ditelusuri owner, bukan cuma hilang.
      referral_id: role === 'reseller' ? null : (refCode || null),
      commission_rate: commissionRate,
      // pending = ada reseller yang berhak dapat komisi tapi belum dicairkan ke wallet;
      // 'settled' baru ditulis oleh completeOrder() saat komisi benar-benar dikreditkan.
      commission_status: resellerId ? 'pending' : null,
      items, total_amount: total,
      status: 'Pending Payment', payment_status: 'Unpaid',
      shipping_name: shipInfo.name, shipping_phone: shipInfo.phone, shipping_address: shipInfo.address,
      shipping_note: shipInfo.note || null,
      dropship_mode: shipInfo.dropship,
      dropship_identity: shipInfo.dropshipIdentity || null,
      reservedAt: Timestamp.fromDate(now),
      created_at: Timestamp.fromDate(now), updated_at: Timestamp.fromDate(now)
    };
    tx.set(orderRef, orderData);
    // _pending menandai entri ini sebagai hasil optimistic update lokal, bukan dari
    // Firestore — dipakai services/sync.js untuk tahu kapan boleh "menimpa" entri ini
    // dengan versi asli begitu onSnapshot untuk order ini benar-benar datang.
    createdOrder = { id: orderRef.id, ...orderData, _pending: true };
  });
  return createdOrder;
}