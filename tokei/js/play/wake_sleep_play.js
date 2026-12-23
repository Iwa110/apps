// 第1章あそび①：キャラの1日に合わせて短い針を回す（lib/asobi/wake_sleep_play.dart を移したもの）。
// 画面を知らない。時間は update(dt) で進める。

import { ClockModel, ClockHand, dartRound, mod } from '../clock/clock_model.js';
import { Difficulty, DifficultyTracker } from '../progress/difficulty.js';
import { HandFlash, withLookAtHand, withPraise, PraiseFocus } from './wrong_hand.js';

export const Scene = Object.freeze({ morning: 'morning', day: 'day', night: 'night' });
export const PlayPhase = Object.freeze({
  asking: 'asking', celebrating: 'celebrating', resting: 'resting', switching: 'switching', finished: 'finished',
});
export const AnswerResult = Object.freeze({ correct: 'correct', wrong: 'wrong', ignored: 'ignored' });

function q(answerHour, startHour, easyStartHour, hardStartHour, scene, prompt, praise) {
  return Object.freeze({
    answerHour, startHour, easyStartHour, hardStartHour, scene, prompt, praise,
    startHourFor(level) {
      return level <= Difficulty.easy ? easyStartHour : level >= Difficulty.hard ? hardStartHour : startHour;
    },
  });
}

const wake = q(7, 3, 5, 11, Scene.morning,
  'きなこと こむぎは あさ 7じに おきるよ。\nみじかい はりを 7に あわせてね', 'できた！ 7じ。おはよう！');
const lunch = q(12, 8, 10, 5, Scene.day,
  'おひるの 12じに ごはんを たべるよ。\nみじかい はりを 12に あわせてね', 'できた！ 12じ。いただきます！');
const snack = q(3, 11, 1, 7, Scene.day,
  'おやつは 3じ だよ。\nみじかい はりを 3に あわせてね', 'できた！ 3じ。おやつの じかん！');
const sleep = q(8, 5, 6, 1, Scene.night,
  'よるは 8じに ねるよ。\nみじかい はりを 8に あわせてね', 'できた！ 8じ。おやすみ！');

export class WakeSleepPlay {
  static activity = 'wake_sleep';
  static defaultQuestions = Object.freeze([wake, sleep]);
  static hardQuestions = Object.freeze([wake, lunch, snack, sleep]);
  static questionsFor(level) {
    return level >= Difficulty.hard ? WakeSleepPlay.hardQuestions : WakeSleepPlay.defaultQuestions;
  }
  static hintSentence = 'みじかい はりは どの すうじの ちかくかな';
  static celebrateSeconds = 1.0;
  static restSeconds = 1.2;
  static switchSeconds = 0.8;
  static judgeDelay = 0.5;
  static peekSeconds = 0.9;
  static guideSeconds = 1.5;
  static guideHoldSeconds = 0.7;

  constructor(clock, { questions = null, progress, difficulty = null }) {
    this.clock = clock;
    this._store = progress;
    this.difficulty = difficulty ?? new DifficultyTracker({ activity: WakeSleepPlay.activity, store: progress });
    this.questions = questions ?? WakeSleepPlay.questionsFor(this.difficulty.level);
    this._index = 0;
    this._phase = PlayPhase.asking;
    this.misses = new Map();
    this._lastWrong = false;
    this.flash = new HandFlash();
    this._hintLevel = 0;
    this._peekTimer = null;
    this._peekSavedMinutes = 0;
    this._timer = 0;
    this._progress = 0;
    this._judgeTimer = null;
    this._guideTimer = null;
    this._guideFrom = 0;
    this._guideDistance = 0;
    this._startHour = 0;
    this._startQuestion();
  }

  get index() { return this._index; }
  get current() { return this.questions[this._index]; }
  get phase() { return this._phase; }
  get hintLevel() { return this._hintLevel; }
  get litHours() { return this._store.litHours; }
  get peeking() { return this._peekTimer != null; }
  get guiding() { return this._guideTimer != null; }
  get canDrag() { return this._phase === PlayPhase.asking && !this.peeking && !this.guiding; }

  /** やさしいときに光らせる数字。 */
  get glowHour() {
    if (this._phase !== PlayPhase.asking || this.difficulty.level > Difficulty.easy) return null;
    const h = this.current.answerHour % 12;
    return h === 0 ? 12 : h;
  }

  get palsAsleep() {
    const asking = this._phase === PlayPhase.asking;
    switch (this.current.scene) {
      case Scene.night: return !asking;
      case Scene.morning: return asking;
      default: return false;
    }
  }

  get message() {
    switch (this._phase) {
      case PlayPhase.asking:
        if (this._hintLevel >= 1) return WakeSleepPlay.hintSentence;
        return this._lastWrong
          ? withLookAtHand(ClockHand.hour, `もう いちど。みじかい はりを ${this.current.answerHour}に あわせてね`)
          : this.current.prompt;
      case PlayPhase.celebrating:
      case PlayPhase.resting:
        return withPraise(PraiseFocus.short, this.current.praise);
      case PlayPhase.switching:
        return '';
      default:
        return 'きょうの 1にち、ばっちり！';
    }
  }

