// 第3章あそび①「5とびの かいだん」（lib/asobi/five_stairs_play.dart を移したもの）。
// 画面を知らない。時間は update(dt) で進める。
// 第3章のあそび共通の「こまったら ヒント」（lib/asobi/hint_peek.dart の HintPeek）もここに置く。

import { ClockModel, ClockHand, mod } from '../clock/clock_model.js';
import { dialLabel } from '../clock/time_label.js';
import { Difficulty, DifficultyTracker } from '../progress/difficulty.js';
import { ProgressStore } from '../progress/progress_store.js';
import { HandFlash, withLookAtHand, withPraise, praiseFocusOf, PraiseFocus } from './wrong_hand.js';
import { AnswerResult } from './wake_sleep_play.js';
import { MatchPhase } from './match_phase.js';
import { SeededRandom, shuffle } from './random.js';

export { MatchPhase, AnswerResult };

const TURN = 2 * Math.PI;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * あそび共通の「こまったら ヒント」の状態（第3章のあそびで使う。lib/asobi/hint_peek.dart）。
 *
 * 段階1＝キャラの一言（hintLevel が1以上のあいだ message をヒントの文にする）。
 * 段階2＝正しい場所を peekSeconds 秒だけ光らせる（peeking のあいだ）。
 * 問題が変わったら resetHint で0に戻す。時間は tickPeek で進める。
 * 使う側は canHint を持つ。
 */
export class HintPeek {
  /** 段階2で光らせる時間（秒）。 */
  static peekSeconds = 0.9;

  constructor() {
    this._hintLevel = 0;
    this._peekTimer = null;
  }

  /** ヒントの段階。0=まだ、1=一言、2=一言に加えて正しい場所を光らせた。 */
  get hintLevel() { return this._hintLevel; }

  /** この問題でヒントを使ったか（記録と難易度に使う）。 */
  get usedHint() { return this._hintLevel > 0; }

  /** 正しい場所を光らせているか。 */
  get peeking() { return this._peekTimer != null; }

  /** 光の強さ（1から0へ）。 */
  get peekProgress() {
    return this.peeking ? clamp(this._peekTimer / HintPeek.peekSeconds, 0, 1) : 0;
  }

  /** いまヒントを受けつけるか（問いのあいだだけ）。使う側で決める。 */
  get canHint() { return false; }

  /** ヒントボタンが押されたときに呼ぶ（段階は HintCounter が決める）。 */
  showHint(level) {
    if (!this.canHint) return;
    if (level >= 2) {
      this._hintLevel = 2;
      this._peekTimer ??= HintPeek.peekSeconds;
    } else if (this._hintLevel < 1) {
      this._hintLevel = 1;
    }
  }

  /** 光らせている時間を進める。 */
  tickPeek(dt) {
    const left = this._peekTimer;
    if (left == null) return;
    this._peekTimer = left - dt <= 0 ? null : left - dt;
  }

  resetHint() {
    this._hintLevel = 0;
    this._peekTimer = null;
  }
}

/** 1問。「3じ 15ふん」なら hour 3・steps 3（長い針が3、5が3つで15ふん）。 */
export class StairsQuestion {
  /**
   * @param {number} hour 「〜時」（1〜12）。
   * @param {number} steps のぼる段の数（1〜11）。長い針が指す数字と同じ。
   */
  constructor(hour, steps) {
    this.hour = hour;
    this.steps = steps;
    Object.freeze(this);
  }

  /** 分（5〜55）。 */
  get minute() { return this.steps * 5; }

  /** 「3じ 15ふん」。 */
  get label() { return dialLabel(mod(this.hour, 12) * 60 + this.minute); }
}

