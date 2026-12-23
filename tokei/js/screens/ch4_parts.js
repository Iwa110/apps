// 第4章のあそび（えほん・あさ？よる？・うちの じかんわり）の画面で共通に使う部品。
// 見た目は css/ch4_play.css。Flutter 版は Column・Row で並べる画面なので、Web 版も
// 舞台（stage）の中に1枚の箱を敷いて flex で並べ、時計だけを空けた場所に置く。

import { placeClock } from '../ui/stage.js';
import { kidText } from '../ui/kid_text.js';

const cssHref = 'css/ch4_play.css';

export function ensureCh4Css() {
  if (typeof document === 'undefined') return;
  if (document.querySelector(`link[href="${cssHref}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cssHref;
  document.head.appendChild(link);
}

const svg = (path, size, color) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path fill="${color}" d="${path}"/></svg>`;

/** Material のアイコンに似せた形（おひさま・おつきさま・もどる）。 */
export const ch4Icons = {
  sun: (size = 44, color = '#F7B23B') => svg('M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.79 1.42-1.41zM4 10.5H1v2h3v-2zm9-9.95h-2V3.5h2V.55zm7.45 3.91l-1.41-1.41-1.79 1.79 1.41 1.41 1.79-1.79zm-3.21 13.7l1.79 1.8 1.41-1.41-1.8-1.79-1.4 1.4zM20 10.5v2h3v-2h-3zm-8-5c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm-1 16.95h2V19.5h-2v2.95zm-7.45-3.91l1.41 1.41 1.79-1.8-1.41-1.41-1.79 1.8z', size, color),
  moon: (size = 44, color = '#34407A') => svg('M15.5 22c1.05 0 2.05-.16 3-.46-4.06-1.27-7-5.06-7-9.54s2.94-8.27 7-9.54c-.95-.3-1.95-.46-3-.46-5.52 0-10 4.48-10 10s4.48 10 10 10z', size, color),
  back: (size = 40, color = '#8A7A66') => svg('M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z', size, color),
};

/** A#76：第4・5章の「できた」の大きなボタン（○の絵と字）。押すとすぐ答えを見る。 */
export function doneButton(onPressed) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'c4-done';
  const ring = document.createElement('span');
  ring.className = 'c4-done-ring';
  ring.setAttribute('aria-hidden', 'true');
  b.append(ring, kidText('できた', { tag: 'span', className: 'c4-done-label' }));
  b.addEventListener('click', () => { if (!b.disabled) onPressed(); });
  return b;
}

/** 文か区切り（問題の番号など）が変わったときだけ声を流す（Flutter 版の SaidText の round）。 */
export class SayKeyed {
  constructor(sound) {
    this.sound = sound;
    this._key = null;
  }
  update(text, round = 0) {
    const key = `${round}|${text}`;
    if (key === this._key) return;
    this._key = key;
    if (text) this.sound.say(text);
  }
  reset() { this._key = null; }
}

/** 箱 e の、舞台 stage の中での四角。 */
export function rectIn(e, stage) {
  const a = stage.getBoundingClientRect();
  const b = e.getBoundingClientRect();
  return { left: b.left - a.left, top: b.top - a.top, width: b.width, height: b.height };
}

function circleHitsRect(cx, cy, r, b) {
  const x = Math.max(b.left, Math.min(cx, b.left + b.width));
  const y = Math.max(b.top, Math.min(cy, b.top + b.height));
  return (x - cx) ** 2 + (y - cy) ** 2 < r * r;
}

/**
 * 時計を、空けておいた場所 slot のまん中に、入るいちばん大きい大きさで置く。
 * avoid（右下のヒント・左上の家ボタンなどの四角）にかかるなら、かからなくなるまで小さくする。
 * 時計の外の数字（5分の数字）までを丸とみなす。
 */
export function placeClockInSlot(view, slot, stage, avoid = []) {
  const s = rectIn(slot, stage);
  if (s.width <= 0 || s.height <= 0) return null;
  const R = view._R;
  // 見える丸の半径（目もり・外の数字まで）と、viewBox の半径 R の比。
  const visible = (view.minuteMarks ? 226 : 196) / R;
  const blocks = avoid.filter((b) => b);
  // まん中に置けないときは、場所の中で左・上へよせてみる（右下のヒントをよけやすい）。
  const spots = (d) => {
    const mx = s.left + s.width / 2;
    const my = s.top + s.height / 2;
    const lx = s.left + d / 2;
    const ty = s.top + d / 2;
    return [[mx, my], [lx, my], [mx, ty], [lx, ty]];
  };
  let d = Math.min(s.width, s.height);
  for (;;) {
    const ok = spots(d).find(([x, y]) => !blocks.some((b) => circleHitsRect(x, y, d / 2 * visible, b)));
    if (ok || d <= 80) {
      const [cx, cy] = ok ?? spots(d)[0];
      placeClock(view, cx, cy, d);
      return { cx, cy, d };
    }
    d *= 0.96;
  }
}

/**
 * Flutter 版の FittedBox(scaleDown)：中身 inner を、外の箱 outer に入るまで縮める（大きくはしない）。
 * inner は outer のまん中に置く。
 */
export function fitDown(outer, inner, { stage = null, avoid = [] } = {}) {
  // offsetWidth・offsetHeight は transform の前の大きさなので、毎フレーム呼んでもよい。
  const ow = outer.clientWidth;
  const oh = outer.clientHeight;
  const iw = inner.offsetWidth;
  const ih = inner.offsetHeight;
  if (!ow || !oh || !iw || !ih) return 1;
  let k = Math.min(1, ow / iw, oh / ih);
  // 縮めた中身が avoid（右下のボタンなど）にかかるなら、かからなくなるまで小さくする（まん中のまま）。
  const blocks = avoid.filter((b) => b);
  if (stage && blocks.length) {
    const o = rectIn(outer, stage);
    const cx = o.left + o.width / 2;
    const cy = o.top + o.height / 2;
    const hits = (kk) => blocks.some((b) => cx - iw * kk / 2 < b.left + b.width && b.left < cx + iw * kk / 2
      && cy - ih * kk / 2 < b.top + b.height && b.top < cy + ih * kk / 2);
    while (k > 0.4 && hits(k)) k *= 0.97;
  }
  const t = k < 0.999 ? `scale(${k.toFixed(4)})` : '';
  if (inner.style.transform !== t) inner.style.transform = t;
  return k;
}

/** css/ending.css（えほんのページの見た目）を読み終えたか。 */
export function endingCssReady() {
  const l = document.querySelector('link[data-ending]');
  return !!(l && l.sheet);
}

/** 右下のヒント（と声）のボタンの四角。出ていなければ null。 */
export function hintRect(sc) {
  if (!sc.hintEl || sc.hintEl.style.display === 'none') return null;
  const r = rectIn(sc.hintEl, sc.stage.el);
  return r.width ? { left: r.left - 6, top: r.top - 6, width: r.width + 12, height: r.height + 12 } : null;
}

/**
 * 終わったあと、章の画面が左下に重ねる「つぎへ」のあたり（css/app.css の .chapter-next：左下16px、約190×70）。
 * 終わったあとの中身は ここを よける。
 */
export function chapterNextRect(sc) {
  const r = sc.stage.el.getBoundingClientRect();
  return { left: 0, top: r.height - 96, width: 210, height: 96 };
}

/** 縦長の画面か（Flutter 版の box.maxWidth < box.maxHeight）。 */
export const isTall = (w, h) => w < h;
