import { $, el } from '../../utils/dom.js';
import { S } from '../../state/store.js';
import { login, register, translateAuthError } from '../../services/auth.js';

export function screenAuth() {
  const wrapEl = el(`<div class="center-screen"><div style="width:100%;max-width:400px"></div></div>`);
  const box = wrapEl.firstElementChild;
  let mode = S._authMode || 'login';

  function paint() {
    box.innerHTML = `
      <div style="text-align:center;margin-bottom:22px">
        <div class="swatch" style="width:40px;height:40px;border-radius:12px;margin:0 auto 12px;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:800;color:#fff">HA</div>
        <h1 style="color:var(--color-text);margin:0 0 4px;font-size:24px;font-weight:800;letter-spacing:-0.02em">Hijab Ayu</h1>
        <div class="muted" style="color:var(--color-muted)">Reseller & Stock Portal</div>
      </div>
      <div class="card">
        <div class="tabs" style="margin-bottom:16px">
          <button data-m="login" class="${mode === 'login' ? 'active' : ''}">Masuk</button>
          <button data-m="register" class="${mode === 'register' ? 'active' : ''}">Daftar Akun</button>
        </div>
        <div id="authFields"></div>
        <button id="authSubmit" class="btn btn-primary" style="margin-top:4px">${mode === 'login' ? 'Masuk' : 'Daftar'}</button>
        <div id="authMsg" class="muted" style="margin-top:10px;text-align:center"></div>
      </div>
    `;
    const fields = $('#authFields', box);
    if (mode === 'login') {
      fields.innerHTML = `
        <div class="field"><label>Email</label><input id="fEmail" type="email" placeholder="nama@email.com"></div>
        <div class="field"><label>Password</label><input id="fPass" type="password" placeholder="••••••••"></div>
      `;
    } else {
      fields.innerHTML = `
        <div class="field"><label>Nama Lengkap</label><input id="fName" placeholder="Nama kamu"></div>
        <div class="field"><label>Email</label><input id="fEmail" type="email" placeholder="nama@email.com"></div>
        <div class="field"><label>No. WhatsApp</label><input id="fPhone" placeholder="08xxxxxxxxxx"></div>
        <div class="field"><label>Password</label><input id="fPass" type="password" placeholder="Minimal 6 karakter"></div>
        <div class="field"><label>Daftar sebagai</label>
          <select id="fRole">
            <option value="buyer">Buyer (Pembeli)</option>
            <option value="reseller">Reseller</option>
          </select>
          <div class="muted" style="margin-top:4px">Akun pertama yang terdaftar otomatis menjadi Owner. Role Gudang hanya bisa ditambahkan oleh Owner.</div>
        </div>
      `;
    }
    box.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { mode = b.dataset.m; S._authMode = mode; paint(); });
    $('#authSubmit', box).onclick = () => submit();
  }

  async function submit() {
    const btn = $('#authSubmit', box);
    const msg = $('#authMsg', box);
    msg.textContent = ''; btn.disabled = true; btn.textContent = 'Memproses…';
    try {
      const email = $('#fEmail', box).value.trim();
      const pass = $('#fPass', box).value;
      if (!email || !pass) throw new Error('Email & password wajib diisi');
      if (mode === 'login') {
        await login(email, pass);
      } else {
        const name = $('#fName', box).value.trim();
        const phone = $('#fPhone', box).value.trim();
        const chosenRole = $('#fRole', box).value;
        if (!name) throw new Error('Nama wajib diisi');
        await register({ name, email, phone, pass, chosenRole });
      }
    } catch (err) {
      msg.style.color = 'var(--color-danger)';
      msg.textContent = translateAuthError(err);
      btn.disabled = false; btn.textContent = mode === 'login' ? 'Masuk' : 'Daftar';
    }
  }
  paint();
  return wrapEl;
}
