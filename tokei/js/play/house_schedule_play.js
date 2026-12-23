// 第4章あそび③「うちの じかんわり」（C13、lib/asobi/house_schedule_play.dart を移したもの）。画面を知らない。
//
// P8 で保護者が登録した家の定番の時刻3つに、順に長い針（5分きざみ）を合わせる。
// 合うと2匹がその場面（ごはん・おふろ・ねる など）をする。
// 時計は少し前の時刻から始まり（difficulty）、24時間の表し方（おひさま・おつきさま）つき。
// #91：P8 が未登録なら、止めずに見本の家「きなこの いえの じかんわり」で遊ぶ。

import { ClockModel } from '../clock/clock_model.js';
import { dialLabel } from '../clock/time_label.js';
import { sampleHomeTimes } from '../progress/home_time.js';
import { Difficulty, DifficultyTracker } from '../progress/difficulty.js';
import { ProgressStore } from '../progress/progress_store.js';
import { HandFlash, withLookAtHand, withPraise, praiseFocusOf, PraiseFocus, wrongHandOf } from './wrong_hand.js';
import { DayNightResult } from './day_night_play.js';
import { DayPart } from './ehon_play.js';

export { DayNightResult };

/** うちの じかんわり の段階。 */
export const SchedulePhase = Object.freeze({
  /** 時計を合わせている。 */
  asking: 'asking',
  /** 合った。2匹がその場面をしている。 */
  praising: 'praising',
  /** 3つ終わった。 */
  done: 'done',
});

const dialHour = (h) => (h % 12 === 0 ? 12 : h % 12);

export class HouseSchedulePlay {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'house_schedule';
  /** 長い針を離したときのきざみ（第3章と同じ5分）。 */
  static minuteSnap = 5;
  /** 見本の家の名前（画面の上に出す）。 */
  static sampleTitle = 'きなこの いえの じかんわり';
  /** 見本の家で遊ぶとき、最初の問題の前に言う一言。 */
  static sampleIntro = 'きょうは きなこの いえの じかんわりで あそぼう';

  /** 時刻の読み（例「よるの 6じはん」）。 */
  static label(t) { return `${DayPart.of(t.hour).label}の ${dialLabel(t.minuteOfDay)}`; }

  /** P8 の3つ。未登録なら見本の家で遊ぶ。 */
  static of(store) {
    const own = store.homeTimes;
    return own.length === 0
      ? new HouseSchedulePlay(sampleHomeTimes, { progress: store, sample: true })
      : new HouseSchedulePlay(own, { progress: store });
  }

  /**
   * @param {HomeTime[]} times 合わせる時刻（P8 の3つ、時刻の順）。
   * @param {{progress?: ProgressStore, sample?: boolean}} o sample：#91 見本の家で遊んでいるか。
   *   記録・難易度・ずかんは登録の家と同じに数える（同じ読み方の練習なので）。
   */
  constructor(times, { progress = null, sample = false } = {}) {
    this.times = Object.freeze([...times]);
    this.sample = sample;
    this._progress = progress ?? new ProgressStore();
    /**
     * 3段階の難易度。時計の始まりの時刻が変わる：1＝その時刻の「〜じ」から
     * （ちょうどの時刻なら30分前）、2＝1時間前の「〜じ」、3＝2時間前の「〜じ」。
     */
    this.difficulty = new DifficultyTracker({ activity: HouseSchedulePlay.activity, store: this._progress });
    this.clock = new ClockModel();
    /** #74：直前のまちがいで ちがった針を1回光らせる（画面の update で進める）。 */
    this.flash = new HandFlash();
    this._missHand = null;
    /** ヒントの段階（0＝なし、1＝一言、2＝長い針の行き先の数字を光らせる）。 */
    this._hint = 0;
    this._index = 0;
    this._phase = SchedulePhase.asking;
    this._missed = false;
    if (this.times.length) this._setUp();
  }

  get index() { return this._index; }
  get current() { return this.times[this._index]; }
  get phase() { return this.times.length === 0 ? SchedulePhase.done : this._phase; }
  get hint() { return this._hint; }
  /** いまの時刻で、一度「ちがう」と言ったか。 */
  get missed() { return this._missed; }

