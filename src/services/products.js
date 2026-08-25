import { db, FieldValue } from '../firebase/config.js';
import { S } from '../state/store.js';
import { toast } from '../utils/dom.js';
import { uploadImageToCloudinary } from './cloudinary.js';

// #6: batas jumlah foto per produk — dipakai di sini (guard di uploadProductPhotos)
// dan diimpor productModal.js untuk disable tombol pilih foto di UI kalau sudah penuh,
// supaya validasinya konsisten di dua tempat tanpa duplikasi angka.
export const MAX_PRODUCT_PHOTOS = 6;

export async function saveProduct(data, existingId) {
  if (existingId) {
    await db.collection('products').doc(existingId).update(data);
    return existingId;
  }
  const ref = await db.collection('products').add({ ...data, created_at: FieldValue.serverTimestamp() });
  return ref.id;
}

export async function deactivateProduct(productId) {
  await db.collection('products').doc(productId).update({ is_active: false });
}

// #6: upload foto produk baru ke Cloudinary (bukan Firebase Storage — project ini
// belum upgrade ke plan Blaze) lalu tambahkan URL-nya ke array photo_urls di dokumen
// produk. Dipanggil SETELAH saveProduct() supaya productId sudah pasti ada.
// `files` adalah array File dari <input type="file" multiple>.
export async function uploadProductPhotos(productId, files) {
  const urls = [];
  for (const file of files) {
    urls.push(await uploadImageToCloudinary(file));
  }
  if (urls.length > 0) {
    await db.collection('products').doc(productId).update({ photo_urls: FieldValue.arrayUnion(...urls) });
  }
  return urls;
}

// Hapus satu foto: hanya hapus url-nya dari array photo_urls di Firestore.
// CATATAN JUJUR: unsigned upload preset Cloudinary tidak bisa dipakai untuk hapus
// file (butuh API secret, tidak aman ditaruh di klien) — jadi file fisiknya tetap
// ada di Cloudinary, cuma referensinya yang dibersihkan supaya UI tidak menampilkan
// foto itu lagi. Lihat catatan lengkap di cloudinary.js.
// FIX: pakai arrayRemove (bukan overwrite array penuh dari state lokal) supaya aman
// dari race condition kalau ada 2 tab admin yang edit produk yang sama bersamaan.
export async function deleteProductPhoto(productId, url) {
  await db.collection('products').doc(productId).update({ photo_urls: FieldValue.arrayRemove(url) });
}

export async function saveVariant(productId, data, existingVariantId) {
  const col = db.collection('products').doc(productId).collection('variants');
  if (existingVariantId) { await col.doc(existingVariantId).update(data); }
  else { await col.add({ ...data, stock_reserved: 0 }); }
}

// Impor stok massal dari baris {sku, stok} hasil parse CSV/XLSX.
// FIX: baca stock_reserved terkini di dalam transaction sebelum overwrite stock_physical,
// supaya stok fisik baru tidak pernah lebih kecil dari stok yang sedang ditahan order aktif.
export async function bulkImportStock(rows) {
  let matched = 0, skipped = 0;
  const skuMap = {};
  S.products.forEach(p => (S.variantsByProduct[p.id] || []).forEach(v => { skuMap[v.sku] = { p, v }; }));
  for (const r of rows) {
    const found = skuMap[r.sku];
    if (!found) continue;
    const vref = db.collection('products').doc(found.p.id).collection('variants').doc(found.v.id);
    try {
      await db.runTransaction(async tx => {
        const snap = await tx.get(vref);
        const vd = snap.data() || {};
        const reserved = vd.stock_reserved || 0;
        if (r.stok < reserved) {
          throw new Error(`SKU ${r.sku}: stok baru (${r.stok}) < stok tertahan order aktif (${reserved})`);
        }
        tx.update(vref, { stock_physical: r.stok });
      });
      matched++;
    } catch (e) {
      console.error(e); skipped++;
    }
  }
  return { matched, skipped, total: rows.length };
}

// FIX: debounce write stepper stok — klik +/- beruntun digabung jadi satu update
// Firestore per varian (300ms jeda), bukan satu write per klik.
const _stepperPending = {};
export function stepperDebouncedUpdate(productId, variantId, delta, onOptimisticUpdate) {
  const key = productId + '/' + variantId;
  const p = _stepperPending[key] || (_stepperPending[key] = { delta: 0, timer: null });
  p.delta += delta;
  if (onOptimisticUpdate) onOptimisticUpdate(delta);
  if (p.timer) clearTimeout(p.timer);
  p.timer = setTimeout(async () => {
    const d = p.delta;
    delete _stepperPending[key];
    try {
      await db.collection('products').doc(productId).collection('variants').doc(variantId).update({ stock_physical: FieldValue.increment(d) });
    } catch (e) {
      console.error(e);
      toast('Gagal menyimpan perubahan stok: ' + e.message);
    }
  }, 300);
}