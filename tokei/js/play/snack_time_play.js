// 第3章あそび③「おやつの じかん」（lib/asobi/snack_time_play.dart を移したもの）。
// 画面を知らない。時間は update(dt) で進める。

import { ClockModel, ClockHand, mod } from '../clock/clock_model.js';
import { dialLabel } from '../clock/time_label.js';
import { Difficulty, DifficultyTracker } from '../progress/difficulty.js';
import { ProgressStore } from '../progress/progress_store.js';
import { HandFlash, withLookAtHand, withPraise, praiseFocusOf, PraiseFocus } from './wrong_hand.js';
import { AnswerResult } from './wake_sleep_play.js';
import { MatchPhase } from './match_phase.js';
import { SeededRandom, shuffle } from './random.js';
import { HintPeek } from './five_stairs_play.js';

export { MatchPhase, AnswerResult };

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** 1問。時計が指す おやつの時刻と、ならべる3つの答え（分）。 */
export class SnackQuestion {
  /**
   * @param {number} hour 「〜時」（1〜12）。
   * @param {number} minute 分（5〜55、5きざみ）。
   * @param {number[]} choices ならべる札（正解をふくむ3つ、まぜる前）。「〜じ」からの分で、60 をこえると次の時
   *   （75 なら 次の時の 15ふん）。
   */
  constructor(hour, minute, { choices }) {
    this.hour = hour;
    this.minute = minute;
    this.choices = Object.freeze([...choices]);
    Object.freeze(this);
  }

  /** 「3じ 15ふん」。 */
  get label() { return dialLabel(mod(this.hour, 12) * 60 + this.minute); }

  /** 札 c の文字（例 3:15）。 */
  digitalOf(c) {
    const h = mod(this.hour - 1 + Math.trunc(c / 60), 12) + 1;
    return `${h}:${String(c % 60).padStart(2, '0')}`;
  }
}

/**
 * 第3章あそび③「おやつの じかん」。
 *
 * おやつの皿のよこに時計（長い針が5分きざみ）。「この とけいは なんじ？」と聞き（ユーザーの希望。前は「おやつは なんじ なんぷん？」で分かりにくかった）、
 * デジタルの札3枚（例 3:15・3:03・3:20）から正しいものをタップする。
 * まちがいの札には、長い針の数字をそのまま分にした読み（3:03）と、5分となりの読みを入れる
 * （長い針の数字×5 を読む練習）。正解なら「いただきます！」で次の おやつへ。
 *
 * 難易度（3段階、DifficultyTracker）：
 * - 1（やさしい）：まちがいの札は「数字のまま」と、20ふん はなれた時刻（見分けやすい）。
 * - 2（ふつう）：「数字のまま」と「5分となり」。
 * - 3（むずかしい）：35〜55ふん（短い針が次の数字に近い）だけ。まちがいの札は
 *   「5分となり」と「次の時の同じ分」（4:45 と読むまちがい）。
 * ヒント：1回目＝一言、2回目＝正しい札を一瞬光らせる。
 */
export class SnackTimePlay extends HintPeek {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'snack_time';
  static praiseSeconds = 2.5; // #75：ほめる声＋時刻の文が入る間
  static switchSeconds = 0.8;
  /** ヒントの一言。 */
  /** 問いかけ。 */
  static question = 'この とけいは なんじ？';
  static hintSentence = 'ながい はりの すうじまで、\n5、10、15と かぞえよう';

  /**
   * 長い針の数字 n（1〜11）の問題の札（正解が先頭）。
   * ふつう：正解（n×5）・数字のまま（n）・5分となり。
   * やさしい：正解・数字のまま・20ふん はなれた時刻。
   * むずかしい：正解・5分となり・次の時の同じ分（n×5＋60）。
   */
  static choicesFor(n, { later, level = Difficulty.normal }) {
    const right = n * 5;
    const gap = level <= Difficulty.easy ? 20 : 5;
    // となり。はしでは反対がわへ。
    let other = later ? right + gap : right - gap;
    if (other < 5 || other > 55 || other === n) other = later ? right - gap : right + gap;
    if (level >= Difficulty.hard) return [right, other, right + 60];
    return [right, n, other];
  }

