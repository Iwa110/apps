// 第2章あそび③：「〜じ」と「〜じはん」の しわけ（lib/asobi/half_sort_play.dart を移したもの）。
// 画面を知らない。時間は update(dt) で進める。

import { ClockModel, ClockHand, mod } from '../clock/clock_model.js';
import { ProgressStore } from '../progress/progress_store.js';
import { HandFlash, withLookAtHand, withPraise, praiseFocusOf, PraiseFocus } from './wrong_hand.js';
import { AnswerResult } from './wake_sleep_play.js';
import { SeededRandom, shuffle } from './random.js';
import { MatchPhase } from './match_phase.js';

export { MatchPhase, AnswerResult };

/**
 * 仕分ける時計の1枚。hour：「〜時」（1〜12）。
 * half：「〜じはん」か（長い針が6）。false なら「〜じ」（長い針が12）。
 */
export function halfSortCard(hour, { half }) {
  return Object.freeze({
    hour,
    half,
    get label() { return `${mod(hour, 12) === 0 ? 12 : mod(hour, 12)}じ${half ? 'はん' : ''}`; },
  });
}

/**
 * 第2章あそび③「〜じ」と「〜じはん」を仕分ける。
 *
 * まんなかの時計を見て、まるごとのピザのおさら（〜じ）か、はんぶんのピザのおさら
 * （〜じはん）を押す。正解すると、時計の長い針が回った半分（12から6まで）にピザの色を
 * 重ねて「はん＝はんぶん」を見せ、おさらにピザが1つたまる。1回に count 枚。
 */
export class HalfSortPlay {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'half_sort';
  static praiseSeconds = 2.5; // #75：ほめる声＋時刻の文が入る間
  static peekSeconds = 0.9;
  static hintSentence = 'ながい はりが 6なら はん、12なら ちょうど';

  /**
   * cards を渡すとその時計で遊ぶ（テスト用）。渡さないと random で毎回つくる。
   * progress を省くと、その場かぎりの記録先を使う。
   */
  constructor({ cards = null, random = null, count = 6, progress = null } = {}) {
    this._fixed = cards;
    this._random = random ?? new SeededRandom();
    /** 1回の枚数（半分ずつ）。 */
    this.count = count;
    this._store = progress ?? new ProgressStore();
    this._index = 0;
    this.clock = new ClockModel();
    this._phase = MatchPhase.asking;
    this._timer = 0;
    /** それぞれのおさらに仕分けた時計。 */
    this.wholePlate = [];
    this.halfPlate = [];
    /** この時計でまちがえたおさら（true＝はんのおさら）。null ならまだ。 */
    this._wrongPlate = null;
    this._hintLevel = 0;
    this._peekTimer = null;
    /** #74：まちがえたとき長い針を1回光らせる（ちょうどか はんかは長い針で決まる）。 */
    this.flash = new HandFlash();

    this._cards = this._fixed ?? this._makeCards();
    this._showClock();
  }

  get cards() { return this._cards; }
  get index() { return this._index; }
  get current() { return this._cards[this._index]; }
  get phase() { return this._phase; }
  get wrongPlate() { return this._wrongPlate; }
  get hintLevel() { return this._hintLevel; }
  get peeking() { return this._peekTimer != null; }
  get peekProgress() {
    return this.peeking ? clamp01(1 - this._peekTimer / HalfSortPlay.peekSeconds) : 0;
  }

  /** 正解したときの演出の進み（0〜1）。 */
  get praiseProgress() {
    return this._phase === MatchPhase.praising ? clamp01(this._timer / HalfSortPlay.praiseSeconds) : 0;
  }

  get canTap() { return this._phase === MatchPhase.asking && !this.peeking; }

  get message() {
    switch (this._phase) {
      case MatchPhase.asking:
        if (this._hintLevel >= 1) return HalfSortPlay.hintSentence;
        if (this._wrongPlate != null) {
          return withLookAtHand(ClockHand.minute, 'ながい はりは どこを さしているかな？\nもう いちど');
        }
        return 'どっちの おさらかな？\nながい はりを みてね';
      case MatchPhase.praising:
        return withPraise(
          praiseFocusOf(PraiseFocus.look, this.flash.missed),
          this.current.half ? `はんぶん まわって\n${this.current.label}` : `ひとまわりして\n${this.current.label}`,
        );
      case MatchPhase.switching:
        return '';
      default:
        return 'しわけ、ぜんぶ できたね！';
    }
  }

  showHint(level) {
    if (this._phase !== MatchPhase.asking) return;
    if (level >= 2) {
      this._hintLevel = 2;
      this._peekTimer ??= HalfSortPlay.peekSeconds;
    } else if (this._hintLevel < 1) {
      this._hintLevel = 1;
    }
  }

  /** おさらを押したときに呼ぶ。half が true なら「はん」のおさら。 */
  choose({ half }) {
    if (!this.canTap) return AnswerResult.ignored;
    if (this._wrongPlate === half) return AnswerResult.ignored;
    const c = this.current;
    const correct = half === c.half;
    this._store.recordAnswer({
      activity: HalfSortPlay.activity,
      hour: c.hour,
      minute: c.half ? 30 : 0,
      correct,
      usedHint: this._hintLevel > 0,
    });
    if (!correct) {
      this._wrongPlate = half;
      this.flash.flash(ClockHand.minute);
      return AnswerResult.wrong;
    }
    (half ? this.halfPlate : this.wholePlate).push(c);
    this._phase = MatchPhase.praising;
    this._timer = 0;
    return AnswerResult.correct;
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
      case MatchPhase.praising:
        this._timer += dt;
        if (this._timer < HalfSortPlay.praiseSeconds) return;
        if (this._index + 1 >= this._cards.length) {
          this._phase = MatchPhase.finished;
          return;
        }
        this._index++;
        this.flash.reset();
        this._reset();
        this._showClock();
        this._phase = MatchPhase.asking;
        return;
      default:
        return;
    }
  }

  restart() {
    if (this._phase !== MatchPhase.finished) return;
    this._cards = this._fixed ?? this._makeCards();
    this._index = 0;
    this.flash.reset();
    this._phase = MatchPhase.asking;
    this.wholePlate.length = 0;
    this.halfPlate.length = 0;
    this._reset();
    this._showClock();
  }

  _reset() {
    this._timer = 0;
    this._wrongPlate = null;
    this._hintLevel = 0;
    this._peekTimer = null;
  }

  /** 「〜じ」と「〜じはん」を半分ずつ。〜時はかさならないようにしてまぜる。 */
  _makeCards() {
    const hours = shuffle(Array.from({ length: 12 }, (_, i) => i + 1), this._random);
    const half = Math.trunc(this.count / 2);
    const list = Array.from({ length: this.count }, (_, i) => halfSortCard(hours[i], { half: i < half }));
    return shuffle(list, this._random);
  }

  _showClock() { this.clock.setTime(mod(this.current.hour, 12), this.current.half ? 30 : 0); }
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
