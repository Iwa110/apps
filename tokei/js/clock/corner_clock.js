// 遊ぶ間の すみの小さな時計（lib/clock/corner_clock.dart を移したもの。試遊1 #13 案A）。
//
// 数字なし、針と緑の扇（いまの長い針から ほしの印まで）。扇は時間とともに少しずつ減る。
// 声・ブザー・点滅なし（G5）。押しても何も起きない（あそびの邪魔をしない）。
// おしまいは session.current.endAtFor(now)（端末の時刻と遊んだ時間の早いほう、A#60 の一時停止も入る）。

import { appNow } from './app_now.js';
import { session as currentSession } from '../ending/ending_play.js';
import { EndClock } from './end_clock.js';

/** ふだんの大きさ（CSS ピクセル）。 */
export const cornerClockSize = 64;

/** 確認用に時刻を決めておく（golden・スクショ用）。ふだんは null。 */
export const cornerClockFixed = { now: null };

/** いま描く中身（DOM なし。テスト用）。 */
export function cornerClockState({ now = null, session = null } = {}) {
  const n = (now ?? cornerClockFixed.now ?? appNow)();
  const s = session ?? currentSession.current;
  return { now: n, endAt: s.endAtFor(n), numbers: false };
}

/**
 * すみの時計の要素を作る。start() で1秒ごとに描き直し、stop() で止める。
 * @param {{size?: number, now?: () => Date, session?: object}} o
 */
export function createCornerClock({ size = cornerClockSize, now = null, session = null } = {}) {
  const st = cornerClockState({ now, session });
  const clock = new EndClock({ size, numbers: false, now: st.now, endAt: st.endAt });
  const el = clock.el;
  el.classList.add('corner-clock');
  el.setAttribute('aria-hidden', 'true');
  el.removeAttribute('role');
  el.style.pointerEvents = 'none';
  let timer = 0;
  const update = () => {
    const s = cornerClockState({ now, session });
    clock.set(s.now, s.endAt);
  };
  return {
    el,
    clock,
    update,
    setSize(px) { clock.setSize(px); },
    // 扇はゆっくり減るので、1秒ごとに描き直せば十分。
    start() { if (!timer) { update(); timer = setInterval(update, 1000); } },
    stop() { clearInterval(timer); timer = 0; },
  };
}
