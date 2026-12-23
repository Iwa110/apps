// ミニゲーム「こえで とけい」（lib/asobi/voice_clock_play.dart を移したもの）。
// 「えで とけい」「デジタル まね」も中身はこれ（問いの出し方だけちがう）。
// 画面を知らない。時間は update(dt) で進める。

import { ClockModel } from '../clock/clock_model.js';
import { dialLabel } from '../clock/time_label.js';
import { Difficulty, DifficultyTracker } from '../progress/difficulty.js';
import { ProgressStore } from '../progress/progress_store.js';
import { HandFlash, withLookAtHand, withPraise, praiseFocusOf, PraiseFocus, wrongHandOf } from './wrong_hand.js';
import { AnswerResult } from './wake_sleep_play.js';
import { MatchPhase } from './match_phase.js';
import { HintPeek } from './five_stairs_play.js';
import { SeededRandom } from './random.js';

export { MatchPhase, AnswerResult };

/** 1問。声で言う時刻（12時からの分、0〜719）。 */
export class VoiceQuestion {
  constructor(dial) {
    /** 12時からの分（0〜719）。 */
    this.dial = dial;
  }

  get hour() { return Math.trunc(this.dial / 60); }
  get minute() { return this.dial % 60; }

  /** 「3じはん」「3じ 25ふん」。 */
  get label() { return dialLabel(this.dial); }
}

/**
 * ミニゲーム「こえで とけい」（C8 とけいひろば）。
 *
 * 声で時刻（例「3じはん に してね」）を聞いて、長い針を回して時計を合わせる。1回5問。
 * 時刻は字で出さない（聞いて合わせるあそび。「もう いちど きく」で何度でも聞ける）。
 * 開いている章の刻みで出題し、針もその刻みで止まる：第1章＝〜時（60分）、
 * 第2章＝〜時半も（30分）、第3章から＝5分きざみも（5分）。第4・5章も第3章と同じ。
 * 時計は毎問「12じ」から始まる（やさしいは答えの近く。12じちょうどは出さない）。
 *
 * 難易度（3段階、DifficultyTracker）：
 * - 1（やさしい）：時計を答えの「〜じ」から始め（〜じ ちょうどの問いは1時間まえから）、
 *   針を置く数字をうすく光らせておく。
 * - 2（ふつう）：12じから始める。光らせない。
 * - 3（むずかしい）：12じから。まちがえたあと問いを自分から言い直さない
 *   （「もう いちど きく」を押して聞く）。
 * 時刻を声で言わないあそび（speaksTime が false）では、むずかしいは言い直しの代わりに
 * 答えと反対がわの時から始める。
 * ヒント：1回目＝一言（読み方ごと）と もう一度 問い、2回目＝針を置く数字を一瞬光らせる。
 */
export class VoiceClockPlay extends HintPeek {
  /** あそびの名前（記録の鍵、ひろばの札の id）。 */
  static activity = 'voice_clock';
  static praiseSeconds = 2.5;
  static switchSeconds = 0.8;

  /** 字で出す問いの文（時刻は書かない）。 */
  static askText = 'こえを きいて\nとけいを あわせよう';
  /** まちがえたあとの一言（このあと もう一度 時刻を言う）。 */
  static retryLine = 'もう いちど きいてみよう';
  /** 時刻を声で言わないあそびの、まちがえたあとの一言。 */
  static retryLookLine = 'もう いちど みてみよう';

  static hintHour = 'みじかい はりを きいた すうじに あわせよう';
  static hintHalf = '「はん」は ながい はりが 6だよ';
  static hintFive = 'ながい はりは 5ずつ かぞえよう';

  /** ヒントの一言（読み方ごと）。 */
  static hintSentence(q) {
    return q.minute === 0 ? VoiceClockPlay.hintHour : q.minute === 30 ? VoiceClockPlay.hintHalf : VoiceClockPlay.hintFive;
  }

