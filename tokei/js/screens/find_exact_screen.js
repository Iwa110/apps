// 第1章あそび③の画面（lib/asobi/find_exact_game.dart の FindExactGame と FindExactScreen を移したもの）。
// 時計のカードを2×2にならべ、「〜時ちょうど」をぜんぶタップする。
// 見つけたカードは金色になって残り、ぜんぶ見つけると星が飛んで次の問題へ。
// 全問おわると、スタンプと「もう いちど」のボタンを出す。

import { ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { FindExactPlay, MatchPhase } from '../play/find_exact_play.js';
import { Message, Curtain, place, placeClock } from '../ui/stage.js';
import { SayOnChange, SeOnChange } from '../ui/loop.js';
import { kidText, setKidText } from '../ui/kid_text.js';
import { playScaffold } from './play_scaffold.js';

const NS = 'http://www.w3.org/2000/svg';
const cssHref = 'css/find_exact.css';

const bg = '#E6EEF8';
const gold = [255, 211, 77]; // #FFD34D
const goldEdge = [224, 168, 74]; // #E0A84A
const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${a.toFixed(3)})`;

/** カードの大きさ（画面の短い辺に対する割合）。時計の直径も同じ割合。 */
export const cardSize = 0.3;

/** i 番目の時計の中心（画面に対する割合）。2列でならべる。 */
export function cardCenter(i) {
  return [i % 2 === 0 ? 0.3 : 0.7, 0.42 + Math.floor(i / 2) * 0.34];
}

/** i 番目のカードの中心（px）と一辺。 */
function cardRect(w, h, i) {
  const [x, y] = cardCenter(i);
  return { cx: w * x, cy: h * y, d: Math.min(w, h) * cardSize * 1.12 };
}

/** 5つの角の星の形（SVG の d）。 */
function starPath(cx, cy, r, turn, digits = 1) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = turn + i * Math.PI / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(digits)} ${y.toFixed(digits)} `;
  }
  return `${d}Z`;
}

function svgEl(name, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}

/** ごほうびのスタンプ（lib/illust/stamp.dart の paintStamp）。金色の丸に白い星。 */
function stampSvg() {
  const s = svgEl('svg', { viewBox: '-1 -1 2 2', 'aria-hidden': 'true', class: 'fe-stamp' });
  svgEl('circle', { r: 1, fill: '#FFD34D' }, s);
  svgEl('circle', { r: 0.96, fill: 'none', stroke: '#E0A84A', 'stroke-width': 0.08 }, s);
  svgEl('path', { d: starPath(0, 0, 0.62, 0, 4), fill: '#FFFFFF' }, s);
  return s;
}

