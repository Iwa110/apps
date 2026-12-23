// れんしゅうの とけい（SVG）。lib/clock/clock_component.dart を移したもの。
// hand の針を指でつかんで回し、model を動かす。寸法は docs/illust-trial/chara.js の practiceClockG に合わせる。

import { ClockModel, ClockHand, digitalText, digitalText24 } from './clock_model.js';

const NS = 'http://www.w3.org/2000/svg';

const C = Object.freeze({
  hourFill: '#F08AA6', hourEdge: '#C8507A',
  minuteFill: '#3F7FD0', minuteEdge: '#2A5A9E',
  face: '#FFFAF0', rim: '#E0A84A', tick: '#D8C3A0', number: '#3A3A3A',
  minuteNumber: '#2A5A9E',
  lit: 'rgba(247,178,59,0.533)', goldRim: '#F7C600', goldFace: '#FFF4D2',
  glow: 'rgba(255,213,79,0.4)', handGlow: 'rgba(255,213,79,0.6)',
  sun: '#F7B23B', moon: '#F2E6A0', night: '#34407A', lapOff: '#D8D2C6',
});

const deg = (rad) => rad * 180 / Math.PI;
const pt = (angle, r) => [Math.sin(angle) * r, -Math.cos(angle) * r];
const f = (n) => n.toFixed(1);

function el(name, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}

/** 根もとが中心より少し後ろに出る矢印の針の形（SVGの単位）。 */
function arrowPath(length, width, tip) {
  const w = width / 2;
  return `M${-w} 16 L${-w} ${-length + tip} L${-w - 7} ${-length + tip} L0 ${-length} ` +
    `L${w + 7} ${-length + tip} L${w} ${-length + tip} L${w} 16 Z`;
}

export class ClockView {
  /** 針をつかめる当たりの幅（針の線から片側の距離、CSSピクセル）。全体で64px。 */
  static grabTolerance = 32;

  static dayNightFor(chapter) { return chapter >= 4; }
  static minuteMarksFor(chapter) { return chapter >= 3; }

  /**
   * @param {ClockModel} model
   * @param {object} o 省略できる設定（clock_component.dart と同じ名前）
   */
  constructor(model, o = {}) {
    this.model = model;
    this.hand = o.hand ?? ClockHand.minute;
    /** 両方の針をつかめるか（Web 版で足した。えほんの5分きざみ）。つかんだ針が this.hand になる。 */
    this.bothHands = o.bothHands ?? false;
    this.canDrag = o.canDrag ?? null;
    this.onReleased = o.onReleased ?? null;
    this.onGrabbed = o.onGrabbed ?? null;
    this.onMoved = o.onMoved ?? null;
    this.minuteSnap = o.minuteSnap === undefined ? ClockModel.snapStep : o.minuteSnap;
    this.limitDelta = o.limitDelta ?? null;
    this.glowNumber = o.glowNumber ?? null;
    this.glowHand = o.glowHand ?? null;
    this.litNumbers = o.litNumbers ?? null;
    this.showDigital = o.showDigital ?? null;
    this.hourAngleOf = o.hourAngleOf ?? null;
    this.minuteMarks = o.minuteMarks ?? false;
    this.dayNight = o.dayNight ?? false;
    this.label = o.label ?? 'とけい';

    this._pointerId = null;
    this._last = null;
    this._build();
    this.update();
  }

  get grabbing() { return this._pointerId != null; }

