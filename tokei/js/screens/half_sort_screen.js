// 第2章あそび③の画面（lib/asobi/half_sort_game.dart の HalfSortGame と HalfSortScreen を移したもの）。
// まんなかに時計、下に2つのおさら（左＝まるごとのピザ「〜じ」、右＝はんぶんのピザ「〜じはん」）。
// 正解すると、時計の長い針が回った分（ひとまわり／はんぶん）にピザの色を重ねる。
//
// Flutter 版と変えた所（ユーザーの希望：数字の後ろに色を置かない）：
// 時計に重ねるピザは、数字の輪より内がわの大きさにして、針と数字の下に描く。

import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { HalfSortPlay, MatchPhase } from '../play/half_sort_play.js';
import { Message, place, placeClock, img, illust } from '../ui/stage.js';
import { SayOnChange, SeOnChange } from '../ui/loop.js';
import { kidText, fitWords } from '../ui/kid_text.js';
import { playScaffold } from './play_scaffold.js';

const NS = 'http://www.w3.org/2000/svg';
const cssHref = 'css/half_sort.css';

const bg = '#FFF3E0';
const gold = [255, 211, 77]; // #FFD34D
const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${a.toFixed(3)})`;

export const clockSize = 0.5;
export const clockY = 0.38;
export const plateY = 0.78;

/** 時計の中心と直径（px）。 */
export function clockRect(w, h) {
  return { cx: w / 2, cy: h * clockY, d: Math.min(w, h) * clockSize };
}

/** おさらの中心（左＝〜じ、右＝〜じはん）と大きさ（px）。 */
export function plate(w, h, half) {
  const pw = Math.min(w * 0.4, h * 0.3);
  return { cx: w * (half ? 0.73 : 0.27), cy: h * plateY, w: pw, h: pw * 0.7 };
}

/** 時計に重ねるピザの半径（時計の絵の単位。文字盤は190、数字の内がわのふちは約124）。 */
export const clockPizzaRadius = 118;

function svgEl(name, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, typeof v === 'number' ? v.toFixed(2) : String(v));
  if (parent) parent.appendChild(e);
  return e;
}

/** 5つの角の星の形（SVG の d）。 */
function starPath(cx, cy, r, turn, digits = 4) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = turn + i * Math.PI / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    d += `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * rr).toFixed(digits)} ${(cy + Math.sin(a) * rr).toFixed(digits)} `;
  }
  return `${d}Z`;
}

/** 終わりの画面のスタンプ（金色の丸に白い星。half_sort_game.dart の _Finish と同じ形）。 */
function stampSvg() {
  const s = svgEl('svg', { viewBox: '-1 -1 2 2', 'aria-hidden': 'true', class: 'hs-stamp' });
  svgEl('circle', { r: 1, fill: '#FFD34D' }, s);
  svgEl('path', { d: starPath(0, 0, 0.62, 0), fill: '#FFFFFF' }, s);
  return s;
}

const pizzaSrc = (half) => illust(half ? 'pizza_half' : 'pizza_whole');

/** ピザの絵（chara.js の pizzaG）。絵は -100..100 の箱に半径96で描いてある。 */
function pizzaImg(half) {
  return img(pizzaSrc(half), '', 'hs-pizza');
}

/** ピザ e を中心 (cx, cy)・半径 r に置く（親の中の px）。 */
function placePizza(e, cx, cy, r) {
  const box = r * 200 / 96;
  place(e, cx - box / 2, cy - box / 2, box, box);
}

function ensureCss() {
  if (document.querySelector(`link[href="${cssHref}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cssHref;
  document.head.appendChild(link);
}

