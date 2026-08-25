import { $, el, openModal, toast } from '../../utils/dom.js';
import { saveProduct, deactivateProduct, uploadProductPhotos, deleteProductPhoto, MAX_PRODUCT_PHOTOS } from '../../services/products.js';

export function openProductModal(p) {
  const editing = !!p;
  // #6: dua sumber foto yang digabung di grid preview —
  //  - existingUrls: foto yang SUDAH ada di Storage/Firestore (produk edit). Hapus di sini
  //    langsung memanggil deleteProductPhoto() (real-time, tidak nunggu tombol Simpan) supaya
  //    tidak ada state "half-deleted" kalau modal ditutup paksa sebelum sempat disimpan.
  //  - pendingFiles: File baru yang dipilih user tapi BELUM diupload — baru benar-benar
  //    diupload ke Storage saat tombol Simpan ditekan (produk baru butuh id dulu, lihat
  //    komentar di uploadProductPhotos()).
  let existingUrls = editing ? [...(p.photo_urls || [])] : [];
  let pendingFiles = [];

  const modal = openModal(`
    <h3>${editing ? 'Edit Produk' : 'Produk Baru'}</h3>
    <div class="field"><label>Nama Produk</label><input id="mName" value="${p ? p.name : ''}" placeholder="Contoh: Voal Premium Ayu"></div>
    <div class="field"><label>Kategori</label><input id="mCat" value="${p ? p.category || '' : ''}" placeholder="Contoh: Hijab Voal"></div>
    <div class="field"><label>Deskripsi</label><textarea id="mDesc" rows="2" placeholder="Deskripsi singkat...">${p ? p.description || '' : ''}</textarea></div>
    <div class="row">
      <div class="field"><label>Harga Retail (Buyer)</label><input id="mRetail" type="number" value="${p ? p.retail_price : ''}" placeholder="55000"></div>
      <div class="field"><label>Harga Reseller</label><input id="mReseller" type="number" value="${p ? p.reseller_price : ''}" placeholder="42000"></div>
    </div>
    <div class="muted" style="margin-bottom:12px">Margin komisi reseller = Harga Retail − Harga Reseller, otomatis dihitung per transaksi (BR-01).</div>
    <div class="field">
      <label>Foto Produk (maks ${MAX_PRODUCT_PHOTOS})</label>
      <div id="mPhotoGrid" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px"></div>
      <input id="mPhotoInput" type="file" accept="image/*" multiple>
      <div class="muted" style="margin-top:4px">Foto pertama jadi foto utama di katalog. Bisa pilih beberapa sekaligus.</div>
    </div>
    <button class="btn btn-primary" id="mSave">${editing ? 'Simpan Perubahan' : 'Buat Produk'}</button>
    ${editing ? `<button class="btn btn-danger" id="mDeactivate" style="margin-top:8px">Nonaktifkan Produk</button>` : ''}
  `);

  const grid = $('#mPhotoGrid', modal);
  const fileInput = $('#mPhotoInput', modal);

  function totalCount() { return existingUrls.length + pendingFiles.length; }

  function renderGrid() {
    grid.innerHTML = '';
    existingUrls.forEach((url) => {
      const cell = el(`<div style="position:relative;width:60px;height:60px;border-radius:8px;overflow:hidden;border:1px solid var(--color-border)">
        <img src="${url}" style="width:100%;height:100%;object-fit:cover;display:block">
        <button type="button" style="position:absolute;top:2px;right:2px;width:18px;height:18px;border-radius:50%;border:none;background:rgba(0,0,0,.6);color:#fff;font-size:11px;line-height:1;cursor:pointer">×</button>
      </div>`);
      cell.querySelector('button').onclick = async () => {
        // foto ini sudah tersimpan di Storage (produk lama) — hapus permanen sekarang,
        // bukan menunggu tombol Simpan, supaya tidak jadi file "yatim" kalau modal ditutup.
        try {
          await deleteProductPhoto(p.id, url);
          existingUrls = existingUrls.filter(u => u !== url);
          renderGrid();
          toast('Foto dihapus');
        } catch (e) {
          toast('Gagal menghapus foto: ' + e.message);
        }
      };
      grid.appendChild(cell);
    });
    pendingFiles.forEach((file, idx) => {
      const objUrl = URL.createObjectURL(file);
      const cell = el(`<div style="position:relative;width:60px;height:60px;border-radius:8px;overflow:hidden;border:1px dashed var(--color-text)">
        <img src="${objUrl}" style="width:100%;height:100%;object-fit:cover;display:block">
        <button type="button" style="position:absolute;top:2px;right:2px;width:18px;height:18px;border-radius:50%;border:none;background:rgba(0,0,0,.6);color:#fff;font-size:11px;line-height:1;cursor:pointer">×</button>
      </div>`);
      cell.querySelector('button').onclick = () => {
        // belum diupload sama sekali — cukup dibuang dari state lokal, tidak ada yang
        // perlu dibersihkan di Storage/Firestore.
        pendingFiles.splice(idx, 1);
        renderGrid();
      };
      grid.appendChild(cell);
    });
    fileInput.disabled = totalCount() >= MAX_PRODUCT_PHOTOS;
  }
  renderGrid();

  fileInput.onchange = () => {
    const room = MAX_PRODUCT_PHOTOS - totalCount();
    const chosen = Array.from(fileInput.files || []);
    if (chosen.length > room) {
      toast(`Maks ${MAX_PRODUCT_PHOTOS} foto — cuma ${room} slot tersisa, sisanya diabaikan`);
    }
    pendingFiles.push(...chosen.slice(0, room));
    fileInput.value = ''; // reset supaya file yang sama bisa dipilih ulang lain kali kalau perlu
    renderGrid();
  };

  $('#mSave', modal).onclick = async () => {
    const data = {
      name: $('#mName', modal).value.trim(),
      category: $('#mCat', modal).value.trim(),
      description: $('#mDesc', modal).value.trim(),
      retail_price: Number($('#mRetail', modal).value) || 0,
      reseller_price: Number($('#mReseller', modal).value) || 0,
      is_active: true
    };
    if (!data.name) { toast('Nama produk wajib diisi'); return; }
    const btn = $('#mSave', modal); btn.disabled = true;
    try {
      const productId = await saveProduct(data, editing ? p.id : null);
      if (pendingFiles.length > 0) {
        btn.textContent = 'Mengupload foto…';
        await uploadProductPhotos(productId, pendingFiles);
      }
      toast('Produk tersimpan'); modal.remove();
    } catch (e) {
      toast('Gagal menyimpan produk: ' + e.message);
      btn.disabled = false; btn.textContent = editing ? 'Simpan Perubahan' : 'Buat Produk';
    }
  };
  if (editing) {
    $('#mDeactivate', modal).onclick = async () => {
      await deactivateProduct(p.id);
      toast('Produk dinonaktifkan'); modal.remove();
    };
  }
}
