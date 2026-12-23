// 第2章あそび②の画面（lib/asobi/short_where_game.dart の ShortWhereGame と ShortWhereScreen を移したもの）。
// A#84：長い針が6（または12）の大きな時計を1つ出し、短い針の場所の候補3つ
// （〜の うえ・あいだ・つぎの うえ など）を光る印で見せる。印をタップして選ぶ
// （印の近くなら どこを押してもよい）。正解すると短い針がそこに出て、印が金色になり、星が飛ぶ。
// まちがえた印はうすくなる。検証のしかたのときはヒントボタンを置かない。

import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { ShortWherePlay, MatchPhase } from '../play/short_where_play.js';
import { Message, Curtain, place, placeClock } from '../ui/stage.js';
import { SayOnChange, SeOnChange } from '../ui/loop.js';
import { kidText, setKidText } from '../ui/kid_text.js';
import { playScaffold } from './play_scaffold.js';

const NS = 'http://www.w3.org/2000/svg';
const cssHref = 'css/short_where.css';

const bg = '#E6EEF8';
const gold = [255, 211, 77]; // #FFD34D
const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${a.toFixed(3)})`;

/** 印を置く半径（時計の半径に対する割合）。ふちのすぐ外（数字の向きのまま、印どうしが離れる）。 */
export const markRadius = 1.17;

/** 縦長の画面（スマホを縦に持つ）か。 */
export const isTall = (w, h) => h > w * 1.2;

/** 大きな時計の中心と直径（px）。 */
export function clockLayout(w, h) {
  if (isTall(w, h)) {
    const d = Math.min(w * 0.74, h * 0.44);
    return { cx: w * 0.5, cy: h * 0.52, d };
  }
  const d = Math.min(w * 0.46, h * 0.62);
  return { cx: w * 0.5, cy: h * 0.58, d };
}

/** spot の印の中心（px）。 */
export function markCenter(w, h, play, spot) {
  const { cx, cy, d } = clockLayout(w, h);
  const a = play.angleOf(spot);
  const r = d / 2 * markRadius;
  return { x: cx + Math.sin(a) * r, y: cy - Math.cos(a) * r };
}

/** (x, y) に近い印（時計の中で、向きが いちばん近いもの）。遠ければ null。 */
export function spotAt(w, h, play, x, y) {
  const { cx, cy, d } = clockLayout(w, h);
  const vx = x - cx;
  const vy = y - cy;
  const len = Math.hypot(vx, vy);
  const r = d / 2;
  if (len < r * 0.15 || len > r * 1.4) return null;
  const a = Math.atan2(vx, -vy);
  let best = null;
  let bestDiff = Infinity;
  for (const spot of play.order) {
    let diff = Math.abs(a - play.angleOf(spot)) % (2 * Math.PI);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    if (diff < bestDiff) {
      bestDiff = diff;
      best = spot;
    }
  }
  return bestDiff < 0.6 ? best : null;
}

function svgEl(name, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, typeof v === 'number' ? v.toFixed(2) : String(v));
  if (parent) parent.appendChild(e);
  return e;
}

/** 5つの角の星の形（SVG の d）。 */
function starPath(cx, cy, r, turn, digits = 1) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = turn + i * Math.PI / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    d += `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * rr).toFixed(digits)} ${(cy + Math.sin(a) * rr).toFixed(digits)} `;
  }
  return `${d}Z`;
}

/** 終わりの画面のスタンプ（金色の丸に白い星。short_where_game.dart の _Finish と同じ形）。 */
function stampSvg() {
  const s = svgEl('svg', { viewBox: '-1 -1 2 2', 'aria-hidden': 'true', class: 'sw-stamp' });
  svgEl('circle', { r: 1, fill: '#FFD34D' }, s);
  s.appendChild(svgEl('path', { d: starPath(0, 0, 0.62, 0, 4), fill: '#FFFFFF' }));
  return s;
}

function ensureCss() {
  if (document.querySelector(`link[href="${cssHref}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cssHref;
  document.head.appendChild(link);
}

/**
 * @param {object} o onShelf（家ボタンで たなを選んだとき）・random（テスト用）・
 *   devTools（検証のしかたを使える版か。Flutter 版の showDevTools。省くと app.devTools）
 */