  /**
   * questions を渡すとその問題で遊ぶ（テスト用）。なければ毎回つくる。
   * chapter は出題の範囲（省略すると開いている章、最大3）。
   * name：記録と難易度の鍵。askSuffix：問いの時刻のあとの言い方。shownAsk：問いのあいだ画面に出す文。
   * thanks：ほめる文のあとの一言。onCleared：1問 合わせたとき。makeQuestions：問題をつくる関数。
   * speaksTime：問いで時刻を声に出すか。hintText：(q) => ヒント1回目の一言。
   */
  constructor({
    questions = null,
    random = null,
    count = 5,
    chapter = null,
    progress = null,
    difficulty = null,
    name = VoiceClockPlay.activity,
    askSuffix = 'に してね',
    shownAsk = VoiceClockPlay.askText,
    thanks = null,
    praiseTime = VoiceClockPlay.praiseSeconds,
    onCleared = null,
    makeQuestions = null,
    speaksTime = true,
    hintText = null,
  } = {}) {
    super();
    this._fixed = questions;
    this._random = random ?? new SeededRandom();
    /** 1回に出す問題の数。 */
    this.count = count;
    this.progress = progress ?? new ProgressStore();
    this.name = name;
    this.askSuffix = askSuffix;
    this.shownAsk = shownAsk;
    this.thanks = thanks;
    this.praiseTime = praiseTime;
    this.onCleared = onCleared;
    this.makeQuestions = makeQuestions;
    this.speaksTime = speaksTime;
    this.hintText = hintText;
    /** 段階の上げ下げ。 */
    this.difficulty = difficulty ?? new DifficultyTracker({ activity: name, store: this.progress });
    /** 出題の範囲（1〜3）。 */
    this.chapter = Math.min(3, Math.max(1, chapter ?? this.progress.unlockedChapter));
    this.clock = new ClockModel();
    this._index = 0;
    this._phase = MatchPhase.asking;
    this._timer = 0;
    /** 直前に合わせてまちがえた時刻（12時からの分）。 */
    this._wrongDial = null;
    /** 直前のまちがいで ちがった針。 */
    this._missHand = null;
    /** まちがえた針を1回光らせる。 */
    this.flash = new HandFlash();
    /** 合わせられた時刻（ごほうび画面にならべる）。 */
    this.cleared = [];
    this._voice = '';
    this._sayRound = 0;
    /** この回の段階（問題をつくったときの段階）。 */
    this._level = this.difficulty.level;
    this._questions = this._newQuestions();
    this._start();
  }

  get level() { return this._level; }
  get questions() { return this._questions; }
  get index() { return this._index; }
  get current() { return this._questions[this._index]; }
  get phase() { return this._phase; }
  get wrongDial() { return this._wrongDial; }
  get canDrag() { return this._phase === MatchPhase.asking; }
  get canHint() { return this._phase === MatchPhase.asking; }

  /** 長い針を離したときに止める分のきざみ（章の刻み）。 */
  get minuteStep() { return ClockModel.minuteStepFor(this.chapter); }

  /** 5分の目もりを出すか（第3章から）。 */
  get minuteMarks() { return this.chapter >= 3; }

  /** いまの問いのヒントの一言。 */
  get hintLine() { return this.hintText?.(this.current) ?? VoiceClockPlay.hintSentence(this.current); }

  /** 針を置く数字（1〜12）。〜じ ちょうどは短い針の数字、ほかは長い針の数字。 */
  get targetNumber() {
    const q = this.current;
    if (q.minute === 0) return q.hour === 0 ? 12 : q.hour;
    return Math.trunc(q.minute / 5);
  }

  /** 時計の上で光らせる数字。やさしいでは いつも、ヒント段階2では一瞬。 */
  get glowNumber() {
    return this._phase === MatchPhase.asking && (this.peeking || this._level <= Difficulty.easy)
      ? this.targetNumber
      : null;
  }

  /** 始まりの時刻（12時からの分）。 */
  get startDial() {
    const q = this.current;
    // 12じちょうどの問い（えで とけい の おひるごはん）は6じから始める（始まりと答えを分ける）。
    // 時刻を声で言わないあそび（デジタル まね）のむずかしいは、答えと反対がわの時から始める
    // （言い直さない、が使えないので、始まりを遠くして差をつける）。
    if (this._level >= Difficulty.hard && !this.speaksTime) return ((q.hour + 6) % 12) * 60;
    if (this._level > Difficulty.easy) return q.dial === 0 ? 360 : 0;
    return q.minute === 0 ? ((q.hour + 11) % 12) * 60 : q.hour * 60;
  }

  /** 声で言う問い（「3じはん に してね」）。 */
  get askLine() { return `${this.current.label} ${this.askSuffix}`; }

  /** 画面に出す文。問いのあいだは時刻を書かない。 */
  get message() {
    switch (this._phase) {
      case MatchPhase.asking: {
        const w = this._wrongDial;
        if (w != null) return this._wrongText(w);
        if (this.hintLevel >= 1) return this.hintLine;
        return this.shownAsk;
      }
      case MatchPhase.praising: {
        const praise = withPraise(praiseFocusOf(PraiseFocus.both, this.flash.missed), this.current.label);
        return this.thanks == null ? praise : `${praise}\n\n${this.thanks}`;
      }
      default:
        return '';
    }
  }

  /** まちがえたときの一言（合わせた時刻 dial と、見る針）。 */
  _wrongText(dial) {
    return withLookAtHand(
      this._missHand,
      `${dialLabel(dial)} だね。\n${this.speaksTime ? VoiceClockPlay.retryLine : VoiceClockPlay.retryLookLine}`,
    );
  }

