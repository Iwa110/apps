// C1a「きょうは ここまで」（lib/ending/promise_screen.dart を移したもの。試遊1 #12 案C）。
//
// H1 で渡した直後に、大きな時計（おしまいの位置に ほしの印、いまから ほしまで緑の扇）と
// 2匹、声1本で おしまいを約束する。画面をタップすると、時計がゆっくり（約1秒）右上へ縮んで
// すみの小さな時計（P#13）になり、onNext を呼ぶ（次の画面へ）。急な変化・ブザーなし（G5）。

import { appNow } from '../clock/app_now.js';
import { EndClock } from '../clock/end_clock.js';
import { cornerClockSize, cornerClockFixed } from '../clock/corner_clock.js';
import { session as currentSession } from '../ending/ending_play.js';
import { scaleFor } from '../ending/time_watch.js';
import { kidText } from '../ui/kid_text.js';
import { img, illust } from '../ui/stage.js';
import { Loop } from '../ui/loop.js';
import { ensureEndingCss } from '../ending/ending_css.js';

/** 約束の声（試遊1 #12。時刻によらない1本）。 */
export const promiseLine = 'ながい はりが ほしの ところに きたら おしまい だよ';

/** 縮む長さ（ミリ秒）。 */
export const promiseShrinkMs = 1000;

/** Flutter の Curves.easeInOut（cubic-bezier(0.42, 0, 0.58, 1)）。 */
export function easeInOut(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const bez = (a, b, s) => 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (bez(0.42, 0.58, mid) < t) lo = mid; else hi = mid;
  }
  return bez(0, 1, (lo + hi) / 2);
}

/**
 * 縮む前の置き場所（DOM なし）。Dart の割合（時計は min(幅の70%, 高さの42%)、中心は高さの45%）を元に、
 * 上の文字・下の「ながい はりが ほしまで」・2匹に重ならないようにする。
 * 横長の画面では2匹を時計の左右に置く（下に並べると時計が入らないため）。
 */
export function promiseLayout(w, h, { safeTop = 0, safeBottom = 0, titleH = 45, pillH = 40 } = {}) {
  const pal = Math.min(w * 0.26, 140);
  const side = w > h * 1.2;
  const titleTop = safeTop + h * 0.08;
  const top = titleTop + titleH + 8;
  const palsTop = h - safeBottom - 16 - pal;
  const pillTop = side ? h - safeBottom - 16 - pillH : palsTop - 8 - pillH;
  const avail = Math.max(pillTop - 8 - top, 40);
  const big = Math.min(side ? w * 0.7 : Math.min(w * 0.7, h * 0.42), avail);
  const cy = Math.min(Math.max(h * 0.45, top + big / 2), pillTop - 8 - big / 2);
  const clock = { left: w / 2 - big / 2, top: cy - big / 2, size: big };
  let pals;
  if (side) {
    const x = (w / 2 - big / 2) / 2;
    const foot = cy + big / 2;
    pals = [{ x, foot }, { x: w - x, foot }];
  } else {
    const gap = (w - 2 * pal) / 3;
    pals = [{ x: gap + pal / 2, foot: palsTop + pal }, { x: 2 * gap + pal * 1.5, foot: palsTop + pal }];
  }
  return { pal, side, titleTop, pillTop, clock, pals };
}

/**
 * 縮む途中の時計の場所（DOM なし）。t は 0〜1 の進み（まだ曲線を通していない）。
 * start は縮む前の場所（promiseLayout の clock）。縮んだ先は、次の画面の すみの時計と同じ場所・大きさ（iPad では k 倍）。
 */
export function promiseClockRect(w, h, t, { start, clockRight = 72, safeTop = 0, k = 1 } = {}) {
  const e = easeInOut(t);
  const s0 = start ?? promiseLayout(w, h, { safeTop }).clock;
  const small = cornerClockSize * k;
  const end = { left: w - clockRight * k - small, top: safeTop + 8 * k, size: small };
  const lerp = (a, b) => a + (b - a) * e;
  return {
    left: lerp(s0.left, end.left),
    top: lerp(s0.top, end.top),
    size: lerp(s0.size, end.size),
    // 縮むと数字が読めなくなるので、半分を過ぎたら すみの時計と同じ目もりに。
    numbers: e < 0.5,
    fade: 1 - e,
  };
}

