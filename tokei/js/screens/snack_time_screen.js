// 第3章あそび③の画面（lib/asobi/snack_time_game.dart の SnackTimeGame と SnackTimeScreen を移したもの）。
// 分の目もりの出た時計と、そのよこの おやつの皿（クッキー）。デジタルの札3枚をならべ、
// 正しい札をタップすると金色になって、クッキーが1枚ずつ減る（いただきます）。
// 横長では時計の右に札を縦に、縦長では時計の下に札を横にならべる。

import { ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { SnackTimePlay, MatchPhase } from '../play/snack_time_play.js';
import { Message, Curtain, img, illust, place, placeClock } from '../ui/stage.js';
import { SayOnChange, SeOnChange } from '../ui/loop.js';
import { playScaffold } from './play_scaffold.js';
import { finishPanel, hintCorner, MessageFit } from './five_stairs_screen.js';

const NS = 'http://www.w3.org/2000/svg';
const cssHref = 'css/snack_time.css';

const bg = '#FFF1E0';
const plateColor = '#FFFFFF';
const plateEdge = '#D8C3A0';
const gold = '#FFD34D';

export const isTall = (w, h) => h > w * 1.1;

/** 時計の中心と直径（px）。 */
export function clockLayout(w, h) {
  if (isTall(w, h)) {
    const d = Math.min(w * 0.66, h * 0.38);
    return { cx: w * 0.5, cy: h * 0.42, d };
  }
  const d = Math.min(w * 0.44, h * 0.6);
  return { cx: w * 0.3, cy: h * 0.6, d };
}

/** おやつの皿の中心と半径。時計の外がわの5分の数字に重ならないところ（縦長は右下、横長は左上）。 */
export function plateLayout(w, h) {
  const c = clockLayout(w, h);
  const r = c.d * 0.2;
  if (isTall(w, h)) return { cx: c.cx + c.d * 0.44, cy: c.cy + c.d * 0.66, r };
  return { cx: c.cx - c.d * 0.42, cy: c.cy - c.d * 0.66, r };
}

/**
 * i 番目の札の四角（中心と幅・高さ）。
 * 横長では、右下のヒント（と声）のボタン hint にかからないよう左へよせる（Web 版は声のボタンもならぶ）。
 */
export function cardRect(w, h, i, hint = null) {
  if (isTall(w, h)) {
    const cw = w * 0.28;
    const ch = Math.min(cw * 0.6, h * 0.11);
    return { cx: w * (0.18 + i * 0.32), cy: h * 0.82, w: cw, h: ch };
  }
  const cw = Math.min(w * 0.3, h * 0.42);
  const ch = h * 0.17;
  const cy = h * (0.38 + i * 0.22);
  // いちばん下の札がボタンの高さにかかるなら、3枚そろえて左へ。
  let cx = w * 0.74;
  const lowest = h * (0.38 + 2 * 0.22) + ch / 2;
  if (hint && lowest > hint.top - 8) cx = Math.min(cx, hint.left - 8 - cw / 2);
  return { cx, cy, w: cw, h: ch };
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

export function snackTimeScreen(app, { onShelf, random = null } = {}) {
  ensureCss();
  const play = new SnackTimePlay({ random, progress: app.store });
  const counter = new HintCounter({ game: SnackTimePlay.activity, store: app.store });

  let W = 0;
  let H = 0;
  let hint = null;
  let message;
  let fit;
  let curtain;

  const view = new ClockView(play.clock, {
    hand: ClockHand.minute,
    canDrag: () => false,
    minuteMarks: ClockView.minuteMarksFor(3),
    glowHand: () => play.flash.hand,
  });
  view.svg.classList.add('st-clock');

  // おやつの皿（SVG）とクッキー3枚（絵）。
  const plate = svgEl('svg', { class: 'st-plate', 'aria-hidden': 'true' });
  const cookies = [0, 1, 2].map(() => img(illust('cookie'), '', 'st-cookie'));

  // デジタルの札3枚。
  const cards = [0, 1, 2].map((i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'st-card';
    const t = document.createElement('span');
    t.className = 'st-card-text clock-num';
    b.appendChild(t);
    b.addEventListener('click', () => {
      if (play.phase !== MatchPhase.asking) return;
      app.sound.se('tap');
      play.choose(i);
    });
    return { b, t };
  });

  const panel = finishPanel('st', () => play.restart());

  const say = new SayOnChange(app.sound, () => play.message);
  const se = new SeOnChange(app.sound, () => play.phase,
    (a, b) => (b === MatchPhase.praising ? 'correct' : b === MatchPhase.switching ? 'curtain' : null));

  const drawn = { plate: '', cookies: '', cards: [], finished: null };

  /** おやつの皿とクッキー3枚。正解すると まん中の1枚が消えていく。 */
  function drawPlate() {
    const finished = play.phase === MatchPhase.finished;
    const { cx, cy, r } = plateLayout(W, H);
    const key = [W, H, finished].join('|');
    if (key !== drawn.plate) {
      drawn.plate = key;
      plate.replaceChildren();
      if (!finished) {
        // おさら（chara.js の cookiePlateG のおさら）。
        svgEl('ellipse', { cx, cy: cy + r * 0.06, rx: r * 1.2, ry: r * 0.68, fill: plateEdge }, plate);
        svgEl('ellipse', { cx, cy, rx: r * 1.12, ry: r * 0.62, fill: plateColor }, plate);
      }
    }
    const eating = play.phase === MatchPhase.praising;
    const fade = eating ? 1 - play.praiseProgress : 1;
    const ck = [W, H, finished, fade.toFixed(3)].join('|');
    if (ck === drawn.cookies) return;
    drawn.cookies = ck;
    cookies.forEach((c, i) => {
      const a = i === 1 ? fade : 1;
      if (finished || a <= 0) {
        c.style.display = 'none';
        return;
      }
      c.style.display = '';
      const px = cx + (i - 1) * r * 0.62;
      const py = cy - r * 0.18 - (i === 1 ? r * 0.1 : 0);
      place(c, px - r * 0.4, py - r * 0.4, r * 0.8, r * 0.8);
      c.style.opacity = String(a);
    });
  }

  /** デジタルの札。まちがえた札はうすく、正解の札は金色。 */
  function drawCards() {
    const hidden = play.phase === MatchPhase.finished || (play.phase === MatchPhase.switching && play.curtain > 0.5);
    cards.forEach(({ b, t }, i) => {
      const r = cardRect(W, H, i, hint);
      const m = play.order[i];
      const right = (play.phase === MatchPhase.praising || play.peeking) && m === play.current.minute;
      const dim = play.wrong.has(m);
      const label = play.current.digitalOf(m);
      const key = [W, H, hidden, right, dim, label, hint?.left].join('|');
      if (drawn.cards[i] === key) return;
      drawn.cards[i] = key;
      b.style.display = hidden ? 'none' : '';
      b.tabIndex = hidden ? -1 : 0;
      place(b, r.cx - r.w / 2, r.cy - r.h / 2, r.w, r.h);
      b.style.borderRadius = `${r.h * 0.2}px`;
      b.style.background = right ? gold : '#FFFFFF';
      b.style.opacity = dim ? '0.4' : '1';
      b.setAttribute('aria-label', label);
      b.setAttribute('aria-disabled', dim ? 'true' : 'false');
      t.textContent = label;
      t.style.fontSize = `${Math.min(r.h * 0.5, r.w * 0.26)}px`;
    });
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
      plate.setAttribute('viewBox', `0 0 ${w} ${h}`);
      place(plate, 0, 0, w, h);
      panel.layout(w, h);
      // 時計にかからないように（横長の皿は左はし、札は右にあり、まん中よせの文とは重ならない）。
      fit.layout(w, h, 0.06, c.cy - c.d / 2 - 4);
      drawn.plate = '';
      drawn.cookies = '';
      drawn.cards = [];
    },
    onTick(dt) {
      play.update(dt);
      say.update();
      se.update();
      message.set(play.message);
      curtain.set(play.curtain);
      if (W > 0) {
        fit.update();
        view.update();
        drawPlate();
        drawCards();
        drawFinish();
      }
    },
  });

  const s = sc.stage.el;
  s.classList.add('snack-time');
  s.append(plate, ...cookies, view.svg, ...cards.map((c) => c.b), ...panel.els);
  message = new Message(s);
  fit = new MessageFit(message);
  curtain = new Curtain(s);
  drawFinish();

  return {
    el: sc.el,
    play,
    clock: play.clock,
    activity: SnackTimePlay.activity,
    get finished() { return play.phase === MatchPhase.finished; },
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=snack_time_screen */
export function devScreen(app) {
  return snackTimeScreen(app, { onShelf: () => {} });
}
