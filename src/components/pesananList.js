import { el } from '../utils/dom.js';
import { statusLabel } from '../utils/format.js';
import { S } from '../state/store.js';
import { orderCard } from './orderCard.js';

export function renderPesananList(content, role) {
  content.appendChild(el(`<div class="section-title"><h2>Pesanan</h2></div>`));
  let list = S.orders;
  if (role === 'gudang') { list = list.filter(o => ['Processing', 'Shipped'].includes(o.status)); }
  else if (role === 'reseller') { list = list.filter(o => o.reseller_id === S.user.uid || o.user_id === S.user.uid); }
  else if (role === 'buyer') { list = list.filter(o => o.user_id === S.user.uid); }

  const tabs = el(`<div class="tabs" id="pTabs"></div>`);
  const filters = role === 'gudang' ? ['Semua', 'Processing', 'Shipped'] : ['Semua', 'Pending Payment', 'Payment Submitted', 'Processing', 'Shipped', 'Completed', 'Cancelled'];
  let active = 'Semua';
  filters.forEach(f => {
    const b = el(`<button class="${f === active ? 'active' : ''}">${f === 'Semua' ? 'Semua' : statusLabel(f)}</button>`);
    b.onclick = () => { active = f; tabs.querySelectorAll('button').forEach(x => x.classList.remove('active')); b.classList.add('active'); paintList(); };
    tabs.appendChild(b);
  });
  content.appendChild(tabs);
  const listBox = el(`<div></div>`); content.appendChild(listBox);

  function paintList() {
    listBox.innerHTML = '';
    const filtered = active === 'Semua' ? list : list.filter(o => o.status === active);
    if (filtered.length === 0) { listBox.appendChild(el(`<div class="empty"><div class="big">📦</div>Belum ada pesanan di kategori ini.</div>`)); return; }
    filtered.forEach(o => listBox.appendChild(orderCard(o, role)));
  }
  paintList();
}
