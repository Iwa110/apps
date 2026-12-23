// おしまいの時刻を見せる時計（lib/clock/end_clock.dart を移したもの。試遊1 #9・#12・#13 で同じものを使う）。
//
// れんしゅうの とけいと同じ顔で、針は now。おしまいの位置（endAt の長い針の位置）に
// ほしの印、いまの長い針から ほしの印までを緑の扇でぬる（残りの時間が減っていくのが見える）。
// numbers が false なら数字を書かず目もりだけ（すみの小さな時計）。
// 数字の後ろには丸や色を置かない（ユーザーの希望：背景色のある数字とない数字を混ぜない）。

const NS = 'http://www.w3.org/2000/svg';

/** 緑の扇の色（0x8C7FC6A4）。 */
export const endFanColor = 'rgba(127,198,164,0.549)';
/** ほしの印の色と縁。 */
export const endStarColor = '#FFD66B';
export const endStarEdge = '#C78F12';

const C = Object.freeze({
  face: '#FFFAF0', rim: '#E0A84A', tick: '#D8C3A0', number: '#3A332A',
  hourFill: '#F08AA6', hourEdge: '#C8507A', minuteFill: '#3F7FD0', minuteEdge: '#2A5A9E',
});

const f = (n) => n.toFixed(2);
const pt = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];

function el(name, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}

/** のこりの分（0〜60。60分より長ければ1周ぶん）。Dart と同じく秒で切り捨ててから分にする。 */
export function endLeftMinutes(now, endAt) {
  const left = Math.trunc((endAt.getTime() - now.getTime()) / 1000) / 60;
  return Math.min(Math.max(left, 0), 60);
}

/** いまの長い針の角度（12時から時計回り、ラジアン）。秒の分も入れる。 */
export function nowMinuteAngle(now) {
  return (now.getMinutes() + now.getSeconds() / 60) * 6 * Math.PI / 180;
}

/** ほしの印の角度（おしまいの「分」だけ。秒は見ない）。 */
export function starAngle(endAt) {
  return endAt.getMinutes() * 6 * Math.PI / 180;
}

/**
 * 緑の扇の形（SVG の path）。のこりがなければ null、1周なら 'full'。
 * 半径 172、いまの長い針から時計回りに のこりの分だけ。
 */
export function endFanPath(now, endAt, r = 172) {
  const left = endLeftMinutes(now, endAt);
  if (left <= 0) return null;
  if (left >= 60) return 'full';
  const a0 = nowMinuteAngle(now);
  const a1 = a0 + left * 6 * Math.PI / 180;
  const [x0, y0] = pt(a0, r);
  const [x1, y1] = pt(a1, r);
  const large = left > 30 ? 1 : 0;
  return `M0 0 L${f(x0)} ${f(y0)} A${r} ${r} 0 ${large} 1 ${f(x1)} ${f(y1)} Z`;
}

/**
 * 数字があるときの、のこりの帯（縁の内側の輪の一部）。数字の後ろに色を付けないため（ユーザーの希望）。
 * のこりがなければ null。1周なら輪の全部。
 */
export function endBandPath(now, endAt, r0 = 166, r1 = 182) {
  const left = endLeftMinutes(now, endAt);
  if (left <= 0) return null;
  if (left >= 60) {
    return `M${r1} 0 A${r1} ${r1} 0 1 1 ${-r1} 0 A${r1} ${r1} 0 1 1 ${r1} 0 Z ` +
      `M${r0} 0 A${r0} ${r0} 0 1 0 ${-r0} 0 A${r0} ${r0} 0 1 0 ${r0} 0 Z`;
  }
  const a0 = nowMinuteAngle(now);
  const a1 = a0 + left * 6 * Math.PI / 180;
  const large = left > 30 ? 1 : 0;
  const [ox0, oy0] = pt(a0, r1);
  const [ox1, oy1] = pt(a1, r1);
  const [ix1, iy1] = pt(a1, r0);
  const [ix0, iy0] = pt(a0, r0);
  return `M${f(ox0)} ${f(oy0)} A${r1} ${r1} 0 ${large} 1 ${f(ox1)} ${f(oy1)} ` +
    `L${f(ix1)} ${f(iy1)} A${r0} ${r0} 0 ${large} 0 ${f(ix0)} ${f(iy0)} Z`;
}

/** (cx, cy) を中心にした5つの角のほし（外の半径 r）。 */
export function starPath(cx, cy, r) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.48;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    d += `${i === 0 ? 'M' : 'L'}${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)} `;
  }
  return `${d}Z`;
}

/** chara.js の clockArrow（根もとが中心の下16、先が -len）。 */
function arrowPath(len, w, tip) {
  const h = w / 2;
  return `M${-h} 16 L${-h} ${-len + tip} L${-h - 7} ${-len + tip} L0 ${-len} ` +
    `L${h + 7} ${-len + tip} L${h} ${-len + tip} L${h} 16 Z`;
}

