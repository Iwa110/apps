// 第1章あそび③「〜じ ちょうどを さがそう」（lib/asobi/find_exact_play.dart を移したもの）。
// 画面を知らない。時間は update(dt) で進める。

import { ClockModel, ClockHand } from '../clock/clock_model.js';
import { Difficulty, DifficultyTracker } from '../progress/difficulty.js';
import { HandFlash, withLookAtHand, withPraise, PraiseFocus, praiseFocusOf } from './wrong_hand.js';
import { AnswerResult } from './wake_sleep_play.js';
import { MatchPhase } from './match_phase.js';
import { SeededRandom, shuffle } from './random.js';

export { MatchPhase, SeededRandom };

/** 文字盤の上で、数字 a と b がいくつはなれているか（0〜6）。card_match_play.dart の dialDistance。 */
function dialDistance(a, b) {
  const d = Math.abs(a - b) % 12;
  return d > 6 ? 12 - d : d;
}

const oneToTwelve = () => Array.from({ length: 12 }, (_, i) => i + 1);

// ---- 問題 ----

/** あそび③の1問にならべる時計の時刻。 */
export class FindExactClock {
  /**
   * @param {number} hour 0(=12時)から11、または1から12。
   * @param {number} minute 0なら「〜時ちょうど」。第1章では、ちがう時計はおもに30分(短い針が数字のあいだ)にする。
   *   段階3だけ、長い針が12のとなりにいる55分か5分の時計を1つまぜる。
   */
  constructor(hour, minute) {
    this.hour = hour;
    this.minute = minute;
    Object.freeze(this);
  }
  get isExact() { return this.minute === 0; }
}

/** あそび③の1問。ならんだ時計から「〜時ちょうど」をぜんぶ見つける。 */
export class FindExactQuestion {
  constructor(clocks) {
    this.clocks = Object.freeze([...clocks]);
    Object.freeze(this);
  }
  get exactIndexes() {
    const s = new Set();
    this.clocks.forEach((c, i) => { if (c.isExact) s.add(i); });
    return s;
  }
}

/**
 * random で count 問をつくる。1問に時計を clocks 個、そのうち exact 個を「ちょうど」にする。
 *
 * 時計どうしの「〜時」はかさならないようにする(短い針の向きで見分けられるように)。
 * ちょうどでない時計は30分にして、長い針が下(6)、短い針が数字のあいだを指すようにする。
 */
export function randomFindExactQuestions(random, { count = 3, clocks = 4, exact = 2 } = {}) {
  const out = [];
  for (let q = 0; q < count; q++) {
    const hours = shuffle(oneToTwelve(), random).slice(0, clocks);
    const list = hours.map((h, i) => new FindExactClock(h, i < exact ? 0 : 30));
    out.push(new FindExactQuestion(shuffle(list, random)));
  }
  return out;
}

/**
 * 段階 level で始めるときの問題(3問、時計は4つ)。
 *
 * - 1(やさしい): ちょうどは1つ。ちがう時計(30分)の短い針は、ちょうどの時計の短い針から
 *   はっきりはなす(〜時30分の短い針が、ちょうどの「〜時」から2つ以上はなれる)。
 * - 2(ふつう): ちょうど2つ、ちがう時計は30分(randomFindExactQuestions)。
 * - 3(むずかしい): ちょうど2つ。ちがう時計の1つを、長い針が12のとなりにいる
 *   「〜時55分」か「〜時5分」にする(分は読ませない。長い針が12ぴったりかを見くらべる)。
 *   その時計の短い針が指すあたりの「〜時」は、ちょうどの時計とかさならないようにする。
 */
export function findExactQuestionsFor(random, level, { count = 3 } = {}) {
  if (level === Difficulty.normal) return randomFindExactQuestions(random, { count });
  const out = [];
  for (let q = 0; q < count; q++) {
    out.push(new FindExactQuestion(level <= Difficulty.easy ? easyClocks(random) : hardClocks(random)));
  }
  return out;
}

