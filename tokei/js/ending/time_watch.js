// 章の外の子どもの画面で おしまいの時刻を見る（lib/ending/time_watch.dart を移したもの。R#3、G1）。
//
// 章の画面は自分で見ている（区切り・C7b・金色のカード）ので使わない。
// - 時間が来たら、すぐに C7 おわりの演出へ。C7 のあとは章と同じ C7 -> C6 -> P0 -> P2 の流れ。
// - atBreak を渡した画面（ミニゲーム）は、区切り（いまの1問を終えた所）まで待つ。
//   ただし子どもが答えないまま graceSeconds 過ぎたら、区切りを待たずに C7 へ（C7z の「約1分」と同じ長さ）。
// - 右上に すみの小さな時計（P#13）を出す。右上にほかのボタンがある画面は clockRight で左へずらす。
//
// Web 版では いまの画面だけが DOM にあるので、「いちばん上の画面だけが動く」は
// 画面の onShow で start()、onHide で stop() を呼ぶことで守る。

import { appNow } from '../clock/app_now.js';
import { createCornerClock, cornerClockSize } from '../clock/corner_clock.js';
import { currentPlayChapter } from '../parent/missions.js';
import { EndingPlay, session as currentSession } from './ending_play.js';
import { ensureEndingCss } from './ending_css.js';

/** 見にいく間隔（章の画面と同じ、ミリ秒）。 */
export const timeWatchInterval = 250;

/** 区切りを待つ長さ（秒）。過ぎたら区切りでなくても C7 へ。 */
export const timeWatchGraceSeconds = EndingPlay.sleepyAfterSeconds;

/** iPad では画面と同じ割合で、時計と位置も大きくする（lib/home/scale_up.dart の scaleFor）。 */
export function scaleFor(w, h) {
  return Math.min(Math.max(Math.min(w, h) / 600, 1), 1.6);
}

/**
 * 時間が来て C7 へ進むときか（DOM なし。テスト用）。
 * @param {{now: Date, endAt: Date, atBreak?: (() => boolean)|null}} o
 */
export function timeIsUp({ now, endAt, atBreak = null }) {
  if (now.getTime() < endAt.getTime()) return false;
  const waited = now.getTime() >= endAt.getTime() + timeWatchGraceSeconds * 1000;
  if (atBreak && !atBreak() && !waited) return false;
  return true;
}

/** 時間が来たので C7 おわりの演出へ（章の外から）。終えた章は、いま遊べる章。 */
export async function goToEndingFromOutside(app) {
  const chapter = currentPlayChapter(app.store);
  if (app.nav?.ending) {
    app.nav.ending(chapter);
    return;
  }
  const [{ endingScreen }, { handoffScreen }] = await Promise.all([
    import('../screens/ending_screen.js'),
    import('../screens/handoff_screen.js'),
  ]);
  app.show(endingScreen(app, {
    chapter,
    onDone: (reason) => {
      if (app.nav?.handoff) app.nav.handoff(reason);
      else app.show(handoffScreen(app, { reason, onParent: () => app.nav?.parentGate?.() }));
    },
  }));
}

/**
 * @param {object} app
 * @param {{atBreak?: (() => boolean)|null, onTimeUp?: (app: object) => void, clockRight?: number,
 *   showClock?: boolean, now?: () => Date, session?: object}} o
 * @returns {{el: HTMLElement|null, start: () => void, stop: () => void}}
 */
export function createTimeWatch(app, {
  atBreak = null, onTimeUp = null, clockRight = 12, showClock = true, now = null, session = null,
} = {}) {
  let timer = 0;
  let done = false;
  let el = null;
  let corner = null;

  if (showClock) {
    ensureEndingCss();
    el = document.createElement('div');
    el.className = 'corner-clock-wrap';
    corner = createCornerClock({ now, session });
    el.appendChild(corner.el);
  }

  function place() {
    if (!el) return;
    const k = scaleFor(window.innerWidth, window.innerHeight);
    corner.setSize(cornerClockSize * k);
    el.style.top = `calc(var(--safe-t) + ${8 * k}px)`;
    el.style.right = `calc(var(--safe-r) + ${clockRight * k}px)`;
  }

  function check() {
    if (done) return;
    const n = (now ?? appNow)();
    const endAt = (session ?? currentSession.current).endAtFor(n);
    if (!timeIsUp({ now: n, endAt, atBreak })) return;
    done = true;
    clearInterval(timer);
    timer = 0;
    (onTimeUp ?? goToEndingFromOutside)(app);
  }

  const onResize = () => place();

  return {
    el,
    get done() { return done; },
    start() {
      if (timer || done) return;
      place();
      window.addEventListener('resize', onResize);
      corner?.start();
      timer = setInterval(check, timeWatchInterval);
    },
    stop() {
      clearInterval(timer);
      timer = 0;
      corner?.stop();
      window.removeEventListener('resize', onResize);
    },
    /** テスト・確認用：いま1回だけ見る。 */
    check,
  };
}
