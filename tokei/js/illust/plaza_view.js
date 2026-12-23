// とけいひろば の絵（lib/illust/plaza_view.dart を移したもの）。
// 全面の SVG を重ね、とけいだいの針・部屋の時計の針・電車だけを上の SVG に描く。
// 縦長の画面は 900x1600 の絵（plaza_tall_*）、横長は 1600x900 の絵。

import { illust } from '../ui/stage.js';

const NS = 'http://www.w3.org/2000/svg';

export const morningFromHour = 5;
export const nightFromHour = 18;
export const plazaDayFromHour = 10;
export const plazaEveningFromHour = 16;
export const plazaLateFromHour = 20;

/** 時刻からひろばの絵の種類（朝・昼・夕・夜・夜おそく）。 */
export function plazaArtAt(time) {
  const h = time.getHours();
  if (h >= nightFromHour || h < morningFromHour) {
    return h >= plazaLateFromHour || h < morningFromHour ? 'late' : 'night';
  }
  if (h < plazaDayFromHour) return 'morning';
  if (h < plazaEveningFromHour) return 'day';
  return 'evening';
}

export const plazaArts = Object.freeze({
  morning: { shade: 0, skyTop: '#BFE3FF', shop: 'day', practice: true },
  day: { shade: 0, skyTop: '#D6EFFF', shop: 'day', practice: true },
  evening: { shade: 0.15, skyTop: '#FFD59A', shop: 'evening', practice: true },
  night: { shade: 0.35, skyTop: '#3A4A86', shop: 'night', practice: false },
  late: { shade: 0.45, skyTop: '#2C3A70', shop: 'night', practice: false },
});

export const plazaStationSlot = 5;
export const plazaTowerCenter = [800, 390];

export const plazaWide = Object.freeze({
  tall: false, size: [1600, 900], prefix: 'plaza_', shift: [0, 0], stopX: 1460.5,
  slots: [[390, 728], [1210, 728], [140, 742], [1460, 742], [255, 598], [1345, 590]],
  rail: [[-300, 585], [0, 556], [312, 492], [650, 548], [1060, 598.1], [1200, 602.1], [1900, 602.1]],
});

export const plazaTall = Object.freeze({
  tall: true, size: [900, 1600], prefix: 'plaza_tall_', shift: [-350, 300], stopX: 770,
  slots: [[185, 1330], [715, 1330], [180, 1530], [720, 1530], [450, 1340], [450, 1540]],
  rail: [[-300, 900], [0, 880], [300, 860], [600, 890], [900, 905], [1300, 905]],
});

export const plazaLayoutFor = (w, h) => (h > w ? plazaTall : plazaWide);

/** 絵を画面に合わせる倍率と左上（縦長は画面を覆う、横長は幅に合わせ下にそろえる）。 */
export function plazaFit(l, w, h) {
  const scale = l.tall ? Math.max(w / l.size[0], h / l.size[1]) : w / l.size[0];
  const left = l.tall ? (w - l.size[0] * scale) / 2 : 0;
  const top = h - l.size[1] * scale;
  return { scale, left, top };
}

/** 画面の上での、とけいだいの中心と倍率。 */
export function towerOn(l, w, h) {
  const f = plazaFit(l, w, h);
  return {
    x: f.left + (plazaTowerCenter[0] + l.shift[0]) * f.scale,
    y: f.top + (plazaTowerCenter[1] + l.shift[1]) * f.scale,
    scale: f.scale,
  };
}

const plazaTrainCycle = 180;
const segs = (rail) => rail.slice(1).map((b, i) => Math.hypot(b[0] - rail[i][0], b[1] - rail[i][1]));
const railLength = (rail) => segs(rail).reduce((a, b) => a + b, 0);

function stopFraction(l) {
  const seg = segs(l.rail);
  let acc = 0;
  for (let i = 0; i < seg.length; i++) {
    const a = l.rail[i];
    const b = l.rail[i + 1];
    if (l.stopX <= b[0]) return (acc + seg[i] * (l.stopX - a[0]) / (b[0] - a[0])) / railLength(l.rail);
    acc += seg[i];
  }
  return 1;
}

export function plazaTrainFraction(seconds, l = plazaWide) {
  const t = (((seconds + 4) % plazaTrainCycle) + plazaTrainCycle) % plazaTrainCycle;
  const f = stopFraction(l);
  if (t < 18) return f * t / 18;
  if (t < 48) return f;
  if (t < 63) return f + (1 - f) * (t - 48) / 15;
  return 1;
}

