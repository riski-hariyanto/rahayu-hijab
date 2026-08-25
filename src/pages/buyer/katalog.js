import { el } from '../../utils/dom.js';
import { icon } from '../../utils/icons.js';
import { S } from '../../state/store.js';
import { renderProductCard } from '../../components/productCard.js';

// REDESIGN — Beranda (dulu "Katalog Produk"). Struktur mengikuti dokumen
// redesign §D: Search → Hero → Kategori → Rekomendasi → Terbaru → Semua Produk.
// Business logic produk/varian/stok TIDAK diubah — hanya cara menyusun &
// menyaringnya di UI. Pencarian & filter kategori adalah state client-only
// (S.homeSearchQuery / S.homeCategory), tidak pernah dikirim ke Firestore.
export function renderKatalog(content, role) {
  content.innerHTML = '';

  if (S.products.length === 0) {
    content.appendChild(el(`<div class="section-title"><h2>Beranda</h2></div>`));
    content.appendChild(el(`<div class="empty"><div class="big">🧕</div>Belum ada produk tersedia.</div>`));
    return;
  }

  // ---- Search bar ----
  const searchBar = el(`
    <div class="home-search">
      <span class="ic">${icon('search')}</span>
      <input type="text" placeholder="Cari hijab, warna, atau produk" value="${escapeAttr(S.homeSearchQuery)}" aria-label="Cari produk">
      ${S.homeSearchQuery ? `<button type="button" aria-label="Hapus pencarian">✕</button>` : ''}
    </div>
  `);
  content.appendChild(searchBar);

  // ---- Hero banner ----
  const hero = el(`
    <div class="home-hero">
      <div class="home-hero-eyebrow">New Collection</div>
      <div class="home-hero-title">Elegan di Setiap Langkahmu</div>
      <div class="home-hero-sub">Hijab premium dengan kualitas terbaik, dipilih khusus untukmu.</div>
      <button type="button" class="btn">Belanja Sekarang</button>
    </div>
  `);
  content.appendChild(hero);

  // ---- Category shortcuts (dinamis dari data produk asli) ----
  const categories = ['Semua', ...Array.from(new Set(S.products.map(p => p.category).filter(Boolean)))];
  const catScroll = el(`<div class="category-scroll"></div>`);
  categories.forEach(cat => {
    const chip = el(`
      <button type="button" class="category-chip ${S.homeCategory === cat ? 'active' : ''}">
        <span class="cat-ic">${cat === 'Semua' ? '✨' : cat.charAt(0).toUpperCase()}</span>
        <span class="cat-label">${cat}</span>
      </button>
    `);
    chip.onclick = () => {
      S.homeCategory = cat;
      catScroll.querySelectorAll('.category-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      refreshGrid();
    };
    catScroll.appendChild(chip);
  });
  content.appendChild(catScroll);

  // ---- Rekomendasi Untukmu ----
  // Buyer: kurasi urutan katalog apa adanya (tidak ada sinyal personalisasi
  // nyata yang tersedia client-side). Reseller: diurutkan dari potensi
  // margin tertinggi — data nyata (retail - reseller price), bukan buatan.
  const recommended = [...S.products]
    .filter(p => p.is_active !== false)
    .sort((a, b) => role === 'reseller'
      ? ((b.retail_price || 0) - (b.reseller_price || 0)) - ((a.retail_price || 0) - (a.reseller_price || 0))
      : 0)
    .slice(0, 6);
  if (recommended.length > 0) {
    content.appendChild(el(`<div class="section-title"><h2>Rekomendasi Untukmu</h2></div>`));
    const recGrid = el(`<div class="product-grid" style="margin-bottom:22px"></div>`);
    recommended.forEach(p => recGrid.appendChild(renderProductCard(p, role)));
    content.appendChild(recGrid);
  }

  // ---- Terbaru (berdasarkan created_at asli, bukan urutan acak) ----
  const newest = [...S.products]
    .filter(p => p.is_active !== false && p.created_at)
    .sort((a, b) => toMillis(b.created_at) - toMillis(a.created_at))
    .slice(0, 6);
  if (newest.length > 0) {
    content.appendChild(el(`<div class="section-title"><h2>Koleksi Terbaru</h2></div>`));
    const newGrid = el(`<div class="product-grid" style="margin-bottom:22px"></div>`);
    newest.forEach(p => newGrid.appendChild(renderProductCard(p, role)));
    content.appendChild(newGrid);
  }

  // ---- Semua Produk (grid utama — target pencarian & filter kategori) ----
  content.appendChild(el(`<div class="section-title"><h2>Semua Produk</h2></div>`));
  const grid = el(`<div class="product-grid" id="homeMainGrid"></div>`);
  content.appendChild(grid);

  function matchesQuery(p, q) {
    if (!q) return true;
    const needle = q.toLowerCase();
    return (p.name || '').toLowerCase().includes(needle)
      || (p.category || '').toLowerCase().includes(needle)
      || (S.variantsByProduct[p.id] || []).some(v => (v.sku || '').toLowerCase().includes(needle));
  }

  function refreshGrid() {
    const q = S.homeSearchQuery.trim();
    const filtered = S.products.filter(p =>
      (S.homeCategory === 'Semua' || p.category === S.homeCategory) && matchesQuery(p, q)
    );
    grid.innerHTML = '';
    if (filtered.length === 0) {
      grid.replaceWith(el(`<div class="empty" id="homeMainGrid"><div class="big">🔍</div>Tidak ada produk yang cocok dengan pencarianmu.</div>`));
      return;
    }
    filtered.forEach(p => grid.appendChild(renderProductCard(p, role)));
  }

  // Input pencarian mengubah state lalu HANYA me-refresh grid (bukan render
  // ulang seluruh halaman) supaya fokus/kursor di input tidak hilang saat
  // mengetik.
  const input = searchBar.querySelector('input');
  input.addEventListener('input', () => {
    S.homeSearchQuery = input.value;
    const clearBtn = searchBar.querySelector('button');
    if (S.homeSearchQuery && !clearBtn) {
      const btn = el(`<button type="button" aria-label="Hapus pencarian">✕</button>`);
      btn.onclick = () => { S.homeSearchQuery = ''; input.value = ''; input.focus(); refreshGrid(); btn.remove(); };
      searchBar.appendChild(btn);
    } else if (!S.homeSearchQuery && clearBtn) {
      clearBtn.remove();
    }
    refreshGrid();
  });
  const existingClear = searchBar.querySelector('button');
  if (existingClear) {
    existingClear.onclick = () => { S.homeSearchQuery = ''; input.value = ''; input.focus(); refreshGrid(); existingClear.remove(); };
  }

  hero.querySelector('button').onclick = () => {
    grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  refreshGrid();
}

function toMillis(ts) {
  if (!ts) return 0;
  return ts.toDate ? ts.toDate().getTime() : new Date(ts).getTime();
}

function escapeAttr(value) {
  return String(value ?? '').replaceAll('"', '&quot;');
}