  get curtain() {
    if (this._phase !== PlayPhase.switching) return 0;
    const t = this._timer / WakeSleepPlay.switchSeconds;
    return t < 0.5 ? t * 2 : (1 - t) * 2;
  }

  _startQuestion() {
    this.clock.setTime(this.current.startHourFor(this.difficulty.level), 0);
    this._startHour = this.clock.hour;
    this._progress = 0;
    this._hintLevel = 0;
    this._guideTimer = null;
  }

  _record(correct) {
    this._store.recordAnswer({
      activity: WakeSleepPlay.activity, hour: this.current.answerHour, minute: 0, correct, usedHint: this._hintLevel > 0,
    });
  }

  /** 逆回しは始めの位置まで。 */
  limitHourDelta(delta) {
    const minutes = delta / (2 * Math.PI) * ClockModel.minutesPerDial;
    const allowed = Math.max(minutes, -this._progress);
    this._progress += allowed;
    return allowed / ClockModel.minutesPerDial * (2 * Math.PI);
  }

  showHint(level) {
    if (this._phase !== PlayPhase.asking || this.guiding) return;
    if (level >= 2) {
      this._hintLevel = 2;
      this._startPeek();
    } else if (this._hintLevel < 1) {
      this._hintLevel = 1;
    }
  }

  _startGuide() {
    this._judgeTimer = null;
    this._guideFrom = this.clock.totalMinutes;
    const target = this.current.answerHour % 12 * 60;
    this._guideDistance = mod(target - this._guideFrom, ClockModel.minutesPerDial);
    this._guideTimer = 0;
  }

  _updateGuide(dt) {
    const t = this._guideTimer + dt;
    this._guideTimer = t;
    const r = Math.min(Math.max(t / WakeSleepPlay.guideSeconds, 0), 1);
    const eased = r * r * (3 - 2 * r);
    const want = this._guideFrom + this._guideDistance * eased;
    this.clock.advance(want - this.clock.totalMinutes);
    if (t >= WakeSleepPlay.guideSeconds + WakeSleepPlay.guideHoldSeconds) {
      this._guideTimer = null;
      this.clock.setTime(this._startHour, 0);
      this._progress = 0;
    }
  }

  _startPeek() {
    if (this.peeking || this.guiding) return;
    this._judgeTimer = null;
    this._peekSavedMinutes = this.clock.totalMinutes;
    this.clock.advance(this.current.answerHour % 12 * 60 - this.clock.totalMinutes);
    this._peekTimer = WakeSleepPlay.peekSeconds;
  }

  _endPeek() {
    this.clock.advance(this._peekSavedMinutes - this.clock.totalMinutes);
    this._peekTimer = null;
  }

  grab() { this._judgeTimer = null; }

  letGo() {
    if (this._phase !== PlayPhase.asking || this.peeking || this.guiding) return;
    this._progress = dartRound(this._progress / 60) * 60;
    this._judgeTimer = WakeSleepPlay.judgeDelay;
  }

  release() {
    this._judgeTimer = null;
    if (this._phase !== PlayPhase.asking || this.guiding) return AnswerResult.ignored;
    if (this.clock.hour === this.current.answerHour % 12 && this.clock.minute === 0) {
      this._phase = PlayPhase.celebrating;
      this._timer = 0;
      this._lastWrong = false;
      this._record(true);
      this.difficulty.onCorrect({ usedHint: this._hintLevel > 0 });
      return AnswerResult.correct;
    }
    if (this.clock.hour === this._startHour && this.clock.minute === 0) return AnswerResult.ignored;
    this.misses.set(this._index, (this.misses.get(this._index) ?? 0) + 1);
    this._lastWrong = true;
    this.flash.flash(ClockHand.hour);
    this._record(false);
    this.difficulty.onWrong();
    this._startGuide();
    return AnswerResult.wrong;
  }

  update(dt) {
    this.flash.update(dt);
    switch (this._phase) {
      case PlayPhase.asking: {
        if (this._guideTimer != null) { this._updateGuide(dt); return; }
        if (this._peekTimer != null) {
          this._peekTimer -= dt;
          if (this._peekTimer <= 0) this._endPeek();
          return;
        }
        if (this._judgeTimer == null) return;
        this._judgeTimer -= dt;
        if (this._judgeTimer <= 0) this.release();
        return;
      }
      case PlayPhase.finished:
        return;
      case PlayPhase.celebrating:
        this._timer += dt;
        if (this._timer >= WakeSleepPlay.celebrateSeconds) { this._phase = PlayPhase.resting; this._timer = 0; }
        return;
      case PlayPhase.resting:
        this._timer += dt;
        if (this._timer >= WakeSleepPlay.restSeconds) {
          if (this._index + 1 >= this.questions.length) {
            this._phase = PlayPhase.finished;
          } else {
            this._phase = PlayPhase.switching;
            this._timer = 0;
          }
        }
        return;
      case PlayPhase.switching: {
        const before = this._timer;
        this._timer += dt;
        const half = WakeSleepPlay.switchSeconds / 2;
        if (before < half && this._timer >= half) {
          this._index++;
          this.flash.reset();
          this._startQuestion();
        }
        if (this._timer >= WakeSleepPlay.switchSeconds) { this._phase = PlayPhase.asking; this._timer = 0; }
        return;
      }
    }
  }
}