function easyClocks(random) {
  const exact = random.nextInt(12) + 1;
  // h時30分の短い針は h と h+1 のあいだ。どちらもちょうどの数字から2つ以上はなす。
  const pool = shuffle(
    oneToTwelve().filter((h) => dialDistance(h, exact) >= 2 && dialDistance(h + 1, exact) >= 2),
    random,
  );
  return shuffle([
    new FindExactClock(exact, 0),
    ...pool.slice(0, 3).map((h) => new FindExactClock(h, 30)),
  ], random);
}

function hardClocks(random) {
  const hours = shuffle(oneToTwelve(), random);
  const exact = hours.slice(0, 2);
  const late = random.nextInt(2) === 1; // Dart の nextBool の代わり
  // 55分なら短い針は h+1 のすぐ手前、5分なら h のすぐあと。
  const rest = hours.slice(2);
  const near = rest.find((h) => {
    const shown = late ? h % 12 + 1 : h;
    return exact.every((e) => dialDistance(e, shown) >= 1);
  });
  const half = rest.find((h) => h !== near);
  return shuffle([
    ...exact.map((e) => new FindExactClock(e, 0)),
    new FindExactClock(near, late ? 55 : 5),
    new FindExactClock(half, 30),
  ], random);
}

const hourLabel = (hour) => (hour % 12 === 0 ? 12 : hour % 12);

/**
 * 第1章あそび③「〜じ ちょうどを さがそう」。
 *
 * ならんだ時計から、長い針が12を指している「〜時ちょうど」の時計をぜんぶタップする。
 * 見つけた時計は光ったまま残り、ぜんぶ見つけたら次の問題へ。時計は見せるだけで針は動かさない。
 *
 * 難易度(3段階、DifficultyTracker)は findExactQuestionsFor を見る。どの段階も時計は4つ。
 * 問題の組は始めたとき(と「もう いちど」)の段階で決め、途中で段階が変わってもかえない。
 * まちがいはタップするごとに、正解は1問ぜんぶ見つけたときに1回、段階へ伝える。
 */
export class FindExactPlay {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'find_exact';
  static praiseSeconds = 2.5; // #75：ほめる声＋時刻の文が入る間
  static switchSeconds = 0.8;
  /** 1つ見つけたときに「〜じ ちょうど！」を見せる時間。 */
  static foundSeconds = 1.0;
  /** 段階1のヒントの一言。 */
  static hintSentence = 'ながい はりが 12に いる とけいを さがそう';
  /** 段階2で正解の時計を光らせる時間(秒)。 */
  static peekSeconds = 0.9;

  /**
   * questions を渡すとその問題で遊ぶ(テスト用)。渡さないと random で毎回つくる。
   * random は nextInt(max) を持つもの（random.js の SeededRandom など）。
   */
  constructor({ questions = null, random = null, progress, difficulty = null }) {
    this._fixed = questions;
    this._random = random ?? new SeededRandom();
    this._progress = progress;
    this.difficulty = difficulty ?? new DifficultyTracker({ activity: FindExactPlay.activity, store: progress });
    this._questions = this._fixed ?? findExactQuestionsFor(this._random, this.difficulty.level);
    const count = this._questions[0].clocks.length;
    /** ならべるアナログ時計。問題ごとに時刻だけかえる。 */
    this.clocks = Array.from({ length: count }, () => new ClockModel());
    this._index = 0;
    this._phase = MatchPhase.asking;
    /** この問題で見つけた時計。 */
    this.found = new Set();
    /** まちがえた回数(問題ごと)。減点はせず、あとで記録に使う。 */
    this.misses = new Map();
    this._wrongIndex = null;
    /** #74：まちがえた時計の針を1回光らせる（ちょうどでない時計なので長い針）。 */
    this.flash = new HandFlash();
    this._lastFound = null;
    this._foundTimer = 0;
    /** 見つけた「〜時」(終わりの画面にならべる)。 */
    this.cleared = [];
    this._timer = 0;
    this._hintLevel = 0;
    this._peekTimer = null;
    this._checkQuestions();
    this._showClocks();
  }

