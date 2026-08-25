import { GREEN_THRESHOLD } from './constants.js';

export function stockStatus(available) {
  if (available <= 0) return { cls: 'si-habis', label: 'HABIS', badge: 'MERAH' };
  if (available <= GREEN_THRESHOLD - 1) return { cls: 'si-menipis', label: `MENIPIS · ${available} pcs`, badge: 'KUNING' };
  return { cls: 'si-aman', label: `AMAN · ${available} pcs`, badge: 'HIJAU' };
}

export function swatchHTML(available) {
  const s = stockStatus(available);
  return `<span class="swatch-indicator ${s.cls}"><span class="chip"></span>${s.label}</span>`;
}