import { db } from '../firebase/config.js';
import { S } from '../state/store.js';

// Profil toko disimpan sebagai sub-objek 'store' di dokumen users/{uid}.
// Dipakai sebagai identitas pengirim (white-label dropship) saat reseller checkout
// dengan mode "Gunakan identitas toko saya sebagai pengirim".
export async function saveStoreProfile(data) {
  await db.collection('users').doc(S.user.uid).update({ store: data });
}