/**
 * 第3章あそび①「5とびの階段をのぼる」。
 *
 * 「3じ 15ふん に してね」と聞き、長い針を「〜じ」から前に回す。
 * 長い針が数字を1つ進むたびに、階段を1段のぼり、段に「5」「10」「15」…が出る
 * （長い針の数字×5 が分、の下地）。針は前にだけ進み、55分より先には行かない。
 * 離すと5分で止まり、目当ての段なら ほめて次の問題へ。ちがう段なら「〜ふん だね」と言う。
 *
 * 難易度（3段階、DifficultyTracker）：
 * - 1（やさしい）：4段まで（5〜20ふん）。のぼる前の段にも 5・10… をうすく書く。旗あり。
 * - 2（ふつう）：11段（5〜55ふん）。のぼった段にだけ数を書く。旗あり。
 * - 3（むずかしい）：ふつうと同じだが、旗を立てない（何段目かを自分で数える）。
 * ヒント：1回目＝一言、2回目＝目当ての数字を時計の上で一瞬光らせる。
 */
export class FiveStairsPlay extends HintPeek {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'five_stairs';
  /** 階段の段の数（5ふん〜55ふん）。 */
  static stairCount = 11;
  static praiseSeconds = 2.5; // #75：ほめる声＋時刻の文が入る間
  static switchSeconds = 0.8;
  /** ヒントの一言。 */
  static hintSentence = 'ながい はりが すうじを 1つ すすむと 5ふん。\n5、10、15と かぞえよう';

  /** 段 n（1〜11）に書く数（5・10…55）。 */
  static countOf(n) { return n * 5; }

  /** 5がいくつかの言いかた（9までは「3つ」、10からは「10こ」。「11つ」とは言わないため）。 */
  static countWord(n) { return n < 10 ? `${n}つ` : `${n}こ`; }

  /** m 分の言いかた（5ふん・10ぷん）。 */
  static minuteLabel(m) { return `${m}${m % 10 === 0 ? 'ぷん' : 'ふん'}`; }

  /**
   * questions を渡すとその問題で遊ぶ（テスト用）。なければ毎回つくる。
   * progress を省くと、その場かぎりの記録先を使う。
   */
  constructor({ questions = null, random = null, count = 3, progress = null, difficulty = null } = {}) {
    super();
    this._fixed = questions;
    this._random = random ?? new SeededRandom();
    /** 1回に出す問題の数。 */
    this.count = count;
    this._progress = progress ?? new ProgressStore();
    /** 段階の上げ下げ。 */
    this.difficulty = difficulty ?? new DifficultyTracker({ activity: FiveStairsPlay.activity, store: this._progress });
    this.clock = new ClockModel();
    this._index = 0;
    this._phase = MatchPhase.asking;
    this._timer = 0;
    /** 長い針が「〜じ」から進んだ分（0〜55）。 */
    this._walked = 0;
    /** 直前に離した段（まちがえたとき「〜ふん だね」と言う）。 */
    this._letGoAt = null;
    /** 正解した問題（終わりの画面にならべる）。 */
    this.cleared = [];
    /** #74：まちがえたとき長い針を1回光らせる。 */
    this.flash = new HandFlash();
    /** この回の段階（問題をつくったときの段階）。 */
    this._level = this.difficulty.level;
    this._questions = this._fixed ?? this._makeQuestions();
    this._start();
  }

  get level() { return this._level; }
  /** のぼる前の段にも数をうすく書くか（やさしい）。 */
  get showAllCounts() { return this._level <= Difficulty.easy; }
  /** 目当ての段に旗を立てるか（むずかしいでは立てない）。 */
  get showFlag() { return this._level < Difficulty.hard; }
  /** ヒント段階2で光らせる数字（目当ての段＝長い針の数字）。 */
  get glowNumber() { return this.peeking ? this.current.steps : null; }
  get canHint() { return this._phase === MatchPhase.asking; }

  get questions() { return this._questions; }
  get index() { return this._index; }
  get current() { return this._questions[this._index]; }
  get phase() { return this._phase; }
  get walked() { return this._walked; }
  /** いまのぼっている段（0〜11）。数字をこえるたびに1段。 */
  get step() { return Math.floor(this._walked / 5 + 1e-9); }
  get letGoAt() { return this._letGoAt; }
  get canDrag() { return this._phase === MatchPhase.asking; }