export function halfSortScreen(app, { onShelf, random = null } = {}) {
  ensureCss();
  const play = new HalfSortPlay({ random, progress: app.store });
  const counter = new HintCounter({ game: HalfSortPlay.activity, store: app.store });

  let W = 0;
  let H = 0;
  let message;
  /** 文字の下のはし（時計やおさらに重ねない）。 */
  let msgBottom = Infinity;
  let msgBase = 30;
  /** おさらを上へずらす量（px）。右下のヒントボタンに重なるときだけ。 */
  let plateLift = 0;
  const plateAt = (half) => {
    const r = plate(W, H, half);
    return { ...r, cy: r.cy - plateLift };
  };

  const view = new ClockView(play.clock, {
    canDrag: () => false,
    glowHand: () => play.flash.hand,
  });
  view.svg.classList.add('hs-clock');
  view.svg.setAttribute('aria-hidden', 'true');
  // 正解したとき、長い針が回った分のピザを重ねる（はん＝はんぶん）。針と数字の下に描く。
  const clockPizza = svgEl('image', {
    x: -clockPizzaRadius * 200 / 96 / 2, y: -clockPizzaRadius * 200 / 96 / 2,
    width: clockPizzaRadius * 200 / 96, height: clockPizzaRadius * 200 / 96,
    href: pizzaSrc(false), opacity: 0, class: 'hs-clock-pizza',
  });
  view.svg.insertBefore(clockPizza, view._dayNightG ?? view.svg.querySelector('.clock-num'));

  // おさら。押すと仕分ける。仕分けた数だけ小さなピザがたまる。
  const plates = [false, true].map((half) => {
    const glow = document.createElement('div');
    glow.className = 'hs-glow';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hs-plate';
    button.setAttribute('aria-label', half ? '〜じはん の おさら' : '〜じ の おさら');
    const big = pizzaImg(half);
    const label = document.createElement('span');
    label.className = 'hs-plate-label';
    label.textContent = half ? '〜じはん' : '〜じ';
    const pile = document.createElement('div');
    pile.className = 'hs-pile';
    button.append(big, label, pile);
    button.addEventListener('click', () => {
      if (play.phase === MatchPhase.finished) return;
      app.sound.se('tap');
      play.choose({ half });
    });
    return { half, glow, button, big, label, pile, drawn: null, pileCount: -1 };
  });

  // 全問おわったあとの画面：スタンプと、2つのおさらのピザ（点数は出さない）と「もう いちど」。
  const finish = document.createElement('div');
  finish.className = 'hs-finish';
  const stamp = stampSvg();
  const endWhole = pizzaImg(false);
  const endHalf = pizzaImg(true);
  finish.append(stamp, endWhole, endHalf);
  const restart = document.createElement('button');
  restart.type = 'button';
  restart.className = 'hs-restart';
  restart.setAttribute('aria-label', 'もう いちど');
  restart.appendChild(kidText('もう いちど', { tag: 'span' }));
  restart.addEventListener('click', () => play.restart());

  const say = new SayOnChange(app.sound, () => play.message);
  const se = new SeOnChange(app.sound, () => play.phase, (a, b) => (b === MatchPhase.praising ? 'correct' : null));

  const drawn = { pizza: null, finished: null };

  function drawClockPizza() {
    let a = 0;
    if (play.phase === MatchPhase.praising) {
      const t = play.praiseProgress;
      a = t < 0.2 ? t / 0.2 : (t > 0.85 ? (1 - t) / 0.15 : 1.0);
    }
    const half = play.current.half;
    const key = `${half}|${a.toFixed(3)}`;
    if (drawn.pizza === key) return;
    drawn.pizza = key;
    clockPizza.setAttribute('href', pizzaSrc(half));
    clockPizza.setAttribute('opacity', (0.45 * a).toFixed(3));
  }

  function drawPlate(p) {
    const r = plateAt(p.half);
    const finished = play.phase === MatchPhase.finished;
    let inflate = 0;
    let alpha = 0;
    if (!finished && play.peeking && play.current.half === p.half) {
      const t = play.peekProgress;
      const g = t <= 0 || t >= 1 ? 0 : t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      inflate = r.w * 0.06 * g;
      alpha = 0.7 * g;
    }
    const wrong = play.wrongPlate === p.half;
    const key = `${finished}|${wrong}|${inflate.toFixed(1)}|${alpha.toFixed(3)}`;
    if (p.drawn !== key) {
      p.drawn = key;
      p.button.style.display = finished ? 'none' : '';
      p.button.style.background = wrong ? '#E0E0E0' : '#FFFFFF';
      if (alpha > 0) {
        p.glow.style.display = 'block';
        place(p.glow, r.cx - r.w / 2 - inflate, r.cy - r.h / 2 - inflate, r.w + inflate * 2, r.h + inflate * 2);
        p.glow.style.borderRadius = `${r.h * 0.2 + inflate}px`;
        p.glow.style.background = rgba(gold, alpha);
      } else {
        p.glow.style.display = 'none';
      }
    }
    // たまったピザ。
    const pile = p.half ? play.halfPlate : play.wholePlate;
    if (p.pileCount !== pile.length) {
      p.pileCount = pile.length;
      p.pile.replaceChildren();
      for (let i = 0; i < pile.length; i++) {
        const e = pizzaImg(p.half);
        placePizza(e, r.w * (0.15 + i * 0.14), r.h * 0.82, r.h * 0.08);
        p.pile.appendChild(e);
      }
    }
  }

  function layoutPlate(p) {
    const r = plateAt(p.half);
    place(p.button, r.cx - r.w / 2, r.cy - r.h / 2, r.w, r.h);
    p.button.style.borderRadius = `${r.h * 0.2}px`;
    p.button.style.borderWidth = `${r.h * 0.04}px`;
    // 目じるしのピザと、言葉（〜じ／〜じはん）。
    const big = r.h * 0.32;
    placePizza(p.big, r.w * 0.27 - (p.half ? big * 0.5 : 0), r.h * 0.4, big);
    // 「〜じはん」がおさらの右はしからはみ出すときは小さくする（Flutter 版は はみ出していた）。
    let size = r.h * 0.2;
    p.label.style.fontSize = `${size}px`;
    place(p.label, r.w * 0.52, r.h * 0.42);
    const room = r.w * 0.44 - r.h * 0.04;
    const wide = p.label.offsetWidth;
    if (wide > room) {
      size *= room / wide;
      p.label.style.fontSize = `${size.toFixed(1)}px`;
    }
    p.drawn = null;
    p.pileCount = -1;
  }

  function drawFinish() {
    const finished = play.phase === MatchPhase.finished;
    if (drawn.finished === finished) return;
    drawn.finished = finished;
    finish.style.display = finished ? '' : 'none';
    restart.style.display = finished ? '' : 'none';
  }

  /** 文字が時計（横長ではおさら）にかからない大きさまで小さくする。 */
  function fitMessage() {
    const e = message.el;
    let size = msgBase;
    e.dataset.baseSize = `${size}px`;
    e.style.fontSize = e.dataset.baseSize;
    for (let k = 0; k < 8 && e.offsetTop + e.offsetHeight > msgBottom && size > 14; k++) {
      size = Math.max(14, size * 0.9);
      e.dataset.baseSize = `${size.toFixed(1)}px`;
      e.style.fontSize = e.dataset.baseSize;
    }
    fitWords(e);
  }

  function draw() {
    if (!W || !H) return;
    view.update();
    drawClockPizza();
    for (const p of plates) drawPlate(p);
    drawFinish();
  }

  const sc = playScaffold(app, {
    onShelf,
    background: bg,
    hint: { counter, onHint: (level) => play.showHint(level) },
    onLayout(w, h) {
      W = w;
      H = h;
      const m = Math.min(w, h);
      const { cx, cy, d } = clockRect(w, h);
      placeClock(view, cx, cy, d);
      // 右のおさらが右下のヒントボタンに重なるなら、重ならない高さまで上げる（Flutter 版は重なっていた）。
      plateLift = 0;
      const hint = sc.hintEl?.getBoundingClientRect();
      const stageBox = sc.stage.el.getBoundingClientRect();
      if (hint && hint.width > 0) {
        const r = plate(w, h, true);
        const hl = hint.left - stageBox.left;
        const ht = hint.top - stageBox.top;
        if (r.cx + r.w / 2 > hl - 8 && r.cy + r.h / 2 > ht - 8) {
          const dialBottom = cy + d / 2 * 190 / 196;
          plateLift = Math.min(r.cy + r.h / 2 - (ht - 8), Math.max(0, r.cy - r.h / 2 - dialBottom - 8));
        }
      }
      for (const p of plates) layoutPlate(p);

      // 終わりの画面。
      const r = m * 0.13;
      place(stamp, w / 2 - r, h * 0.36 - r, r * 2, r * 2);
      const pr = m * 0.06;
      placePizza(endWhole, w * 0.35, h * 0.6, pr);
      placePizza(endHalf, w * 0.65, h * 0.6, pr);
      const bw = Math.min(w * 0.5, 320);
      const bh = bw * 0.28;
      place(restart, w / 2 - bw / 2, h * 0.8 - bh / 2, bw, bh);
      restart.style.borderRadius = `${bh / 2}px`;
      restart.style.fontSize = `${bh * 0.42}px`;

      message.layout(w, h, 0.08);
      msgBase = parseFloat(message.el.dataset.baseSize);
      const dialTop = cy - d / 2 * 190 / 196;
      if (w > h) {
        // 横長では時計の上に文字の場所がないので、時計の左（家ボタンの下）に置く。
        const left = 16;
        const top = 72;
        place(message.el, left, top, Math.max(120, cx - d / 2 - left - 12));
        const lp = plateAt(false);
        msgBottom = lp.cy - lp.h / 2 - 8;
      } else {
        msgBottom = dialTop - 6;
      }
      message.text = null; // 次の set で大きさを合わせ直す
      draw();
    },
    onTick(dt) {
      play.update(dt);
      say.update();
      se.update();
      const before = message.text;
      message.set(play.message);
      if (message.text !== before) fitMessage();
      draw();
    },
  });

  const s = sc.stage.el;
  s.classList.add('half-sort');
  s.append(view.svg);
  for (const p of plates) s.append(p.glow, p.button);
  s.append(finish, restart);
  message = new Message(s);
  drawFinish();

  return {
    el: sc.el,
    play,
    clock: play.clock,
    activity: HalfSortPlay.activity,
    get finished() { return play.phase === MatchPhase.finished; },
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=half_sort_screen で開く。 */
export function devScreen(app) {
  return halfSortScreen(app, { onShelf: () => {} });
}
