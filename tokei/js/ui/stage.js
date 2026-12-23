// Flame の画面の代わり：大きさの決まった舞台に、絵・時計・文字を置く。
// 置き場所は layout(w, h) で毎回計算する（Flutter 版の game.size と同じ考え方）。

import { setKidText, fitWords } from './kid_text.js';

export const ink = '#3A3A3A';

/** 舞台（position: relative の箱）。大きさが変わるたびに onLayout(w, h) を呼ぶ。 */
export function createStage(onLayout) {
  const el = document.createElement('div');
  el.className = 'stage';
  let w = 0;
  let h = 0;
  const ro = new ResizeObserver(() => {
    const r = el.getBoundingClientRect();
    if (r.width === w && r.height === h) return;
    w = r.width;
    h = r.height;
    if (w > 0 && h > 0) onLayout(w, h);
  });
  ro.observe(el);
  return {
    el,
    get w() { return w; },
    get h() { return h; },
    relayout() { if (w > 0 && h > 0) onLayout(w, h); },
    dispose() { ro.disconnect(); },
  };
}

/** 箱を舞台の上の場所に置く。 */
export function place(e, left, top, width, height) {
  e.style.left = `${left}px`;
  e.style.top = `${top}px`;
  if (width != null) e.style.width = `${width}px`;
  if (height != null) e.style.height = `${height}px`;
}

export function img(src, alt = '', className = '') {
  const i = document.createElement('img');
  i.src = src;
  i.alt = alt;
  i.draggable = false;
  i.className = `art ${className}`.trim();
  if (!alt) i.setAttribute('aria-hidden', 'true');
  return i;
}

export const illust = (name) => `assets/illust/${name}.svg`;

/** 立った姿の絵を、足もと (x, y) と高さ h で置く。 */
export function stand(e, x, y, h) {
  e.style.left = `${x}px`;
  e.style.top = `${y}px`;
  e.style.height = `${h}px`;
  e.style.width = 'auto';
  e.style.transform = 'translate(-50%, -100%)';
}

const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const inflate = (r, d) => ({ left: r.left - d, top: r.top - d, right: r.right + d, bottom: r.bottom + d });

/**
 * とけいだいの部屋（lib/illust/tower_room.dart の paintTowerRoom）。
 * 壁・床・窓。窓は avoid に重ならない大きさと場所（右・左）を選ぶ。
 */
export class TowerRoom {
  static windows = { day: 'story_window_day', morning: 'story_window_morning', night: 'story_window_night' };

  constructor(parent) {
    this.el = document.createElement('div');
    this.el.className = 'room';
    this.floor = document.createElement('div');
    this.floor.className = 'room-floor';
    this.window = img(illust(TowerRoom.windows.day), '', 'room-window');
    this.el.append(this.floor, this.window);
    parent.appendChild(this.el);
    this.kind = 'day';
  }

  setWindow(kind) {
    if (kind === this.kind) return;
    this.kind = kind;
    this.window.src = illust(TowerRoom.windows[kind]);
    this.el.classList.toggle('night', kind === 'night');
  }

  layout(w, h, { avoid = [], windowTop = 0.16 } = {}) {
    const m = Math.min(w, h);
    for (const k of [0.3, 0.24, 0.18]) {
      const ww = m * k;
      const wh = ww * 0.75;
      const top = Math.max(h * windowTop, 8);
      for (const left of [w - ww * 1.1, ww * 0.1]) {
        const r = { left, top, right: left + ww, bottom: top + wh };
        if (avoid.some((a) => overlaps(inflate(a, 8), r))) continue;
        this.window.style.display = '';
        place(this.window, left, top, ww, wh);
        return;
      }
    }
    this.window.style.display = 'none';
  }
}

/** 上の文字（子どもの文字、幅の90%、大きさは幅に合わせる）。 */
export class Message {
  constructor(parent) {
    this.el = document.createElement('p');
    this.el.className = 'stage-msg kid';
    this.el.setAttribute('aria-live', 'polite');
    parent.appendChild(this.el);
    this.text = null;
  }
  set(text) {
    if (text === this.text) return;
    this.text = text;
    setKidText(this.el, text);
  }
  layout(w, h, top = 0.05) {
    this.el.dataset.baseSize = `${Math.min(30, Math.max(16, w * 0.045))}px`;
    this.el.style.fontSize = this.el.dataset.baseSize;
    place(this.el, w * 0.05, Math.max(h * top, 60), w * 0.9);
    fitWords(this.el);
  }
  setColor(c) { this.el.style.color = c; }
}

/** 場面の切りかえの幕。 */
export class Curtain {
  constructor(parent) {
    this.el = document.createElement('div');
    this.el.className = 'curtain';
    parent.appendChild(this.el);
  }
  set(a) {
    this.el.style.opacity = String(a);
    this.el.style.pointerEvents = a > 0 ? 'auto' : 'none';
  }
}

/** 中心 (cx, cy) と直径 d に時計を置く。 */
export function placeClock(view, cx, cy, d) {
  const s = view.svg;
  const R = view._R;
  // viewBox は左上が (-R, -R)、幅 2R。デジタル表示の分だけ下に長い。
  s.style.position = 'absolute';
  s.style.width = `${d}px`;
  s.style.left = `${cx - d / 2}px`;
  s.style.top = `${cy - d / 2}px`;
  s.dataset.r = String(R);
}
