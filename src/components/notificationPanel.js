import { el, openModal } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { S } from '../state/store.js';
import { render } from '../app.js';
import { getNotifications, formatNotifTime } from '../utils/notifications.js';

export function openNotificationPanel() {
  const items = getNotifications(S);
  const modal = openModal(`
    <h3>Notifikasi</h3>
    <div id="notifList" class="menu-list" style="margin-bottom:0"></div>
  `);
  const list = modal.querySelector('#notifList');
  if (items.length === 0) {
    list.appendChild(el(`<div class="empty muted" style="padding:24px 0"><div class="big">${icon('bell')}</div>Tidak ada notifikasi baru.</div>`));
    return;
  }
  items.forEach(n => {
    const row = el(`<button type="button" class="menu-row" style="text-align:left">
      <span class="menu-icon">${icon('bell')}</span>
      <span class="menu-body">
        <span class="menu-title">${n.title}</span>
        <span class="menu-subtitle">${n.subtitle}${n.created_at ? ' · ' + formatNotifTime(n.created_at) : ''}</span>
      </span>
      <span class="menu-chevron">${icon('chevronRight')}</span>
    </button>`);
    row.onclick = () => { modal.remove(); S.activeTab = n.tab; S.activeSubTab = null; render(); };
    list.appendChild(row);
  });
}