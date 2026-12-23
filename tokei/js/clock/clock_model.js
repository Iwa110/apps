// 時計の状態と角度変換（lib/clock/clock_model.dart を移したもの）。画面に依存しない。
//
// 角度はラジアンで、12時の向きが0、時計回りが正。
// 座標は画面と同じく右が+x、下が+y。

const FULL_TURN = 2 * Math.PI;

/** Dart の % と同じ（割る数が正なら、答えは0以上）。 */
export function mod(a, b) {
  const r = a % b;
  return r < 0 ? r + b : r;
}

/** Dart の round と同じ（ちょうど半分は0から遠いほう）。 */
export function dartRound(x) {
  return x < 0 ? -Math.round(-x) : Math.round(x);
}

export const ClockHand = Object.freeze({ hour: 'hour', minute: 'minute' });

export class ClockModel {
  static minutesPerDial = 720;
  static snapStep = 30;

  constructor({ hour = 0, minute = 0 } = {}) {
    const raw = hour * 60 + minute;
    /** 12時からの経過分。0以上720未満。 */
    this._totalMinutes = ClockModel._wrap(raw);
    /** 24時間のうち午後か。短い針が12を越えるたびに入れかわる。 */
    this._afternoon = ClockModel._isAfternoon(raw);
  }

  get totalMinutes() { return this._totalMinutes; }
  get afternoon() { return this._afternoon; }

  /** 0時からの経過分(0以上1440未満)。 */
  get dayMinutes() {
    return this._totalMinutes + (this._afternoon ? ClockModel.minutesPerDial : 0);
  }

  /** 0から23。 */
  get hour24() {
    return Math.trunc(ClockModel._wrapDay(dartRound(this.dayMinutes)) / 60);
  }

  /** 短い針が今日の何周めか(午前=1、午後=2)。 */
  get lap() { return this._afternoon ? 2 : 1; }

  /** 明るい時間(6:00〜17:59)か。 */
  get daytime() { return this.hour24 >= 6 && this.hour24 < 18; }

  /** 午前・午後を入れかえる(針は動かさない)。 */
  toggleAfternoon() { this._afternoon = !this._afternoon; }

  /** 0(=12時)から11。 */
  get hour() {
    return Math.trunc(ClockModel._wrap(dartRound(this._totalMinutes)) / 60);
  }

  get minute() {
    return Math.trunc(ClockModel._wrap(dartRound(this._totalMinutes))) % 60;
  }

  get minuteAngle() { return mod(this._totalMinutes, 60) / 60 * FULL_TURN; }
  get hourAngle() { return this._totalMinutes / ClockModel.minutesPerDial * FULL_TURN; }

  /** 長針を delta ラジアン回す。短針は時刻を共有するので連動する。 */
  rotateMinuteHand(delta) {
    this._move(this._totalMinutes + delta / FULL_TURN * 60);
  }

  /** 短針を delta ラジアン回す。長針も連動して12倍の速さで回る。 */
  rotateHourHand(delta) {
    this._move(this._totalMinutes + delta / FULL_TURN * ClockModel.minutesPerDial);
  }

  /** 時刻を minutes 分進める(負なら戻す)。 */
  advance(minutes) { this._move(this._totalMinutes + minutes); }

  /** 時刻を直接合わせる。場面の切りかえだけに使う。 */
  setTime(hour, minute) {
    const raw = hour * 60 + minute;
    this._totalMinutes = ClockModel._wrap(raw);
    this._afternoon = ClockModel._isAfternoon(raw);
  }

  /** 近いほうの「〜時ちょうど」に合わせる(第1章)。 */
  snapToHour() { this._move(dartRound(this._totalMinutes / 60) * 60); }

  /** chapter 章で長い針を離したときに止める分のきざみ。 */
  static minuteStepFor(chapter) {
    return chapter >= 3 ? 5 : chapter === 2 ? ClockModel.snapStep : 60;
  }

  /** 長針を近いほうの0分か30分に合わせる(第2章)。 */
  snap() { this.snapTo(ClockModel.snapStep); }

  /** 長針を step 分きざみの近いほうに合わせる。 */
  snapTo(step) { this._move(dartRound(this._totalMinutes / step) * step); }

  /** 中心からの相対座標を角度(0以上2π未満)にする。 */
  static angleOf(dx, dy) { return mod(Math.atan2(dx, -dy) + FULL_TURN, FULL_TURN); }

  /** from から to への最短の回転量(-π以上π未満)。 */
  static shortestDelta(from, to) { return mod(to - from + Math.PI, FULL_TURN) - Math.PI; }

  /** 点が、中心から angle の向きに長さ length で伸びる針の近くにあるか。 */
  static isOnHand({ dx, dy, angle, length, tolerance }) {
    const ux = Math.sin(angle);
    const uy = -Math.cos(angle);
    const along = Math.min(Math.max(dx * ux + dy * uy, 0), length);
    const ex = dx - ux * along;
    const ey = dy - uy * along;
    return ex * ex + ey * ey <= tolerance * tolerance;
  }

  /** 12時間の文字盤の上で raw 分の位置へ動かす。12を越えた回数だけ午前・午後を入れかえる。 */
  _move(raw) {
    const laps = Math.floor(raw / ClockModel.minutesPerDial);
    if (Math.abs(laps) % 2 === 1) this._afternoon = !this._afternoon;
    this._totalMinutes = ClockModel._wrap(raw);
  }

  static _isAfternoon(minutes) {
    return ClockModel._wrapDay(minutes) >= ClockModel.minutesPerDial;
  }

  static _wrapDay(minutes) { return mod(minutes, 2 * ClockModel.minutesPerDial); }

  static _wrap(minutes) { return mod(minutes, ClockModel.minutesPerDial); }
}

/** デジタル表示の文字（12時間、例 7:00・12:30）。 */
export function digitalText(m) {
  const h = m.hour % 12 === 0 ? 12 : m.hour % 12;
  return `${h}:${String(m.minute).padStart(2, '0')}`;
}

/** 24時間のデジタル表示（例 ごぜん 7:00・ごご 7:00）。 */
export function digitalText24(m) {
  return `${m.afternoon ? 'ごご' : 'ごぜん'} ${digitalText(m)}`;
}
