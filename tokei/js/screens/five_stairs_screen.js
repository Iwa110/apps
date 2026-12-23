// 第3章あそび①の画面（lib/asobi/five_stairs_game.dart の FiveStairsGame と FiveStairsScreen を移したもの）。
// 分の目もりの出た時計（5分で止まる）と、11段の階段をならべる。
// 長い針が数字を1つ進むたびに、こむぎが1段のぼり、段に 5・10・15… が出る。
// 目当ての段には旗を立てる。横長では時計の右に、縦長では時計の下に階段を置く。
// Flame の canvas の絵は、舞台いっぱいの SVG に px で描く（game.size と同じ計算）。

import { ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { FiveStairsPlay, MatchPhase } from '../play/five_stairs_play.js';
import { Message, Curtain, img, illust, stand, place, placeClock } from '../ui/stage.js';
import { SayOnChange, SeOnChange } from '../ui/loop.js';
import { kidText } from '../ui/kid_text.js';
import { playScaffold } from './play_scaffold.js';

const NS = 'http://www.w3.org/2000/svg';
const cssHref = 'css/five_stairs.css';

const ink = '#3A3A3A';
const gold = '#FFD34D';
const bg = '#E6EEF8';
const stepOff = '#F1D9B0';
const stepOn = '#F7B867';
const stepEdge = '#C9A878';
const stepTopOn = '#E0954A';
const flagColor = '#E05555';
/** こむぎの絵の横と縦の比（komugi_*.svg は 220x260）。 */
const komugiAspect = 220 / 260;

export const isTall = (w, h) => h > w * 1.1;

/** 時計の中心と直径（px）。 */
export function clockLayout(w, h) {
  if (isTall(w, h)) {
    const d = Math.min(w * 0.72, h * 0.42);
    return { cx: w * 0.5, cy: h * 0.44, d };
  }
  const d = Math.min(w * 0.48, h * 0.64);
  return { cx: w * 0.3, cy: h * 0.6, d };
}

/**
 * 階段を置く四角。右下のヒントボタンにかからないようにする。
 * hint は舞台の上でのヒントのボタンの左上（Web 版は声のボタンもならぶので Flutter 版の 88px より広い）。
 */
export function stairsRect(w, h, hint = null) {
  if (isTall(w, h)) {
    const bottom = Math.min(h * 0.96, h - 88, hint ? hint.top - 8 : Infinity);
    return { left: w * 0.06, top: h * 0.68, right: w * 0.94, bottom };
  }
  const right = Math.min(w * 0.96, w - 88, hint ? hint.left - 8 : Infinity);
  return { left: w * 0.56, top: h * 0.3, right, bottom: h * 0.94 };
}

/** 舞台の上での、右下のヒント（と声）のボタンの左上。 */
export function hintCorner(sc) {
  if (!sc.hintEl) return null;
  const a = sc.stage.el.getBoundingClientRect();
  const b = sc.hintEl.getBoundingClientRect();
  if (!b.width) return null;
  return { left: b.left - a.left, top: b.top - a.top };
}

/** 子どもの文字の大きさ（Flutter 版の w*0.045 を16〜30に）。横長の低い画面では高さでもおさえる。 */
export function messageSize(w, h) {
  const base = w > h ? Math.min(w * 0.045, h * 0.06) : w * 0.045;
  return Math.min(30, Math.max(16, base));
}

/**
 * 上の文字（Message）を、下の絵（時計・発車板など）にかからない大きさにする。
 * Flutter 版は文字の行が多いと（ほめる文・まちがいの文）時計や発車板に重なっていた。
 * 文が変わったときと、置き直したときに update を呼ぶ。小さくするのは16pxまで。
 * 横長では家ボタンを左右の余白でよけ、上をつめる（Flutter 版と同じく上から4%）。
 */
export class MessageFit {
  constructor(message) {
    this.message = message;
    this._key = null;
    this._base = 16;
    this._limit = Infinity;
  }

  layout(w, h, top, limit) {
    const m = this.message;
    m.layout(w, h, top);
    if (w > h) {
      const side = 76;
      place(m.el, side, Math.max(h * 0.04, 8), w - side * 2);
    }
    this._base = messageSize(w, h);
    this._limit = limit;
    this._key = null;
  }

  update() {
    const m = this.message;
    const key = `${m.text}|${this._base}|${this._limit}`;
    if (key === this._key) return;
    this._key = key;
    const el = m.el;
    el.dataset.baseSize = `${this._base}px`;
    el.style.fontSize = el.dataset.baseSize;
    if (!m.text) return;
    const top = el.offsetTop;
    const room = this._limit - top;
    const tall = el.offsetHeight;
    if (tall <= room || room <= 0) return;
    const size = Math.max(16, Math.floor(this._base * room / tall));
    el.dataset.baseSize = `${size}px`;
    el.style.fontSize = el.dataset.baseSize;
  }
}

function ensureCss() {
  if (document.querySelector(`link[href="${cssHref}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cssHref;
  document.head.appendChild(link);
}

function svgEl(name, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, typeof v === 'number' ? v.toFixed(2) : String(v));
  if (parent) parent.appendChild(e);
  return e;
}

/** 5つの角の星の形（SVG の d）。 */
function starPath(cx, cy, r, turn) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = turn + i * Math.PI / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    d += `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * rr).toFixed(4)} ${(cy + Math.sin(a) * rr).toFixed(4)} `;
  }
  return `${d}Z`;
}

/**
 * ヒントの「目当ての数字を光らせる」の代わりの印。
 * 数字の後ろには色を付けない決まり（ユーザーの希望）なので、数字（半径140）と外の5分の数字（半径214）の
 * あいだの、ふちの目もりの所だけを金色にする。時計の SVG の針の下に入れる。
 */
export function dialMark(view) {
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', 'dial-mark');
  g.setAttribute('pointer-events', 'none');
  view.svg.insertBefore(g, view._handGlowG ?? null);
  let shown = null;
  return {
    set(n) {
      if (n === shown) return;
      shown = n;
      g.replaceChildren();
      if (n == null) return;
      const a = n * 30;
      svgEl('line', {
        x1: 0, y1: -162, x2: 0, y2: -194, stroke: 'rgba(255,196,40,0.85)', 'stroke-width': 22,
        'stroke-linecap': 'round', transform: `rotate(${a})`,
      }, g);
    },
  };
}

/**
 * 終わりの画面の、できた時刻のならび（Flutter 版は2つの空白でつないだ1つの文）。
 * 「3じ 15ふん」の中の空白と、時刻どうしのあいだが見分けられるよう、時刻ごとに まとめて ならべる。
 */
export function showCleared(el, labels) {
  el.replaceChildren();
  el.setAttribute('aria-label', labels.join('  '));
  for (const label of labels) {
    const item = kidText(label, { tag: 'span', className: 'cleared-item' });
    item.removeAttribute('aria-label');
    el.appendChild(item);
  }
}

/**
 * 第3章のあそびの終わりの画面（3つとも同じ形）：背景いっぱいの板に金色のスタンプ、できた時刻のならび、
 * 「もう いちど」のボタン。cls は画面ごとの接頭辞（例 'fs'）。CSS は各画面の css/<名前>.css。
 */
export function finishPanel(cls, onRestart) {
  const finish = document.createElement('div');
  finish.className = `${cls}-finish ch3-finish`;
  const stamp = svgEl('svg', { viewBox: '-1 -1 2 2', 'aria-hidden': 'true', class: 'ch3-stamp' });
  svgEl('circle', { r: 1, fill: gold }, stamp);
  svgEl('path', { d: starPath(0, 0, 0.62, 0), fill: '#FFFFFF' }, stamp);
  const clearedEl = kidText('', { className: 'ch3-cleared' });
  finish.append(stamp, clearedEl);
  const restart = document.createElement('button');
  restart.type = 'button';
  restart.className = `${cls}-restart ch3-restart`;
  restart.setAttribute('aria-label', 'もう いちど');
  restart.appendChild(kidText('もう いちど', { tag: 'span' }));
  restart.addEventListener('click', onRestart);
  let shown = null;
  let text = null;
  return {
    els: [finish, restart],
    restart,
    layout(w, h) {
      const r = Math.min(w, h) * 0.13;
      place(stamp, w / 2 - r, h * 0.36 - r, r * 2, r * 2);
      clearedEl.style.fontSize = `${Math.min(32, Math.max(16, w * 0.05))}px`;
      place(clearedEl, w * 0.05, h * 0.56, w * 0.9);
      const bw = Math.min(w * 0.5, 320);
      const bh = bw * 0.28;
      place(restart, w / 2 - bw / 2, h * 0.8 - bh / 2, bw, bh);
      restart.style.borderRadius = `${bh / 2}px`;
      restart.style.fontSize = `${bh * 0.42}px`;
    },
    /** finished のあいだ出す。labels はできた時刻の文（例「3じ 15ふん」）。 */
    draw(finished, labels) {
      if (shown !== finished) {
        shown = finished;
        finish.style.display = finished ? '' : 'none';
        restart.style.display = finished ? '' : 'none';
      }
      if (!finished) return;
      const t = labels.join('  ');
      if (t !== text) {
        text = t;
        showCleared(clearedEl, labels);
      }
    },
  };
}

export function fiveStairsScreen(app, { onShelf, random = null } = {}) {
  ensureCss();
  const play = new FiveStairsPlay({ random, progress: app.store });
  const counter = new HintCounter({ game: FiveStairsPlay.activity, store: app.store });

  let W = 0;
  let H = 0;
  let hint = null;
  let message;
  let fit;
  let curtain;

  const view = new ClockView(play.clock, {
    hand: ClockHand.minute,
    canDrag: () => play.canDrag,
    limitDelta: (d) => play.limit(d),
    onGrabbed: () => play.grab(),
    onReleased: () => play.letGo(),
    minuteSnap: 5,
    minuteMarks: ClockView.minuteMarksFor(3),
    glowHand: () => play.flash.hand,
  });
  view.svg.classList.add('fs-clock');
  const mark = dialMark(view);

  // 階段（段・数・旗）。こむぎは絵の img を上に重ねる。
  const stairs = svgEl('svg', { class: 'fs-stairs', 'aria-hidden': 'true' });
  const komugi = img(illust('komugi_normal'), 'こむぎ', 'fs-komugi');

  // 全問おわったあとの画面：スタンプと、のぼれた時刻（点数は出さない）と「もう いちど」。
  const panel = finishPanel('fs', () => play.restart());

  const say = new SayOnChange(app.sound, () => play.message);
  const se = new SeOnChange(app.sound, () => play.phase,
    (a, b) => (b === MatchPhase.praising ? 'correct' : b === MatchPhase.switching ? 'curtain' : null));

  const drawn = { stairs: '', komugi: '', finished: null };

  function drawStairs() {
    const finished = play.phase === MatchPhase.finished;
    const praising = play.phase === MatchPhase.praising;
    const a = stairsRect(W, H, hint);
    const n = FiveStairsPlay.stairCount;
    // 旗とこむぎの分だけ、上をあける。
    const top = a.top + (a.bottom - a.top) * 0.22;
    const w = (a.right - a.left) / n;
    const h = (a.bottom - top) / n;
    const reached = play.step;
    const target = play.current.steps;

    const key = [W, H, finished, praising, reached, target, play.showAllCounts, play.showFlag].join('|');
    if (key !== drawn.stairs) {
      drawn.stairs = key;
      stairs.replaceChildren();
      if (!finished) {
        for (let i = 1; i <= n; i++) {
          const x = a.left + (i - 1) * w;
          const y = a.bottom - i * h;
          const on = i <= reached;
          svgEl('rect', { x, y, width: w, height: a.bottom - y, fill: on ? stepOn : stepOff }, stairs);
          // 段の ふち（とけいだいの屋根と同じ茶色の板）。
          svgEl('rect', { x, y, width: w, height: Math.min(h * 0.18, 8), fill: on ? stepTopOn : stepEdge }, stairs);
          svgEl('rect', { x, y, width: w, height: a.bottom - y, fill: 'none', stroke: stepEdge, 'stroke-width': 2 }, stairs);
          if (on || play.showAllCounts) {
            const t = svgEl('text', {
              x: x + w / 2, y: y + h * 0.5, dy: '0.35em', 'font-size': Math.min(w * 0.42, h * 0.8),
              'font-weight': 'bold', 'text-anchor': 'middle', fill: ink, 'fill-opacity': on ? 1 : 0.35,
              class: 'clock-num',
            }, stairs);
            t.textContent = String(FiveStairsPlay.countOf(i));
          }
          if (i === target && (play.showFlag || praising)) {
            const px = x + w / 2 + w * 0.2;
            const py = y - h * 2.2;
            svgEl('line', { x1: px, y1: y, x2: px, y2: py, stroke: ink, 'stroke-width': 3 }, stairs);
            svgEl('path', {
              d: `M${px.toFixed(2)} ${py.toFixed(2)} L${(px - w * 0.6).toFixed(2)} ${(py + h * 0.45).toFixed(2)} ` +
                `L${px.toFixed(2)} ${(py + h * 0.9).toFixed(2)} Z`,
              fill: praising ? gold : flagColor,
            }, stairs);
          }
        }
      }
    }

    // こむぎ。0段目は階段の左の地面。ほめるときは にこにこ顔で はねる。
    if (finished) {
      komugi.style.display = 'none';
      drawn.komugi = '';
      return;
    }
    const fh = Math.max(w, h) * 2.6;
    // 0段目は画面の左はしで切れないようにする（Flutter 版は縦長・iPad で半分切れていた）。
    const half = fh * komugiAspect / 2;
    const x = reached === 0 ? Math.max(a.left - fh * 0.2, half + 2) : a.left + (reached - 0.5) * w;
    const jump = praising ? Math.abs(Math.sin(play.praiseProgress * Math.PI * 4)) * h * 0.8 : 0;
    const y = a.bottom - reached * h - jump;
    const src = illust(praising ? 'komugi_happy' : 'komugi_normal');
    const k = [x.toFixed(1), y.toFixed(1), fh.toFixed(1), src].join('|');
    if (k === drawn.komugi) return;
    drawn.komugi = k;
    komugi.style.display = '';
    if (!komugi.src.endsWith(src)) komugi.src = src;
    stand(komugi, x, y, fh);
  }

  function drawFinish() {
    const finished = play.phase === MatchPhase.finished;
    panel.draw(finished, play.cleared.map((q) => q.label));
    if (drawn.finished !== finished) {
      drawn.finished = finished;
      view.svg.style.visibility = finished ? 'hidden' : '';
    }
  }

  const sc = playScaffold(app, {
    onShelf,
    background: bg,
    hint: { counter, onHint: (level) => play.showHint(level) },
    onLayout(w, h) {
      W = w;
      H = h;
      hint = hintCorner(sc);
      const c = clockLayout(w, h);
      placeClock(view, c.cx, c.cy, c.d);
      stairs.setAttribute('viewBox', `0 0 ${w} ${h}`);
      place(stairs, 0, 0, w, h);

      panel.layout(w, h);

      fit.layout(w, h, 0.06, c.cy - c.d / 2 - 4);
      drawn.stairs = '';
      drawn.komugi = '';
    },
    onTick(dt) {
      play.update(dt);
      say.update();
      se.update();
      message.set(play.message);
      curtain.set(play.curtain);
      if (W > 0) {
        fit.update();
        mark.set(play.glowNumber);
        view.update();
        drawStairs();
        drawFinish();
      }
    },
  });

  const s = sc.stage.el;
  s.classList.add('five-stairs');
  s.append(stairs, komugi, view.svg, ...panel.els);
  message = new Message(s);
  fit = new MessageFit(message);
  curtain = new Curtain(s);
  drawFinish();

  return {
    el: sc.el,
    play,
    clock: play.clock,
    activity: FiveStairsPlay.activity,
    get finished() { return play.phase === MatchPhase.finished; },
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=five_stairs_screen */
export function devScreen(app) {
  return fiveStairsScreen(app, { onShelf: () => {} });
}
