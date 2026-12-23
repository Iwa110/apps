// 第1章あそび②の画面（lib/asobi/card_match_game.dart と CardMatchScreen を移したもの）。
// 上にデジタルのカード、下にアナログ時計のカードを3つ(段階1は2つ)。
// 正解すると、えらんだカードが光って星が飛び、ほかのカードはうすくなる。
// 全問おわると、できた時刻のカードとスタンプ、「もう いちど」のボタンを出す。
// Flame の canvas の絵は、舞台いっぱいの SVG に px で描く（game.size と同じ計算）。

import { ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { CardMatchPlay, MatchPhase, digitalLabel } from '../play/card_match_play.js';
import { Message, Curtain, place } from '../ui/stage.js';
import { SayOnChange, SeOnChange } from '../ui/loop.js';
import { kidText } from '../ui/kid_text.js';
import { playScaffold } from './play_scaffold.js';

const NS = 'http://www.w3.org/2000/svg';

/** 時計のカードの中心の高さと、横の位置(画面に対する割合)。 */
export const choiceY = 0.66;
export const choiceSize = 0.27;
export const choiceX = (i, count) => (i + 0.5) / count;
/** 「もう いちど」ボタンの中心の高さ。 */
export const restartCenterY = 0.8;

const backdrop = '#E8F4E4';
const gold = '#FFD34D';
const goldEdge = '#E0A84A';
const screenColor = '#2F3A40';
const digitColor = '#9EF0B0';

/** この画面だけの見た目（css/card_match.css）を1回だけ読む。 */
function ensureCss() {
  if (document.querySelector('link[data-card-match]')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = 'css/card_match.css';
  l.dataset.cardMatch = '';
  document.head.appendChild(l);
}

function svgEl(name, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, typeof v === 'number' ? v.toFixed(2) : String(v));
  if (parent) parent.appendChild(e);
  return e;
}

/** 中心 (cx, cy)・幅 w・高さ h・角の丸み r の角丸四角（Flutter の RRect と同じく inflate は丸みも足す）。 */
function rrect(parent, cx, cy, w, h, r, inflate, attrs) {
  return svgEl('rect', {
    x: cx - w / 2 - inflate, y: cy - h / 2 - inflate, width: w + inflate * 2, height: h + inflate * 2,
    rx: Math.max(0, r + inflate), ...attrs,
  }, parent);
}

function text(parent, x, y, s, size, fill) {
  const t = svgEl('text', {
    x, y, 'font-size': size, 'font-weight': 'bold', 'text-anchor': 'middle', dy: '0.35em',
    fill, class: 'clock-num',
  }, parent);
  t.textContent = s;
  return t;
}

/** 2つの色(#RRGGBB)のあいだ。 */
function lerpColor(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c.join(',')})`;
}

/** 正解の光の強さ(0〜1)。すぐ明るくなり、終わりにかけてゆっくり弱まる。 */
export function pulse(t) {
  if (t <= 0) return 0;
  if (t < 0.15) return t / 0.15;
  return 1 - (t - 0.15) / 0.85 * 0.6;
}

/** ヒントの光の強さ(0〜1)。すぐ明るくなり、終わりにかけて消える。 */
export function hintPulse(t) {
  if (t <= 0 || t >= 1) return 0;
  if (t < 0.15) return t / 0.15;
  return 1 - (t - 0.15) / 0.85;
}

/** 時計のカードの中心と一辺(画面の大きさから計算)。 */
function choiceRect(w, h, choice, count) {
  return { cx: w * choiceX(choice, count), cy: h * choiceY, d: Math.min(w, h) * choiceSize * 1.12 };
}

/** 5つの角の星の形（SVG の path）。 */
function starPath(cx, cy, r, turn) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = turn + i * Math.PI / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    d += `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)} `;
  }
  return `${d}Z`;
}

/** ごほうびのスタンプ（lib/illust/stamp.dart の paintStamp）。金色の丸に白い星。 */
function paintStamp(parent, cx, cy, r) {
  svgEl('circle', { cx, cy, r, fill: gold }, parent);
  svgEl('circle', { cx, cy, r: r * 0.96, fill: 'none', stroke: goldEdge, 'stroke-width': r * 0.08 }, parent);
  svgEl('path', { d: starPath(cx, cy, r * 0.62, 0), fill: '#FFFFFF' }, parent);
}

export function cardMatchScreen(app, { onShelf, random = null } = {}) {
  ensureCss();
  const play = new CardMatchPlay({ random, progress: app.store });
  const counter = new HintCounter({ game: CardMatchPlay.activity, store: app.store });

  let W = 0;
  let H = 0;
  let back;
  let fx;
  let finish;
  let message;
  let restart;
  let curtain;
  /** 時計のカード（ボタン）と、その上の時計。選択肢の数がかわったらつくり直す。 */
  let cards = [];
  let shownClocks = null;
  const keys = { back: '', fx: '', finish: '' };

  const say = new SayOnChange(app.sound, () => play.message);
  const se = new SeOnChange(app.sound, () => play.phase,
    (a, b) => (b === MatchPhase.praising ? 'correct' : b === MatchPhase.switching ? 'curtain' : null));

  const sc = playScaffold(app, {
    onShelf,
    background: backdrop,
    hint: { counter, onHint: (level) => play.showHint(level) },
    onLayout(w, h) {
      W = w;
      H = h;
      for (const s of [back, fx, finish]) {
        s.setAttribute('viewBox', `0 0 ${w} ${h}`);
        place(s, 0, 0, w, h);
      }
      layoutChoices();
      const bw = Math.min(w * 0.5, 320);
      const bh = bw * 0.28;
      place(restart, w / 2 - bw / 2, h * restartCenterY - bh / 2, bw, bh);
      restart.style.borderRadius = `${bh / 2}px`;
      restart.style.fontSize = `${bh * 0.42}px`;
      message.layout(w, h, 0.06);
      keys.back = keys.fx = keys.finish = '';
      draw();
    },
    onTick(dt) {
      play.update(dt);
      // 「もう いちど」で段階がかわり、選択肢の数がかわったとき。
      if (play.clocks !== shownClocks) {
        buildChoices();
        layoutChoices();
      }
      say.update();
      se.update();
      message.set(play.message);
      curtain.set(play.curtain);
      draw();
    },
  });

  const s = sc.stage.el;
  s.classList.add('card-match');
  back = svgEl('svg', { class: 'cm-layer cm-back', 'aria-hidden': 'true' });
  fx = svgEl('svg', { class: 'cm-layer cm-fx', 'aria-hidden': 'true' });
  finish = svgEl('svg', { class: 'cm-layer cm-finish', 'aria-hidden': 'true' });
  s.append(back, fx, finish);
  message = new Message(s);
  restart = document.createElement('button');
  restart.type = 'button';
  restart.className = 'cm-restart';
  restart.setAttribute('aria-label', 'もう いちど');
  restart.appendChild(kidText('もう いちど', { tag: 'span' }));
  restart.addEventListener('click', () => play.restart());
  s.appendChild(restart);
  curtain = new Curtain(s);
  buildChoices();

  /** 時計のカードを play.clocks に合わせてつくり直す。 */
  function buildChoices() {
    for (const c of cards) c.button.remove();
    shownClocks = play.clocks;
    cards = shownClocks.map((model, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'cm-card';
      button.setAttribute('aria-label', `とけいの カード ${i + 1}`);
      const view = new ClockView(model, {
        hand: ClockHand.hour,
        canDrag: () => false,
        glowHand: () => (play.wrongIndex === i ? play.flash.hand : null),
      });
      view.svg.classList.add('cm-clock');
      button.appendChild(view.svg);
      button.addEventListener('click', () => {
        app.sound.se('tap');
        play.tap(i);
      });
      fx.before(button);
      return { button, view };
    });
    keys.back = '';
  }

  function layoutChoices() {
    if (!W || !H) return;
    const count = cards.length;
    const d = Math.min(W, H) * choiceSize;
    const size = d * 1.12;
    cards.forEach(({ button, view }, i) => {
      place(button, W * choiceX(i, count) - size / 2, H * choiceY - size / 2, size, size);
      place(view.svg, (size - d) / 2, (size - d) / 2, d);
    });
  }

  function draw() {
    if (!W || !H) return;
    const finished = play.phase === MatchPhase.finished;
    for (const { button, view } of cards) {
      button.style.visibility = finished ? 'hidden' : '';
      view.update();
    }
    restart.style.display = finished ? '' : 'none';
    drawBack();
    drawFx();
    drawFinish();
  }

  /** デジタル表示のカードと、時計をのせるカード。 */
  function drawBack() {
    const key = [W, H, play.digital, play.praiseProgress, play.matchedIndex, play.wrongIndex,
      play.peekIndex, play.peekProgress, cards.length].join('|');
    if (key === keys.back) return;
    keys.back = key;
    back.replaceChildren();

    // デジタル表示のカード。
    const w = Math.min(W * 0.5, H * 0.4);
    const h = w * 0.5;
    const cx = W / 2;
    const cy = H * 0.33;
    const glow = pulse(play.praiseProgress);
    // カードらしく見せる白い札（影つき）。デジタル表示はその上にのせる（試遊1 #5）。
    const pw = w + h * 0.44;
    const ph = h * 1.44;
    const pr = h * 0.22;
    if (glow > 0) {
      rrect(back, cx, cy, pw, ph, pr, h * 0.12 * glow, { fill: gold, 'fill-opacity': 0.45 * glow });
    }
    rrect(back, cx, cy + h * 0.08, pw, ph, pr, 0, { fill: '#000000', 'fill-opacity': 0.2 });
    rrect(back, cx, cy, pw, ph, pr, 0, { fill: '#FFFFFF', stroke: '#D9CBB0', 'stroke-width': h * 0.03 });
    if (glow > 0) {
      rrect(back, cx, cy, w, h, h * 0.18, h * 0.12 * glow, { fill: gold, 'fill-opacity': 0.45 * glow });
    }
    rrect(back, cx, cy, w, h, h * 0.18, 0, {
      fill: screenColor, stroke: lerpColor(goldEdge, gold, glow), 'stroke-width': h * (0.06 + 0.04 * glow),
    });
    text(back, cx, cy, play.digital, h * 0.55, digitColor);

    // 時計のカード。
    const count = cards.length;
    for (let i = 0; i < count; i++) {
      const r = choiceRect(W, H, i, count);
      const radius = r.d * 0.12;
      const matched = play.matchedIndex === i;
      const wrong = play.wrongIndex === i;
      if (play.peekIndex === i) {
        // ヒント段階2：正解のカードのまわりを一瞬光らせる。
        const g = hintPulse(play.peekProgress);
        rrect(back, r.cx, r.cy, r.d, r.d, radius, r.d * 0.08 * g, { fill: gold, 'fill-opacity': 0.7 * g });
      }
      if (matched) {
        // カードのまわりに光の輪が広がる。
        const g = pulse(play.praiseProgress);
        rrect(back, r.cx, r.cy, r.d, r.d, radius, r.d * 0.1 * g, { fill: gold, 'fill-opacity': 0.5 * g });
      }
      rrect(back, r.cx, r.cy, r.d, r.d, radius, 0, {
        fill: matched ? '#FFE27A' : wrong ? '#D9D9D9' : '#FFFFFF',
        stroke: matched ? goldEdge : '#B8C8B0',
        'stroke-width': r.d * (matched ? 0.05 : 0.025),
      });
    }
  }

  /** 正解のあいだ、ほかのカードを(時計ごと)うすくし、正解のカードから星を飛ばす。 */
  function drawFx() {
    const matched = play.matchedIndex;
    const key = matched == null ? 'none' : [W, H, matched, play.praiseProgress, cards.length].join('|');
    if (key === keys.fx) return;
    keys.fx = key;
    fx.replaceChildren();
    if (matched == null) return;
    const t = play.praiseProgress;
    const count = cards.length;
    const a = Math.min(Math.max(t / 0.15, 0), 1) * 0.6;
    for (let i = 0; i < count; i++) {
      if (i === matched) continue;
      const r = choiceRect(W, H, i, count);
      rrect(fx, r.cx, r.cy, r.d + 2, r.d + 2, r.d * 0.12, 0, { fill: backdrop, 'fill-opacity': a });
    }
    // はじめは速く、だんだんゆっくり外へ。最後の3割で消える。
    const { cx, cy, d } = choiceRect(W, H, matched, count);
    const out = 1 - (1 - t) ** 3;
    const dist = d * (0.45 + 0.45 * out);
    const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    for (let i = 0; i < 8; i++) {
      const ang = i * 2 * Math.PI / 8 - Math.PI / 2;
      svgEl('path', {
        d: starPath(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, d * 0.07, t * Math.PI),
        fill: gold, 'fill-opacity': alpha, stroke: goldEdge, 'stroke-opacity': alpha, 'stroke-width': d * 0.012,
        'stroke-linejoin': 'round',
      }, fx);
    }
  }

  /** 全問おわったあとの画面。できた時刻のデジタルカードとスタンプをならべる(点数は出さない)。 */
  function drawFinish() {
    const done = play.phase === MatchPhase.finished;
    const key = done ? [W, H, play.cleared.join(',')].join('|') : 'none';
    if (key === keys.finish) return;
    keys.finish = key;
    finish.replaceChildren();
    finish.style.display = done ? '' : 'none';
    if (!done) return;
    svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: backdrop }, finish);
    paintStamp(finish, W / 2, H * 0.34, Math.min(W, H) * 0.13);
    const n = play.cleared.length;
    if (n === 0) return;
    const w = Math.min(W * 0.8 / n, H * 0.2);
    const h = w * 0.5;
    for (let i = 0; i < n; i++) {
      const cx = W * (i + 0.5) / n * 0.8 + W * 0.1;
      const cy = H * 0.58;
      rrect(finish, cx, cy, w * 0.9, h, h * 0.18, 0, { fill: screenColor });
      text(finish, cx, cy, digitalLabel(play.cleared[i]), h * 0.5, digitColor);
    }
  }

  return {
    el: sc.el,
    play,
    activity: CardMatchPlay.activity,
    get finished() { return play.phase === MatchPhase.finished; },
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}
