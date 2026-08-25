import { el, toast } from '../../utils/dom.js';
import { roleLabel } from '../../utils/format.js';
import { S } from '../../state/store.js';
import { db } from '../../firebase/config.js';

export function renderTim(content) {
  content.appendChild(el(`<div class="section-title"><h2>Manajemen Tim & Role</h2></div>`));
  content.appendChild(el(`<p class="muted">Atur role akses (RBAC). Reseller tidak dapat melihat data margin atau pelanggan reseller lain.</p>`));
  S.allUsers.forEach(u => {
    const c = el(`<div class="card" style="display:flex;justify-content:space-between;align-items:center">
      <div><b style="font-size:13.5px">${u.name}</b><div class="muted">${u.email} · ${u.phone || '-'}</div></div>
      <select style="padding:8px;border-radius:8px;border:1.5px solid var(--color-border)">
        ${['owner', 'gudang', 'reseller', 'buyer'].map(r => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${roleLabel(r)}</option>`).join('')}
      </select>
    </div>`);
    c.querySelector('select').onchange = async (e) => {
      await db.collection('users').doc(u.id).update({ role: e.target.value });
      toast(`Role ${u.name} diubah ke ${roleLabel(e.target.value)}`);
    };
    content.appendChild(c);
  });
}
