// 第3章あそび②「でんしゃの じかん」（lib/asobi/train_time_play.dart を移したもの）。
// 画面を知らない。時間は update(dt) で進める。

import { ClockModel, ClockHand, mod, digitalText } from '../clock/clock_model.js';
import { dialLabel } from '../clock/time_label.js';
import { Difficulty, DifficultyTracker } from '../progress/difficulty.js';
import { ProgressStore } from '../progress/progress_store.js';
import { HandFlash, withLookAtHand, withPraise, praiseFocusOf, PraiseFocus, wrongHandOf } from './wrong_hand.js';
import { AnswerResult } from './wake_sleep_play.js';
import { MatchPhase } from './match_phase.js';
import { SeededRandom, shuffle } from './random.js';
import { HintPeek } from './five_stairs_play.js';

export { MatchPhase, AnswerResult };

const TURN = 2 * Math.PI;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** 1問。電車が出る時刻（「〜時」と5分きざみの分）。 */
export class TrainQuestion {
  /**
   * @param {number} hour 「〜時」（1〜12）。
   * @param {number} minute 分（5〜55、5きざみ）。
   */
  constructor(hour, minute) {
    this.hour = hour;
    this.minute = minute;
    Object.freeze(this);
  }

  /** 発車板の文字（例 3:25）。 */
  get digital() { return digitalText(new ClockModel({ hour: mod(this.hour, 12), minute: this.minute })); }

  /** 「3じ 25ふん」。 */
  get label() { return dialLabel(mod(this.hour, 12) * 60 + this.minute); }
}

/**
 * 第3章あそび②「でんしゃの じかん」。
 *
 * 駅の発車板に、電車が出る時刻をデジタルで出す（例 3:25）。時計は「3じ」から始まり、
 * 子どもは長い針を回して同じ時刻に合わせる（離すと5分で止まる）。
 * 合えば電車が「しゅっぱつ しんこう！」で走り出し、次の電車へ。ちがえば合わせた時刻を言う。
 * 針は「〜じ」から55分までのあいだで動く（短い針は「〜じ」のまま）。
 *
 * 難易度（3段階、DifficultyTracker）：
 * - 1（やさしい）：長い針を置く数字（分÷5）を時計の上でうすく光らせておく。
 * - 2（ふつう）：光らせない。
 * - 3（むずかしい）：時計を1時間まえの「〜じ」から始める（長い針を1周より多く回し、
 *   短い針も合わせる）。
 * ヒント：1回目＝一言、2回目＝長い針を置く数字を一瞬光らせる。
 */
export class TrainTimePlay extends HintPeek {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'train_time';
  /** 電車が走り出してから次の電車まで（秒）。 */
  static praiseSeconds = 2.5; // #75：ほめる声＋時刻の文が入る間
  static switchSeconds = 0.8;
  /** ヒントの一言。 */
  static hintSentence = 'はっしゃばんの うしろの すうじが なんぷん。\nながい はりで 5ずつ かぞえよう';

  /** questions を渡すとその問題で遊ぶ（テスト用）。なければ毎回つくる。 */
  constructor({ questions = null, random = null, count = 3, progress = null, difficulty = null } = {}) {
    super();
    this._fixed = questions;
    this._random = random ?? new SeededRandom();
    /** 1回に出す問題の数。 */
    this.count = count;
    this._progress = progress ?? new ProgressStore();
    /** 段階の上げ下げ。 */
    this.difficulty = difficulty ?? new DifficultyTracker({ activity: TrainTimePlay.activity, store: this._progress });
    this.clock = new ClockModel();
    this._index = 0;
    this._phase = MatchPhase.asking;
    this._timer = 0;
    /** 長い針が「〜じ」から進んだ分（0〜55）。 */
    this._walked = 0;
    /** 直前に合わせてまちがえた時刻（12時からの分。まちがいの一言に使う）。 */
    this._wrongDial = null;
    /** #74：直前のまちがいで ちがった針と、その針を1回光らせる。 */
    this._missHand = null;
    this.flash = new HandFlash();
    /** 出発した電車（終わりの画面にならべる）。 */
    this.cleared = [];
    this._level = this.difficulty.level;
    this._questions = this._fixed ?? this._makeQuestions();
    this._start();
  }

  /** この回の段階（問題をつくったときの段階）。 */
  get level() { return this._level; }
  /** 1時間まえから始めるか（むずかしい）。 */
  get _early() { return this._level >= Difficulty.hard; }
  /** 長い針を回せるいちばん先（分）。 */
  get _maxWalk() { return this._early ? 115 : 55; }
  /** 長い針を置く数字（1〜11）。 */
  get targetNumber() { return Math.trunc(this.current.minute / 5); }

  /** 時計の上で光らせる数字。やさしいでは いつも、ヒント段階2では一瞬。 */
  get glowNumber() {
    return this._phase === MatchPhase.asking && (this.peeking || this._level <= Difficulty.easy)
      ? this.targetNumber
      : null;
  }

  get canHint() { return this._phase === MatchPhase.asking; }
  /** 始まりの「〜時」（0〜11）。 */
  get _startHour() { return mod(this.current.hour - (this._early ? 1 : 0), 12); }

  get questions() { return this._questions; }
  get index() { return this._index; }
  get current() { return this._questions[this._index]; }
  get phase() { return this._phase; }
  get wrongDial() { return this._wrongDial; }
  get canDrag() { return this._phase === MatchPhase.asking; }

