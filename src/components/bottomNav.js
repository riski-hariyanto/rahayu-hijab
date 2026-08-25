import { el } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { S } from '../state/store.js';
import { render } from '../app.js';

// REDESIGN NOTE: sebelumnya reseller punya tab terpisah "Toko" (hub ke Profil
// Toko/Dompet/Referral). Mengikuti dokumen redesign §K/§L, hub bisnis reseller
// sekarang hidup di dalam tab Akun (lihat pages/buyer/profil.js yang sudah
// dibuat role-aware) — supaya struktur navigasi konsisten dengan buyer
// (Beranda|Keranjang|Pesanan|Akun) dan tidak menambah tab baru di luar mockup.
// Data & fungsi (renderProfilToko/renderDompet/renderReferralDashboard) TIDAK
// diubah — hanya titik masuknya yang pindah dari bottom-nav ke menu Akun.
export function navConfig(role) {
  if (role === 'owner') return [
    { k: 'dashboard', ic: 'dashboard', label: 'Beranda' },
    { k: 'produk', ic: 'box', label: 'Produk' },
    { k: 'pesanan', ic: 'receipt', label: 'Pesanan' },
    { k: 'withdrawal', ic: 'wallet', label: 'Dana' },
    { k: 'tim', ic: 'team', label: 'Tim' },
    { k: 'laporan', ic: 'chart', label: 'Laporan' },
  ];

  if (role === 'gudang') return [
    { k: 'pesanan', ic: 'receipt', label: 'Pesanan' },
    { k: 'stok', ic: 'box', label: 'Stok' },
  ];

  // buyer & reseller: struktur navigasi identik (Beranda menampilkan harga
  // sesuai role — lihat components/productCard.js), sesuai dokumen redesign.
  return [
    { k: 'katalog', ic: 'home', label: 'Beranda' },
    { k: 'keranjang', ic: 'cart', label: 'Keranjang' },
    { k: 'pesanan', ic: 'receipt', label: 'Pesanan' },
    { k: 'akun', ic: 'user', label: 'Akun' },
  ];
}

// Jumlah pesanan yang butuh tindakan dari role ini — dipakai untuk badge tab
// Pesanan. Diturunkan dari S.orders yang SUDAH difilter per role oleh
// services/sync.js (lihat subscribeOrders()), bukan angka buatan.
function actionableOrderCount(role) {
  if (role === 'buyer' || role === 'reseller') {
    return S.orders.filter(o => o.status === 'Pending Payment' || o.status === 'Shipped').length;
  }
  if (role === 'owner') {
    return S.orders.filter(o => o.status === 'Payment Submitted').length;
  }
  if (role === 'gudang') {
    return S.orders.filter(o => o.status === 'Processing').length;
  }
  return 0;
}

export function bottomNav(role) {
  const items = navConfig(role);
  if (!items.find(i => i.k === S.activeTab)) S.activeTab = items[0].k;

  const nav = el(`<nav class="bottomnav" aria-label="Navigasi utama"></nav>`);
  const pesananBadge = actionableOrderCount(role);

  items.forEach(item => {
    const cartCount = item.k === 'keranjang'
      ? S.cart.reduce((total, cartItem) => total + cartItem.qty, 0)
      : 0;
    const badgeCount = item.k === 'pesanan' ? pesananBadge : cartCount;

    const button = el(`
      <button
        type="button"
        class="${S.activeTab === item.k ? 'active' : ''}"
        aria-current="${S.activeTab === item.k ? 'page' : 'false'}"
      >
        <span class="ic" aria-hidden="true">${icon(item.ic)}${badgeCount > 0 ? `<span class="nav-badge-count">${badgeCount > 9 ? '9+' : badgeCount}</span>` : ''}</span>
        <span>${item.label}</span>
      </button>
    `);

    button.onclick = () => {
      S.activeTab = item.k;
      S.activeSubTab = null;
      render();
    };

    nav.appendChild(button);
  });

  return nav;
}