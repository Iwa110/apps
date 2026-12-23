// こまったら ヒントの使用回数を記録する部品（lib/hint/hint_counter.dart を移したもの）。
//
// ボタンを1回押すたびに、そのあそびの使用回数が1増える。回数に制限はなく、減点もない。
// 段階: 1回目＝キャラの一言（1）、2回目以降＝正しい針の位置を一瞬見せる（2）。
// 回数は ProgressStore の hints に保存する（Flutter 版は別の鍵だった）。

export class HintCounter {
  constructor({ game, store }) {
    this.game = game;
    this._store = store;
  }

  get count() { return this._store.hintCountOf(this.game); }

  /** ヒントを1回押したことを記録する。押したあとの段階（1 か 2）を返す。 */
  press() {
    const next = this.count + 1;
    this._store.setHintCount(this.game, next);
    return HintCounter.levelFor(next);
  }

  static levelFor(pressCount) { return pressCount <= 1 ? 1 : 2; }
}