  /**
   * questions を渡すとその問題で遊ぶ（テスト用）。なければ毎回つくる。
   * shuffle が false なら、ならびは問題の choices のまま（テスト用）。
   */
  constructor({ questions = null, random = null, count = 3, shuffle: mix = true, progress = null, difficulty = null } = {}) {
    super();
    this._fixed = questions;
    this._random = random ?? new SeededRandom();
    /** 1回に出す問題の数。 */
    this.count = count;
    this.shuffle = mix;
    this._progress = progress ?? new ProgressStore();
    /** 段階の上げ下げ。 */
    this.difficulty = difficulty ?? new DifficultyTracker({ activity: SnackTimePlay.activity, store: this._progress });
    this.clock = new ClockModel();
    /** 左（縦長では上）からならべる分。問題ごとにまぜる。 */
    this.order = [];
    this._index = 0;
    this._phase = MatchPhase.asking;
    this._timer = 0;
    /** この問題でまちがえた札（うすくして、もう選べないようにする）。 */
    this.wrong = new Set();
    /** 直前に選んだ札の分。 */
    this._chosen = null;
    /** 正解した問題（終わりの画面にならべる）。 */
    this.cleared = [];
    /** #74：まちがえた針を1回光らせる。 */
    this.flash = new HandFlash();
    this._questions = this._fixed ?? this._makeQuestions();
    this._show();
  }

  get canHint() { return this._phase === MatchPhase.asking; }
  get questions() { return this._questions; }
  get index() { return this._index; }
  get current() { return this._questions[this._index]; }
  get phase() { return this._phase; }
  get chosen() { return this._chosen; }
  get canTap() { return this._phase === MatchPhase.asking; }

  /** 正解したときの演出の進み（0〜1）。 */
  get praiseProgress() {
    return this._phase === MatchPhase.praising ? clamp(this._timer / SnackTimePlay.praiseSeconds, 0, 1) : 0;
  }

  /** 場面を隠す幕の濃さ（0〜1）。 */
  get curtain() {
    if (this._phase !== MatchPhase.switching) return 0;
    const t = this._timer / SnackTimePlay.switchSeconds;
    return t < 0.5 ? t * 2 : (1 - t) * 2;
  }

  get message() {
    const q = this.current;
    switch (this._phase) {
      case MatchPhase.asking: {
        if (this.hintLevel >= 1) return SnackTimePlay.hintSentence;
        const c = this._chosen;
        if (c != null && this.wrong.has(c) && c >= 60) {
          const next = mod(q.hour, 12) + 1;
          return withLookAtHand(ClockHand.hour, `みじかい はりは まだ ${next}の てまえだよ。\nもう いちど`);
        }
        if (c != null && this.wrong.has(c)) {
          return withLookAtHand(ClockHand.minute, 'ながい はりの すうじを 5ずつ かぞえてみよう。\nもう いちど');
        }
        return SnackTimePlay.question;
      }
      case MatchPhase.praising:
        return withPraise(praiseFocusOf(PraiseFocus.look, this.flash.missed), `そう！ ${q.label}\nいただきます！`);
      case MatchPhase.switching:
        return '';
      default:
        return 'おやつの じかん、ぜんぶ よめたね！';
    }
  }

  /** i 番目の札を選んだときに呼ぶ。 */
  choose(i) {
    if (!this.canTap || i < 0 || i >= this.order.length) return AnswerResult.ignored;
    const m = this.order[i];
    if (this.wrong.has(m)) return AnswerResult.ignored;
    this._chosen = m;
    const q = this.current;
    const correct = m === q.minute;
    this._progress.recordAnswer({
      activity: SnackTimePlay.activity, hour: q.hour, minute: q.minute, correct, usedHint: this.usedHint,
    });
    if (!correct) {
      this.wrong.add(m);
      // #74：60分をこえる札は次の時（短い針の読みちがい）、ほかは長い針。
      this.flash.flash(m >= 60 ? ClockHand.hour : ClockHand.minute);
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
        if (this._timer >= SnackTimePlay.praiseSeconds) {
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
        const half = SnackTimePlay.switchSeconds / 2;
        if (before < half && this._timer >= half) {
          this._index++;
          this.flash.reset();
          this._show();
        }
        if (this._timer >= SnackTimePlay.switchSeconds) {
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
    this._questions = this._fixed ?? this._makeQuestions();
    this._index = 0;
    this.flash.reset();
    this._phase = MatchPhase.asking;
    this._timer = 0;
    this.cleared.length = 0;
    this._show();
  }

  _show() {
    const q = this.current;
    this.clock.setTime(mod(q.hour, 12), q.minute);
    this.wrong.clear();
    this._chosen = null;
    this.resetHint();
    this.order = [...q.choices];
    if (this.shuffle) shuffle(this.order, this._random);
  }

  _makeQuestions() {
    const level = this.difficulty.level;
    const hours = shuffle(Array.from({ length: 12 }, (_, i) => i + 1), this._random);
    // 6（30分＝はん）は第2章でやったので出さない。むずかしいは 35〜55ふん。
    const steps = [];
    for (let n = level >= Difficulty.hard ? 7 : 1; n <= 11; n++) if (n !== 6) steps.push(n);
    shuffle(steps, this._random);
    return Array.from({ length: this.count }, (_, i) => new SnackQuestion(hours[i], steps[i] * 5, {
      choices: SnackTimePlay.choicesFor(steps[i], { later: this._random.nextInt(2) === 1, level }),
    }));
  }
}
