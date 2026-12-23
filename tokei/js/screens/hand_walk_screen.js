// 第2章あそび①「はりの おさんぽ」の画面（lib/asobi/hand_walk_game.dart の HandWalkGame と HandWalkScreen を移したもの）。
// 大きな時計の長い針を指で回す。時計の外側に、長い針が進んだ分（青い輪）と
// 短い針が歩いた分（ピンクの足あと）を描き、1周で短い針が1つ進むのを見せる。
// 後ろは とけいひろば と同じ空（時刻で朝・昼・夕・夜の色がなめらかに変わる）と丘、お日さま・月・星。
// ヒントボタンは Dart 版にもない（第14週に3段階といっしょに足す予定のまま）。

import { ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { HandWalkPlay, MatchPhase } from '../play/hand_walk_play.js';
import { PlazaSky, drawPlazaSky } from '../illust/plaza_sky.js';
import { Message, Curtain, place, placeClock, ink } from '../ui/stage.js';
import { SayOnChange, SeOnChange } from '../ui/loop.js';
import { kidText, setKidText } from '../ui/kid_text.js';
import { playScaffold } from './play_scaffold.js';

const NS = 'http://www.w3.org/2000/svg';
const cssHref = 'css/hand_walk.css';

const gold = '#FFD34D';
const finishBg = '#E6EEF8';

/** 時計の大きさ（短い辺に対する割合）と中心の高さ（Dart の HandWalkGame）。 */
export const clockSize = 0.66;
export const centerY = 0.58;
/** 時計の直径に対する、外側の輪（足あと）までふくめた大きさ。 */
const trailSpan = 1.16;

export const isTall = (w, h) => h > w * 1.1;

/**
 * 時計の中心・直径と、上の文字の置き場所。縦長は Dart と同じ。
 * 横長は Dart のままだと上の文字（2行）が時計に重なるので、上に文字の帯を空け、時計をその下に収める
 * （大きさは Dart の式を上限にする）。
 */
export function screenLayout(w, h) {
  const dartD = Math.min(w, h) * clockSize;
  if (isTall(w, h)) {
    const cy = h * centerY;
    const msgTop = Math.max(h * 0.08, 60);
    return {
      clock: { cx: w / 2, cy, d: dartD },
      message: { ...besideSun(w, h, w * 0.05), top: msgTop, band: cy - dartD * trailSpan / 2 - 8 - msgTop },
    };
  }
  const top = Math.min(h * 0.3, Math.max(130, h * 0.2));
  const region = h - top;
  const d = Math.min(dartD, region * 0.95 / trailSpan);
  return {
    clock: { cx: w / 2, cy: top + region / 2, d },
    // 左上の家ボタン（幅 60px）をよけて、上の帯に置く。
    message: { ...besideSun(w, h, 72), top: 8, band: top - 12 },
  };
}

/**
 * 上の文字の左と幅。右上のお日さま（夜は月）に文字がかからないよう、左右を同じだけ空ける
 * （Dart 版は かかっていた。夜の白い文字が月の上で読めないため）。
 */
function besideSun(w, h, minLeft) {
  const sunLeft = w * 0.86 - Math.min(w, h) * 0.07;
  const left = Math.max(minLeft, w - sunLeft + 8);
  return { left, width: w - left * 2 };
}

/** 時計の中心と半径（文字盤の縁まで、px）。 */
export function dialOf(clock) {
  return { cx: clock.cx, cy: clock.cy, r: clock.d / 2 * 190 / 196 };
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

/** Flutter の drawArc と同じ向き（0＝右、時計回り）で、start から sweep の弧の path。 */
export function arcPath(cx, cy, r, start, sweep) {
  if (sweep >= 2 * Math.PI - 1e-6) {
    // まるい輪：半円を2つ。
    const a = [cx + Math.cos(start) * r, cy + Math.sin(start) * r];
    const b = [cx - Math.cos(start) * r, cy - Math.sin(start) * r];
    return `M${a[0].toFixed(2)} ${a[1].toFixed(2)} A${r.toFixed(2)} ${r.toFixed(2)} 0 1 1 ${b[0].toFixed(2)} ${b[1].toFixed(2)} `
      + `A${r.toFixed(2)} ${r.toFixed(2)} 0 1 1 ${a[0].toFixed(2)} ${a[1].toFixed(2)}`;
  }
  const x0 = cx + Math.cos(start) * r;
  const y0 = cy + Math.sin(start) * r;
  const x1 = cx + Math.cos(start + sweep) * r;
  const y1 = cy + Math.sin(start + sweep) * r;
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r.toFixed(2)} ${r.toFixed(2)} 0 ${sweep > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/** 5つの角の星。 */
function starPath(cx, cy, r, turn) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = turn + i * Math.PI / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    d += `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)} `;
  }
  return `${d}Z`;
}

const mod = (a, b) => ((a % b) + b) % b;

export function handWalkScreen(app, { onShelf, hours = null } = {}) {
  ensureCss();
  const play = new HandWalkPlay({ hours, progress: app.store });

  let W = 0;
  let H = 0;
  let L = null;
  let message;
  let curtain;
  let msgBand = 0;
  const keys = { sky: '', trail: '', fx: '', finish: '' };

  const view = new ClockView(play.clock, {
    hand: ClockHand.minute,
    canDrag: () => play.canDrag,
    limitDelta: (d) => play.limit(d),
    onMoved: () => play.onMoved(),
    minuteSnap: null,
    label: 'ながい はりを まわす とけい',
  });
  view.svg.classList.add('hw-clock');

  const say = new SayOnChange(app.sound, () => play.message);
  const se = new SeOnChange(app.sound, () => play.phase,
    (a, b) => (b === MatchPhase.praising ? 'correct' : b === MatchPhase.switching ? 'curtain' : null));

  const sc = playScaffold(app, {
    onShelf,
    background: finishBg,
    onLayout(w, h) {
      W = w;
      H = h;
      L = screenLayout(w, h);
      for (const e of [sky, trail, fx, finish]) {
        e.setAttribute('viewBox', `0 0 ${w} ${h}`);
        place(e, 0, 0, w, h);
      }
      placeClock(view, L.clock.cx, L.clock.cy, L.clock.d);
      message.layout(w, h, 0.08);
      place(message.el, L.message.left, L.message.top, L.message.width);
      msgBand = L.message.band;
      message.text = null;
      // 終わりの画面の「もう いちど」と、できた「〜じ」。
      const bw = Math.min(w * 0.5, 320);
      const bh = bw * 0.28;
      place(restart, w / 2 - bw / 2, h * 0.8 - bh / 2, bw, bh);
      restart.style.borderRadius = `${bh / 2}px`;
      restart.style.fontSize = `${bh * 0.42}px`;
      place(cleared, w * 0.05, h * 0.56, w * 0.9);
      cleared.dataset.baseSize = `${Math.min(32, Math.max(16, w * 0.05))}px`;
      keys.sky = keys.trail = keys.fx = keys.finish = '';
      draw();
    },
    onTick(dt) {
      play.update(dt);
      say.update();
      se.update();
      draw();
    },
  });

  const s = sc.stage.el;
  s.classList.add('hand-walk');
  const sky = svgEl('svg', { class: 'hw-layer hw-sky', 'aria-hidden': 'true' });
  const trail = svgEl('svg', { class: 'hw-layer hw-trail', 'aria-hidden': 'true' });
  const fx = svgEl('svg', { class: 'hw-layer hw-fx', 'aria-hidden': 'true' });
  const finish = svgEl('svg', { class: 'hw-layer hw-finish', 'aria-hidden': 'true' });
  const cleared = kidText('', { className: 'hw-cleared' });
  const restart = document.createElement('button');
  restart.type = 'button';
  restart.className = 'hw-restart';
  restart.setAttribute('aria-label', 'もう いちど');
  restart.appendChild(kidText('もう いちど', { tag: 'span' }));
  restart.addEventListener('click', () => {
    app.sound.se('tap');
    play.restart();
  });
  s.append(sky, view.svg, trail, fx, finish, cleared, restart);
  message = new Message(s);
  curtain = new Curtain(s);

  /** 上の文字が帯に収まらないときは、収まるまで文字を小さくする（12px まで）。 */
  function fitMessage() {
    const e = message.el;
    requestAnimationFrame(() => {
      for (let k = 0; k < 6 && msgBand > 0 && e.offsetHeight > msgBand; k++) {
        const f = parseFloat(getComputedStyle(e).fontSize);
        if (f <= 12) break;
        e.style.fontSize = `${Math.max(12, f * Math.max(0.7, msgBand / e.offsetHeight)).toFixed(1)}px`;
      }
    });
  }

  function draw() {
    if (!W || !H) return;
    const finished = play.phase === MatchPhase.finished;
    view.update();
    drawSky(finished);
    drawTrail(finished);
    drawSparkles();
    drawFinish(finished);
    const text = play.message;
    if (text !== message.text) {
      message.set(text);
      fitMessage();
    }
    // 夜の空では文字を白くする。
    message.setColor(!finished && PlazaSky.at(play.timeOfDay).night > 0.5 ? '#FFFFFF' : ink);
    curtain.set(play.curtain);
  }

  /** ひろばと同じ空。終わりの画面では うすい青。 */
  function drawSky(finished) {
    const t = Math.round(play.timeOfDay * 120) / 120;
    const key = finished ? `fin|${W}|${H}` : `${W}|${H}|${t}`;
    if (key === keys.sky) return;
    keys.sky = key;
    sky.replaceChildren();
    if (finished) {
      svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: finishBg }, sky);
      return;
    }
    drawPlazaSky(sky, W, H, PlazaSky.at(t));
  }

  /** 時計の外側の輪。内側の青＝長い針が進んだ分、外側のピンク＝短い針が歩いた分。 */
  function drawTrail(finished) {
    const praising = play.phase === MatchPhase.praising;
    const walked = praising ? Math.PI / 6 : mod(play.clock.hourAngle - play.startAngle, 2 * Math.PI);
    const key = finished ? 'none' : [W, H, play.progress.toFixed(4), walked.toFixed(4), play.startAngle].join('|');
    if (key === keys.trail) return;
    keys.trail = key;
    trail.replaceChildren();
    if (finished) return;
    const { cx, cy, r } = dialOf(L.clock);
    const w = r * 0.07;
    // 長い針の輪（1周で閉じる）。
    const long = play.progress * 2 * Math.PI;
    if (long > 1e-3) {
      svgEl('path', {
        d: arcPath(cx, cy, r + w * 0.9, -Math.PI / 2, long),
        fill: 'none', stroke: '#3F7FD0', 'stroke-opacity': 0xAA / 255, 'stroke-width': w, 'stroke-linecap': 'round',
      }, trail);
    }
    // 短い針の足あと（1周でも数字1つぶん、30度）。
    if (walked > 1e-3) {
      svgEl('path', {
        d: arcPath(cx, cy, r + w * 2.1, play.startAngle - Math.PI / 2, walked),
        fill: 'none', stroke: '#F08AA6', 'stroke-opacity': 0xCC / 255, 'stroke-width': w * 1.2, 'stroke-linecap': 'round',
      }, trail);
    }
  }

  /** 1周したとき、着いた数字から星が飛び出す。 */
  function drawSparkles() {
    const on = play.phase === MatchPhase.praising;
    const key = on ? [W, H, play.goalHour, play.praiseProgress.toFixed(3)].join('|') : 'none';
    if (key === keys.fx) return;
    keys.fx = key;
    fx.replaceChildren();
    if (!on) return;
    const { cx: x0, cy: y0, r } = dialOf(L.clock);
    const a0 = (play.goalHour % 12) / 12 * 2 * Math.PI;
    const cx = x0 + Math.sin(a0) * r * 0.7;
    const cy = y0 - Math.cos(a0) * r * 0.7;
    const t = play.praiseProgress;
    const out = 1 - (1 - t) ** 3;
    const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    const dist = r * (0.1 + 0.25 * out);
    for (let i = 0; i < 8; i++) {
      const a = i * 2 * Math.PI / 8 - Math.PI / 2;
      svgEl('path', {
        d: starPath(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, r * 0.06, t * Math.PI),
        fill: gold, 'fill-opacity': alpha,
      }, fx);
    }
  }

  /** 全問おわったあとの画面。スタンプと、着いた「〜じ」をならべる（点数は出さない）。 */
  function drawFinish(finished) {
    const key = finished ? [W, H, play.cleared.join(',')].join('|') : 'none';
    if (key === keys.finish) return;
    keys.finish = key;
    finish.replaceChildren();
    finish.style.display = finished ? '' : 'none';
    cleared.style.display = finished ? '' : 'none';
    restart.style.display = finished ? '' : 'none';
    view.svg.style.visibility = finished ? 'hidden' : '';
    if (!finished) return;
    svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: finishBg }, finish);
    const r = Math.min(W, H) * 0.13;
    svgEl('circle', { cx: W / 2, cy: H * 0.36, r, fill: gold }, finish);
    svgEl('path', { d: starPath(W / 2, H * 0.36, r * 0.62, 0), fill: '#FFFFFF' }, finish);
    setKidText(cleared, play.cleared.map((h) => `${h}じ`).join('  '));
  }

  return {
    el: sc.el,
    play,
    clock: play.clock,
    view,
    activity: HandWalkPlay.activity,
    get finished() { return play.phase === MatchPhase.finished; },
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=hand_walk_screen */
export function devScreen(app) {
  return handWalkScreen(app, { onShelf: () => {} });
}