  get questions() { return this._questions; }
  get index() { return this._index; }
  get current() { return this._questions[this._index]; }
  get phase() { return this._phase; }

  /** 直前にまちがえてタップした時計(うすく見せる)。 */
  get wrongIndex() { return this._wrongIndex; }

  /** 見つけた時計の光の進み(0〜1)。見つけた直後だけ進む。 */
  get foundProgress() {
    return this._lastFound == null ? 0 : Math.min(Math.max(this._foundTimer / FindExactPlay.foundSeconds, 0), 1);
  }
  get lastFound() { return this._lastFound; }

  /** ぜんぶ見つけたときの演出の進み(0〜1)。 */
  get praiseProgress() {
    return this._phase === MatchPhase.praising
      ? Math.min(Math.max(this._timer / FindExactPlay.praiseSeconds, 0), 1)
      : 0;
  }

  /** ヒントの段階。0=まだ出していない、1=一言を出している、2=一言に加えて正解の時計を光らせた。 */
  get hintLevel() { return this._hintLevel; }

  /** 正解の時計を光らせているか。光っているあいだはタップを受けない。 */
  get peeking() { return this._peekTimer != null; }

  /** 段階2で光らせている時計(正解のうち、まだ見つけていないもの)。 */
  get peekIndexes() {
    if (!this.peeking) return new Set();
    return new Set([...this.current.exactIndexes].filter((i) => !this.found.has(i)));
  }

  /** 光の進み(0〜1)。光らせているあいだだけ進む。 */
  get peekProgress() {
    return this.peeking ? Math.min(Math.max(1 - this._peekTimer / FindExactPlay.peekSeconds, 0), 1) : 0;
  }

  get canTap() { return this._phase === MatchPhase.asking && !this.peeking; }

  get remaining() { return this.current.exactIndexes.size - this.found.size; }

  /** タップした時計の時刻で記録する（まちがいは「ちょうど」と見まちがえた〜時30分）。 */
  _record(tapped, correct) {
    this._progress.recordAnswer({
      activity: FindExactPlay.activity,
      hour: tapped.hour,
      minute: tapped.minute,
      correct,
      usedHint: this._hintLevel > 0,
    });
  }

  /**
   * ヒントボタンが押されたときに呼ぶ(段階は HintCounter が決める)。
   * 問題を解いている最中だけ効く。段階1で一言を問題文と入れかえる。
   * 段階2は一言に加えて、まだ見つけていない正解の時計を peekSeconds 秒だけ光らせる。
   */
  showHint(level) {
    if (this._phase !== MatchPhase.asking) return;
    if (level >= 2) {
      this._hintLevel = 2;
      this._peekTimer ??= FindExactPlay.peekSeconds;
    } else if (this._hintLevel < 1) {
      this._hintLevel = 1;
    }
  }

  get message() {
    switch (this._phase) {
      case MatchPhase.asking: {
        const last = this._lastFound;
        if (last != null && this._foundTimer < FindExactPlay.foundSeconds) {
          return `${hourLabel(this.current.clocks[last].hour)}じ ちょうど！ あと ${this.remaining} つ`;
        }
        if (this._hintLevel >= 1) return FindExactPlay.hintSentence;
        if (this._wrongIndex != null) {
          return withLookAtHand(ClockHand.minute, 'ながい はりは 12を さしているかな？\nもう いちど さがしてね');
        }
        return 'ちょうどの とけいを ぜんぶ さがそう\n（ながい はりが 12）';
      }
      case MatchPhase.praising:
        return withPraise(praiseFocusOf(PraiseFocus.look, this.flash.missed), 'ぜんぶ みつけた！');
      case MatchPhase.switching:
        return '';
      default:
        return 'ちょうど さがし、ぜんぶ できたね！';
    }
  }

