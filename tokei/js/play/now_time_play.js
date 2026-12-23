// C11「いまの じかん あわせ」（lib/asobi/now_time_play.dart を移したもの）。
// 画面を知らない。時間は update(dt) で進める。いまの時刻は appNow()（テストでは now を差しかえる）。

import { appNow } from '../clock/app_now.js';
import { dialLabel } from '../clock/time_label.js';
import { ProgressStore } from '../progress/progress_store.js';
import { HandFlash, withLookAtHand, withPraise, praiseFocusOf, PraiseFocus, wrongHandOf } from './wrong_hand.js';
import { HomeClock, homeClockOf, saveHomeClock } from '../screens/settings_screen.js';

export { HomeClock, homeClockOf, saveHomeClock };

export const NowTimePhase = Object.freeze({
  /** 子どもが家の時計を見て、針を回している。 */
  asking: 'asking',
  /** 正解。短くほめる。 */
  praising: 'praising',
  /** おわり。画面は元へ戻る。 */
  finished: 'finished',
});

export const NowTimeResult = Object.freeze({ correct: 'correct', wrong: 'wrong', ignored: 'ignored' });

/** 開いた章の刻み（分）。答え合わせは この刻みで行う。 */
export const NowTimeStep = Object.freeze({
  /** 第1章「〜時」。 */
  hour: 60,
  /** 第2章「〜時30分」。 */
  halfHour: 30,
  /** 第3章「5分きざみ」。 */
  fiveMinutes: 5,
  /**
   * 開いている章（ProgressStore.unlockedChapter）の刻み。第2章が開いたら30分、第3章から5分。
   * 答えは前後どちらの刻みでも正解なので、「〜時」に合わせる子も正解になる。
   */
  forChapter(unlocked) { return unlocked >= 3 ? 5 : unlocked >= 2 ? 30 : 60; },
});

const DIAL = 720;

/**
 * C11「いまの じかん あわせ」。
 *
 * 家の時計を見て、アプリの針を いまの時刻に合わせる。1回1問。
 * 開いた章の刻み（step）で、いまの前後どちらの刻みに合わせても正解にする。
 * 判定は答え合わせのときの端末の時刻（now）で行い、少し前（walkBackMinutes）の時刻の
 * 前後の刻みも正解にする（家の時計を見て歩いて戻るあいだに刻みをまたいでもよいように）。
 */
export class NowTimePlay {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'now_time';
  /** 家の時計を見てから答え合わせまでに、時刻が進んでもよい分。 */
  static walkBackMinutes = 2;

  static prompt = 'いえの とけいを みてね。いまは なんじ？\nみじかい はりを あわせよう';
  /** デジタルの とけいの家への一言（A#102）。 */
  static digitalNote = 'デジタルの とけいは「：」の まえが なんじ だよ';
  static retry = 'もう いちど。いえの とけいの みじかい はりを よく みてね';
  static praise = 'ぴったり！ いまの じかんが よめたね';
  static hintSentence = 'いえの とけいの みじかい はりは どの すうじの ちかくかな';
  /** 30分・5分の刻み（第2章から）は長い針を回すので、長い針の文にする。 */
  static promptLong = 'いえの とけいを みてね。いまは なんじ？\nながい はりを まわして あわせよう';
  static retryLong = 'もう いちど。いえの とけいの ながい はりも よく みてね';
  static hintLong = 'ながい はりは 12の ほう？ 6の ほう？';
  /** 5分きざみ（第3章から）のヒント。長い針の数字を5ずつ数える。 */
  static hintFive = 'ながい はりは どの すうじ？ 5ずつ かぞえてみよう';

  static judgeDelay = 0.5;
  static praiseSeconds = 2.0;
  static peekSeconds = 0.9;

  /** time（Date）の文字盤の上の位置（12時からの分、0〜719）。秒は切り捨てる。 */
  static dialOf(time) { return (time.getHours() % 12) * 60 + time.getMinutes(); }

  /** 文字盤の位置 dial の読み（例 3じ / 3じはん / 3じ 10ぷん。0時は12じ）。 */
  static dialLabel(dial) { return dialLabel(dial); }

