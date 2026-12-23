// C14「とけいなおし やさん」（lib/asobi/clock_repair_play.dart を移したもの）。
// 中身は「こえで とけい」（VoiceClockPlay）。鍵・言い方・お礼と、届く時計の順番だけ ここで決める。
// 画面を知らない。時間は update(dt) で進める。

import { ProgressStore } from '../progress/progress_store.js';
import { VoiceClockPlay, VoiceQuestion, MatchPhase, AnswerResult } from './voice_clock_play.js';

export { VoiceClockPlay, VoiceQuestion, MatchPhase, AnswerResult };

/** 届く時計の種類（6種）。届く順も この順。index は記録の kind。 */
export const RepairKind = Object.freeze({
  alarm: Object.freeze({ name: 'alarm', index: 0, title: 'めざまし どけい' }),
  cuckoo: Object.freeze({ name: 'cuckoo', index: 1, title: 'はと どけい' }),
  watch: Object.freeze({ name: 'watch', index: 2, title: 'うで どけい' }),
  owl: Object.freeze({ name: 'owl', index: 3, title: 'ふくろう どけい' }),
  mantel: Object.freeze({ name: 'mantel', index: 4, title: 'おき どけい' }),
  pendulum: Object.freeze({ name: 'pendulum', index: 5, title: 'はしら どけい' }),
});

/** Dart の RepairKind.values の順。 */
export const repairKinds = Object.freeze(Object.values(RepairKind));

/** 届いた時計1台。種類と、依頼の時刻（12時からの分）。 */
export class RepairOrder {
  constructor(kind, dial) {
    this.kind = kind;
    this.dial = dial;
    Object.freeze(this);
  }

  get question() { return new VoiceQuestion(this.dial); }
  get label() { return this.question.label; }
}

/** 依頼の時刻の並び（読み方ごと、12じ ちょうどは入れない）。偶然要素なし。 */
export const repairHours = Object.freeze([3, 7, 10, 1, 5, 8, 2, 9, 4, 6, 11]);
export const repairHalves = Object.freeze([3, 7, 10, 1, 5, 8, 2, 9, 4, 6, 11, 12]);
export const repairFives = Object.freeze([
  [3, 15], [7, 45], [10, 5], [1, 20], [5, 50], [8, 25],
  [2, 40], [9, 10], [4, 35], [6, 55], [11, 15], [12, 45],
]);

/**
 * n 台めに届く時計（0から）。開いた章 chapter の読み方を順番にまぜる：
 * 第1章＝〜じ だけ、第2章＝〜じ・〜じはん を交互、第3章から＝〜じ・はん・5分を順に。
 * 種類は6種を順に。同じ n なら いつも同じ時計（届く順番は固定）。
 */
export function repairOrderAt(n, chapter) {
  const c = Math.min(3, Math.max(1, chapter));
  const kind = repairKinds[n % repairKinds.length];
  const round = Math.trunc(n / c);
  let dial;
  switch (n % c) {
    case 0:
      dial = repairHours[round % repairHours.length] * 60;
      break;
    case 1:
      dial = repairHalves[round % repairHalves.length] % 12 * 60 + 30;
      break;
    default: {
      const [h, m] = repairFives[round % repairFives.length];
      dial = h % 12 * 60 + m;
    }
  }
  return new RepairOrder(kind, dial);
}

/**
 * C14「とけいなおし やさん」（C8 とけいひろば から、無料）。
 *
 * 壊れた時計が届き、依頼（声で「3じはん に なおして」）の時刻に針を直して返すと、
 * お礼を言われて棚に並ぶ。1回あそぶごとに perVisit 台まで（日付で配らない）。
 * 中身は「こえで とけい」（VoiceClockPlay）。時刻は字で出さず、記録と難易度の鍵だけ別。
 */
export class ClockRepairPlay {
  /** 記録と難易度の鍵。 */
  static activity = 'clock_repair';
  /** 1回あそぶと届く台数。 */
  static perVisit = 3;

  static askSuffix = 'に なおして';
  static shownAsk = 'こわれた とけいが とどいたよ。\nいわれた じかんに なおそう';
  static thanksLine = 'ありがとう！ たなに ならべるね';
  static doneLine = 'きょうの とけいは ぜんぶ なおったね。また とどくよ';

  /** お礼まで言い終える間（秒）。 */
  static praiseSeconds = 4;

  /**
   * startIndex：この回の最初の時計が、はじめから数えて何台めか（0から）。
   * 省略すると棚に並んだ数（前の回の続きから届く）。
   */
  constructor({ progress = null, chapter = null, startIndex = null, random = null } = {}) {
    this.progress = progress ?? new ProgressStore();
    this.startIndex = startIndex ?? this.progress.repairShelf.length;
    const c = Math.min(3, Math.max(1, chapter ?? this.progress.unlockedChapter));
    /** この回に届く時計。 */
    this.orders = Object.freeze(
      Array.from({ length: ClockRepairPlay.perVisit }, (_, i) => repairOrderAt(this.startIndex + i, c)),
    );
    /** 中身（こえで とけい）。 */
    this.clock = new VoiceClockPlay({
      questions: this.orders.map((o) => o.question),
      count: ClockRepairPlay.perVisit,
      chapter: c,
      progress: this.progress,
      random,
      name: ClockRepairPlay.activity,
      askSuffix: ClockRepairPlay.askSuffix,
      shownAsk: ClockRepairPlay.shownAsk,
      thanks: ClockRepairPlay.thanksLine,
      praiseTime: ClockRepairPlay.praiseSeconds,
      onCleared: () => {
        const o = this.current;
        this.progress.addRepair({ kind: o.kind.index, dial: o.dial });
      },
    });
  }

  /** いま直している時計。 */
  get current() { return this.orders[this.clock.index]; }

  /** この回に直した時計。 */
  get repaired() { return this.orders.slice(0, this.clock.cleared.length); }

  /** 棚に並んでいる時計（はじめからぜんぶ、古い順）。 */
  get shelf() {
    return this.progress.repairShelf
      .filter((r) => Number.isInteger(r.kind) && r.kind >= 0 && r.kind < repairKinds.length)
      .map((r) => new RepairOrder(repairKinds[r.kind], r.dial));
  }

  get finished() { return this.clock.phase === MatchPhase.finished; }

  update(dt) { this.clock.update(dt); }
}
