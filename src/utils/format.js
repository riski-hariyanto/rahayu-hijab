export const rupiah = (n) => 'Rp' + Math.round(n || 0).toLocaleString('id-ID');

export const fmtDate = (ts) => {
  if (!ts) return '-';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) +
    ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
};

export const uid8 = () => Math.random().toString(36).slice(2, 10);

export function statusLabel(s) {
  return {
    Draft: 'Draft',
    'Pending Payment': 'Menunggu Bayar',
    'Payment Submitted': 'Menunggu Verifikasi',
    Processing: 'Diproses',
    Shipped: 'Dikirim',
    Completed: 'Selesai',
    Cancelled: 'Dibatalkan'
  }[s] || s;
}

export function statusClass(s) {
  return 'status-' + s.replace(/\s/g, '');
}

export function waLink(phone, text) {
  const p = (phone || '').replace(/[^0-9]/g, '').replace(/^0/, '62');
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}

export function roleLabel(r) {
  return { owner: 'Owner', gudang: 'Gudang', reseller: 'Reseller', buyer: 'Buyer' }[r] || r;
}