// 第3章あそび②の画面（lib/asobi/train_time_game.dart の TrainTimeGame と TrainTimeScreen を移したもの）。
// 駅の発車板（黒地に だいだい色の数字、例 3:25）と、ホームの電車、分の目もりの出た時計。
// 長い針を合わせると、電車が右へ走り出す。横長では時計の右に発車板と電車、
// 縦長では発車板が上、電車が下。
// Flame の canvas の絵は、舞台いっぱいの SVG に px で描く（game.size と同じ計算）。

import { ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { TrainTimePlay, MatchPhase } from '../play/train_time_play.js';
import { Message, Curtain, img, illust, place, placeClock } from '../ui/stage.js';
import { SayOnChange, SeOnChange } from '../ui/loop.js';
import { playScaffold } from './play_scaffold.js';
import { dialMark, finishPanel, hintCorner, MessageFit } from './five_stairs_screen.js';

const NS = 'http://www.w3.org/2000/svg';
const cssHref = 'css/train_time.css';

const bg = '#E6EEF8';
const boardBg = '#2B2B33';
const led = '#FFA733';
const rail = '#8A7A6A';
/** 電車の絵（plaza_train_day.svg）の横と縦の比。 */
const trainAspect = 144 / 56;

export const isTall = (w, h) => h > w * 1.1;

/** 時計の中心と直径（px）。 */
export function clockLayout(w, h) {
  if (isTall(w, h)) {
    const d = Math.min(w * 0.72, h * 0.4);
    return { cx: w * 0.5, cy: h * 0.56, d };
  }
  const d = Math.min(w * 0.48, h * 0.64);
  return { cx: w * 0.3, cy: h * 0.6, d };
}

/** 発車板の四角。 */
export function boardRect(w, h) {
  if (isTall(w, h)) return { left: w * 0.22, top: h * 0.19, right: w * 0.78, bottom: h * 0.3 };
  return { left: w * 0.6, top: h * 0.3, right: w * 0.94, bottom: h * 0.54 };
}

/**
 * 電車の四角（走り出す前）。
 * 縦長では、右下のヒント（と声）のボタン hint にかからない高さまで上げる（Web 版は声のボタンもならぶ）。
 */
export function trainRect(w, h, hint = null) {
  if (isTall(w, h)) {
    const bottom = Math.min(h * 0.93, hint ? hint.top - 8 : Infinity);
    return { left: w * 0.1, top: bottom - h * 0.1, right: w * 0.9, bottom };
  }
  return { left: w * 0.58, top: h * 0.66, right: w * 0.96, bottom: h * 0.84 };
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

function text(parent, x, y, s, size, fill) {
  const t = svgEl('text', {
    x, y, dy: '0.35em', 'font-size': size, 'font-weight': 'bold', 'text-anchor': 'middle', fill, class: 'clock-num',
  }, parent);
  t.textContent = s;
  return t;
}

export function trainTimeScreen(app, { onShelf, random = null } = {}) {
  ensureCss();
  const play = new TrainTimePlay({ random, progress: app.store });
  const counter = new HintCounter({ game: TrainTimePlay.activity, store: app.store });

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
  view.svg.classList.add('tt-clock');
  // やさしいの「長い針を置く数字」と、ヒント段階2の光（数字の後ろではなく、ふちの目もりの所）。
  const mark = dialMark(view);

  // 発車板と線路（SVG）、電車（絵）。
  const scene = svgEl('svg', { class: 'tt-scene', 'aria-hidden': 'true' });
  const train = img(illust('plaza_train_day'), 'でんしゃ', 'tt-train');

  const panel = finishPanel('tt', () => play.restart());

  const say = new SayOnChange(app.sound, () => play.message);
  const se = new SeOnChange(app.sound, () => play.phase,
    (a, b) => (b === MatchPhase.praising ? 'correct' : b === MatchPhase.switching ? 'curtain' : null));

  const drawn = { scene: '', train: '', finished: null };

  function drawScene() {
    const finished = play.phase === MatchPhase.finished;
    const key = [W, H, finished, play.current.digital, hint?.top].join('|');
    if (key === drawn.scene) return;
    drawn.scene = key;
    scene.replaceChildren();
    if (finished) return;
    // 駅の発車板。「はっしゃ」の札と、出る時刻（デジタル）。
    const b = boardRect(W, H);
    const bh = b.bottom - b.top;
    svgEl('rect', {
      x: b.left, y: b.top, width: b.right - b.left, height: bh, rx: bh * 0.12, fill: boardBg,
    }, scene);
    const cx = (b.left + b.right) / 2;
    text(scene, cx, b.top + bh * 0.2, 'はっしゃ', bh * 0.16, '#FFFFFF');
    text(scene, cx, b.top + bh * 0.62, play.current.digital, bh * 0.5, led);
    // 線路（ひろばの線路と同じ色の2本）。
    const r = trainRect(W, H, hint);
    const th = r.bottom - r.top;
    const railY = r.bottom - th * 0.02;
    for (const dy of [0, th * 0.07]) {
      svgEl('line', {
        x1: r.left - W * 0.04, y1: railY + dy, x2: W, y2: railY + dy, stroke: rail, 'stroke-width': th * 0.035,
      }, scene);
    }
  }

  function drawTrain() {
    const finished = play.phase === MatchPhase.finished;
    if (finished) {
      train.style.display = 'none';
      drawn.train = '';
      return;
    }
    // ひろばを走る黄色の電車（chara.js の trainCars）。合わせると右へ走り出す。
    const r = trainRect(W, H, hint);
    const th = r.bottom - r.top;
    const railY = r.bottom - th * 0.02;
    const t = play.departProgress;
    const dx = t * t * (W - r.left + 8);
    const w = Math.min(r.right - r.left, th * trainAspect);
    const h = w / trainAspect;
    const key = [dx.toFixed(1), r.left, w, railY].join('|');
    if (key === drawn.train) return;
    drawn.train = key;
    train.style.display = '';
    place(train, r.left, railY - h, w, h);
    train.style.transform = dx ? `translateX(${dx.toFixed(1)}px)` : '';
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
      scene.setAttribute('viewBox', `0 0 ${w} ${h}`);
      place(scene, 0, 0, w, h);
      panel.layout(w, h);
      const b = boardRect(w, h);
      fit.layout(w, h, 0.06, Math.min(b.top, c.cy - c.d / 2) - 4);
      drawn.scene = '';
      drawn.train = '';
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
        drawScene();
        drawTrain();
        drawFinish();
      }
    },
  });

  const s = sc.stage.el;
  s.classList.add('train-time');
  s.append(scene, train, view.svg, ...panel.els);
  message = new Message(s);
  fit = new MessageFit(message);
  curtain = new Curtain(s);
  drawFinish();

  return {
    el: sc.el,
    play,
    clock: play.clock,
    activity: TrainTimePlay.activity,
    get finished() { return play.phase === MatchPhase.finished; },
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=train_time_screen */
export function devScreen(app) {
  return trainTimeScreen(app, { onShelf: () => {} });
}