  _build() {
    const R = this.minuteMarks ? 232 : 196;
    this._R = R;
    const digital = this.showDigital != null;
    const h = digital ? R * 2 + 90 : R * 2;
    const svg = el('svg', {
      viewBox: `${-R} ${-R} ${R * 2} ${h}`,
      class: 'clock',
      role: 'img',
      'aria-label': this.label,
    });
    this.svg = svg;

    this._faceEl = el('circle', { r: 190, fill: C.face }, svg);
    this._rimEl = el('circle', { r: 190, fill: 'none', stroke: C.rim, 'stroke-width': 12 }, svg);
    this._litG = el('g', {}, svg);
    const ticks = el('g', { stroke: C.tick, 'stroke-linecap': 'round' }, svg);
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      if (!major && !this.minuteMarks) continue;
      const a = i * Math.PI / 30;
      const [x1, y1] = pt(a, major ? 168 : 176);
      const [x2, y2] = pt(a, 182);
      el('line', { x1: f(x1), y1: f(y1), x2: f(x2), y2: f(y2), 'stroke-width': major ? 5 : 3 }, ticks);
    }
    this._dayNightG = el('g', {}, svg);
    this._handGlowG = el('g', {}, svg);
    this._hourG = el('g', {});
    el('path', { d: arrowPath(108, 18, 26), fill: C.hourFill, stroke: C.hourEdge, 'stroke-width': 3, 'stroke-linejoin': 'round' }, this._hourG);
    this._minuteG = el('g', {});
    el('path', { d: arrowPath(166, 10, 22), fill: C.minuteFill, stroke: C.minuteEdge, 'stroke-width': 3, 'stroke-linejoin': 'round' }, this._minuteG);
    // このあそびで動かす針（hand）を上に描く（つかめるのも この針だけ）。
    if (this.hand === ClockHand.hour) {
      svg.append(this._minuteG, this._hourG);
    } else {
      svg.append(this._hourG, this._minuteG);
    }
    this._glowNumEl = el('circle', { r: 30, fill: C.glow, visibility: 'hidden' }, svg);
    const nums = el('g', {
      // 'dominant-baseline: central' は iOS のヒラギノで数字が上にずれるので、
      // ふつうの基準線から 0.35em 下げて、数字の高さの まん中を合わせる。
      'font-size': 32, 'font-weight': 'bold', 'text-anchor': 'middle',
      class: 'clock-num',
    }, svg);
    for (let i = 1; i <= 12; i++) {
      const [x, y] = pt(i * Math.PI / 6, 140);
      const t = el('text', {
        x: f(x), y: f(y), dy: '0.35em', fill: C.number, stroke: C.face, 'stroke-width': 7,
        'paint-order': 'stroke', 'stroke-linejoin': 'round',
      }, nums);
      t.textContent = String(i);
    }
    if (this.minuteMarks) {
      const mins = el('g', {
        'font-size': 26, 'font-weight': 'bold', 'text-anchor': 'middle',
        fill: C.minuteNumber, class: 'clock-num',
      }, svg);
      for (let m = 5; m <= 55; m += 5) {
        const [x, y] = pt(m / 5 * Math.PI / 6, 214);
        el('text', { x: f(x), y: f(y), dy: '0.35em' }, mins).textContent = String(m);
      }
    }
    el('circle', { r: 14, fill: C.rim }, svg);
    if (digital) {
      this._digitalEl = el('text', {
        x: 0, y: R + 56, dy: '0.35em', 'font-size': 56, 'font-weight': 'bold', 'text-anchor': 'middle',
        fill: '#3A3A3A', class: 'clock-num',
      }, svg);
    }