/**
 * おしまいの時計（SVG）。el を置き、set(now, endAt) で描き直す。
 * @param {{size?: number, numbers?: boolean, now?: Date, endAt?: Date, label?: string}} o
 */
export class EndClock {
  constructor({ size = 160, numbers = true, now = new Date(), endAt = now, label = 'おしまいの とけい' } = {}) {
    this._numbers = numbers;
    const svg = el('svg', { viewBox: '-196 -196 392 392', class: 'end-clock', role: 'img', 'aria-label': label });
    // ほしの印は縁の外へ少し出る（Flutter の絵と同じく切らない）。
    svg.style.overflow = 'visible';
    this.el = svg;
    el('circle', { r: 190, fill: C.face }, svg);
    this._fanEl = el('path', { fill: endFanColor, 'fill-rule': 'evenodd' }, svg);
    this._fanFullEl = el('circle', { r: 172, fill: endFanColor, visibility: 'hidden' }, svg);
    el('circle', { r: 190, fill: 'none', stroke: C.rim, 'stroke-width': 16 }, svg);
    this._numG = el('g', {
      'font-size': 44, 'font-weight': 'bold', 'text-anchor': 'middle', fill: C.number, class: 'clock-num',
    }, svg);
    this._tickG = el('g', { stroke: C.tick, 'stroke-width': 14, 'stroke-linecap': 'round' }, svg);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      const [x, y] = pt(a, 142);
      // 'dominant-baseline: central' は iOS で数字がずれるので、0.35em 下げて まん中を合わせる。
      el('text', { x: f(x), y: f(y), dy: '0.35em' }, this._numG).textContent = String(i === 0 ? 12 : i);
      const [x1, y1] = pt(a, i % 3 === 0 ? 140 : 156);
      const [x2, y2] = pt(a, 172);
      el('line', { x1: f(x1), y1: f(y1), x2: f(x2), y2: f(y2) }, this._tickG);
    }
    this._starEl = el('path', {
      fill: endStarColor, stroke: endStarEdge, 'stroke-width': 5, 'stroke-linejoin': 'round',
    }, svg);
    this._hourG = el('g', {}, svg);
    el('path', {
      d: arrowPath(108, 30, 26), fill: C.hourFill, stroke: C.hourEdge, 'stroke-width': 3, 'stroke-linejoin': 'round',
    }, this._hourG);
    this._minuteG = el('g', {}, svg);
    el('path', {
      d: arrowPath(166, 18, 22), fill: C.minuteFill, stroke: C.minuteEdge, 'stroke-width': 3, 'stroke-linejoin': 'round',
    }, this._minuteG);
    el('circle', { r: 18, fill: C.rim }, svg);
    this.setSize(size);
    this._applyNumbers();
    this.set(now, endAt);
  }

  get numbers() { return this._numbers; }
  get now() { return this._now; }
  get endAt() { return this._endAt; }

  setSize(px) {
    this.size = px;
    this.el.style.width = `${px}px`;
    this.el.style.height = `${px}px`;
  }

  setNumbers(on) {
    if (on === this._numbers) return;
    this._numbers = on;
    this._applyNumbers();
    if (this._now) this.set(this._now, this._endAt);
  }

  _applyNumbers() {
    this._numG.setAttribute('visibility', this._numbers ? 'visible' : 'hidden');
    this._tickG.setAttribute('visibility', this._numbers ? 'hidden' : 'visible');
  }

  _drawStar() {
    const [sx, sy] = pt(starAngle(this._endAt), 190);
    this._starEl.setAttribute('d', starPath(sx, sy, this._numbers ? 30 : 40));
  }

  /** いまの時刻と おしまいの時刻で描き直す。 */
  set(now, endAt) {
    this._now = now;
    this._endAt = endAt;
    if (this._numbers) {
      // 数字があるときは、数字の後ろに色を付けない（縁の内側の帯だけ）。
      this._fanEl.setAttribute('d', endBandPath(now, endAt) ?? '');
      this._fanFullEl.setAttribute('visibility', 'hidden');
    } else {
      const fan = endFanPath(now, endAt);
      this._fanEl.setAttribute('d', fan && fan !== 'full' ? fan : '');
      this._fanFullEl.setAttribute('visibility', fan === 'full' ? 'visible' : 'hidden');
    }
    this._drawStar();
    const ma = nowMinuteAngle(now);
    const ha = (now.getHours() % 12) * 30 * Math.PI / 180 + ma / 12;
    this._hourG.setAttribute('transform', `rotate(${f(ha * 180 / Math.PI)})`);
    this._minuteG.setAttribute('transform', `rotate(${f(ma * 180 / Math.PI)})`);
  }
}
