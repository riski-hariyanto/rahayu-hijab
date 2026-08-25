import { $, el } from './utils/dom.js';
import { S } from './state/store.js';
import { screenAuth } from './pages/auth/screenAuth.js';
import { topbar } from './components/topbar.js';
import { bottomNav } from './components/bottomNav.js';

import { renderOwnerDashboard } from './pages/owner/dashboard.js';
import { renderProdukAdmin } from './pages/owner/produkAdmin.js';
import { renderTim } from './pages/owner/tim.js';
import { renderLaporan } from './pages/owner/laporan.js';
import { renderWithdrawalRequests } from './pages/owner/withdrawalRequests.js';
import { renderStokGudang } from './pages/gudang/stokGudang.js';
import { renderPesananList } from './components/pesananList.js';
import { renderKatalog } from './pages/buyer/katalog.js';
import { renderKeranjang } from './pages/buyer/keranjang.js';
import { renderProfil } from './pages/buyer/profil.js';

export function render() {
  const app = $('#app');
  if (!app) return;
  app.innerHTML = '';
  if (S.route === 'loading') { app.appendChild(screenLoading()); return; }
  if (!S.user || !S.profile) { app.appendChild(screenAuth()); return; }
  app.appendChild(screenShell());
}

export function go(route, tab) {
  S.route = route;
  if (tab) S.activeTab = tab;
  render();
}

function screenLoading() {
  return el(`<div class="center-screen"><div style="text-align:center;color:var(--color-text)"><div class="spinner"></div><div style="margin-top:14px;font-size:15px">Memuat Hijab Ayu…</div></div></div>`);
}

function screenShell() {
  const role = String(S.profile?.role || 'buyer').toLowerCase();
  const box = el(`<div id="app-container" class="app-role-${safeClass(role)}" data-role="${safeAttr(role)}"></div>`);

  const top = el(`<div class="app-topbar"></div>`);
  top.appendChild(topbar());

  const content = el(`<main class="main-content" id="main-content" tabindex="-1" data-mode="${isShoppingRole(role) ? 'shopping' : 'operations'}"><div class="page-content" id="content"></div></main>`);

  const nav = el(`<div class="app-bottom-nav"></div>`);
  nav.appendChild(bottomNav(role));

  box.append(top, content, nav);
  renderTabContent(content.querySelector('#content'), role);

  requestAnimationFrame(() => content.scrollTo({ top: 0, behavior: 'auto' }));
  return box;
}

function renderTabContent(content, role) {
  const tab = S.activeTab;
  if (role === 'owner') {
    if (tab === 'dashboard') return renderOwnerDashboard(content);
    if (tab === 'produk') return renderProdukAdmin(content);
    if (tab === 'pesanan') return renderPesananList(content, 'owner');
    if (tab === 'withdrawal') return renderWithdrawalRequests(content);
    if (tab === 'tim') return renderTim(content);
    if (tab === 'laporan') return renderLaporan(content);
  }
  if (role === 'gudang') {
    if (tab === 'pesanan') return renderPesananList(content, 'gudang');
    if (tab === 'stok') return renderStokGudang(content);
  }
  if (role === 'reseller' || role === 'buyer') {
    if (tab === 'katalog') return renderKatalog(content, role);
    if (tab === 'keranjang') return renderKeranjang(content, role);
    if (tab === 'pesanan') return renderPesananList(content, role);
    // REDESIGN: hub bisnis reseller (profil toko/dompet/referral) sekarang
    // hidup di dalam renderProfil() (tab Akun), lihat bottomNav.js untuk catatan.
    if (tab === 'akun') return renderProfil(content, role);
  }
  content.appendChild(el(`<div class="empty-state clean-card"><h3>Halaman tidak ditemukan</h3><p>Silakan pilih menu lain.</p></div>`));
}

function isShoppingRole(role) { return role === 'buyer' || role === 'reseller'; }
function safeClass(value) { return String(value).replace(/[^a-z0-9_-]/gi, ''); }
function safeAttr(value) { return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }