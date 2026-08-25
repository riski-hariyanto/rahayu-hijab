export const S = {
  user: null,          // firebase auth user
  profile: null,       // users/{uid} doc
  route: 'loading',
  products: [],
  variantsByProduct: {},
  orders: [],
  allUsers: [],
  cart: [],            // [{productId, variantId, qty}]
  refCode: null,
  unsub: [],
  variantUnsubs: {},   // {productId: unsubFn} — listener varian per produk, di-unsub sebelum daftar ulang
  activeTab: 'katalog',
  activeSubTab: null,
  _authMode: 'login',
  // REDESIGN: state UI murni untuk Home storefront (search + kategori) —
  // client-only, tidak pernah ditulis ke Firestore, tidak mempengaruhi
  // business logic apa pun. Direset ke default saat logout lewat clearSubs()
  // tidak perlu disentuh karena tidak sensitif per-akun.
  homeSearchQuery: '',
  homeCategory: 'Semua'
};

export function clearSubs() {
  S.unsub.forEach(u => u()); S.unsub = [];
  Object.values(S.variantUnsubs).forEach(u => u());
  S.variantUnsubs = {};
}

// PROPOSAL FLOW #1 (Keranjang -> Checkout -> Pesanan): dipanggil dari
// checkoutModal.js SEGERA setelah submitOrder() sukses — supaya order baru
// langsung terlihat di tab Pesanan tanpa menunggu onSnapshot Firestore, yang
// bisa terasa delay beberapa saat (transaction tidak dapat local-cache echo
// seperti write biasa). Order ini nanti otomatis "ditimpa" versi resmi dari
// Firestore begitu listener pesanan (services/sync.js) menerimanya — lihat
// _pending flag di sana.
export function prependOptimisticOrder(order) {
  S.orders = [order, ...S.orders.filter(o => o.id !== order.id)];
}