function ensureCss() {
  if (document.querySelector(`link[href="${cssHref}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cssHref;
  document.head.appendChild(link);
}

export function findExactScreen(app, { onShelf } = {}) {
  ensureCss();
  const play = new FindExactPlay({ progress: app.store });
  const counter = new HintCounter({ game: FindExactPlay.activity, store: app.store });
  const count = play.clocks.length;

  let W = 0;
  let H = 0;
  let message;
  let curtain;

  // 時計のカード（タップで選ぶ）と、そのまわりの光。時計は上に重ねて描く（タップは通す）。
  const glows = [];
  const cards = [];
  const views = [];
  for (let i = 0; i < count; i++) {
    const glow = document.createElement('div');
    glow.className = 'fe-glow';
    glows.push(glow);

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'fe-card';
    card.setAttribute('aria-label', `とけい ${i + 1}`);
    card.addEventListener('click', () => {
      app.sound.se('tap');
      play.tap(i);
    });
    cards.push(card);

    const view = new ClockView(play.clocks[i], {
      hand: ClockHand.minute,
      canDrag: () => false,
      glowHand: () => (play.wrongIndex === i ? play.flash.hand : null),
    });
    view.svg.classList.add('fe-clock');
    view.svg.setAttribute('aria-hidden', 'true');
    views.push(view);
  }

  // ぜんぶ見つけたとき、見つけた時計から飛び出す星。
  const sparkles = svgEl('svg', { class: 'fe-sparkles', 'aria-hidden': 'true' });

  // 全問おわったあとの画面：スタンプと、見つけた「〜じ」（点数は出さない）と「もう いちど」。
  const finish = document.createElement('div');
  finish.className = 'fe-finish';
  const stamp = stampSvg();
  const clearedEl = kidText('', { className: 'fe-cleared' });
  finish.append(stamp, clearedEl);
  const restart = document.createElement('button');
  restart.type = 'button';
  restart.className = 'fe-restart';
  restart.setAttribute('aria-label', 'もう いちど');
  restart.appendChild(kidText('もう いちど', { tag: 'span' }));
  restart.addEventListener('click', () => play.restart());

  const say = new SayOnChange(app.sound, () => play.message);
  const seFound = new SeOnChange(app.sound, () => play.cleared.length, (a, b) => (b > a ? 'correct' : null));
  const sePhase = new SeOnChange(app.sound, () => play.phase, (a, b) => (b === MatchPhase.switching ? 'curtain' : null));

  // 描いた状態を覚えておき、変わったときだけ DOM をさわる。
  const drawn = { cards: [], finished: null, cleared: null };

  function drawCard(i) {
    const { cx, cy, d } = cardRect(W, H, i);
    const found = play.found.has(i);
    const wrong = play.wrongIndex === i;

    // まわりの光：ヒント段階2の一瞬の光、または見つけた直後に広がって消える輪。
    let inflate = 0;
    let alpha = 0;
    if (play.peekIndexes.has(i)) {
      const t = play.peekProgress;
      const g = t <= 0 || t >= 1 ? 0 : t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      inflate = d * 0.08 * g;
      alpha = 0.7 * g;
    } else if (play.lastFound === i) {
      const t = play.foundProgress;
      inflate = d * (0.04 + 0.08 * t);
      alpha = t <= 0 ? 0 : 0.55 * (1 - t);
    }

    const key = `${found}|${wrong}|${inflate.toFixed(1)}|${alpha.toFixed(3)}`;
    if (drawn.cards[i] === key) return;
    drawn.cards[i] = key;

    const g = glows[i];
    if (alpha > 0) {
      g.style.display = 'block';
      place(g, cx - d / 2 - inflate, cy - d / 2 - inflate, d + inflate * 2, d + inflate * 2);
      g.style.borderRadius = `${d * 0.12 + inflate}px`;
      g.style.background = rgba(gold, alpha);
    } else {
      g.style.display = 'none';
    }

    const c = cards[i];
    c.style.background = found ? '#FFE27A' : wrong ? '#D9D9D9' : '#FFFFFF';
    c.style.borderColor = found ? '#E0A84A' : '#B0BED0';
    c.style.borderWidth = `${d * (found ? 0.05 : 0.025)}px`;
    c.classList.toggle('found', found);
  }

  function drawSparkles() {
    if (play.phase !== MatchPhase.praising) {
      if (sparkles.firstChild) sparkles.replaceChildren();
      return;
    }
    const t = play.praiseProgress;
    const out = 1 - (1 - t) ** 3;
    const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    sparkles.replaceChildren();
    for (const f of play.found) {
      const { cx, cy, d } = cardRect(W, H, f);
      const dist = d * (0.45 + 0.4 * out);
      for (let i = 0; i < 8; i++) {
        const a = i * 2 * Math.PI / 8 - Math.PI / 2;
        svgEl('path', {
          d: starPath(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, d * 0.07, t * Math.PI),
          fill: rgba(gold, alpha),
          stroke: rgba(goldEdge, alpha),
          'stroke-width': (d * 0.012).toFixed(2),
          'stroke-linejoin': 'round',
        }, sparkles);
      }
    }
  }

  function drawFinish() {
    const finished = play.phase === MatchPhase.finished;
    if (drawn.finished !== finished) {
      drawn.finished = finished;
      finish.style.display = finished ? '' : 'none';
      restart.style.display = finished ? '' : 'none';
      for (const c of cards) c.tabIndex = finished ? -1 : 0;
    }
    if (!finished) return;
    const text = play.cleared.map((h) => `${h}じ`).join('  ');
    if (drawn.cleared !== text) {
      drawn.cleared = text;
      setKidText(clearedEl, text);
    }
  }

  const sc = playScaffold(app, {
    onShelf,
    background: bg,
    hint: { counter, onHint: (level) => play.showHint(level) },
    onLayout(w, h) {
      W = w;
      H = h;
      const m = Math.min(w, h);
      for (let i = 0; i < count; i++) {
        const { cx, cy, d } = cardRect(w, h, i);
        place(cards[i], cx - d / 2, cy - d / 2, d, d);
        cards[i].style.borderRadius = `${d * 0.12}px`;
        placeClock(views[i], w * cardCenter(i)[0], h * cardCenter(i)[1], m * cardSize);
      }
      sparkles.setAttribute('viewBox', `0 0 ${w} ${h}`);
      place(sparkles, 0, 0, w, h);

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

      message.layout(w, h, 0.04);
      if (w > h) {
        // 横長では家ボタンを左右の余白でよけ、Flutter 版と同じ高さ(上から4%)に置く。
        // （下に押し下げると上の段のカードに重なる）
        const side = 76;
        place(message.el, side, Math.max(h * 0.04, 8), w - side * 2);
      }
      drawn.cards = [];
      drawn.cleared = null;
    },
    onTick(dt) {
      play.update(dt);
      say.update();
      seFound.update();
      sePhase.update();
      if (W > 0) {
        for (let i = 0; i < count; i++) {
          drawCard(i);
          views[i].update();
        }
        drawSparkles();
        drawFinish();
      }
      message.set(play.message);
      curtain.set(play.curtain);
    },
  });

  const s = sc.stage.el;
  for (let i = 0; i < count; i++) s.append(glows[i], cards[i], views[i].svg);
  s.append(sparkles, finish, restart);
  message = new Message(s);
  curtain = new Curtain(s);
  drawFinish();

  return {
    el: sc.el,
    play,
    activity: FindExactPlay.activity,
    get finished() { return play.phase === MatchPhase.finished; },
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}