export function shortWhereScreen(app, { onShelf, random = null, devTools = app.devTools === true } = {}) {
  ensureCss();
  const play = new ShortWherePlay({ random, progress: app.store, devTools });
  const counter = new HintCounter({ game: ShortWherePlay.activity, store: app.store });

  let W = 0;
  let H = 0;
  let t = 0; // 印の明るさを ゆっくり変える時間
  let message;
  let curtain;

  // 大きな時計。短い針は、正解したときだけ その場所に出す。
  const view = new ClockView(play.clock, {
    canDrag: () => false,
    hourAngleOf: () => (play.phase === MatchPhase.praising ? play.angleOf(play.current.answer) : null),
  });
  view.svg.classList.add('sw-clock');
  view.svg.setAttribute('aria-hidden', 'true');
  // 印と時計の中心を うすい点線でつなぐ線は、時計の絵の中（数字と針の下）に描く。
  // 数字のまわりには文字盤の色のふちがあるので、点線は数字の後ろで途切れる（数字に色をつけない）。
  const dashes = svgEl('g', { class: 'sw-dashes' });
  view.svg.insertBefore(dashes, view._dayNightG ?? view.svg.querySelector('.clock-num'));

  // 3つの光る印と、正解の星。時計の中をタップすると、向きのいちばん近い印を選ぶ。
  const marks = svgEl('svg', { class: 'sw-marks', 'aria-hidden': 'true' });
  marks.addEventListener('click', (e) => {
    if (play.phase !== MatchPhase.asking) return;
    const r = marks.getBoundingClientRect();
    tapSpot(spotAt(W, H, play, e.clientX - r.left, e.clientY - r.top));
  });

  // 印のボタン（読み上げとキーボードで選べるように。見た目は marks に描く）。
  const buttons = [0, 1, 2].map(() => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sw-spot';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      tapSpot(b.dataset.spot ?? null);
    });
    return b;
  });

  function tapSpot(spot) {
    if (spot == null || play.wrong.has(spot) || play.phase !== MatchPhase.asking) return;
    app.sound.se('tap');
    play.choose(spot);
  }

  // 全問おわったあとの画面：スタンプと、できた「〜じはん」（点数は出さない）と「もう いちど」。
  const finish = document.createElement('div');
  finish.className = 'sw-finish';
  const stamp = stampSvg();
  const clearedEl = kidText('', { className: 'sw-cleared' });
  finish.append(stamp, clearedEl);
  const restart = document.createElement('button');
  restart.type = 'button';
  restart.className = 'sw-restart';
  restart.setAttribute('aria-label', 'もう いちど');
  restart.appendChild(kidText('もう いちど', { tag: 'span' }));
  restart.addEventListener('click', () => play.restart());

  const say = new SayOnChange(app.sound, () => play.message);
  const se = new SeOnChange(app.sound, () => play.phase,
    (a, b) => (b === MatchPhase.praising ? 'correct' : b === MatchPhase.switching ? 'curtain' : null));

  const drawn = { dashes: null, finished: null, cleared: null, buttons: null };

  /** 点線（時計の絵の単位。半径196が d/2）。 */
  function drawDashes() {
    const finished = play.phase === MatchPhase.finished;
    const key = finished ? 'none' : `${play.hour}|${play.order.join(',')}|${[...play.wrong].join(',')}`;
    if (drawn.dashes === key) return;
    drawn.dashes = key;
    dashes.replaceChildren();
    if (finished) return;
    const R = 196;
    for (const spot of play.order) {
      if (play.wrong.has(spot)) continue;
      const a = play.angleOf(spot);
      const ux = Math.sin(a);
      const uy = -Math.cos(a);
      const from = R * 0.62;
      const to = R * markRadius;
      for (let k = 0; k < 6; k++) {
        const r1 = from + (to - from) * k / 6;
        const r2 = from + (to - from) * (k + 0.5) / 6;
        svgEl('line', {
          x1: ux * r1, y1: uy * r1, x2: ux * r2, y2: uy * r2,
          stroke: 'rgba(224,168,74,0.4)', 'stroke-width': 196 * 2 * 0.05 * 0.25, 'stroke-linecap': 'round',
        }, dashes);
      }
    }
  }

  function drawMarks() {
    marks.replaceChildren();
    const phase = play.phase;
    if (phase === MatchPhase.finished) return;
    const { d } = clockLayout(W, H);
    const r = d * 0.05;
    // ゆっくり明るくなったり暗くなったりする（点滅はしない）。
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    for (const spot of play.order) {
      const p = markCenter(W, H, play, spot);
      const right = phase === MatchPhase.praising && spot === play.current.answer;
      const wrong = play.wrong.has(spot);
      if (right) {
        svgEl('circle', { cx: p.x, cy: p.y, r: r * 1.4, fill: '#FFD34D' }, marks);
        continue;
      }
      if (wrong) {
        svgEl('circle', { cx: p.x, cy: p.y, r, fill: 'rgba(160,160,160,0.333)' }, marks);
        continue;
      }
      let glow = 0.35 + 0.35 * pulse;
      if (play.peeking && spot === play.current.answer) {
        // ヒント段階2：正解の印を強く光らせる。
        const pt = play.peekProgress;
        glow = pt < 0.15 ? 0.7 + 2 * pt : 1.0;
      }
      svgEl('circle', { cx: p.x, cy: p.y, r: r * (1.3 + 0.3 * glow), fill: rgba(gold, 0.55 * glow) }, marks);
      svgEl('circle', { cx: p.x, cy: p.y, r, fill: '#FFFFFF', stroke: '#E0A84A', 'stroke-width': r * 0.3 }, marks);
    }
    if (phase === MatchPhase.praising) drawSparkles(d);
  }

  /** 正解の印から星が飛び出す。 */
  function drawSparkles(d) {
    const pt = play.praiseProgress;
    const out = 1 - (1 - pt) ** 3;
    const alpha = pt < 0.7 ? 1 : 1 - (pt - 0.7) / 0.3;
    const c = markCenter(W, H, play, play.current.answer);
    const dist = d * (0.1 + 0.25 * out);
    for (let i = 0; i < 8; i++) {
      const a = i * 2 * Math.PI / 8 - Math.PI / 2;
      svgEl('path', {
        d: starPath(c.x + Math.cos(a) * dist, c.y + Math.sin(a) * dist, d * 0.04, pt * Math.PI),
        fill: rgba(gold, alpha),
      }, marks);
    }
  }

  function drawButtons() {
    const asking = play.phase === MatchPhase.asking;
    const key = asking ? `${W}|${H}|${play.hour}|${play.order.join(',')}|${[...play.wrong].join(',')}` : 'off';
    if (drawn.buttons === key) return;
    drawn.buttons = key;
    const { d } = clockLayout(W, H);
    const size = Math.max(44, d * 0.05 * 2.8);
    buttons.forEach((b, i) => {
      const spot = play.order[i];
      const show = asking && spot != null && !play.wrong.has(spot);
      b.style.display = show ? '' : 'none';
      if (!show) return;
      const p = markCenter(W, H, play, spot);
      b.dataset.spot = spot;
      b.setAttribute('aria-label', play.spotLabel(spot));
      place(b, p.x - size / 2, p.y - size / 2, size, size);
    });
  }

  function drawFinish() {
    const finished = play.phase === MatchPhase.finished;
    if (drawn.finished !== finished) {
      drawn.finished = finished;
      finish.style.display = finished ? '' : 'none';
      restart.style.display = finished ? '' : 'none';
      marks.style.pointerEvents = finished ? 'none' : '';
    }
    if (!finished) return;
    const text = play.cleared.map((q) => q.label).join('  ');
    if (drawn.cleared !== text) {
      drawn.cleared = text;
      setKidText(clearedEl, text);
    }
  }

  function draw() {
    if (!W || !H) return;
    view.update();
    drawDashes();
    drawMarks();
    drawButtons();
    drawFinish();
  }

  const sc = playScaffold(app, {
    onShelf,
    background: bg,
    hint: play.trial ? null : { counter, onHint: (level) => play.showHint(level) },
    onLayout(w, h) {
      W = w;
      H = h;
      const m = Math.min(w, h);
      const { cx, cy, d } = clockLayout(w, h);
      placeClock(view, cx, cy, d);
      marks.setAttribute('viewBox', `0 0 ${w} ${h}`);
      place(marks, 0, 0, w, h);

      // 終わりの画面。
      const r = m * 0.13;
      place(stamp, w / 2 - r, h * 0.36 - r, r * 2, r * 2);
      clearedEl.style.fontSize = `${Math.min(32, Math.max(16, w * 0.05))}px`;
      place(clearedEl, w * 0.05, h * 0.56, w * 0.9);
      const bw = Math.min(w * 0.5, 320);
      const bh = bw * 0.28;
      place(restart, w / 2 - bw / 2, h * 0.8 - bh / 2, bw, bh);
      restart.style.borderRadius = `${bh / 2}px`;
      restart.style.fontSize = `${bh * 0.42}px`;

      message.layout(w, h, 0.08);
      if (!isTall(w, h)) {
        // 横長では家ボタンを左右の余白でよけ、Flutter 版と同じ高さ(上から8%)に置く。
        // （60px まで押し下げると時計の上の数字に重なる）
        const side = 76;
        const top = Math.max(h * 0.08, 8);
        place(message.el, side, top, w - side * 2);
        // 低い横長では、2行の文が時計のふちにかからない大きさまで小さくする。
        const room = cy - d / 2 - top - 6;
        const base = parseFloat(message.el.dataset.baseSize);
        const fit = Math.max(14, Math.min(base, room / (2 * 1.4)));
        if (fit < base) {
          message.el.dataset.baseSize = `${fit.toFixed(1)}px`;
          message.el.style.fontSize = message.el.dataset.baseSize;
        }
      }
      drawn.dashes = drawn.buttons = drawn.cleared = null;
      draw();
    },
    onTick(dt) {
      t += dt;
      play.update(dt);
      say.update();
      se.update();
      message.set(play.message);
      curtain.set(play.curtain);
      draw();
    },
  });

  const s = sc.stage.el;
  s.classList.add('short-where');
  s.append(view.svg, marks, ...buttons, finish, restart);
  message = new Message(s);
  curtain = new Curtain(s);
  drawFinish();

  return {
    el: sc.el,
    play,
    clock: play.clock,
    activity: ShortWherePlay.activity,
    get finished() { return play.phase === MatchPhase.finished; },
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=short_where_screen で開く（&trial=1 で検証のしかたを使える版にする）。 */
export function devScreen(app) {
  const trial = new URLSearchParams(location.search).has('trial');
  return shortWhereScreen(app, { onShelf: () => {}, devTools: trial });
}