  /** 電車が走る進み（0〜1）。 */
  get departProgress() {
    return this._phase === MatchPhase.praising ? clamp(this._timer / TrainTimePlay.praiseSeconds, 0, 1) : 0;
  }

  /** 場面を隠す幕の濃さ（0〜1）。 */
  get curtain() {
    if (this._phase !== MatchPhase.switching) return 0;
    const t = this._timer / TrainTimePlay.switchSeconds;
    return t < 0.5 ? t * 2 : (1 - t) * 2;
  }

  get message() {
    const q = this.current;
    switch (this._phase) {
      case MatchPhase.asking: {
        if (this.hintLevel >= 1) return TrainTimePlay.hintSentence;
        const w = this._wrongDial;
        if (w != null) {
          return withLookAtHand(this._missHand, `${dialLabel(w)} だね。\nはっしゃばんの じかんと くらべてみよう`);
        }
        return 'でんしゃが でる じかんに\nとけいを あわせよう';
      }
      case MatchPhase.praising:
        return withPraise(praiseFocusOf(PraiseFocus.long, this.flash.missed), `しゅっぱつ しんこう！\n${q.label}`);
      case MatchPhase.switching:
        return '';
      default:
        return 'でんしゃ、ぜんぶ しゅっぱつ できたね！';
    }
  }

  /**
   * ドラッグで回したい量（ラジアン）から、実際に回す量を返す。
   * 始まりより前・55分（むずかしいは1時間55分）より先には行かない。
   */
  limit(delta) {
    if (!this.canDrag) return 0;
    const want = delta / TURN * 60;
    const next = clamp(this._walked + want, 0, this._maxWalk);
    const moved = next - this._walked;
    this._walked = next;
    return moved / 60 * TURN;
  }

  /** 長い針をつかんだときに呼ぶ（まちがいの一言を消す）。 */
  grab() {
    if (this._phase === MatchPhase.asking) this._wrongDial = null;
  }

  /** 長い針を離して5分に止まったあとに呼ぶ。 */
  letGo() {
    if (this._phase !== MatchPhase.asking) return AnswerResult.ignored;
    // 時計は5分で止まっているので、始まりから進んだ分をそろえる。
    const dial = this.clock.hour * 60 + this.clock.minute;
    this._walked = mod(dial - this._startHour * 60, 720);
    if (this._walked === 0) return AnswerResult.ignored;
    const q = this.current;
    const correct = dial === mod(q.hour, 12) * 60 + q.minute;
    this._progress.recordAnswer({
      activity: TrainTimePlay.activity, hour: q.hour, minute: q.minute, correct, usedHint: this.usedHint,
    });
    if (!correct) {
      this._wrongDial = dial;
      // #74：はっしゃばんの時刻とくらべて、ちがった針（ふつうは長い針）。
      this._missHand = wrongHandOf({
        hour: Math.trunc(dial / 60), minute: dial % 60, answerHour: q.hour, answerMinute: q.minute,
      });
      if (this._missHand != null) this.flash.flash(this._missHand);
      this.difficulty.onWrong();
      return AnswerResult.wrong;
    }
    this.difficulty.onCorrect({ usedHint: this.usedHint });
    this._wrongDial = null;
    this.cleared.push(q);
    this._phase = MatchPhase.praising;
    this._timer = 0;
    return AnswerResult.correct;
  }

  update(dt) {
    this.flash.update(dt);
    switch (this._phase) {
      case MatchPhase.asking:
        this.tickPeek(dt);
        return;
      case MatchPhase.finished:
        return;
      case MatchPhase.praising:
        this._timer += dt;
        if (this._timer >= TrainTimePlay.praiseSeconds) {
          if (this._index + 1 >= this._questions.length) {
            this._phase = MatchPhase.finished;
          } else {
            this._phase = MatchPhase.switching;
            this._timer = 0;
          }
        }
        return;
      case MatchPhase.switching: {
        const before = this._timer;
        this._timer += dt;
        const half = TrainTimePlay.switchSeconds / 2;
        if (before < half && this._timer >= half) {
          this._index++;
          this.flash.reset();
          this._start();
        }
        if (this._timer >= TrainTimePlay.switchSeconds) {
          this._phase = MatchPhase.asking;
          this._timer = 0;
        }
        return;
      }
    }
  }

  /** 終わったあとに「もう いちど」。問題をつくり直して1問目から。 */
  restart() {
    if (this._phase !== MatchPhase.finished) return;
    this._level = this.difficulty.level;
    this._questions = this._fixed ?? this._makeQuestions();
    this._index = 0;
    this.flash.reset();
    this._phase = MatchPhase.asking;
    this._timer = 0;
    this.cleared.length = 0;
    this._start();
  }

  _start() {
    this._walked = 0;
    this._wrongDial = null;
    this.resetHint();
    this.clock.setTime(this._startHour, 0);
  }

  /** 「〜時」と分をまぜてつくる。分は同じものが続かないようにする。 */
  _makeQuestions() {
    const hours = shuffle(Array.from({ length: 12 }, (_, i) => i + 1), this._random);
    const minutes = shuffle(Array.from({ length: 11 }, (_, i) => (i + 1) * 5), this._random);
    return Array.from({ length: this.count }, (_, i) => new TrainQuestion(hours[i], minutes[i]));
  }
}
