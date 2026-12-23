// あそび共通の3段階の難易度（lib/asobi/difficulty.dart を移したもの）。
//
// 段階は 1（やさしい）・2（ふつう）・3（むずかしい）。あそびごとに ProgressStore に保存する。
// まちがえると、すぐ1段やさしくする（最小1）。
// ヒントなしで続けて streakToLevelUp 問正解すると、1段むずかしくする（最大3）。
// 子どもには段階を見せない・言わない。P5 で保護者が変えられる。

export const Difficulty = Object.freeze({
  easy: 1,
  normal: 2,
  hard: 3,
  /** 記録がないときの段階。 */
  initial: 2,
  /** 範囲の外の値を 1〜3 に収める。 */
  clamp(level) {
    return level < 1 ? 1 : level > 3 ? 3 : level;
  },
});

/** 1つのあそびの段階を上げ下げする。段階と連続正解数は store に保存する。 */
export class DifficultyTracker {
  static streakToLevelUp = 3;

  constructor({ activity, store }) {
    this.activity = activity;
    this._store = store;
  }

  get level() { return this._store.difficultyOf(this.activity); }
  set level(value) { this._store.setDifficulty(this.activity, value); }
  get streak() { return this._store.difficultyStreakOf(this.activity); }

  /** まちがえたときに呼ぶ。すぐ1段やさしくし、連続正解数を0に戻す。 */
  onWrong() { this._store.setDifficulty(this.activity, this.level - 1); }

  /** 正解したときに呼ぶ。ヒントを使った正解は連続に数えず、0に戻す。 */
  onCorrect({ usedHint }) {
    if (usedHint) {
      this._store.setDifficultyStreak(this.activity, 0);
      return;
    }
    const next = this.streak + 1;
    if (next >= DifficultyTracker.streakToLevelUp) {
      this._store.setDifficulty(this.activity, this.level + 1);
    } else {
      this._store.setDifficultyStreak(this.activity, next);
    }
  }
}
