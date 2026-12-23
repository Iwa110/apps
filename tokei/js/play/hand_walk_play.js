// 第2章あそび①「はりの おさんぽ」（lib/asobi/hand_walk_play.dart を移したもの）。
// 画面を知らない。時間は update(dt) で進める。

import { ClockModel } from '../clock/clock_model.js';
import { ProgressStore } from '../progress/progress_store.js';
import { MatchPhase } from './match_phase.js';

export { MatchPhase };

const TURN = 2 * Math.PI;

/**
 * 第2章あそび①「はりの おさんぽ」。
 *
 * 長い針を指でゆっくり1周させると、短い針が少しずつ動いて次の数字に着く
 * （第1章で見送った伏線「長い針1周で短い針が1つ進む」）。
 * 針は前（時計回り）にだけ進み、始まりより前にも、1周より先にも回せない。
 * 半分（30分）まで来たら「はんぶん」と声をかける（〜時半の下地）。
 * 1周すると ほめて、幕のあと次のおさんぽへ。walkHours の数だけ歩く。
 */
export class HandWalkPlay {
  /** 朝（7じ→8じ）・昼（12じ→1じ）・夕方から夜（6じ→7じ）の3回。空の色が変わる。 */
  static defaultHours = Object.freeze([7, 12, 18]);
  /** あそびの名前（記録の鍵）。 */
  static activity = 'hand_walk';
  static praiseSeconds = 2.0;
  static switchSeconds = 0.8;

  constructor({ hours = null, progress = null } = {}) {
    /** おさんぽを始める時刻（0〜23の24時間。空の色に使う）。 */
    this.walkHours = hours ?? HandWalkPlay.defaultHours;
    this._progress = progress ?? new ProgressStore();
    this.clock = new ClockModel();
    this._index = 0;
    this._phase = MatchPhase.asking;
    this._timer = 0;
    /** 長い針が進んだ分（0〜60）。 */
    this._walked = 0;
    /** 着いた「〜時」（終わりの画面にならべる）。 */
    this.cleared = [];
    this._start();
  }

  get index() { return this._index; }
  get phase() { return this._phase; }
  get walked() { return this._walked; }

  /** いまのおさんぽの始まりの「〜時」（1〜12）。 */
  get startHour() {
    const h = this.walkHours[this._index] % 12;
    return h === 0 ? 12 : h;
  }

  /** いまの時刻（24時間、小数で分も）。空の色を決める。長い針が進むと少しずつ変わる。 */
  get timeOfDay() { return (this.walkHours[this._index] + this._walked / 60) % 24; }

  /** 着く「〜時」（1〜12）。 */
  get goalHour() { return this.startHour % 12 + 1; }

  /** 1周のうちどこまで来たか（0〜1）。 */
  get progress() { return this._walked / 60; }

  /** 半分（30分）を通ったか。 */
  get passedHalf() { return this._walked >= 30; }

  get canDrag() { return this._phase === MatchPhase.asking; }

  /** 始まりの短い針の向き（足あとの始まり）。 */
  get startAngle() { return (this.startHour % 12) / 12 * TURN; }

  /** 正解したときの演出の進み（0〜1）。 */
  get praiseProgress() {
    return this._phase === MatchPhase.praising
      ? Math.min(1, Math.max(0, this._timer / HandWalkPlay.praiseSeconds))
      : 0;
  }

  /** 場面を隠す幕の濃さ（0〜1）。 */
  get curtain() {
    if (this._phase !== MatchPhase.switching) return 0;
    const t = this._timer / HandWalkPlay.switchSeconds;
    return t < 0.5 ? t * 2 : (1 - t) * 2;
  }

  get message() {
    switch (this._phase) {
      case MatchPhase.asking:
        if (this.passedHalf) return 'はんぶん きたよ。\nみじかい はりは すうじの あいだ';
        return 'ながい はりを ゆっくり\nひとまわり させてみよう';
      case MatchPhase.praising:
        return `ひとまわり！ みじかい はりが 1つ すすんだよ\n${this.goalHour}じ`;
      case MatchPhase.switching:
        return '';
      default:
        return 'はりの おさんぽ、ぜんぶ できたね！';
    }
  }

  /**
   * ドラッグで回したい量（ラジアン）から、実際に回す量を返す。
   * 前にだけ進み、始まりより前・1周より先には行かない。
   */
  limit(delta) {
    if (!this.canDrag) return 0;
    const want = delta / TURN * 60;
    const next = Math.min(60, Math.max(0, this._walked + want));
    const moved = next - this._walked;
    this._walked = next;
    return moved / 60 * TURN;
  }

  /** 針が動いたあとに呼ぶ。1周したら ほめる。 */
  onMoved() {
    if (this._phase !== MatchPhase.asking || this._walked < 60) return;
    // ずれをなくして、ちょうど「〜時」にする。
    this.clock.setTime(this.goalHour % 12, 0);
    this.cleared.push(this.goalHour);
    this._progress.recordAnswer({
      activity: HandWalkPlay.activity,
      hour: this.goalHour,
      minute: 0,
      correct: true,
      usedHint: false,
    });
    this._phase = MatchPhase.praising;
    this._timer = 0;
  }

  update(dt) {
    switch (this._phase) {
      case MatchPhase.asking:
      case MatchPhase.finished:
        return;
      case MatchPhase.praising:
        this._timer += dt;
        if (this._timer >= HandWalkPlay.praiseSeconds) {
          if (this._index + 1 >= this.walkHours.length) {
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
        const half = HandWalkPlay.switchSeconds / 2;
        if (before < half && this._timer >= half) {
          this._index++;
          this._start();
        }
        if (this._timer >= HandWalkPlay.switchSeconds) {
          this._phase = MatchPhase.asking;
          this._timer = 0;
        }
        return;
      }
    }
  }

  /** 終わったあとに「もう いちど」。 */
  restart() {
    if (this._phase !== MatchPhase.finished) return;
    this._index = 0;
    this._phase = MatchPhase.asking;
    this._timer = 0;
    this.cleared.length = 0;
    this._start();
  }

  _start() {
    this._walked = 0;
    this.clock.setTime(this.startHour % 12, 0);
  }
}
