// 第5章あそび②「5ふんって どれくらい？」（lib/asobi/five_minutes_play.dart を移したもの）。
// 画面を知らない。1分の体験は updateOneMinute(秒) に本当の経過秒を渡す（画面は appNow() の差で測る）。
// 針がゆっくり進む演出と、そのあとの間は update(dt) で進める（Flutter 版は画面の Timer だった）。

import { ClockModel, ClockHand } from '../clock/clock_model.js';
import { dialLabel } from '../clock/time_label.js';
import { Difficulty, DifficultyTracker } from '../progress/difficulty.js';
import { ProgressStore } from '../progress/progress_store.js';
import { HandFlash, withLookAtHand, withPraise, PraiseFocus } from './wrong_hand.js';
import { AnswerResult } from './wake_sleep_play.js';
import { FiveStairsPlay } from './five_stairs_play.js';
import { SeededRandom } from './random.js';
import { ShitakuTask } from './shitaku.js';

export { AnswerResult };

/** 「5ふんって どれくらい？」の1問：したくと、かかる分、はじめる時刻。 */
export class FiveMinutesQuestion {
  /**
   * @param task したく（ShitakuTask）
   * @param minutes かかる分（5の倍数）
   * @param start はじめる時刻（一日の中の分。5分きざみ）
   */
  constructor(task, minutes, start) {
    this.task = task;
    this.minutes = minutes;
    this.start = start;
    Object.freeze(this);
  }

  /** おわる時刻。 */
  get end() { return this.start + this.minutes; }

  /** 長い針が進む数字の数。 */
  get steps() { return Math.trunc(this.minutes / 5); }
}

/** あそびの段階。 */
export const FivePhase = Object.freeze({
  /** #88：はじめに1回「1ぷんって どれくらい？」。長い針が1目もり進むまで、キャラと はみがきの まね（約1分）。 */
  oneMinute: 'oneMinute',
  /** 長い針を おわる時刻まで進める。 */
  asking: 'asking',
  /** 合っていた。はじめの時刻から おわりの時刻まで、針がゆっくり進むのを見る。 */
  watching: 'watching',
  /** ぜんぶ終わった。 */
  done: 'done',
});

/**
 * 第5章あそび②「5ふんって どれくらい？」（5分の長さあそび）。
 *
 * したく（はみがき 5ふん など）を はじめる時刻の時計から、長い針を おわる時刻まで進める。
 * 合っていたら、はじめの時刻から針がゆっくり進み、1分ずつ丸がたまる（5ふん＝長い針で数字1つ）。
 */
export class FiveMinutesPlay {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'five_minutes';
  /** 1分の体験の秒数（本当の1分）。 */
  static oneMinuteSeconds = 60;
  /** 1分の体験の時計の はじめの時刻（7じ）。 */
  static oneMinuteStart = 7 * 60;
  /** 1分の体験の声（声2本）。 */
  static oneMinuteLine = '1ぷんって どれくらい？ いっしょに はみがき しよう';
  static oneMinuteDoneLine = '1ぷん！ ながい はりが 1めもり すすんだね。5かい やると 5ふん';
  /** ヒントの一言。 */
  static hintSentence = 'ながい はりを すうじ 1つ すすめると 5ふんだよ';
  /** 長い針を離したときのきざみ。 */
  static minuteSnap = 5;
  /** 合ったあと、針がはじめから おわりまで進む秒（Flutter 版の watchTime）。 */
  static watchSeconds = 3.0;
  /** 針が止まってから次の問題へ行くまで（Flutter 版の rest）。 */
  static restSeconds = 1.5;
  /** #88：1分たってから1問めへ行くまで（「5かい やると 5ふん」の声の間）。 */
  static oneMinuteRestSeconds = 4.5;

  /** したくと、かかる分（5ふん・10ぷん・5ふん）。段階1・2。 */
  static plan = Object.freeze([[ShitakuTask.teeth, 5], [ShitakuTask.change, 10], [ShitakuTask.face, 5]]);
  /** 段階3のしたく（5ふん・15ふん・10ぷん）。 */
  static hardPlan = Object.freeze([[ShitakuTask.teeth, 5], [ShitakuTask.breakfast, 15], [ShitakuTask.change, 10]]);

