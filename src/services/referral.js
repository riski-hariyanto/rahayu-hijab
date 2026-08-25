// Referral capture (cookie 30 hari via localStorage). Dipanggil sekali saat app start
// (lihat main.js) supaya ?ref=XXXX di URL langsung tersimpan sebelum user login/daftar.
export function captureReferral() {
  const params = new URLSearchParams(location.search);
  const ref = params.get('ref');
  if (ref) {
    localStorage.setItem('ha_ref', JSON.stringify({ code: ref, exp: Date.now() + 30 * 86400000 }));
  }
}

export function getReferral() {
  try {
    const raw = localStorage.getItem('ha_ref');
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (o.exp < Date.now()) { localStorage.removeItem('ha_ref'); return null; }
    return o.code;
  } catch (e) { return null; }
}