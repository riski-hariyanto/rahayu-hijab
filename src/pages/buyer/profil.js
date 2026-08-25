import { $, el } from '../../utils/dom.js';
import { icon } from '../../utils/icons.js';
import { rupiah, roleLabel } from '../../utils/format.js';
import { S } from '../../state/store.js';
import { doLogout } from '../../services/auth.js';
import { render } from '../../app.js';
import { openWithdrawModal } from '../../components/modals/withdrawModal.js';
import { openHelpModal } from '../../components/modals/helpModal.js';
import { renderProfilToko } from '../reseller/profilToko.js';
import { renderDompet } from '../reseller/dompet.js';
import { renderReferralDashboard } from '../reseller/referralDashboard.js';

// REDESIGN — Akun sekarang menjadi satu halaman untuk buyer MAUPUN reseller.
// Untuk reseller, ini menggantikan tab "Toko" yang lama: sub-halaman Profil
// Toko / Dompet Komisi / Referral yang sudah ada (business logic-nya sama
// persis, tidak disentuh) sekarang diakses lewat menu di sini, bukan lewat
// tab bottom-nav terpisah — mengikuti struktur navigasi 4-tab yang seragam
// (Beranda|Keranjang|Pesanan|Akun) di dokumen redesign.
const SUB_PAGES = {
  'profil-toko': { title: 'Profil Toko', render: renderProfilToko },
  dompet: { title: 'Dompet Komisi', render: renderDompet },
  referral: { title: 'Referral & Komisi', render: renderReferralDashboard },
};

function initials(name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('') || '?';
}

// Ringkasan bisnis reseller — SELURUHNYA dihitung dari S.orders (data nyata,
// sudah difilter per-reseller oleh services/sync.js), tidak ada angka buatan.
function resellerMonthSummary() {
  const now = new Date();
  const isThisMonth = (ts) => {
    if (!ts) return false;
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  };
  const referralOrders = S.orders.filter(o => o.reseller_id === S.user.uid && isThisMonth(o.created_at));
  const komisiBulanIni = referralOrders
    .filter(o => o.status === 'Completed')
    .reduce((a, o) => a + (o.items || []).reduce((s, i) => s + (i.commission_amount || 0) * i.qty, 0), 0);
  return { pesananBulanIni: referralOrders.length, komisiBulanIni };
}

export function renderProfil(content, role) {
  const sub = role === 'reseller' && S.activeSubTab && SUB_PAGES[S.activeSubTab] ? S.activeSubTab : null;

  if (sub) {
    const back = el(`<button type="button" class="back-row"><span class="ic">${icon('chevronRight')}</span>Kembali ke Akun</button>`);
    back.onclick = () => { S.activeSubTab = null; content.innerHTML = ''; renderProfil(content, role); };
    content.innerHTML = '';
    content.appendChild(back);
    SUB_PAGES[sub].render(content);
    return;
  }

  content.innerHTML = '';
  content.appendChild(el(`<div class="section-title"><h2>Akun</h2></div>`));

  content.appendChild(el(`<div class="account-header">
    <div class="account-avatar">${initials(S.profile.name)}</div>
    <div class="account-header-body">
      <div class="account-header-name">${S.profile.name}<span class="role-pill">${roleLabel(S.profile.role)}</span></div>
      <div class="account-header-meta">${S.profile.email}</div>
      <div class="account-header-meta">${S.profile.phone || 'No. WhatsApp belum diisi'}</div>
    </div>
  </div>`));

  const menuRows = [];

  if (role === 'reseller') {
    const balance = S.profile.wallet_balance || 0;
    const held = S.profile.wallet_held || 0;
    const available = balance - held;
    const { pesananBulanIni, komisiBulanIni } = resellerMonthSummary();

    const walletCard = el(`<div class="card" style="text-align:center;margin-bottom:14px">
      <div class="muted">Saldo Komisi (bisa ditarik)</div>
      <div style="font-size:26px;font-weight:800;color:var(--color-text);margin:6px 0;letter-spacing:-0.02em">${rupiah(available)}</div>
      <button class="btn btn-gold btn-sm" id="quickWithdraw" style="margin-top:4px">Tarik Saldo</button>
    </div>`);
    walletCard.querySelector('#quickWithdraw').onclick = () => openWithdrawModal();
    content.appendChild(walletCard);

    content.appendChild(el(`<div class="account-summary-grid">
      <div class="kpi"><div class="n">${pesananBulanIni}</div><div class="l">Pesanan Referral Bulan Ini</div></div>
      <div class="kpi"><div class="n">${rupiah(komisiBulanIni)}</div><div class="l">Komisi Bulan Ini (Settled)</div></div>
    </div>`));

    menuRows.push(
      { key: 'profil-toko', icon: 'user', title: 'Profil Toko', subtitle: 'Kelola identitas white-label dropship' },
      { key: 'dompet', icon: 'wallet', title: 'Dompet Komisi', subtitle: 'Saldo, riwayat & tarik dana' },
      { key: 'referral', icon: 'link', title: 'Referral', subtitle: 'Bagikan link & lihat komisi' },
    );
  }

  menuRows.push({ key: '__pesanan', icon: 'receipt', title: 'Pesanan Saya', subtitle: 'Lihat riwayat & status pesanan' });
  menuRows.push({ key: '__bantuan', icon: 'store', title: 'Pusat Bantuan', subtitle: 'Panduan belanja, pembayaran & komisi' });

  const menu = el(`<div class="menu-list"></div>`);
  menuRows.forEach(row => {
    const btn = el(`<button type="button" class="menu-row">
      <span class="menu-icon">${icon(row.icon)}</span>
      <span class="menu-body">
        <span class="menu-title">${row.title}</span>
        <span class="menu-subtitle">${row.subtitle}</span>
      </span>
      <span class="menu-chevron">${icon('chevronRight')}</span>
    </button>`);
    btn.onclick = () => {
      if (row.key === '__pesanan') { S.activeTab = 'pesanan'; S.activeSubTab = null; return render(); }
      if (row.key === '__bantuan') return openHelpModal();
      S.activeSubTab = row.key;
      renderProfil(content, role);
    };
    menu.appendChild(btn);
  });
  content.appendChild(menu);

  const out = el(`<button class="btn btn-outline">Keluar</button>`);
  out.onclick = doLogout;
  content.appendChild(out);
}