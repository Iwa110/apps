// とけいひろばの空の色と景色（lib/asobi/plaza_sky.dart を移したもの）。
// はりの おさんぽ（第2章あそび①）と、あとで作る C8 とけいひろば で同じ色を使う。
// 色の計算は画面を知らない。drawPlazaSky だけが SVG の要素をつくる（document が要る）。

import { morningFromHour, nightFromHour } from '../ending/ending_play.js';

const NS = 'http://www.w3.org/2000/svg';

/** 2つの色（#RRGGBB）のあいだ（Flutter の Color.lerp と同じく各色を まぜる）。 */
export function lerpColor(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.min(255, Math.max(0, Math.round(v + (pb[i] - v) * t))));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/**
 * 空の色の組（docs/illust-trial/chara.js の plaza の朝・昼・夕・夜）。
 * skyLow・skyHigh：空の下と上（下から上へのグラデーション）。hillNear・hillFar：手前と奥の丘。
 * sun：お日さま（夜は月）の色。night：夜らしさ（0＝昼〜1＝夜）。月・星と、文字を白くするかに使う。
 */
export function plazaSky({ skyLow, skyHigh, hillNear, hillFar, sun, night }) {
  return Object.freeze({ skyLow, skyHigh, hillNear, hillFar, sun, night });
}

export const PlazaSky = Object.freeze({
  morning: plazaSky({
    skyLow: '#FFD9A8', skyHigh: '#BFE3FF', hillNear: '#9CCF72', hillFar: '#7DBB5A', sun: '#FFCF5A', night: 0,
  }),
  day: plazaSky({
    skyLow: '#7CC4FF', skyHigh: '#D6EFFF', hillNear: '#8FD06A', hillFar: '#6DBB4F', sun: '#FFE066', night: 0,
  }),
  evening: plazaSky({
    skyLow: '#FF9A6B', skyHigh: '#FFD59A', hillNear: '#C49A5A', hillFar: '#A8804A', sun: '#FF6F3C', night: 0.2,
  }),
  nightSky: plazaSky({
    skyLow: '#1B2550', skyHigh: '#3A4A86', hillNear: '#3D5A4A', hillFar: '#2F4A3C', sun: '#FFF4C4', night: 1,
  }),

  /** a と b のあいだ（t は 0〜1）。 */
  lerp(a, b, t) {
    return plazaSky({
      skyLow: lerpColor(a.skyLow, b.skyLow, t),
      skyHigh: lerpColor(a.skyHigh, b.skyHigh, t),
      hillNear: lerpColor(a.hillNear, b.hillNear, t),
      hillFar: lerpColor(a.hillFar, b.hillFar, t),
      sun: lerpColor(a.sun, b.sun, t),
      night: a.night + (b.night - a.night) * t,
    });
  },

  /**
   * hour24（0以上24未満、7.5 なら 7時30分）の空。
   * 7時より前と19時より後は夜（朝は5〜7時で夜から朝へ変わる）。
   */
  at(hour24) {
    const h = ((hour24 % 24) + 24) % 24;
    if (h >= 5 && h < 7) return PlazaSky.lerp(PlazaSky.nightSky, PlazaSky.morning, (h - 5) / 2);
    if (h < 7 || h >= 19) return PlazaSky.nightSky;
    const keys = plazaSkyKeys();
    for (let i = 0; i + 1 < keys.length; i++) {
      const [a, sa] = keys[i];
      const [b, sb] = keys[i + 1];
      if (h >= a && h < b) return PlazaSky.lerp(sa, sb, (h - a) / (b - a));
    }
    return PlazaSky.nightSky;
  },
});

/** 場面の時刻（chara.js の hm）。この時刻のあいだは色をまぜる。 */
export function plazaSkyKeys() {
  return [[7, PlazaSky.morning], [12, PlazaSky.day], [17, PlazaSky.evening], [19, PlazaSky.nightSky]];
}

/** C8 とけいひろば の景色の4つ（いまの とけいひろば）。 */
export const PlazaTime = Object.freeze({
  /** 5:00〜9:59。 */
  morning: 'morning',
  /** 10:00〜15:59。 */
  day: 'day',
  /** 16:00〜17:59。 */
  evening: 'evening',
  /** 18:00〜翌4:59（G2 の夜と同じ境目）。 */
  night: 'night',
});

/** 景色の空の色。 */
export function skyOfPlazaTime(t) {
  return { morning: PlazaSky.morning, day: PlazaSky.day, evening: PlazaSky.evening, night: PlazaSky.nightSky }[t];
}

/** 昼になる時・夕方になる時（仮決め）。 */
export const plazaDayFromHour = 10;
export const plazaEveningFromHour = 16;

/** time（Date）の景色。偶然要素なし。画面を開いた時点の時刻で1回だけ決める。 */
export function plazaTimeAt(time) {
  const h = time.getHours();
  if (h >= nightFromHour || h < morningFromHour) return PlazaTime.night;
  if (h < plazaDayFromHour) return PlazaTime.morning;
  if (h < plazaEveningFromHour) return PlazaTime.day;
  return PlazaTime.evening;
}

/** 星の場所（幅・高さに対する割合）。 */
export const plazaStars = Object.freeze([[0.12, 0.2], [0.3, 0.12], [0.55, 0.17], [0.88, 0.24], [0.08, 0.36], [0.93, 0.4]]);

function el(name, attrs, parent) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, typeof v === 'number' ? v.toFixed(2) : String(v));
  parent.appendChild(e);
  return e;
}

function starPath(cx, cy, r) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    d += `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)} `;
  }
  return `${d}Z`;
}

let gradientCount = 0;

/**
 * 空・星・お日さま（夜は月）・丘を w×h いっぱいに描く（はりの おさんぽ と とけいひろば）。
 * parent は SVG の要素（svg か g）。中身は呼ぶ側で消す。
 */
export function drawPlazaSky(parent, w, h, sky) {
  const id = `plaza-sky-${++gradientCount}`;
  const defs = el('defs', {}, parent);
  const g = el('linearGradient', { id, x1: 0, y1: 1, x2: 0, y2: 0 }, defs);
  el('stop', { offset: 0, 'stop-color': sky.skyLow }, g);
  el('stop', { offset: 1, 'stop-color': sky.skyHigh }, g);
  el('rect', { x: 0, y: 0, width: w, height: h, fill: `url(#${id})` }, parent);
  // 星（夜だけ、だんだん見えてくる）。
  if (sky.night > 0.3) {
    const a = Math.min(1, Math.max(0, (sky.night - 0.3) / 0.7));
    for (const [x, y] of plazaStars) {
      el('path', { d: starPath(w * x, h * y, w * 0.015), fill: '#FFF8D0', 'fill-opacity': a }, parent);
    }
  }
  // お日さま（夜は月）。右上。
  const r = Math.min(w, h) * 0.07;
  const sx = w * 0.86;
  const sy = h * 0.14;
  el('circle', { cx: sx, cy: sy, r, fill: sky.sun }, parent);
  if (sky.night > 0.5) {
    // 三日月：空の色の丸を少しずらして重ねる。
    el('circle', { cx: sx + r * 0.45, cy: sy - r * 0.3, r: r * 0.9, fill: lerpColor(sky.skyLow, sky.skyHigh, 0.85) }, parent);
  }
  // 丘（奥・手前）。
  el('ellipse', { cx: w * 0.2, cy: h * 1.02, rx: w * 0.65, ry: h * 0.18, fill: sky.hillFar }, parent);
  el('ellipse', { cx: w * 0.85, cy: h * 1.05, rx: w * 0.6, ry: h * 0.16, fill: sky.hillNear }, parent);
}
