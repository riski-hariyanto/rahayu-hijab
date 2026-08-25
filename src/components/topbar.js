import { el } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { S } from '../state/store.js';
import { doLogout } from '../services/auth.js';
import { openNotificationPanel } from './notificationPanel.js';
import { getNotifications } from '../utils/notifications.js';

// REDESIGN — header premium minimal: brand + notifikasi + logout.
// Tidak ada hamburger/menu drawer (bottom navigation adalah navigasi utama).
// Role tidak lagi ditampilkan sebagai badge di header (supaya header tidak
// penuh) — role tetap terlihat di halaman Akun.
export function topbar() {
  const notifCount = getNotifications(S).length;
  const bar = el(`
    <div class="topbar">
      <div class="brand"><span class="swatch"></span>Hijab Ayu</div>
      <div style="display:flex;align-items:center;gap:8px">
        <button class="icon-btn" id="notifBtn" aria-label="Notifikasi">
          ${icon('bell')}
          ${notifCount > 0 ? '<span class="nav-badge-dot"></span>' : ''}
        </button>
        <button class="icon-btn" id="logoutBtn" aria-label="Keluar">⏻</button>
      </div>
    </div>
  `);
  bar.querySelector('#notifBtn').onclick = openNotificationPanel;
  bar.querySelector('#logoutBtn').onclick = doLogout;
  return bar;
}