// 第1章あそび②：デジタルと アナログの カードあわせ（lib/asobi/card_match_play.dart を移したもの）。
// 画面を知らない。時間は update(dt) で進める。

import { ClockModel, ClockHand, mod } from '../clock/clock_model.js';
import { Difficulty, DifficultyTracker } from '../progress/difficulty.js';
import { ProgressStore } from '../progress/progress_store.js';
import { HandFlash, withLookAtHand, withPraise, praiseFocusOf, PraiseFocus } from './wrong_hand.js';
import { AnswerResult } from './wake_sleep_play.js';
import { SeededRandom, shuffle } from './random.js';
import { MatchPhase } from './match_phase.js';

/**
 * あそび②の1問。デジタルのカードと同じ「〜時」のアナログ時計を選ぶ。
 * answerHour: デジタルのカードに出す「〜時」(1〜12)。
 * choices: ならべるアナログ時計の「〜時」(左から順)。answerHour を1つだけふくむ。
 */
export function cardMatchQuestion(answerHour, choices) {
  const c = Object.freeze([...choices]);
  return Object.freeze({
    answerHour,
    choices: c,
    get answerIndex() { return c.indexOf(answerHour); },
  });
}

// 場面の段階は あそび③と共通（match_phase.js）。
export { MatchPhase };

/** 時刻をデジタル表示の形にする(0時は12:00。第1章は「〜時」だけ)。 */
export function digitalLabel(hour) {
  const h = mod(hour, 12) === 0 ? 12 : mod(hour, 12);
  return `${h}:00`;
}

/**
 * a と b の「〜時」が4〜6歳にはまぎらわしいか。
 * - となりの数字(7と8など)：短い針の向きがほとんど同じ。
 * - 左右にうつした形(3と9、2と10、5と7など)：鏡文字のように取りちがえやすい。
 */
export function isConfusingPair(a, b) {
  const x = mod(a, 12);
  const y = mod(b, 12);
  const diff = Math.abs(x - y) % 12;
  if (diff === 1 || diff === 11) return true;
  return x !== y && (x + y) % 12 === 0;
}

const oneToTwelve = () => Array.from({ length: 12 }, (_, i) => i + 1);

/**
 * random で count 問をつくる。答えの「〜時」は問題ごとにちがう。
 * まちがいの時計は、答えとも、ほかのまちがいの時計とも、まぎらわしくない時刻にする
 * (第1章は「〜時」を読めるようになるのが目標なので、やさしめにする)。
 * 答えの位置(左・まんなか・右)もばらばらにする。
 */
export function randomQuestions(random, { count = 3, choices = 3 } = {}) {
  const hours = shuffle(oneToTwelve(), random);
  return hours.slice(0, count).map((answer) => cardMatchQuestion(answer, pickChoices(random, answer, choices)));
}

/** 文字盤の上で a 時と b 時がいくつはなれているか(0〜6)。 */
export function dialDistance(a, b) {
  const d = Math.abs(a - b) % 12;
  return d > 6 ? 12 - d : d;
}

/**
 * 段階 level で始めるときの問題(3問)。
 * - 1(やさしい)：選択肢2つ。まちがいの時計は答えから3つ以上はなれ、左右にうつした形でもない。
 * - 2(ふつう)：選択肢3つ。まぎらわしい組はならべない(randomQuestions)。
 * - 3(むずかしい)：選択肢3つ。答えと、となりの数字か左右にうつした数字の時計を1組まぜる。
 *   残りの1つは、どちらともまぎらわしくない時刻にする。
 */
export function cardMatchQuestionsFor(random, level, { count = 3 } = {}) {
  if (level === Difficulty.normal) return randomQuestions(random, { count });
  const hours = shuffle(oneToTwelve(), random);
  return hours.slice(0, count).map((answer) => cardMatchQuestion(
    answer,
    level <= Difficulty.easy ? pickFarChoice(random, answer) : pickWithConfusing(random, answer),
  ));
}

function pickFarChoice(random, answer) {
  const pool = oneToTwelve().filter((h) => dialDistance(h, answer) >= 3 && !isConfusingPair(h, answer));
  return shuffle([answer, pool[random.nextInt(pool.length)]], random);
}

function pickWithConfusing(random, answer) {
  const confusing = oneToTwelve().filter((h) => h !== answer && isConfusingPair(h, answer));
  const pair = confusing[random.nextInt(confusing.length)];
  const rest = oneToTwelve().filter((h) =>
    h !== answer && h !== pair && !isConfusingPair(h, answer) && !isConfusingPair(h, pair));
  return shuffle([answer, pair, rest[random.nextInt(rest.length)]], random);
}