    svg.style.touchAction = 'none';
    svg.addEventListener('pointerdown', (e) => this._down(e));
    svg.addEventListener('pointermove', (e) => this._move(e));
    svg.addEventListener('pointerup', (e) => this._up(e));
    svg.addEventListener('pointercancel', (e) => this._up(e));
    svg.addEventListener('lostpointercapture', (e) => this._up(e));
  }

  /** 時刻・光などが変わったら呼ぶ（描き直す）。 */
  update() {
    const m = this.model;
    const lit = this.litNumbers?.() ?? new Set();
    const golden = lit.size >= 12;
    this._faceEl.setAttribute('fill', golden ? C.goldFace : C.face);
    this._rimEl.setAttribute('stroke', golden ? C.goldRim : C.rim);
    this._rimEl.setAttribute('stroke-width', golden ? 16 : 12);
    // 数字の後ろには丸を出さない（ユーザーの希望：背景色のある数字とない数字が混ざらないように）。
    this._litG.replaceChildren();

    if (this.dayNight) this._drawDayNight();

    const hourAngle = this.hourAngleOf ? this.hourAngleOf() : m.hourAngle;
    if (hourAngle == null) {
      this._hourG.setAttribute('visibility', 'hidden');
    } else {
      this._hourG.setAttribute('visibility', 'visible');
      this._hourG.setAttribute('transform', `rotate(${deg(hourAngle)})`);
    }
    this._minuteG.setAttribute('transform', `rotate(${deg(m.minuteAngle)})`);

    // つかんでいる間は、つかんだ針を光らせる。
    const shine = this.grabbing ? this.hand : this.glowHand?.();
    this._handGlowG.replaceChildren();
    if (shine === ClockHand.hour && hourAngle != null) this._glowLine(hourAngle, 108, 18);
    else if (shine === ClockHand.minute) this._glowLine(m.minuteAngle, 166, 10);

    // ねらいの数字の光る丸も出さない（上と同じ理由）。
    this._glowNumEl.setAttribute('visibility', 'hidden');

    if (this._digitalEl) {
      const show = this.showDigital();
      this._digitalEl.setAttribute('visibility', show ? 'visible' : 'hidden');
      this._digitalEl.textContent = this.dayNight ? digitalText24(m) : digitalText(m);
    }
  }

  _glowLine(angle, length, width) {
    el('line', {
      x1: 0, y1: 16, x2: 0, y2: -length - 6, stroke: C.handGlow, 'stroke-width': width + 34,
      'stroke-linecap': 'round', transform: `rotate(${deg(angle)})`,
    }, this._handGlowG);
  }

  /** 文字盤の下側の おひさま／おつきさま と、短い針の周の印。 */
  _drawDayNight() {
    const g = this._dayNightG;
    g.replaceChildren();
    const cy = 66;
    if (this.model.daytime) {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        const [x1, y1] = pt(a, 22);
        const [x2, y2] = pt(a, 30);
        el('line', { x1: f(x1), y1: f(y1 + cy), x2: f(x2), y2: f(y2 + cy), stroke: C.sun, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
      }
      el('circle', { cy, r: 17, fill: C.sun }, g);
    } else {
      el('circle', { cy, r: 26, fill: C.night }, g);
      el('circle', { cy, r: 17, fill: C.moon }, g);
      el('circle', { cx: 8, cy: cy - 6, r: 15, fill: C.night }, g);
    }
    for (let i = 1; i <= 2; i++) {
      el('circle', { cx: i === 1 ? -12 : 12, cy: cy + 44, r: 7, fill: this.model.lap === i ? C.hourFill : C.lapOff }, g);
    }
  }

  /** 画面の点（clientX/Y）を、中心からの位置（CSSピクセル）にする。 */
  _local(e) {
    const r = this.svg.getBoundingClientRect();
    const scale = r.width / (this._R * 2);
    return { x: e.clientX - (r.left + this._R * scale), y: e.clientY - (r.top + this._R * scale), scale };
  }

  _down(e) {
    if (this._pointerId != null) return;
    if (this.canDrag && !this.canDrag()) return;
    const p = this._local(e);
    const on = (hand) => ClockModel.isOnHand({
      dx: p.x / p.scale,
      dy: p.y / p.scale,
      angle: hand === ClockHand.hour ? this.model.hourAngle : this.model.minuteAngle,
      length: hand === ClockHand.hour ? 108 : 166,
      tolerance: ClockView.grabTolerance / p.scale,
    });
    let grabbed = on(this.hand);
    if (this.bothHands) {
      // 中心から遠いところは長い針、近いところは短い針を先にためす。
      const far = Math.hypot(p.x, p.y) / p.scale > 108;
      const order = far ? [ClockHand.minute, ClockHand.hour] : [ClockHand.hour, ClockHand.minute];
      const hit = order.find((h) => on(h));
      grabbed = hit != null;
      if (hit != null) this.hand = hit;
    }
    if (!grabbed) return;
    e.preventDefault();
    this._pointerId = e.pointerId;
    this._last = p;
    try { this.svg.setPointerCapture(e.pointerId); } catch { /* 古い端末 */ }
    this.onGrabbed?.();
    this.update();
  }

  _move(e) {
    if (e.pointerId !== this._pointerId) return;
    e.preventDefault();
    const from = this._last;
    const to = this._local(e);
    this._last = to;
    // 中心のすぐ近くは角度が暴れるので無視する。
    if (Math.hypot(from.x, from.y) < 8 || Math.hypot(to.x, to.y) < 8) return;
    const wanted = ClockModel.shortestDelta(ClockModel.angleOf(from.x, from.y), ClockModel.angleOf(to.x, to.y));
    const delta = this.limitDelta ? this.limitDelta(wanted) : wanted;
    if (this.hand === ClockHand.hour) this.model.rotateHourHand(delta);
    else this.model.rotateMinuteHand(delta);
    if (delta !== 0) this.onMoved?.();
    this.update();
  }

  _up(e) {
    if (e.pointerId !== this._pointerId) return;
    this._pointerId = null;
    if (this.hand === ClockHand.hour && !this.bothHands) this.model.snapToHour();
    else if (this.minuteSnap != null) this.model.snapTo(this.minuteSnap);
    this.update();
    this.onReleased?.();
  }
}