  /** 正解したときの演出の進み（0〜1）。 */
  get praiseProgress() {
    return this._phase === MatchPhase.praising ? clamp(this._timer / FiveStairsPlay.praiseSeconds, 0, 1) : 0;
  }

  /** 場面を隠す幕の濃さ（0〜1）。 */
  get curtain() {
    if (this._phase !== MatchPhase.switching) return 0;
    const t = this._timer / FiveStairsPlay.switchSeconds;
    return t < 0.5 ? t * 2 : (1 - t) * 2;
  }

  get message() {
    const q = this.current;
    switch (this._phase) {
      case MatchPhase.asking: {
        if (this.hintLevel >= 1) return FiveStairsPlay.hintSentence;
        const at = this._letGoAt;
        if (at != null && at !== q.steps) {
          const got = FiveStairsPlay.minuteLabel(FiveStairsPlay.countOf(at));
          return withLookAtHand(
            ClockHand.minute,
            at < q.steps ? `${got} だね。もう すこし のぼろう` : `${got} だね。のぼりすぎちゃった`,
          );
        }
        return `ながい はりで かいだんを のぼろう\n${q.label} に してね`;
      }
      case MatchPhase.praising:
        return withPraise(
          praiseFocusOf(PraiseFocus.long, this.flash.missed),
          `ついた！ 5が ${FiveStairsPlay.countWord(q.steps)}で ${FiveStairsPlay.minuteLabel(q.minute)}\n${q.label}`,
        );
      case MatchPhase.switching:
        return '';
      default:
        return '5とびの かいだん、ぜんぶ のぼれたね！';
    }
  }

  /**
   * ドラッグで回したい量（ラジアン）から、実際に回す量を返す。
   * 「〜じ」より前・55分より先には行かない。
   */
  limit(delta) {
    if (!this.canDrag) return 0;
    const want = delta / TURN * 60;
    const next = clamp(this._walked + want, 0, 55);
    const moved = next - this._walked;
    this._walked = next;
    return moved / 60 * TURN;
  }

  /** 長い針をつかんだときに呼ぶ（まちがいの一言を消す）。 */
  grab() {
    if (this._phase === MatchPhase.asking) this._letGoAt = null;
  }

  /** 長い針を離して5分に止まったあとに呼ぶ。 */
  letGo() {
    if (this._phase !== MatchPhase.asking) return AnswerResult.ignored;
    // 時計は5分で止まっているので、歩いた分をそろえる。
    this._walked = this.clock.minute;
    const at = this.step;
    if (at === 0) return AnswerResult.ignored;
    this._letGoAt = at;
    const q = this.current;
    const correct = at === q.steps;
    this._progress.recordAnswer({
      activity: FiveStairsPlay.activity, hour: q.hour, minute: q.minute, correct, usedHint: this.usedHint,
    });
    if (!correct) {
      this.flash.flash(ClockHand.minute);
      this.difficulty.onWrong();
      return AnswerResult.wrong;
    }
    this.difficulty.onCorrect({ usedHint: this.usedHint });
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
        if (this._timer >= FiveStairsPlay.praiseSeconds) {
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
        const half = FiveStairsPlay.switchSeconds / 2;
        if (before < half && this._timer >= half) {
          this._index++;
          this.flash.reset();
          this._start();
        }
        if (this._timer >= FiveStairsPlay.switchSeconds) {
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
    this._letGoAt = null;
    this.resetHint();
    this.clock.setTime(mod(this.current.hour, 12), 0);
  }

  /** 「〜時」と段の数をまぜてつくる。段は同じ数が続かないようにする。やさしいでは4段（20ふん）まで。 */
  _makeQuestions() {
    const hours = shuffle(Array.from({ length: 12 }, (_, i) => i + 1), this._random);
    const top = this._level <= Difficulty.easy ? 4 : FiveStairsPlay.stairCount;
    const steps = shuffle(Array.from({ length: top }, (_, i) => i + 1), this._random);
    return Array.from({ length: this.count }, (_, i) => new StairsQuestion(hours[i], steps[i]));
  }
}