  /** 時刻の読み（例「7じ 15ふん」）。 */
  static label(minuteOfDay) { return dialLabel(minuteOfDay); }

  /**
   * questions を渡すとその問題で遊ぶ（テスト用）。
   * oneMinute：問題の前に1分の体験をするか（章では する）。秒針は出さない（長い針の1目もりと緑の扇だけ）。
   */
  constructor({ questions = null, random = null, progress = null, difficulty = null, oneMinute = false } = {}) {
    this._random = random ?? new SeededRandom();
    this._progress = progress ?? new ProgressStore();
    this.oneMinute = oneMinute;
    /**
     * 3段階の難易度。1＝はじめの時刻が「〜じ」か「〜じはん」、2＝5ふんきざみのどこでも、
     * 3＝5ふんきざみのどこでもで、あさごはん 15ふん（数字3つ）も入る。
     */
    this.difficulty = difficulty ?? new DifficultyTracker({ activity: FiveMinutesPlay.activity, store: this._progress });
    this.clock = new ClockModel();
    /** #74：まちがえたとき長い針を1回光らせる（update で進める）。 */
    this.flash = new HandFlash();
    this._hint = 0;
    this._index = 0;
    this._phase = FivePhase.asking;
    this._missed = false;
    /** 見ている針が はじめの時刻から進んだ分（watching のとき）。 */
    this._watched = 0;
    /** 1分の体験の経過秒。 */
    this._minuteT = 0;
    /** 針が止まってから（1分の体験が終わってから）の秒。 */
    this._rest = 0;
    this._questions = questions ?? this._make();
    this._setUp();
    if (oneMinute) {
      this._phase = FivePhase.oneMinute;
      this.clock.setTime(Math.trunc(FiveMinutesPlay.oneMinuteStart / 60), FiveMinutesPlay.oneMinuteStart % 60);
    }
  }

  /** 1分の体験の進み（0〜1）。緑の扇の大きさ。 */
  get oneMinuteProgress() { return Math.min(1, this._minuteT / FiveMinutesPlay.oneMinuteSeconds); }

  /** 1分たったか。 */
  get oneMinuteDone() { return this._minuteT >= FiveMinutesPlay.oneMinuteSeconds; }

  /** 1分の体験の時間を dt 秒進める（長い針も本当の速さで進む）。 */
  updateOneMinute(dt) {
    if (this._phase !== FivePhase.oneMinute || this.oneMinuteDone || !(dt > 0)) return;
    const before = this._minuteT;
    this._minuteT = Math.min(FiveMinutesPlay.oneMinuteSeconds, this._minuteT + dt);
    this.clock.advance((this._minuteT - before) / 60);
  }

  /** 1分の体験を終えて、1問めへ。 */
  startQuestions() {
    if (this._phase !== FivePhase.oneMinute || !this.oneMinuteDone) return;
    this._phase = FivePhase.asking;
    this._setUp();
  }

  get hint() { return this._hint; }
  get canHint() { return this._phase === FivePhase.asking; }

  showHint(level) {
    if (this._phase !== FivePhase.asking) return;
    if (level > this._hint) this._hint = level;
  }

  /** 光らせる数字（ヒント2のとき、おわりの時刻の長い針の行き先）。 */
  get glowNumber() {
    if (this._hint < 2 || this._phase !== FivePhase.asking) return null;
    const n = Math.trunc((this.current.end % 60) / 5);
    return n === 0 ? 12 : n;
  }

  get questions() { return this._questions; }
  get index() { return this._index; }
  get current() { return this._questions[this._index]; }
  get phase() { return this._phase; }
  /** いまの問題で一度まちがえたか。 */
  get missed() { return this._missed; }
  get watched() { return this._watched; }
  /** 見ている針がいくつめの「1ぷん」まで来たか（丸をためる数）。 */
  get watchedMinutes() { return Math.floor(this._watched + 1e-9); }
  /** 長い針を動かせるか。 */
  get canDrag() { return this._phase === FivePhase.asking; }

