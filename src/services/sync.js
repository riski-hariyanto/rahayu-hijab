import { db } from '../firebase/config.js';
import { S, clearSubs } from '../state/store.js';
import { toast } from '../utils/dom.js';
import { RESERVE_MINUTES } from '../utils/constants.js';
import { cancelExpiredOrder } from './orders.js';
import { render } from '../app.js';

// PROPOSAL FLOW #1: titik tunggal untuk menetapkan S.orders dari hasil query
// Firestore (`list`), TANPA menghapus order yang baru saja dibuat secara
// optimistic (prependOptimisticOrder() di state/store.js, dipanggil dari
// checkoutModal.js) dan belum juga muncul di snapshot manapun. Begitu order
// dengan id yang sama muncul di `list` (dari server), versi optimistic-nya
// otomatis tergantikan versi resmi berikutnya — tidak ada duplikat.
function applyOrdersList(list) {
  const newIds = new Set(list.map(o => o.id));
  const stillPendingOptimistic = S.orders.filter(o => o._pending && !newIds.has(o.id));
  S.orders = [...stillPendingOptimistic, ...list];
  scheduleRender();
  autoReleaseExpired();
}

function syncErr(label) {
  return (err) => { console.error(label, err); toast(`Gagal memuat ${label}: ${err.message}`, 5000); };
}

let _renderQueued = false;
export function scheduleRender() {
  if (S.route === 'loading' || _renderQueued) return;
  _renderQueued = true;
  requestAnimationFrame(() => { _renderQueued = false; render(); });
}

export function startSync() {
  clearSubs();
  S.unsub.push(db.collection('products').where('is_active', '==', true).onSnapshot(async snap => {
    S.products = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const activeIds = new Set(S.products.map(p => p.id));
    Object.keys(S.variantUnsubs).forEach(pid => {
      if (!activeIds.has(pid)) { S.variantUnsubs[pid](); delete S.variantUnsubs[pid]; delete S.variantsByProduct[pid]; }
    });
    for (const p of S.products) {
      if (S.variantUnsubs[p.id]) continue;
      S.variantUnsubs[p.id] = db.collection('products').doc(p.id).collection('variants').onSnapshot(vs => {
        S.variantsByProduct[p.id] = vs.docs.map(d => ({ id: d.id, ...d.data() }));
        scheduleRender();
      }, syncErr('varian produk'));
    }
    scheduleRender();
  }, syncErr('produk')));

  subscribeOrders();

  if (S.profile.role === 'owner') {
    S.unsub.push(db.collection('users').onSnapshot(snap => {
      S.allUsers = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      scheduleRender();
    }, syncErr('daftar pengguna')));
  }
}

// PHASE 4 (performance): sebelumnya SATU query tanpa filter (`orders` semua, limit 200)
// dipakai untuk SEMUA role — buyer/reseller ikut menarik ratusan order milik orang lain
// ke browser mereka (boros bandwidth & biaya Firestore, dan berpotensi jadi kebocoran data
// karena rule `list` saat ini cuma `isSignedIn()`, tidak per-dokumen — lihat catatan di
// firestore.rules). Sekarang query dipersempit sesuai kebutuhan tampilan tiap role:
//   - buyer    -> hanya order miliknya sendiri (where user_id == uid)
//   - reseller -> order miliknya sendiri (checkout untuk diri sendiri) DAN order buyer lain
//                 yang datang dari link referralnya (reseller_id == uid). Firestore tidak
//                 bisa OR dua field berbeda dalam satu query, jadi dipecah 2 listener lalu
//                 digabung & di-dedupe di klien berdasarkan doc id.
//   - gudang   -> hanya order yang perlu diproses (Processing/Shipped) — sesuai yang memang
//                 ditampilkan pesananList.js untuk role ini.
//   - owner    -> tetap tanpa filter (butuh visibilitas semua order untuk dashboard analitik
//                 & laporan keuangan).
// CATATAN OPERASIONAL: query gudang (where status in [...] + orderBy created_at) butuh
// composite index — Firestore akan menampilkan link untuk membuatnya otomatis di console
// saat query ini pertama kali dijalankan (atau buat manual lewat firestore.indexes.json).
function subscribeOrders() {
  const role = S.profile.role;

  if (role === 'buyer') {
    const q = db.collection('orders').where('user_id', '==', S.user.uid).orderBy('created_at', 'desc').limit(200);
    S.unsub.push(q.onSnapshot(snap => {
      applyOrdersList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, syncErr('pesanan')));
    return;
  }

  if (role === 'gudang') {
    const q = db.collection('orders').where('status', 'in', ['Processing', 'Shipped']).orderBy('created_at', 'desc').limit(200);
    S.unsub.push(q.onSnapshot(snap => {
      applyOrdersList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, syncErr('pesanan')));
    return;
  }

  if (role === 'reseller') {
    const merged = {};
    const repaint = () => {
      const list = Object.values(merged).sort((a, b) =>
        (b.created_at?.toMillis?.() || 0) - (a.created_at?.toMillis?.() || 0));
      applyOrdersList(list);
    };
    const applyChanges = (snap) => {
      snap.docChanges().forEach(ch => {
        if (ch.type === 'removed') delete merged[ch.doc.id];
        else merged[ch.doc.id] = { id: ch.doc.id, ...ch.doc.data() };
      });
      repaint();
    };
    const q1 = db.collection('orders').where('user_id', '==', S.user.uid).orderBy('created_at', 'desc').limit(200);
    S.unsub.push(q1.onSnapshot(applyChanges, syncErr('pesanan')));
    const q2 = db.collection('orders').where('reseller_id', '==', S.user.uid).orderBy('created_at', 'desc').limit(200);
    S.unsub.push(q2.onSnapshot(applyChanges, syncErr('pesanan')));
    return;
  }

  // owner
  const q = db.collection('orders').orderBy('created_at', 'desc').limit(200);
  S.unsub.push(q.onSnapshot(snap => {
    applyOrdersList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  }, syncErr('pesanan')));
}

// BR-02: auto-release stok jika timer 30 menit habis tanpa pembayaran
let releasing = false;
async function autoReleaseExpired() {
  if (releasing) return;
  releasing = true;
  try {
    const now = Date.now();
    const expired = S.orders.filter(o => o.status === 'Pending Payment' && o.reservedAt &&
      (now - (o.reservedAt.toMillis ? o.reservedAt.toMillis() : new Date(o.reservedAt).getTime())) > RESERVE_MINUTES * 60000);
    for (const o of expired) { await cancelExpiredOrder(o.id); }
  } catch (e) { console.error(e); }
  releasing = false;
}