export function plazaTrainPose(f, l = plazaWide) {
  const seg = segs(l.rail);
  let d = f * railLength(l.rail);
  for (let i = 0; i < seg.length; i++) {
    const a = l.rail[i];
    const b = l.rail[i + 1];
    if (d <= seg[i] || i === seg.length - 1) {
      const k = Math.min(Math.max(d / seg[i], 0), 1);
      return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    d -= seg[i];
  }
  const last = l.rail[l.rail.length - 1];
  return { x: last[0], y: last[1], angle: 0 };
}

const arrow = (length, width, tip) => {
  const w = width / 2;
  return `M${-w} 16 L${-w} ${-length + tip} L${-w - 7} ${-length + tip} L0 ${-length} L${w + 7} ${-length + tip} L${w} ${-length + tip} L${w} 16 Z`;
};

/**
 * ひろばの絵。parent に置き、layout(w, h) で大きさを決め、tick() で針と電車を動かす。
 * @param {{shops: number, art?: string, sparkle?: number, now?: () => Date}} o
 */
export class PlazaView {
  constructor(parent, { shops, art = null, sparkle = null, now = () => new Date() }) {
    this.shops = shops;
    this.now = now;
    this.art = art ?? plazaArtAt(now());
    this.sparkle = sparkle;
    this.el = document.createElement('div');
    this.el.className = 'plaza';
    this.el.style.background = plazaArts[this.art].skyTop;
    this.layer = document.createElement('div');
    this.layer.className = 'plaza-layer';
    this.el.appendChild(this.layer);
    parent.appendChild(this.el);
    this._layout = null;
  }

  _build(l) {
    const a = this.art;
    const p = l.prefix;
    const info = plazaArts[a];
    const [W, H] = l.size;
    this.layer.replaceChildren();
    const add = (name) => {
      const i = document.createElement('img');
      i.src = illust(name);
      i.alt = '';
      i.draggable = false;
      i.className = 'plaza-img';
      this.layer.appendChild(i);
    };
    add(`${p}back_${a}`);
    const station = this.shops > plazaStationSlot;
    this.over1 = document.createElementNS(NS, 'svg');
    this.over1.setAttribute('viewBox', `0 0 ${W} ${H}`);
    this.over1.setAttribute('class', 'plaza-img');
    if (station) {
      add(`${p}rail`);
      this.train = document.createElementNS(NS, 'image');
      this.train.setAttribute('width', '144');
      this.train.setAttribute('height', '56');
      this.train.setAttribute('href', illust(`plaza_train_${a === 'night' || a === 'late' ? 'night' : 'day'}`));
      this.over1.appendChild(this.train);
      this.layer.appendChild(this.over1);
    }
    add(`${p}front_${a}`);
    // とけいだいの針（いまの時刻）。
    const tower = document.createElementNS(NS, 'svg');
    tower.setAttribute('viewBox', `0 0 ${W} ${H}`);
    tower.setAttribute('class', 'plaza-img');
    const tx = plazaTowerCenter[0] + l.shift[0];
    const ty = plazaTowerCenter[1] + l.shift[1];
    tower.innerHTML = `<g transform="translate(${tx},${ty})">
      <g class="tm"><rect x="-4" y="-48" width="8" height="52" rx="4" fill="#3F8FD8"/></g>
      <g class="th"><rect x="-6" y="-36" width="12" height="40" rx="6" fill="#A8693A"/></g>
      <circle r="7" fill="#E0A84A"/></g>`;
    if (info.shade > 0) {
      tower.insertAdjacentHTML('beforeend',
        `<rect x="0" y="-2000" width="${W}" height="${H + 2000}" fill="#1B2550" fill-opacity="${info.shade * 0.6}"/>`);
    }
    this.layer.appendChild(tower);
    this.towerEl = tower;
    const order = l.slots.map((_, i) => i).sort((x, y) => l.slots[x][1] - l.slots[y][1]);
    for (const i of order) {
      add(i < this.shops ? `${p}shop${i}_${info.shop}` : `${p}lot${i}`);
      if (i === this.sparkle && i < this.shops) add(`${p}sparkle${i}`);
    }
    add(`${p}room_${a}`);
    if (info.practice) {
      const pr = document.createElementNS(NS, 'svg');
      pr.setAttribute('viewBox', `0 0 ${W} ${H}`);
      pr.setAttribute('class', 'plaza-img');
      pr.innerHTML = `<g transform="translate(${800 + l.shift[0]},${615 + l.shift[1]}) scale(0.3)">
        <g class="ph"><path d="${arrow(108, 18, 26)}" fill="#F08AA6" stroke="#C8507A" stroke-width="3" stroke-linejoin="round"/></g>
        <g class="pm"><path d="${arrow(166, 10, 22)}" fill="#3F7FD0" stroke="#2A5A9E" stroke-width="3" stroke-linejoin="round"/></g>
        <circle r="14" fill="#E0A84A"/></g>`;
      this.layer.appendChild(pr);
      this.practiceEl = pr;
    } else {
      this.practiceEl = null;
    }
    this.tick();
  }

  layout(w, h) {
    const l = plazaLayoutFor(w, h);
    if (l !== this._layout) {
      this._layout = l;
      this._build(l);
    }
    const f = plazaFit(l, w, h);
    this.layer.style.width = `${l.size[0]}px`;
    this.layer.style.height = `${l.size[1]}px`;
    this.layer.style.transform = `translate(${f.left}px, ${f.top}px) scale(${f.scale})`;
  }

  /** 針と電車をいまの時刻に合わせる。 */
  tick() {
    if (!this._layout) return;
    const now = this.now();
    const mDeg = (now.getMinutes() + now.getSeconds() / 60) * 6;
    const hDeg = (now.getHours() % 12) * 30 + now.getMinutes() * 0.5;
    for (const svg of [this.towerEl, this.practiceEl]) {
      if (!svg) continue;
      svg.querySelector('.tm, .pm').setAttribute('transform', `rotate(${mDeg})`);
      svg.querySelector('.th, .ph').setAttribute('transform', `rotate(${hDeg})`);
    }
    if (this.train) {
      const pose = plazaTrainPose(plazaTrainFraction(now.getTime() / 1000, this._layout), this._layout);
      this.train.setAttribute('transform',
        `translate(${pose.x},${pose.y}) rotate(${pose.angle * 180 / Math.PI}) translate(-72,-54)`);
    }
  }
}