  /** 場面を隠す幕の濃さ(0〜1)。切りかえの前半で濃く、後半で薄くなる。 */
  get curtain() {
    if (this._phase !== MatchPhase.switching) return 0;
    const t = this._timer / FindExactPlay.switchSeconds;
    return t < 0.5 ? t * 2 : (1 - t) * 2;
  }

  /** choice 番目の時計をタップしたときに呼ぶ。 */
  tap(choice) {
    if (!this.canTap || choice < 0 || choice >= this.clocks.length) return AnswerResult.ignored;
    if (this.found.has(choice)) return AnswerResult.ignored;
    const c = this.current.clocks[choice];
    if (c.isExact) {
      this.found.add(choice);
      this.cleared.push(hourLabel(c.hour));
      this._wrongIndex = null;
      this._lastFound = choice;
      this._foundTimer = 0;
      this._record(c, true);
      if (this.remaining === 0) {
        // 1問(ちょうどをぜんぶ)見つけたら1回の正解として伝える。
        this.difficulty.onCorrect({ usedHint: this._hintLevel > 0 });
        this._phase = MatchPhase.praising;
        this._timer = 0;
      }
      return AnswerResult.correct;
    }
    // 同じまちがいの時計を続けてタップしても数えない。
    if (choice === this._wrongIndex) return AnswerResult.ignored;
    this.misses.set(this._index, (this.misses.get(this._index) ?? 0) + 1);
    this._wrongIndex = choice;
    this.flash.flash(ClockHand.minute);
    this._lastFound = null;
    this._record(c, false);
    this.difficulty.onWrong();
    return AnswerResult.wrong;
  }

  update(dt) {
    this.flash.update(dt);
    if (this._lastFound != null) this._foundTimer += dt;

    switch (this._phase) {
      case MatchPhase.asking: {
        if (this._peekTimer == null) return;
        this._peekTimer -= dt;
        if (this._peekTimer <= 0) this._peekTimer = null;
        return;
      }
      case MatchPhase.finished:
        return;
      case MatchPhase.praising:
        this._timer += dt;
        if (this._timer >= FindExactPlay.praiseSeconds) {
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
        const half = FindExactPlay.switchSeconds / 2;
        // 幕がいちばん濃いところで、次の問題の時計にかえる。
        if (before < half && this._timer >= half) {
          this._index++;
          this.flash.reset();
          this._resetQuestion();
          this._showClocks();
        }
        if (this._timer >= FindExactPlay.switchSeconds) {
          this._phase = MatchPhase.asking;
          this._timer = 0;
        }
        return;
      }
    }
  }

  /** 終わったあとに「もう いちど」。問題をつくり直して1問目から(渡された問題ならそのまま)。 */
  restart() {
    if (this._phase !== MatchPhase.finished) return;
    this._questions = this._fixed ?? findExactQuestionsFor(this._random, this.difficulty.level);
    this._checkQuestions();
    this._index = 0;
    this.flash.reset();
    this._phase = MatchPhase.asking;
    this._timer = 0;
    this.misses.clear();
    this.cleared.length = 0;
    this._resetQuestion();
    this._showClocks();
  }

  _resetQuestion() {
    this.found.clear();
    this._wrongIndex = null;
    this._lastFound = null;
    this._foundTimer = 0;
    this._hintLevel = 0;
    this._peekTimer = null;
  }

  _checkQuestions() {
    const ok = this._questions.length > 0 && this._questions.every(
      (q) => q.clocks.length === this.clocks.length && q.exactIndexes.size > 0,
    );
    if (!ok) throw new Error('FindExactPlay: 問題の形がちがう');
  }

  _showClocks() {
    for (let i = 0; i < this.clocks.length; i++) {
      const c = this.current.clocks[i];
      this.clocks[i].setTime(c.hour, c.minute);
    }
  }
}
