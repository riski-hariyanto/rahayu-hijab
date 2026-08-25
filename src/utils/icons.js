// Minimal outline SVG icons — replaces emoji glyphs so navigation renders
// consistently across platforms/fonts (emoji glyphs vary by OS and were
// flagged as not premium-app-appropriate).
const wrap = (path) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;

export const ICONS = {
  home: wrap('<path d="M4 11.5 12 4l8 7.5"/><path d="M6 10v9h12v-9"/><path d="M10 19v-5h4v5"/>'),
  cart: wrap('<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M3 4h2l2.2 11.2A2 2 0 0 0 9.2 17h8.1a2 2 0 0 0 2-1.6L21 8H6.3"/>'),
  receipt: wrap('<path d="M6 3h12v18l-2.5-1.5L13 21l-2.5-1.5L8 21l-2-1.5V3Z"/><path d="M9 8h6M9 12h6M9 16h3"/>'),
  store: wrap('<path d="M4 9V5h16v4"/><path d="M4 9c0 1.4 1.1 2.5 2.5 2.5S9 10.4 9 9c0 1.4 1.1 2.5 2.5 2.5S14 10.4 14 9c0 1.4 1.1 2.5 2.5 2.5S19 10.4 19 9"/><path d="M5 11.5V20h14v-8.5"/>'),
  user: wrap('<circle cx="12" cy="8" r="3.4"/><path d="M5 20c1-3.6 4-5.5 7-5.5s6 1.9 7 5.5"/>'),
  dashboard: wrap('<rect x="4" y="4" width="7" height="7" rx="1.4"/><rect x="13" y="4" width="7" height="4" rx="1.2"/><rect x="13" y="10" width="7" height="10" rx="1.4"/><rect x="4" y="13" width="7" height="7" rx="1.2"/>'),
  box: wrap('<path d="M3.5 8 12 4l8.5 4-8.5 4-8.5-4Z"/><path d="M3.5 8v8L12 20l8.5-4V8"/><path d="M12 12v8"/>'),
  wallet: wrap('<rect x="3.5" y="6" width="17" height="12.5" rx="2"/><path d="M3.5 10h17"/><circle cx="16.5" cy="14.2" r="1.1"/>'),
  team: wrap('<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9.5" r="2.4"/><path d="M3.5 20c.8-3.4 3-5 5.5-5s4.7 1.6 5.5 5"/><path d="M14.5 15.3c2 .3 3.5 1.7 4 4.7"/>'),
  chart: wrap('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  chevronRight: wrap('<path d="m9 5 7 7-7 7"/>'),
  link: wrap('<path d="M9.5 14.5 14.5 9.5"/><path d="M11 6.5 13 4.4a3.6 3.6 0 0 1 5.1 5.1l-2.1 2"/><path d="M13 17.5l-2.1 2.1a3.6 3.6 0 0 1-5.1-5.1l2-2.1"/>'),
  trash: wrap('<path d="M4 7h16"/><path d="M9 7V4.8c0-.4.4-.8.9-.8h4.2c.5 0 .9.4.9.8V7"/><path d="M6.5 7l.6 12.2c0 .9.8 1.8 1.8 1.8h6.2c1 0 1.8-.9 1.8-1.8L18.5 7"/><path d="M10 11v6M14 11v6"/>'),
  search: wrap('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/>'),
  heart: wrap('<path d="M12 20.2s-7.6-4.6-10-9.3C.4 7.6 2.4 4 6 4c2.1 0 3.6 1.1 4.5 2.4a5.2 5.2 0 0 1 3-.9c3.6 0 5.6 3.6 4 6.9-2.4 4.7-10 9.3-10 9.3Z"/>'),
  bell: wrap('<path d="M6 9a6 6 0 0 1 12 0c0 4.2 1.5 5.6 1.5 5.6H4.5S6 13.2 6 9Z"/><path d="M10 19a2 2 0 0 0 4 0"/>'),
  clock: wrap('<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.2 2"/>'),
  truck: wrap('<path d="M3 7h10v9H3z"/><path d="M13 10h4l3.5 3.5V16H13z"/><circle cx="7" cy="18.2" r="1.6"/><circle cx="16.5" cy="18.2" r="1.6"/>'),
  check: wrap('<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.5 2.5L16 9.5"/>'),
};

export function icon(name) {
  return ICONS[name] || '';
}