/**
 * @param {object} app
 * @param {{onNext?: () => void, now?: () => Date, session?: object, clockRight?: number}} o
 */
export function promiseScreen(app, { onNext = null, now = null, session = null, clockRight = 72 } = {}) {
  ensureEndingCss();
  const el = document.createElement('div');
  el.className = 'promise-screen';
  const title = kidText('きょうは ここまで', { className: 'promise-title' });
  const bottom = document.createElement('div');
  bottom.className = 'promise-bottom';
  const pill = kidText('ながい はりが ほしまで', { className: 'promise-pill' });
  bottom.appendChild(pill);
  const pals = [img(illust('kinako_happy'), 'きなこ', 'promise-pal'), img(illust('komugi_happy'), 'こむぎ', 'promise-pal')];

  const nowFn = () => (now ?? cornerClockFixed.now ?? appNow)();
  const sessionOf = () => session ?? currentSession.current;
  const n0 = nowFn();
  const clock = new EndClock({ now: n0, endAt: sessionOf().endAtFor(n0), label: 'おしまいの とけい' });
  clock.el.classList.add('promise-clock');

  const tap = document.createElement('button');
  tap.type = 'button';
  tap.className = 'promise-tap';
  tap.setAttribute('aria-label', 'つぎへ');

  el.append(title, bottom, ...pals, clock.el, tap);

  let t = 0;
  let running = false;
  let done = false;
  let tick = 0;

  function safe() {
    const cs = getComputedStyle(el);
    return { top: parseFloat(cs.paddingTop) || 0, bottom: parseFloat(cs.paddingBottom) || 0 };
  }

  function render() {
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w) return;
    const k = scaleFor(w, h);
    const sa = safe();
    const L = promiseLayout(w, h, {
      safeTop: sa.top, safeBottom: sa.bottom, titleH: title.offsetHeight || 45, pillH: pill.offsetHeight || 40,
    });
    const r = promiseClockRect(w, h, t, { start: L.clock, clockRight, safeTop: sa.top, k });
    const s = clock.el.style;
    s.left = `${r.left}px`;
    s.top = `${r.top}px`;
    clock.setSize(r.size);
    clock.setNumbers(r.numbers);
    title.style.opacity = String(r.fade);
    bottom.style.opacity = String(r.fade);
    L.pals.forEach((p, i) => {
      const e = pals[i].style;
      e.width = `${L.pal}px`;
      e.height = `${L.pal}px`;
      e.left = `${p.x - L.pal / 2}px`;
      e.top = `${p.foot - L.pal}px`;
      e.opacity = String(r.fade);
    });
    title.style.top = `${L.titleTop}px`;
    bottom.style.top = `${L.pillTop}px`;
  }

  const loop = new Loop((dt) => {
    if (running) {
      t = Math.min(1, t + dt * 1000 / promiseShrinkMs);
      if (t >= 1 && !done) {
        done = true;
        running = false;
        render();
        onNext?.();
        return;
      }
    }
    render();
  });

  tap.addEventListener('click', () => {
    if (running || done) return;
    running = true;
  });

  return {
    el,
    clock,
    get progress() { return t; },
    onShow() {
      app.sound.say(promiseLine);
      loop.start();
      // 時計の針と扇を時刻に合わせる（縮む前の大きな時計も、針はいまを指す）。
      tick = setInterval(() => {
        const n = nowFn();
        clock.set(n, sessionOf().endAtFor(n));
      }, 1000);
    },
    onHide() { loop.stop(); clearInterval(tick); },
    onBack() {},
  };
}

export function devScreen(app) {
  return promiseScreen(app, { onNext: () => {} });
}
