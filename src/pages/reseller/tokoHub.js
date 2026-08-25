import { el, toast } from '../../utils/dom.js';
import { icon } from '../../utils/icons.js';
import { S } from '../../state/store.js';
import { renderProfilToko } from './profilToko.js';
import { renderDompet } from './dompet.js';
import { renderReferralDashboard } from './referralDashboard.js';

const SUB_PAGES = {
  profil: { title: 'Profil Toko', render: renderProfilToko },
  dompet: { title: 'Dompet Komisi', render: renderDompet },
  referral: { title: 'Referral & Komisi', render: renderReferralDashboard },
};

export function renderTokoHub(content) {
  const sub = S.activeSubTab && SUB_PAGES[S.activeSubTab] ? S.activeSubTab : null;

  if (sub) {
    const back = el(`<button type="button" class="back-row"><span class="ic">${icon('chevronRight')}</span>Kembali ke Toko</button>`);
    back.onclick = () => { S.activeSubTab = null; renderTokoHub(content); };
    content.innerHTML = '';
    content.appendChild(back);
    SUB_PAGES[sub].render(content);
    return;
  }

  content.innerHTML = '';
  const store = S.profile.store || {};
  const link = `${location.origin}${location.pathname}?ref=${S.user.uid}`;

  content.appendChild(el(`<div class="section-title"><h2>Toko</h2></div>`));

  content.appendChild(el(`<div class="store-header-card">
    <div class="store-name">${store.store_name || 'Toko Kamu'}</div>
    <div class="store-sub">${store.store_name ? 'Reseller aktif' : 'Lengkapi profil toko untuk white-label dropship'}</div>
  </div>`));

  const menu = el(`<div class="menu-list"></div>`);
  content.appendChild(menu);

  const rows = [
    { key: 'profil', icon: 'user', title: 'Profil Toko', subtitle: 'Kelola identitas tokomu' },
    { key: 'dompet', icon: 'wallet', title: 'Dompet Komisi', subtitle: 'Saldo, riwayat & tarik dana' },
    { key: 'referral', icon: 'link', title: 'Referral', subtitle: 'Bagikan link & lihat komisi' },
  ];

  rows.forEach(row => {
    const btn = el(`<button type="button" class="menu-row">
      <span class="menu-icon">${icon(row.icon)}</span>
      <span class="menu-body">
        <span class="menu-title">${row.title}</span>
        <span class="menu-subtitle">${row.subtitle}</span>
      </span>
      <span class="menu-chevron">${icon('chevronRight')}</span>
    </button>`);
    btn.onclick = () => { S.activeSubTab = row.key; renderTokoHub(content); };
    menu.appendChild(btn);
  });

  content.appendChild(el(`<div class="section-title" style="margin-top:18px"><h2 style="font-size:15px">Referral Saya</h2></div>`));
  const quickCard = el(`<div class="card">
    <div class="muted" style="margin-bottom:8px">Bagikan link tanpa membuka menu referral.</div>
    <div class="copybox"><span style="flex:1">${link}</span><button class="btn btn-gold btn-sm">Salin</button></div>
  </div>`);
  quickCard.querySelector('button').onclick = () => { navigator.clipboard.writeText(link); toast('Link disalin!'); };
  content.appendChild(quickCard);
}