  /**
   * @param {ClockModel} clock
   * now：() => Date（省略すると appNow）。step：刻みの分（NowTimeStep）。
   * homeClock：おうちの とけい（HomeClock）。progress：答えの記録先。
   */
  constructor(clock, { now = null, step = NowTimeStep.hour, progress = null, homeClock = HomeClock.analog } = {}) {
    this.clock = clock;
    this.now = now ?? appNow;
    this.step = step;
    this.homeClock = homeClock;
    this._progress = progress ?? new ProgressStore();
    this._phase = NowTimePhase.asking;
    /** まちがえた回数。減点はせず、あとで記録に使う。 */
    this.misses = 0;
    this._lastWrong = false;
    this._hintLevel = 0;
    this._timer = 0;
    this._judgeTimer = null;
    this._peekTimer = null;
    this._peekSavedMinutes = 0;
    /** #74：直前のまちがいで ちがった針と、その針を1回光らせる。 */
    this._missHand = null;
    this.flash = new HandFlash();
    // はじめの針は、いまから6時間はなれた「〜時」（答えとかさならない）。
    clock.setTime((this.now().getHours() + 6) % 12, 0);
    this._startDial = this._dialOfClock;
  }

  /** 「できた」の地図：正解したことのある数字（1〜12）。文字盤で光らせる。 */
  get litHours() { return this._progress.litHours; }

  get phase() { return this._phase; }
  get hintLevel() { return this._hintLevel; }
  get peeking() { return this._peekTimer != null; }
  get canDrag() { return this._phase === NowTimePhase.asking && !this.peeking; }
  /** 長い針を回す刻みか（第2章から）。 */
  get long() { return this.step !== NowTimeStep.hour; }

  get _dialOfClock() { return this.clock.hour * 60 + this.clock.minute; }

  /** dial の前後の刻み（ちょうど刻みの上なら その1つだけ）。 */
  _around(dial) {
    const s = this.step;
    const before = Math.trunc(dial / s) * s;
    if (before === dial) return [dial];
    return [before, (before + s) % DIAL];
  }

  /** 正解になる位置（12時からの分、0〜719）。いまと、少し前の時刻の前後の刻み。 */
  get answers() {
    const t = this.now();
    const back = new Date(t.getTime() - NowTimePlay.walkBackMinutes * 60000);
    return new Set([...this._around(NowTimePlay.dialOf(t)), ...this._around(NowTimePlay.dialOf(back))]);
  }

  /** ヒント段階2で一瞬見せる位置。いまに近いほうの刻み（同じならまえの刻み）。 */
  get peekDial() {
    const s = this.step;
    const dial = NowTimePlay.dialOf(this.now());
    const before = Math.trunc(dial / s) * s;
    return (dial - before) * 2 > s ? (before + s) % DIAL : before;
  }

  /** いまが刻みのあいだなら「3じと 4じの あいだだね」。ちょうど刻みの上なら null。 */
  get betweenSentence() {
    const s = this.step;
    const dial = NowTimePlay.dialOf(this.now());
    const before = Math.trunc(dial / s) * s;
    if (before === dial) return null;
    return `${dialLabel(before)}と ${dialLabel((before + s) % DIAL)}の あいだだね`;
  }

  /** 夜（18時〜5時）なら true。窓の外に使う。 */
  get isNight() {
    const h = this.now().getHours();
    return h >= 18 || h < 6;
  }

  /** 案内の文。時計のない家では「いえの とけい」を「ちいさい とけい」（右上の見本）にする。 */
  get message() {
    const m = this._message;
    return this.homeClock === HomeClock.none ? m.replaceAll('いえの とけい', 'ちいさい とけい') : m;
  }