function pickChoices(random, answer, count) {
  const picked = [answer];
  const pool = shuffle(oneToTwelve(), random);
  for (const h of pool) {
    if (picked.length === count) break;
    if (picked.every((p) => p !== h && !isConfusingPair(p, h))) picked.push(h);
  }
  if (picked.length !== count) throw new Error(`選択肢が ${count} つ そろわない: ${picked}`);
  return shuffle(picked, random);
}

/**
 * 第1章あそび②「デジタルと アナログの カードあわせ」。
 *
 * 上のデジタルのカードと同じ時刻を指すアナログ時計を、ならんだ3つ(段階1は2つ)から選ぶ。
 * 時計は見せるだけで針は動かさない。
 *
 * 難易度(3段階、DifficultyTracker)は cardMatchQuestionsFor を見る。
 * 問題の組は始めたとき(と「もう いちど」)の段階で決め、途中で段階が変わってもかえない。
 */
export class CardMatchPlay {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'card_match';
  static praiseSeconds = 2.5;
  static switchSeconds = 0.8;
  /** 段階1のヒントの一言。 */
  static hintSentence = 'みじかい はりが さしている すうじを みてね';
  /** 段階2で正解のカードを光らせる時間(秒)。 */
  static peekSeconds = 0.9;

  /**
   * questions を渡すとその問題で遊ぶ(テスト用)。渡さないと random で毎回つくる。
   * progress を省くと、その場かぎりの記録先を使う。
   */
  constructor({ questions = null, random = null, progress = null, difficulty = null } = {}) {
    this._fixed = questions;
    this._random = random ?? new SeededRandom();
    /** 答えの記録先。 */
    this._store = progress ?? new ProgressStore();
    /** 段階の上げ下げ。 */
    this.difficulty = difficulty ?? new DifficultyTracker({ activity: CardMatchPlay.activity, store: this._store });

    /**
     * ならべるアナログ時計。画面の時計はこれを指し続け、問題ごとに時刻だけかえる。
     * 「もう いちど」で選択肢の数がかわったときだけ、つくり直す(画面はそれを見て並べ直す)。
     */
    this.clocks = [];
    this._questions = [];
    this._index = 0;
    this._phase = MatchPhase.asking;
    /** まちがえた回数(問題ごと)。減点はせず、あとで記録に使う。 */
    this.misses = new Map();
    /** 直前にまちがえて選んだカード(うすく見せる)。 */
    this._wrongIndex = null;
    /** #74：まちがえた時計の針を1回光らせる（カードは「〜時」なので短い針）。 */
    this.flash = new HandFlash();
    /** 正解した「〜時」(終わりの画面にならべる)。 */
    this.cleared = [];
    this._timer = 0;
    /** ヒントの段階。0=まだ、1=一言を出している、2=一言に加えて正解のカードを光らせた。 */
    this._hintLevel = 0;
    /** 光らせているあいだの残り時間。null なら光らせていない。 */
    this._peekTimer = null;

    this._makeQuestions();
    this._showChoices();
  }

  get questions() { return this._questions; }
  get index() { return this._index; }
  get current() { return this._questions[this._index]; }
  get digital() { return digitalLabel(this.current.answerHour); }
  get phase() { return this._phase; }
  get wrongIndex() { return this._wrongIndex; }
  get hintLevel() { return this._hintLevel; }

  /** 正解して光らせているカード。 */
  get matchedIndex() {
    return this._phase === MatchPhase.praising ? this.current.answerIndex : null;
  }

  /** 正解の演出の進み(0〜1)。ほめているあいだだけ進む。画面はこれで光や星を描く。 */
  get praiseProgress() {
    return this._phase === MatchPhase.praising ? clamp01(this._timer / CardMatchPlay.praiseSeconds) : 0;
  }

  /** 正解のカードを光らせているか。光っているあいだはタップを受けない。 */
  get peeking() { return this._peekTimer != null; }

  /** 段階2で光らせているカード。光らせていなければ null。 */
  get peekIndex() { return this.peeking ? this.current.answerIndex : null; }

  /** 光の進み(0〜1)。光らせているあいだだけ進む。 */
  get peekProgress() {
    return this.peeking ? clamp01(1 - this._peekTimer / CardMatchPlay.peekSeconds) : 0;
  }

  get canTap() { return this._phase === MatchPhase.asking && !this.peeking; }

