// 乱数（Dart の math.Random の代わり）。種を渡すと毎回同じ並びになる（テスト用）。
// 並びそのものは Dart と同じではない（同じ種で同じ問題になる、という性質だけを合わせる）。

/** 種つきの乱数（mulberry32）。種がなければ Math.random から決める。 */
export class SeededRandom {
  constructor(seed = null) {
    this._s = (seed ?? Math.floor(Math.random() * 0x100000000)) >>> 0;
  }

  /** 0以上1未満。 */
  nextDouble() {
    this._s = (this._s + 0x6D2B79F5) >>> 0;
    let t = this._s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** 0以上 max 未満の整数（Dart の nextInt と同じ使い方）。 */
  nextInt(max) {
    if (!(max > 0)) throw new RangeError(`max must be positive: ${max}`);
    return Math.floor(this.nextDouble() * max);
  }
}

/** list をその場で混ぜて返す（Dart の List.shuffle と同じ手順）。 */
export function shuffle(list, random) {
  for (let length = list.length; length > 1;) {
    const pos = random.nextInt(length);
    length -= 1;
    const tmp = list[length];
    list[length] = list[pos];
    list[pos] = tmp;
  }
  return list;
}
