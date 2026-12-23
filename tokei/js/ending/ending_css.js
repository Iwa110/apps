// おわりの側の画面（C7・C7b・C16・C1a・C6・すみの時計）の見た目（css/ending.css）を1回だけ読む。

export function ensureEndingCss() {
  if (typeof document === 'undefined') return;
  if (document.querySelector('link[data-ending]')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = 'css/ending.css';
  l.dataset.ending = '';
  document.head.appendChild(l);
}

/** Material のアイコンに似せた単純な形（この側の画面だけで使う）。 */
const svg = (path, size, color) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path fill="${color}" d="${path}"/></svg>`;

export const endingIcons = {
  /** 手をふる（いってらっしゃい）。 */
  hand: (size = 32, color = 'currentColor') => svg('M23 5.5V20c0 2.2-1.8 4-4 4h-7.3c-1.08 0-2.1-.43-2.85-1.19L1 14.83s1.26-1.23 1.3-1.25c.22-.19.49-.29.79-.29.22 0 .42.06.6.16.04.01 4.31 2.46 4.31 2.46V4c0-.83.67-1.5 1.5-1.5S11 3.17 11 4v7h1V1.5c0-.83.67-1.5 1.5-1.5S15 .67 15 1.5V11h1V2.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5V11h1V5.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5z', size, color),
  /** 電球のふち（でんきを けす）。 */
  bulbOutline: (size = 32, color = 'currentColor') => svg('M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7zm2.85 11.1l-.85.6V16h-4v-2.3l-.85-.6A4.997 4.997 0 0 1 7 9c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.63-.8 3.16-2.15 4.1z', size, color),
  /** 大人マーク（保護者の方へ）。 */
  adults: (size = 36, color = 'currentColor') => svg('M16.5 12c1.38 0 2.49-1.12 2.49-2.5S17.88 7 16.5 7C15.12 7 14 8.12 14 9.5s1.12 2.5 2.5 2.5zM9 11c1.66 0 2.99-1.34 2.99-3S10.66 5 9 5C7.34 5 6 6.34 6 8s1.34 3 3 3zm7.5 3c-1.83 0-5.5.92-5.5 2.75V19h11v-2.25c0-1.83-3.67-2.75-5.5-2.75zM9 13c-2.33 0-7 1.17-7 3.5V19h7v-2.25c0-.85.33-2.34 2.37-3.47C10.5 13.1 9.66 13 9 13z', size, color),
  /** おつきさま。 */
  moon: (size = 56, color = 'currentColor') => svg('M15.5 22c1.05 0 2.05-.16 3-.46-4.06-1.27-7-5.06-7-9.54s2.94-8.27 7-9.54c-.95-.3-1.95-.46-3-.46-5.52 0-10 4.48-10 10s4.48 10 10 10z', size, color),
};
