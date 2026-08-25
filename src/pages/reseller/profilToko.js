import { $, el, toast } from '../../utils/dom.js';
import { S } from '../../state/store.js';
import { saveStoreProfile } from '../../services/store.js';

export function renderProfilToko(content) {
  const st = S.profile.store || {};
  content.appendChild(el(`<div class="section-title"><h2>Profil Toko</h2></div>`));
  content.appendChild(el(`<p class="muted">Identitas ini dipakai sebagai pengirim saat kamu memilih "Kirim atas nama toko sendiri" (white-label dropship) di checkout.</p>`));
  const card = el(`<div class="card">
    <div class="field"><label>Nama Toko</label><input id="stName" value="${st.store_name || ''}" placeholder="Contoh: Ayu Hijab Store"></div>
    <div class="field"><label>URL Logo Toko</label><input id="stLogo" value="${st.store_logo_url || ''}" placeholder="https://..."></div>
    <div class="field"><label>Nama Pengirim</label><input id="stSenderName" value="${st.sender_name || ''}" placeholder="Nama kamu / admin toko"></div>
    <div class="field"><label>No. WhatsApp Pengirim</label><input id="stSenderPhone" value="${st.sender_phone || ''}" placeholder="08xxxxxxxxxx"></div>
    <div class="field"><label>Alamat Pengirim</label><textarea id="stSenderAddr" rows="2" placeholder="Alamat lengkap toko/gudang kamu...">${st.sender_address || ''}</textarea></div>
    <div class="row">
      <div class="field"><label>Instagram</label><input id="stIg" value="${st.instagram || ''}" placeholder="@namatoko"></div>
      <div class="field"><label>TikTok</label><input id="stTiktok" value="${st.tiktok || ''}" placeholder="@namatoko"></div>
    </div>
    <button class="btn btn-primary" id="stSave">Simpan Profil Toko</button>
  </div>`);
  content.appendChild(card);
  $('#stSave', card).onclick = async () => {
    const storeName = $('#stName', card).value.trim();
    if (!storeName) { toast('Nama toko wajib diisi'); return; }
    const btn = $('#stSave', card); btn.disabled = true; btn.textContent = 'Menyimpan…';
    try {
      const data = {
        store_name: storeName,
        store_logo_url: $('#stLogo', card).value.trim(),
        sender_name: $('#stSenderName', card).value.trim(),
        sender_phone: $('#stSenderPhone', card).value.trim(),
        sender_address: $('#stSenderAddr', card).value.trim(),
        instagram: $('#stIg', card).value.trim(),
        tiktok: $('#stTiktok', card).value.trim()
      };
      await saveStoreProfile(data);
      toast('Profil toko tersimpan.');
    } catch (e) {
      toast(e.message);
    } finally {
      btn.disabled = false; btn.textContent = 'Simpan Profil Toko';
    }
  };
}