  get message() {
    switch (this._phase) {
      case MatchPhase.asking:
        if (this._hintLevel >= 1) return CardMatchPlay.hintSentence;
        return this._wrongIndex != null
          ? withLookAtHand(ClockHand.hour, 'もう いちど。\nカードと おなじ とけいを さがしてね')
          : 'カードと おなじ じかんの とけいは どれかな？';
      case MatchPhase.praising: {
        const h = this.current.answerHour % 12 === 0 ? 12 : this.current.answerHour;
        return withPraise(praiseFocusOf(PraiseFocus.look, this.flash.missed), `できた！ ${h}じ！`);
      }
      case MatchPhase.switching:
        return '';
      default:
        return 'カードあわせ、ぜんぶ できたね！';
    }
  }

  /** 場面を隠す幕の濃さ(0〜1)。切りかえの前半で濃く、後半で薄くなる。 */
  get curtain() {
    if (this._phase !== MatchPhase.switching) return 0;
    const t = this._timer / CardMatchPlay.switchSeconds;
    return t < 0.5 ? t * 2 : (1 - t) * 2;
  }

  /** カードの時刻（問題の答え）で記録する。 */
  _record(correct) {
    this._store.recordAnswer({
      activity: CardMatchPlay.activity,
      hour: this.current.answerHour,
      minute: 0,
      correct,
      usedHint: this._hintLevel > 0,
    });
  }

  /** 問題をつくり、選択肢の数に合わせて時計をそろえる。 */
  _makeQuestions() {
    this._questions = this._fixed ?? cardMatchQuestionsFor(this._random, this.difficulty.level);
    const count = this._questions[0].choices.length;
    if (this.clocks.length !== count) {
      this.clocks = Array.from({ length: count }, () => new ClockModel());
    }
    this._checkQuestions();
  }

  /**
   * ヒントボタンが押されたときに呼ぶ(段階は HintCounter が決める)。
   * 問題を解いている最中だけ効く。段階1で一言を問題文と入れかえる。
   * 段階2は一言に加えて、正解のカードを peekSeconds 秒だけ光らせる。
   */
  showHint(level) {
    if (this._phase !== MatchPhase.asking) return;
    if (level >= 2) {
      this._hintLevel = 2;
      this._peekTimer ??= CardMatchPlay.peekSeconds;
    } else if (this._hintLevel < 1) {
      this._hintLevel = 1;
    }
  }

  _resetHint() {
    this._hintLevel = 0;
    this._peekTimer = null;
  }

  /** choice 番目(左から0)の時計をタップしたときに呼ぶ。 */
  tap(choice) {
    if (!this.canTap || choice < 0 || choice >= this.clocks.length) return AnswerResult.ignored;
    if (choice === this.current.answerIndex) {
      this.cleared.push(this.current.answerHour);
      this._phase = MatchPhase.praising;
      this._wrongIndex = null;
      this._timer = 0;
      this._record(true);
      this.difficulty.onCorrect({ usedHint: this._hintLevel > 0 });
      return AnswerResult.correct;
    }
    // 同じまちがいのカードを続けてタップしても数えない。
    if (choice === this._wrongIndex) return AnswerResult.ignored;
    this.misses.set(this._index, (this.misses.get(this._index) ?? 0) + 1);
    this._wrongIndex = choice;
    this.flash.flash(ClockHand.hour);
    this._record(false);
    this.difficulty.onWrong();
    return AnswerResult.wrong;
  }

  update(dt) {
    this.flash.update(dt);
    switch (this._phase) {
      case MatchPhase.asking: {
        const left = this._peekTimer;
        if (left == null) return;
        this._peekTimer = left - dt;
        if (this._peekTimer <= 0) this._peekTimer = null;
        return;
      }
      case MatchPhase.finished:
        return;
      case MatchPhase.praising:
        this._timer += dt;
        if (this._timer >= CardMatchPlay.praiseSeconds) {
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
        const half = CardMatchPlay.switchSeconds / 2;
        // 幕がいちばん濃いところで、次の問題のカードと時計にかえる。
        if (before < half && this._timer >= half) {
          this._index++;
          this.flash.reset();
          this._resetHint();
          this._showChoices();
        }
        if (this._timer >= CardMatchPlay.switchSeconds) {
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
    this._makeQuestions();
    this._index = 0;
    this.flash.reset();
    this._phase = MatchPhase.asking;
    this._timer = 0;
    this._wrongIndex = null;
    this._resetHint();
    this.misses.clear();
    this.cleared.length = 0;
    this._showChoices();
  }

  _checkQuestions() {
    const ok = this._questions.length > 0 && this._questions.every((q) =>
      q.choices.length === this.clocks.length && q.choices.filter((h) => h === q.answerHour).length === 1);
    if (!ok) throw new Error('カードあわせの問題の形がちがう');
  }

  _showChoices() {
    for (let i = 0; i < this.clocks.length; i++) this.clocks[i].setTime(this.current.choices[i], 0);
  }
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
