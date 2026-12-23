// P8 うちの じかん の進み方（lib/parent/home_times_screen.dart の画面に頼らない所を移したもの）。DOM を使わない。

import { HomeTime, homeScenes, homeTimeCount, defaultHomeTimes } from '../progress/home_time.js';

/** はじめに出す3つ（登録してあればそれ、なければ見本）。 */
export function initialHomeTimes(store) {
  const saved = store.homeTimes;
  return [...(saved.length === homeTimeCount ? saved : defaultHomeTimes)];
}

/** i 番目の枠で選べない場面（ほかの枠で選んだ場面）。 */
export function takenScenes(times, i) {
  return new Set(times.filter((_, j) => j !== i).map((t) => t.scene));
}

/** i 番目の枠の場面を scene にする（時刻は場面の初めの時刻）。ほかの枠の場面なら変えない。 */
export function pickScene(times, i, scene) {
  if (takenScenes(times, i).has(scene)) return times;
  return times.map((t, j) => (j === i ? HomeTime.of(scene) : t));
}

/** i 番目の枠を delta 分ずらす。 */
export function shiftTime(times, i, delta) {
  return times.map((t, j) => (j === i ? t.shift(delta) : t));
}

/** 時刻をずらすボタン（札と分）。 */
export const timeSteps = Object.freeze([['-1時間', -60], ['-5分', -5], ['+5分', 5], ['+1時間', 60]]);

export { homeScenes };