  _make() {
    const level = this.difficulty.level;
    const plan = level === Difficulty.hard ? FiveMinutesPlay.hardPlan : FiveMinutesPlay.plan;
    return plan.map(([task, minutes]) => new FiveMinutesQuestion(
      task,
      minutes,
      level === Difficulty.easy
        // 7じ か 7じはん。
        ? 7 * 60 + this._random.nextInt(2) * 30
        // あさ 7じ〜7じ40ぷん の5分きざみから。
        : 7 * 60 + this._random.nextInt(9) * 5,
    ));
  }

  _setUp() {
    const q = this.current;
    this.clock.setTime(Math.trunc(q.start / 60), q.start % 60);
    this._missed = false;
    this._watched = 0;
    this._rest = 0;
    this._hint = 0;
  }

  /** 案内の文。 */
  get message() {
    const q = this.current;
    const m = FiveStairsPlay.minuteLabel(q.minutes);
    switch (this._phase) {
      case FivePhase.oneMinute:
        return this.oneMinuteDone ? FiveMinutesPlay.oneMinuteDoneLine : FiveMinutesPlay.oneMinuteLine;
      case FivePhase.asking:
        if (this._hint > 0) return FiveMinutesPlay.hintSentence;
        if (this._missed) return withLookAtHand(ClockHand.minute, 'ながい はりは すうじ 1つで 5ふん。もう いちど');
        return `${q.task.label}は ${m}。おわる じかんまで ながい はりを すすめよう`;
      case FivePhase.watching:
        return withPraise(PraiseFocus.long, `すうじ ${q.steps}つで ${m}。${FiveMinutesPlay.label(q.end)}に おわるね`);
      default:
        return '5ふんの ながさ、わかったね！';
    }
  }

  /** いまの時計が おわる時刻か。 */
  get matches() { return Math.abs(this.clock.totalMinutes - (this.current.end % 720)) < 1e-6; }

  /** 「できた」を押したとき。 */
  answer() {
    if (this._phase !== FivePhase.asking) return AnswerResult.ignored;
    const ok = this.matches;
    const q = this.current;
    const usedHint = this._hint > 0;
    if (!this._missed) {
      this._progress.recordAnswer({
        activity: FiveMinutesPlay.activity,
        hour: Math.trunc(q.end / 60),
        minute: q.end % 60,
        correct: ok,
        usedHint,
      });
      if (ok) this.difficulty.onCorrect({ usedHint });
      else this.difficulty.onWrong();
    }
    if (ok) {
      this._phase = FivePhase.watching;
      this.clock.setTime(Math.trunc(q.start / 60), q.start % 60);
      this._watched = 0;
      this._rest = 0;
      return AnswerResult.correct;
    }
    this._missed = true;
    this.flash.flash(ClockHand.minute);
    return AnswerResult.wrong;
  }

  /** 見ている針を minutes 分進める（おわる時刻で止まる）。止まったら true。 */
  watch(minutes) {
    if (this._phase !== FivePhase.watching) return false;
    const rest = this.current.minutes - this._watched;
    const step = Math.min(minutes, rest);
    this._watched += step;
    this.clock.advance(step);
    return this._watched >= this.current.minutes;
  }

  /** 見終わったら次の問題へ（最後なら終わり）。 */
  next() {
    if (this._phase !== FivePhase.watching) return;
    if (this._index + 1 >= this._questions.length) {
      this._phase = FivePhase.done;
      return;
    }
    this._index++;
    this.flash.reset();
    this._phase = FivePhase.asking;
    this._setUp();
  }

  /**
   * 画面の時間を dt 秒進める：光る針、1分の体験のあとの間、針がゆっくり進む演出と次の問題への間。
   * 1分の体験そのものは updateOneMinute（本当の時間）で進める。
   */
  update(dt) {
    this.flash.update(dt);
    if (this._phase === FivePhase.oneMinute) {
      if (!this.oneMinuteDone) return;
      this._rest += dt;
      if (this._rest >= FiveMinutesPlay.oneMinuteRestSeconds) this.startQuestions();
      return;
    }
    if (this._phase !== FivePhase.watching) return;
    if (this._watched < this.current.minutes) {
      this.watch(dt * this.current.minutes / FiveMinutesPlay.watchSeconds);
      return;
    }
    this._rest += dt;
    if (this._rest >= FiveMinutesPlay.restSeconds) this.next();
  }
}
