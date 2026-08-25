// REDESIGN — panel notifikasi header (bell icon).
// Tidak ada koleksi Firestore "notifications" di backend — supaya tidak membuat
// tombol/panel yang isinya palsu, daftar ini seluruhnya DITURUNKAN dari data
// yang sudah nyata & sudah di-fetch (S.orders, sesuai query per-role di
// services/sync.js), bukan data buatan. Klik item menavigasikan ke tab yang
// relevan (aksi nyata, bukan dekorasi).
import { fmtDate } from './format.js';

export function getNotifications(S) {
  const role = S.profile?.role;
  const items = [];

  if (role === 'buyer' || role === 'reseller') {
    S.orders.forEach(o => {
      if (o.status === 'Pending Payment') {
        items.push({ id: o.id + '-pay', title: `Selesaikan pembayaran ${o.order_number}`, subtitle: 'Batas waktu pembayaran akan segera habis', tab: 'pesanan', created_at: o.created_at });
      } else if (o.status === 'Payment Submitted') {
        items.push({ id: o.id + '-verif', title: `${o.order_number} menunggu verifikasi`, subtitle: 'Owner sedang memeriksa bukti pembayaranmu', tab: 'pesanan', created_at: o.created_at });
      } else if (o.status === 'Shipped') {
        items.push({ id: o.id + '-ship', title: `${o.order_number} sedang dikirim`, subtitle: o.tracking_number ? `No. resi ${o.tracking_number}` : 'Konfirmasi setelah barang diterima', tab: 'pesanan', created_at: o.created_at });
      } else if (o.status === 'Pending Payment' && o.payment_reject_reason) {
        items.push({ id: o.id + '-reject', title: `Pembayaran ${o.order_number} ditolak`, subtitle: o.payment_reject_reason, tab: 'pesanan', created_at: o.created_at });
      }
    });
  } else if (role === 'owner') {
    const awaitingVerif = S.orders.filter(o => o.status === 'Payment Submitted').length;
    const processing = S.orders.filter(o => o.status === 'Processing').length;
    if (awaitingVerif > 0) items.push({ id: 'owner-verif', title: `${awaitingVerif} pesanan menunggu verifikasi`, subtitle: 'Periksa bukti pembayaran yang masuk', tab: 'pesanan' });
    if (processing > 0) items.push({ id: 'owner-processing', title: `${processing} pesanan siap diproses gudang`, subtitle: 'Pastikan stok & pengiriman berjalan', tab: 'pesanan' });
  } else if (role === 'gudang') {
    const processing = S.orders.filter(o => o.status === 'Processing').length;
    if (processing > 0) items.push({ id: 'gudang-processing', title: `${processing} pesanan perlu dikirim`, subtitle: 'Input nomor resi untuk melanjutkan', tab: 'pesanan' });
  }

  return items;
}

export function formatNotifTime(ts) {
  return ts ? fmtDate(ts) : '';
}