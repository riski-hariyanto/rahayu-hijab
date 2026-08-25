export const $ = (sel, root = document) => root.querySelector(sel);

export const el = (html) => {
  const d = document.createElement('div');
  d.innerHTML = html.trim();
  return d.firstElementChild;
};

// The mobile app shell — every modal/toast must live inside this node
// (not document.body) or it escapes the 430px frame and breaks on desktop.
function appRoot() {
  return document.getElementById('app-container') || document.body;
}

export function toast(msg, ms = 2600) {
  appRoot().querySelectorAll('.toast').forEach(t => t.remove());
  const t = el(`<div class="toast">${msg}</div>`);
  appRoot().appendChild(t);
  setTimeout(() => t.remove(), ms);
}

/**
 * Generic bottom-sheet-style dialog for simple forms (checkout, payment,
 * withdraw, variant, bulk import, etc). Mounts inside the app shell so it
 * never overflows past the 430px container.
 */
export function openModal(innerHTML) {
  const bg = el(`<div class="modal-bg"><div class="modal"><div class="modal-handle"></div>${innerHTML}</div></div>`);
  bg.onclick = (e) => { if (e.target === bg) bg.remove(); };
  appRoot().appendChild(bg);
  return bg;
}

/**
 * Lean full-control sheet mount for components (like the product detail
 * bottom sheet) that build their own complete overlay + sheet markup and
 * don't want the generic .modal/.modal-handle wrapper.
 */
export function openSheet(innerHTML, overlayClass = 'product-detail-overlay') {
  const bg = el(`<div class="${overlayClass}">${innerHTML}</div>`);
  appRoot().appendChild(bg);
  return bg;
}