  get _message() {
    switch (this._phase) {
      case NowTimePhase.asking: {
        if (this._hintLevel >= 1) {
          return this.step === NowTimeStep.hour ? NowTimePlay.hintSentence
            : this.step === NowTimeStep.halfHour ? NowTimePlay.hintLong : NowTimePlay.hintFive;
        }
        if (!this._lastWrong) return this.long ? NowTimePlay.promptLong : NowTimePlay.prompt;
        // まちがえたあと、刻みのあいだなら どの刻みのあいだかを添える。
        const between = this.betweenSentence;
        const again = this.long ? NowTimePlay.retryLong : NowTimePlay.retry;
        return withLookAtHand(this._missHand, between == null ? again : `${between}\n${again}`);
      }
      default:
        // #75：「〜時」は短い針、30分・5分の刻みは両方の針で合わせる。
        return withPraise(
          praiseFocusOf(this.step === NowTimeStep.hour ? PraiseFocus.short : PraiseFocus.both, this.flash.missed),
          NowTimePlay.praise,
        );
    }
  }

  /** 正解を待っている最中だけ、デジタル時計でもよいと添える。 */
  get note() {
    return this._phase === NowTimePhase.asking && !this._lastWrong && this._hintLevel === 0
      && this.homeClock === HomeClock.digital
      ? NowTimePlay.digitalNote
      : '';
  }

  /** ヒントボタンが押されたときに呼ぶ（段階は HintCounter が決める）。 */
  showHint(level) {
    if (this._phase !== NowTimePhase.asking) return;
    if (level >= 2) {
      this._hintLevel = 2;
      this._startPeek();
    } else if (this._hintLevel < 1) {
      this._hintLevel = 1;
    }
  }

  _startPeek() {
    if (this.peeking) return;
    this._judgeTimer = null;
    this._peekSavedMinutes = this.clock.totalMinutes;
    this.clock.advance(this.peekDial - this.clock.totalMinutes);
    this._peekTimer = NowTimePlay.peekSeconds;
  }

  _endPeek() {
    this.clock.advance(this._peekSavedMinutes - this.clock.totalMinutes);
    this._peekTimer = null;
  }

  grab() { this._judgeTimer = null; }

  /** 針を離したとき（時計はもう刻みにスナップしている）。 */
  letGo() {
    if (this._phase !== NowTimePhase.asking || this.peeking) return;
    this._judgeTimer = NowTimePlay.judgeDelay;
  }

  /** 正解なら合わせた刻み、まちがいなら いまに近いほうの刻み（peekDial）を記録する。 */
  _record(dial, correct) {
    this._progress.recordAnswer({
      activity: NowTimePlay.activity,
      hour: Math.trunc(dial / 60),
      minute: dial % 60,
      correct,
      usedHint: this._hintLevel > 0,
    });
  }

  /** 答え合わせ。 */
  release() {
    this._judgeTimer = null;
    if (this._phase !== NowTimePhase.asking) return NowTimeResult.ignored;
    const dial = this._dialOfClock;
    if (dial % this.step === 0 && this.answers.has(dial)) {
      this._phase = NowTimePhase.praising;
      this._timer = 0;
      this._lastWrong = false;
      this._record(dial, true);
      return NowTimeResult.correct;
    }
    // 動かしていないときはまちがいにしない。
    if (dial === this._startDial) return NowTimeResult.ignored;
    this.misses++;
    this._lastWrong = true;
    // #74：いまの時刻（見せる時刻）とくらべて、ちがった針。
    const peek = this.peekDial;
    this._missHand = wrongHandOf({
      hour: Math.trunc(dial / 60), minute: dial % 60, answerHour: Math.trunc(peek / 60), answerMinute: peek % 60,
    });
    if (this._missHand != null) this.flash.flash(this._missHand);
    this._record(peek, false);
    return NowTimeResult.wrong;
  }

  update(dt) {
    this.flash.update(dt);
    switch (this._phase) {
      case NowTimePhase.asking: {
        if (this._peekTimer != null) {
          this._peekTimer -= dt;
          if (this._peekTimer <= 0) this._endPeek();
          return;
        }
        const left = this._judgeTimer;
        if (left == null) return;
        this._judgeTimer = left - dt;
        if (this._judgeTimer <= 0) this.release();
        return;
      }
      case NowTimePhase.praising:
        this._timer += dt;
        if (this._timer >= NowTimePlay.praiseSeconds) this._phase = NowTimePhase.finished;
        return;
      default:
    }
  }
}
