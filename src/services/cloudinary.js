// #6 / bukti transfer: upload foto lewat Cloudinary (unsigned upload, tier gratis)
// sebagai pengganti Firebase Storage — dipakai karena project ini belum di-upgrade
// ke plan Blaze (Cloud Storage for Firebase sekarang mensyaratkan Blaze walau
// pemakaiannya sendiri tetap gratis di kuota kecil; lihat storage.rules untuk versi
// Firebase Storage yang sudah disiapkan kalau nanti upgrade).
//
// CATATAN JUJUR: unsigned upload preset TIDAK bisa dipakai untuk MENGHAPUS file di
// Cloudinary — hapus butuh API secret, dan API secret tidak aman ditaruh di kode
// klien (siapa pun bisa buka DevTools dan pakai untuk hapus file orang lain).
// Jadi deleteProductPhoto() di products.js hanya membersihkan referensi URL dari
// Firestore; file fisiknya tetap ada di Cloudinary (tidak masalah untuk demo/tier
// gratis). Hapus file sungguhan butuh Cloud Function terpisah yang pegang API
// secret di server — itu pekerjaan lanjutan, bukan sekarang.
const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

export async function uploadImageToCloudinary(file) {
  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    throw new Error('Cloudinary belum dikonfigurasi — isi VITE_CLOUDINARY_CLOUD_NAME & VITE_CLOUDINARY_UPLOAD_PRESET di .env');
  }
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', UPLOAD_PRESET);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: 'POST',
    body: formData
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Upload foto gagal, coba lagi.');
  }
  const data = await res.json();
  return data.secure_url;
}
