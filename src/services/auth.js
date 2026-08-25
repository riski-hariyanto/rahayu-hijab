import { auth, db, FieldValue } from '../firebase/config.js';
import { S, clearSubs } from '../state/store.js';
import { toast } from '../utils/dom.js';
import { roleLabel } from '../utils/format.js';
import { getReferral } from './referral.js';
import { startSync } from './sync.js';
import { render } from '../app.js';

export async function login(email, pass) {
  await auth.signInWithEmailAndPassword(email, pass);
}

export async function register({ name, email, phone, pass, chosenRole }) {
  const cred = await auth.createUserWithEmailAndPassword(email, pass);
  const ref = getReferral();
  // SECURITY FIX: bootstrap "akun pertama = owner" sebelumnya pakai query
  // db.collection('users').limit(1).get() + write terpisah — race condition
  // yang sama seperti auto-repair profil (lihat initAuthListener di bawah).
  // Sekarang pakai transaction atomik dengan lock meta/owner_lock yang sama.
  const lockRef = db.collection('meta').doc('owner_lock');
  await db.runTransaction(async tx => {
    const lockSnap = await tx.get(lockRef);
    const claimed = lockSnap.exists && lockSnap.data().claimed;
    const finalRole = claimed ? chosenRole : 'owner';
    if (!claimed) {
      tx.set(lockRef, { claimed: true, owner_uid: cred.user.uid, claimed_at: FieldValue.serverTimestamp() });
    }
    tx.set(db.collection('users').doc(cred.user.uid), {
      name, email, phone,
      role: finalRole,
      wallet_balance: 0,
      wallet_held: 0,
      referred_by: finalRole === 'buyer' ? (ref || null) : null,
      created_at: FieldValue.serverTimestamp()
    });
  });
}

export function translateAuthError(err) {
  const m = err.message || '';
  if (m.includes('email-already-in-use')) return 'Email sudah terdaftar. Silakan masuk.';
  if (m.includes('wrong-password') || m.includes('user-not-found') || m.includes('invalid-credential')) return 'Email atau password salah.';
  if (m.includes('weak-password')) return 'Password minimal 6 karakter.';
  if (m.includes('invalid-email')) return 'Format email tidak valid.';
  return err.message;
}

export function doLogout() {
  auth.signOut();
}

// Dipanggil sekali dari main.js saat app start.
export function initAuthListener() {
  auth.onAuthStateChanged(async (user) => {
    clearSubs();
    if (!user) { S.user = null; S.profile = null; S.route = 'ready'; render(); return; }
    S.user = user;
    let repairing = false;
    db.collection('users').doc(user.uid).onSnapshot(async snap => {
      if (!snap.exists) {
        if (repairing) return;
        repairing = true;
        try {
          // Profil hilang — biasanya sisa akun yang gagal tersimpan sebelum Firestore Rules di-publish.
          // Perbaiki otomatis: buat ulang dokumen profil dari data akun Auth yang ada.
          // SECURITY FIX: penentuan role owner memakai dokumen lock tunggal (meta/owner_lock)
          // di dalam SATU transaction atomik — bukan query 'where role==owner' + write terpisah,
          // yang rentan race condition jika dua akun mendaftar bersamaan.
          const lockRef = db.collection('meta').doc('owner_lock');
          const userRef = db.collection('users').doc(user.uid);
          const role = await db.runTransaction(async tx => {
            const lockSnap = await tx.get(lockRef);
            const claimed = lockSnap.exists && lockSnap.data().claimed;
            const assignedRole = claimed ? 'buyer' : 'owner';
            if (!claimed) {
              tx.set(lockRef, { claimed: true, owner_uid: user.uid, claimed_at: FieldValue.serverTimestamp() });
            }
            tx.set(userRef, {
              name: user.email.split('@')[0],
              email: user.email,
              phone: '',
              role: assignedRole,
              wallet_balance: 0,
              wallet_held: 0,
              referred_by: null,
              created_at: FieldValue.serverTimestamp()
            });
            return assignedRole;
          });
          toast('Profil kamu diperbaiki otomatis sebagai ' + roleLabel(role) + '. Lengkapi nama & no. WA di tab Profil.', 6000);
        } catch (err) {
          console.error('Gagal memperbaiki profil:', err);
          S.route = 'ready'; S.user = null; render();
          toast('Profil tidak ditemukan dan gagal diperbaiki otomatis: ' + err.message, 6000);
          auth.signOut();
        }
        return;
      }
      repairing = false;
      S.profile = { id: snap.id, ...snap.data() };
      if (S.route === 'loading' || S.route === 'ready') { S.route = 'app'; startSync(); }
      render();
    }, (err) => {
      console.error('Gagal membaca profil pengguna:', err);
      S.route = 'ready';
      S.user = null;
      render();
      toast('Gagal memuat data: ' + err.message + ' — cek Firestore Rules & pastikan sudah di-Publish.', 6000);
    });
  });
}