// 第5章のあそび3つ（したくの じゅんばん・5ふん・でかける じかん）で使う部品。
// 「できた」の大きなボタン（lib/asobi/done_button.dart）、まにあう／まにあわない のボタン、
// CSS の読みこみ、SVG の要素づくり、ボタンの大きさ。

import { kidText } from '../ui/kid_text.js';
import { place } from '../ui/stage.js';

const NS = 'http://www.w3.org/2000/svg';
const cssHref = 'css/shitaku.css';

export const ink = '#4A3B2A';

export function ensureShitakuCss() {
  if (document.querySelector(`link[href="${cssHref}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cssHref;
  document.head.appendChild(link);
}

export function svgEl(name, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, typeof v === 'number' ? v.toFixed(2) : String(v));
  if (parent) parent.appendChild(e);
  return e;
}

export const isTall = (w, h) => h > w * 1.1;

/** ボタンの高さ（Flutter 版の 84 を上限に、小さい画面では縮める）。 */
export const buttonHeight = (w, h) => Math.max(52, Math.min(84, Math.min(w, h) * 0.13));

/**
 * A#76：第4・5章の「できた」の大きなボタン（○の絵と字）。押せないときは うすくなる。
 * el を舞台に入れ、layout(left, top, height) で置き、set(enabled, shown) で切りかえる。
 */
export function doneButton(onPress) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ch5-done';
  b.setAttribute('aria-label', 'できた');
  const ring = document.createElement('span');
  ring.className = 'ch5-done-ring';
  b.append(ring, kidText('できた', { tag: 'span', className: 'ch5-done-text' }));
  let enabled = true;
  b.addEventListener('click', () => { if (enabled) onPress(); });
  let key = null;
  return {
    el: b,
    /** 高さ h のときの幅。 */
    widthFor: (h) => h * 2.4,
    layout(left, top, h) {
      place(b, left, top, h * 2.4, h);
      b.style.borderRadius = `${h / 2}px`;
      b.style.fontSize = `${h * 0.36}px`;
      ring.style.width = ring.style.height = `${h * 0.5}px`;
      ring.style.borderWidth = `${Math.max(4, h * 0.075)}px`;
    },
    set(on, shown = true) {
      const k = `${on}|${shown}`;
      if (k === key) return;
      key = k;
      enabled = on;
      b.disabled = !on;
      b.style.display = shown ? '' : 'none';
      b.tabIndex = shown && on ? 0 : -1;
    },
  };
}

/** 文字だけの大きなボタン（まにあう／まにあわない）。color は地の色。 */
export function wordButton(text, color, onPress) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ch5-word';
  b.style.background = color;
  b.setAttribute('aria-label', text);
  b.appendChild(kidText(text, { tag: 'span' }));
  b.addEventListener('click', onPress);
  return {
    el: b,
    layout(left, top, w, h) {
      place(b, left, top, w, h);
      b.style.borderRadius = `${h / 2}px`;
      b.style.fontSize = `${Math.min(h * 0.4, w / (text.length + 1))}px`;
    },
    show(shown) {
      b.style.display = shown ? '' : 'none';
      b.tabIndex = shown ? 0 : -1;
    },
  };
}
