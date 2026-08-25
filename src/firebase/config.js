// Pakai Firebase "compat" SDK (bukan modular v9 API) supaya seluruh pola
// db.collection('x').doc('y')... di services/ tidak perlu ditulis ulang saat
// migrasi dari single-file HTML. Ini pilihan sadar untuk migrasi struktur
// TANPA sekaligus mengubah cara pemanggilan Firestore-nya — dua perubahan besar
// sekaligus lebih berisiko daripada dipisah jadi dua langkah.
//
// CATATAN UNTUK NANTI: kalau mau bundle size lebih kecil (compat SDK lebih
// berat dari modular API), migrasi ke `import { initializeApp } from 'firebase/app'`
// + `collection/doc/getDoc/onSnapshot/...` dari 'firebase/firestore' adalah
// langkah lanjutan yang wajar — tapi itu berarti menyentuh ulang semua call
// site di services/*.js, jadi lakukan sebagai task terpisah, bukan sekarang.
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

if (!firebaseConfig.apiKey) {
  // Gagal cepat & jelas kalau .env belum diisi, daripada error samar dari SDK Firebase.
  console.error(
    'Firebase config kosong. Salin .env.example ke .env dan isi dengan config project kamu.'
  );
}

firebase.initializeApp(firebaseConfig);

export const auth = firebase.auth();
export const db = firebase.firestore();
export const FieldValue = firebase.firestore.FieldValue;
export const Timestamp = firebase.firestore.Timestamp;