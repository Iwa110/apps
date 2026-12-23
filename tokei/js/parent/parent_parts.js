// H0・H1・P0・P1・P8 の小さな部品。見た目は css/parent.css（ensureParentCss で1回だけ読む）。
// 枠・見出し・注記・切りかえ・知らせは js/parent/parent_ui.js（css/settings.css）を使う。

/** css/parent.css を1回だけ読む。 */
export function ensureParentCss() {
  if (document.querySelector('link[data-parent-css]')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = 'css/parent.css';
  l.dataset.parentCss = '';
  document.head.appendChild(l);
}

/**
 * 要素を作る。props の class・text・html・dataset・on〜 以外は属性にする（null・false は付けない）。
 * 子は Node か文字（null・false は飛ばす）。
 */
export function make(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'dataset') Object.assign(e.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    e.append(c);
  }
  return e;
}

const svg = (d, size) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;

/** Material のアイコンに似せた形（大人の画面用）。 */
export const parentIcons = {
  close: (s = 24) => svg('M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z', s),
  chevron: (s = 24) => svg('M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z', s),
  check: (s = 18) => svg('M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z', s),
  minus: (s = 36) => svg('M7 11v2h10v-2H7zm5-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z', s),
  plus: (s = 36) => svg('M13 7h-2v4H7v2h4v4h2v-4h4v-2h-4V7zm-1-5C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z', s),
  star: (s = 24) => svg('M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z', s),
  book: (s = 24) => svg('M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .25.25.5.5.5.1 0 .15-.05.25-.05C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.25 0 .5-.25.5-.5V6c-.6-.45-1.25-.75-2-1zm0 13.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z', s),
  clockFilled: (s = 24) => svg('M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm3.3 14.71L11 12.41V7h2v4.59l3.71 3.71-1.42 1.41z', s),
  expand: (s = 24) => svg('M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z', s),
};

/** 名前と値の1行（せまい画面・大きい字では値を名前の下へ折り返す。#45）。 */
export function valueRow(name, value) {
  return make('div', { class: 'pa-value-row' },
    make('span', { class: 'pa-value-name', text: name }),
    make('span', { class: 'pa-value', text: value }));
}

/** 押すと次の画面へ行く1行（ListTile ＋ 右の「›」）。 */
export function linkRow(title, onClick, { subtitle = null, key = '', subKey = '', disabled = false } = {}) {
  return make('button', {
    type: 'button', class: 'pa-link-row', dataset: { key }, disabled,
    onclick: disabled ? null : () => onClick(),
  },
  make('span', { class: 'pa-link-text' },
    make('span', { class: 'pa-link-title', text: title }),
    subtitle ? make('span', { class: 'pa-link-sub', text: subtitle, dataset: { key: subKey } }) : null),
  make('span', { class: 'pa-link-chev', html: parentIcons.chevron(24) }));
}

/** 絵（assets/illust/<name>.svg）。 */
export function illustImg(name, className = '') {
  const i = make('img', { src: `assets/illust/${name}.svg`, alt: '', class: className, draggable: 'false', 'aria-hidden': 'true' });
  return i;
}
