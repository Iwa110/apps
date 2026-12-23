// 第5章「あさの したく」の したく（lib/asobi/shitaku.dart を移したもの）。
// 着替え・ごはん・歯みがきなど。絵は場面の札（assets/illust/scene_*.svg）。

/** あさの したく 1つ。name は Dart の enum の名前、label は子どもにも読めるひらがなの名前、illust は絵の名前。 */
function task(name, label, illust) {
  return Object.freeze({ name, label, illust });
}

export const ShitakuTask = Object.freeze({
  wake: task('wake', 'おきる', 'scene_wake'),
  change: task('change', 'きがえ', 'scene_change'),
  face: task('face', 'かおを あらう', 'scene_face'),
  breakfast: task('breakfast', 'あさごはん', 'scene_breakfast'),
  teeth: task('teeth', 'はみがき', 'scene_teeth'),
  leave: task('leave', 'でかける', 'scene_leave'),
});

/** ShitakuTask の並び（Dart の ShitakuTask.values）。 */
export const shitakuTasks = Object.freeze(Object.values(ShitakuTask));

/** したく 1つと、その時刻（一日の中の分。5分きざみ）。 */
export class ShitakuTime {
  constructor(task, minuteOfDay) {
    this.task = task;
    this.minuteOfDay = minuteOfDay;
    Object.freeze(this);
  }

  get hour() { return Math.trunc(this.minuteOfDay / 60); }
  get minute() { return this.minuteOfDay % 60; }

  /** 同じ したくで同じ時刻か（Dart の ==）。 */
  equals(other) {
    return other instanceof ShitakuTime && other.task === this.task && other.minuteOfDay === this.minuteOfDay;
  }
}