  /** ヒントの一言（例「ながい はりを 6の ところへ」）。 */
  get hintSentence() {
    const m = this.current.minute;
    return m === 0
      ? `ながい はりを 12に、みじかい はりを ${dialHour(this.current.hour)}に あわせてね`
      : `ながい はりを ${Math.trunc(m / 5)}の ところへ`;
  }

  /** 光らせる数字（ヒント2のとき、長い針の行き先）。なければ null。 */
  get glowNumber() {
    if (this._hint < 2 || this.phase !== SchedulePhase.asking) return null;
    const n = Math.trunc(this.current.minute / 5);
    return n === 0 ? 12 : n;
  }

  showHint(level) {
    if (this.phase !== SchedulePhase.asking) return;
    if (level > this._hint) this._hint = level;
  }

  /** 問題の文（例「ばんごはんは よるの 6じはん。とけいを あわせてね」）。 */
  get prompt() { return `${this.current.scene.label}は ${HouseSchedulePlay.label(this.current)}。とけいを あわせてね`; }

  /** 画面の案内の文（見本の家なら最初の問題の前に sampleIntro）。 */
  get message() {
    if (this.phase === SchedulePhase.praising) {
      // #75：時刻は両方の針で合わせる（まちがえた針があれば その針）。
      return withPraise(praiseFocusOf(PraiseFocus.both, this.flash.missed), `${this.current.scene.label}の じかん！`);
    }
    if (this.phase !== SchedulePhase.asking) return `${this.current.scene.label}の じかん！`;
    if (this._missed) return withLookAtHand(this._missHand, `もう すこし！ ${HouseSchedulePlay.label(this.current)}だよ`);
    if (this._hint > 0) return this.hintSentence;
    if (this.sample && this._index === 0) return `${HouseSchedulePlay.sampleIntro}\n\n${this.prompt}`;
    return this.prompt;
  }

  _setUp() {
    // 段階に合わせて前の時刻から。短い針が12を越えれば午前・午後は時計が入れかえる。
    const t = this.current;
    const level = this.difficulty.level;
    const start = level === Difficulty.easy
      ? (t.minute > 0 ? t.hour * 60 : t.hour * 60 - 30)
      : level === Difficulty.hard ? t.hour * 60 - 120 : t.hour * 60 - 60;
    const m = (start + 24 * 60) % (24 * 60);
    this.clock.setTime(Math.trunc(m / 60), m % 60);
    this._missed = false;
    this._hint = 0;
  }

  /** いまの時計が合っているか（午前・午後も）。 */
  get matches() { return this.clock.hour24 === this.current.hour && this.clock.minute === this.current.minute; }

  /** 「できた」を押したとき。 */
  answer() {
    if (this.phase !== SchedulePhase.asking) return DayNightResult.ignored;
    const ok = this.matches;
    const usedHint = this._hint > 0;
    if (!this._missed) {
      this._progress.recordAnswer({
        activity: HouseSchedulePlay.activity, hour: this.current.hour, minute: this.current.minute, correct: ok, usedHint,
      });
    }
    if (ok) {
      this._phase = SchedulePhase.praising;
      if (!this._missed) this.difficulty.onCorrect({ usedHint });
      return DayNightResult.correct;
    }
    if (!this._missed) this.difficulty.onWrong();
    this._missed = true;
    // #74：合わせる時刻とくらべて、ちがった針（午前・午後だけのちがいは null）。
    this._missHand = wrongHandOf({
      hour: this.clock.hour24, minute: this.clock.minute, answerHour: this.current.hour, answerMinute: this.current.minute,
    });
    if (this._missHand != null) this.flash.flash(this._missHand);
    return DayNightResult.wrong;
  }

  /** ほめ終わったら次の時刻へ（最後なら終わり）。 */
  next() {
    if (this._phase !== SchedulePhase.praising) return;
    if (this._index + 1 >= this.times.length) {
      this._phase = SchedulePhase.done;
      return;
    }
    this._index++;
    this.flash.reset();
    this._phase = SchedulePhase.asking;
    this._setUp();
  }
}