  /**
   * 声で言う文。問いのときは時刻を言う。まちがいのあとは一言のあとに もう一度 問いを言う。
   * 針をつかんでも変わらない（sayRound が変わったときだけ流す）。
   */
  get voiceLine() { return this._phase === MatchPhase.asking ? this._voice : this.message; }

  /** 声を流すたびに1つ増える（問いを出した・まちがえた・ほめた）。 */
  get sayRound() { return this._sayRound; }

  /** ヒント1回目は一言のあとに もう一度 問いを言う。 */
  showHint(level) {
    const before = this.hintLevel;
    super.showHint(level);
    if (this.hintLevel >= 1 && before === 0) {
      this._wrongDial = null;
      this._voice = this.speaksTime ? `${this.hintLine}\n\n${this.askLine}` : this.hintLine;
      this._sayRound++;
    }
  }

  /** 長い針をつかんだときに呼ぶ（まちがいの一言を消す）。 */
  grab() {
    if (this._phase === MatchPhase.asking) this._wrongDial = null;
  }

  /** 長い針を離して刻みに止まったあとに呼ぶ。 */
  letGo() {
    if (this._phase !== MatchPhase.asking) return AnswerResult.ignored;
    const dial = this.clock.hour * 60 + this.clock.minute;
    if (dial === this.startDial) return AnswerResult.ignored; // 始まりのまま
    const q = this.current;
    const correct = dial === q.dial;
    this.progress.recordAnswer({
      activity: this.name,
      hour: q.hour === 0 ? 12 : q.hour,
      minute: q.minute,
      correct,
      usedHint: this.usedHint,
    });
    if (!correct) {
      this._wrongDial = dial;
      this._missHand = wrongHandOf({
        hour: Math.trunc(dial / 60), minute: dial % 60, answerHour: q.hour, answerMinute: q.minute,
      });
      if (this._missHand != null) this.flash.flash(this._missHand);
      this.difficulty.onWrong();
      // むずかしいは問いを言い直さない（もう いちど きく で聞く）。
      const said = this._wrongText(dial);
      this._voice = this._level >= Difficulty.hard || !this.speaksTime ? said : `${said}\n\n${this.askLine}`;
      this._sayRound++;
      return AnswerResult.wrong;
    }
    this.difficulty.onCorrect({ usedHint: this.usedHint });
    this._wrongDial = null;
    this.cleared.push(q);
    this.onCleared?.(q);
    this._phase = MatchPhase.praising;
    this._timer = 0;
    this._sayRound++;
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
        if (this._timer >= this.praiseTime) {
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
        const half = VoiceClockPlay.switchSeconds / 2;
        if (before < half && this._timer >= half) {
          this._index++;
          this.flash.reset();
          this._start();
        }
        if (this._timer >= VoiceClockPlay.switchSeconds) {
          this._phase = MatchPhase.asking;
          this._timer = 0;
        }
        return;
      }
    }
  }

  /** 場面を隠す幕の濃さ（0〜1）。 */
  get curtain() {
    if (this._phase !== MatchPhase.switching) return 0;
    const t = this._timer / VoiceClockPlay.switchSeconds;
    return t < 0.5 ? t * 2 : (1 - t) * 2;
  }

  /** ごほうび画面の「もう いちど」。問題をつくり直して1問目から。 */
  restart() {
    if (this._phase !== MatchPhase.finished) return;
    this._level = this.difficulty.level;
    this._questions = this._newQuestions();
    this._index = 0;
    this.flash.reset();
    this._phase = MatchPhase.asking;
    this._timer = 0;
    this.cleared.length = 0;
    this._start();
  }

  _newQuestions() {
    return this._fixed ?? this.makeQuestions?.() ?? this._makeQuestions();
  }

  _start() {
    this._wrongDial = null;
    this._missHand = null;
    this.resetHint();
    const s = this.startDial;
    this.clock.setTime(Math.trunc(s / 60), s % 60);
    // 時刻を言わないあそびは、1問目だけ画面の文を言う（2問目からは空で、声を流さない）。
    this._voice = this.speaksTime ? this.askLine : (this._index === 0 ? this.shownAsk : '');
    this._sayRound++;
  }

  /**
   * 開いた章の読み方からまぜてつくる（新しい章だけにかたよらない）。
   * 同じ時刻は1回に1度だけ、12じちょうど（始まりの時刻）は出さない。
   */
  _makeQuestions() {
    const used = new Set([0]);
    const list = [];
    while (list.length < this.count) {
      const kind = this._random.nextInt(this.chapter);
      const h = this._random.nextInt(12);
      const m = kind === 0 ? 0 : kind === 1 ? 30 : 5 * (1 + this._random.nextInt(11));
      const dial = h * 60 + m;
      if (used.has(dial)) continue;
      used.add(dial);
      list.push(new VoiceQuestion(dial));
    }
    return list;
  }
}
