// 遊ぶ時間とおわりの演出の進み方（lib/ending/ending_play.dart を移したもの）。
// 時刻は Date、長さはミリ秒で持つ。

import { appNow } from '../clock/app_now.js';

const MIN = 60 * 1000;

function stopwatch() {
  const start = (globalThis.performance?.now?.() ?? Date.now());
  return () => (globalThis.performance?.now?.() ?? Date.now()) - start;
}

/**
 * 1回の遊ぶ時間。おしまいは「端末の時刻で決めた時刻」と「実際に遊んだ時間」の早いほう。
 * 裏に回っていた時間は、合わせて10分まで おしまいを先へずらす（A#60）。
 */
export class PlaySession {
  static defaultMinutes = 15;
  static maxPauseMs = 10 * MIN;

  /** @param {{startedAt?: Date, minutes?: number, next?: object|null, played?: () => number}} o */
  constructor({ startedAt = null, minutes = PlaySession.defaultMinutes, next = null, played = null } = {}) {
    this.next = next;
    this._played = played ?? stopwatch();
    this._endAt = new Date((startedAt ?? appNow()).getTime() + minutes * MIN);
    this._playEnd = this._played() + minutes * MIN;
    this._paused = 0;
    this._hiddenAt = null;
    this._hiddenAfterEnd = false;
  }

  get endAt() { return this._endAt; }
  set endAt(value) {
    this._endAt = value;
    this._playEnd = this._played() + (value.getTime() - appNow().getTime());
  }

  /** 遊んだ時間（ミリ秒）。 */
  get played() { return this._played(); }

  /** [now] の時点でのおしまいの時刻。 */
  endAtFor(now) {
    const byPlay = now.getTime() + (this._playEnd - this._played());
    return byPlay < this._endAt.getTime() ? new Date(byPlay) : this._endAt;
  }

  isOverAt(now) { return now.getTime() >= this.endAtFor(now).getTime(); }

  extend(byMs) {
    this._endAt = new Date(this._endAt.getTime() + byMs);
    this._playEnd += byMs;
  }

  get paused() { return this._paused; }

  hide(now) {
    this._hiddenAt = now;
    this._hiddenAfterEnd = this.isOverAt(now);
  }

  show(now) {
    const hiddenAt = this._hiddenAt;
    this._hiddenAt = null;
    if (hiddenAt == null || this._hiddenAfterEnd) return;
    let away = now.getTime() - hiddenAt.getTime();
    if (away < 0) return;
    const left = PlaySession.maxPauseMs - this._paused;
    if (away > left) away = left;
    if (away <= 0) return;
    this._paused += away;
    this.extend(away);
  }
}

/** いまの遊ぶ時間（H1 で渡すたびに作り直す）。 */
export const session = { current: new PlaySession() };

export const EndingKind = Object.freeze({ day: 'day', night: 'night' });
export const nightFromHour = 18;
export const morningFromHour = 5;

export function endingKindAt(time) {
  const h = time.getHours();
  return h >= nightFromHour || h < morningFromHour ? EndingKind.night : EndingKind.day;
}

export const EndingPhase = Object.freeze({ waiting: 'waiting', closing: 'closing', sleepy: 'sleepy', closed: 'closed' });

/** C7 おわりの演出の進み方。 */
export class EndingPlay {
  static closingSeconds = 2.5;
  static sleepyAfterSeconds = 60;
  static sleepySeconds = 8;

  constructor({ now = null, session: s = null, store }) {
    this._now = now ?? appNow;
    this._session = s ?? session.current;
    this._store = store;
    this.kind = endingKindAt(this._now());
    const played = Math.round(this._session.played / 1000 / 60);
    this._store.recordDay(this._now(), { minutes: Math.max(1, played) });
    this._newShop = false;
    this._bySelf = false;
    this._phase = EndingPhase.waiting;
    this._timer = 0;
  }

  get newShop() { return this._newShop; }
  get shopCount() { return this._store.shopCount; }
  get endedBySelf() { return this._bySelf; }
  get phase() { return this._phase; }

  get progress() {
    switch (this._phase) {
      case EndingPhase.waiting: return 0;
      case EndingPhase.sleepy: return Math.min(Math.max(this._timer / EndingPlay.sleepySeconds, 0), 1);
      case EndingPhase.closing: return Math.min(Math.max(this._timer / EndingPlay.closingSeconds, 0), 1);
      default: return 1;
    }
  }

  get now() { return this._now(); }
  get endAt() { return this._session.endAtFor(this.now); }
  get sleepyAt() { return new Date(this.endAt.getTime() + EndingPlay.sleepyAfterSeconds * 1000); }
  get pastEnd() { return this.now.getTime() >= this.endAt.getTime(); }
  get handsMeet() { return this.pastEnd; }
  get buttonLabel() { return this.kind === EndingKind.day ? 'いってらっしゃい' : 'でんきを けす'; }

  get message() {
    const day = this.kind === EndingKind.day;
    switch (this._phase) {
      case EndingPhase.waiting:
        if (this.handsMeet) {
          return day ? 'はりが かさなったね。おでかけの じかんだよ' : 'はりが かさなったね。ねる じゅんびの じかんだよ';
        }
        return day ? 'きなこと こむぎが おでかけするよ。みおくってね' : 'きなこと こむぎが ねるよ。でんきを けしてね';
      case EndingPhase.sleepy:
        return 'ふわぁ… きなこと こむぎは ねむく なってきたよ';
      default: {
        if (!this._bySelf) return 'おうちのひとに わたしてね';
        const bye = day ? 'いってきまーす！' : 'おやすみなさい';
        const shop = this._newShop ? '\nとけいひろばに あたらしい おみせが できたよ' : '';
        return `${bye}\nじぶんで おしまいに できたね${shop}`;
      }
    }
  }

  /** 自分でおしまいにした。 */
  press() {
    if (this._phase !== EndingPhase.waiting) return false;
    this._phase = EndingPhase.closing;
    this._timer = 0;
    this._bySelf = true;
    this._store.recordSelfEnd();
    this._store.recordDay(this._now(), { selfEnd: true });
    this._newShop = this._store.lastSelfEndAddedShop;
    return true;
  }

  update(dt) {
    switch (this._phase) {
      case EndingPhase.waiting:
        if (this.now.getTime() >= this.sleepyAt.getTime()) { this._phase = EndingPhase.sleepy; this._timer = 0; }
        break;
      case EndingPhase.sleepy:
        this._timer += dt;
        if (this._timer >= EndingPlay.sleepySeconds) this._phase = EndingPhase.closed;
        break;
      case EndingPhase.closing:
        this._timer += dt;
        if (this._timer >= EndingPlay.closingSeconds) this._phase = EndingPhase.closed;
        break;
      default:
    }
  }
}
