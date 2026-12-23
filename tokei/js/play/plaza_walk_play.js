// ミニゲーム「はりの おさんぽ」（ひろば版、lib/asobi/plaza_walk_play.dart を移したもの）。
// 第2章あそび①の「はりの おさんぽ」（js/play/hand_walk_play.js、id は hand_walk）とは別のあそび。
// 画面を知らない。時間は update(dt) で進める。

import { ClockModel } from '../clock/clock_model.js';
import { HomeScene, homeScenes } from '../progress/home_time.js';
import { ProgressStore } from '../progress/progress_store.js';

const TURN = 2 * Math.PI;

/**
 * ミニゲーム「はりの おさんぽ」（C8 とけいひろば）。
 *
 * 正解・不正解・5問はない。長い針を前にも後ろにも回すと、短い針が連動して、
 * 時刻に合わせて2匹が生活の行動（HomeScene の8場面の絵）をする。空の色も時刻で変わる。
 * 時計は 7:00 から始まり、7:00〜21:00 のあいだで止まる（12時をまたいで午後に進む）。
 * 場面は「いまの時刻以下でいちばん遅い HomeScene」。変わるときはゆっくり重ねて切りかえる。
 */
export class PlazaWalkPlay {
  /** ひろばの札の id と、記録の鍵。 */
  static activity = 'plaza_walk';
  /** 「遊んだ」の記録（正答率は入れない）。 */
  static playedKey = 'played.plaza_walk';
  /** はじまりと終わりの時刻（仮決め：7:00〜21:00）。 */
  static startHour = 7;
  static endHour = 21;
  /** 場面がかわるときの重ねる長さ（G5：急に変えない）。 */
  static fadeSeconds = 1.2;

  constructor({ progress = null, chapter = null } = {}) {
    this._progress = progress ?? new ProgressStore();
    /** 開いている章（1〜3）。針の止まり方と目もりが決まる。 */
    this.chapter = Math.min(3, Math.max(1, chapter ?? this._progress.unlockedChapter));
    this.clock = new ClockModel();
    this.clock.setTime(PlazaWalkPlay.startHour, 0);
    this._scene = PlazaWalkPlay.sceneAt(this.dayMinutes);
    this._previous = null;
    this._fade = 1;
    this._played = false;
  }

  /**
   * minutes（0時からの分）の場面。いまの時刻以下でいちばん遅い HomeScene（7時より前は おきる）。
   */
  static sceneAt(minutes) {
    let found = homeScenes[0];
    for (const s of homeScenes) {
      if (s.hour * 60 + s.minute <= minutes) found = s;
    }
    return found;
  }

  /**
   * 場面ごとの2匹の姿 [きなこ, こむぎ]（絵の名前。null は出さない）。夜も眠らせない
   * （おふろ・ねる は pajama で起きた姿。sleepy は朝の おきる だけ）。
   * 絵にもうキャラがいる場面は、二重にならないよう足さない：
   * おきる・おふろ は きなこ が絵にいるので こむぎ だけ、ねる は絵に2匹いるので足さない。
   */
  static palsOf(s) {
    switch (s) {
      case HomeScene.wake: return [null, 'komugi_sleepy'];
      case HomeScene.breakfast:
      case HomeScene.lunch:
      case HomeScene.snack:
      case HomeScene.dinner: return ['kinako_happy', 'komugi_happy'];
      case HomeScene.leave: return ['kinako_out', 'komugi_out'];
      case HomeScene.bath: return [null, 'komugi_pajama'];
      default: return [null, null];
    }
  }

  /** 長い針を離したときに止める分のきざみ（他のミニゲームと同じ）。 */
  get minuteStep() { return ClockModel.minuteStepFor(this.chapter); }

  /** 分の目もりを出すか（第3章から）。 */
  get minuteMarks() { return this.chapter >= 3; }

  /** 0時からの経過分（午前・午後をふくむ）。 */
  get dayMinutes() { return this.clock.dayMinutes; }

  /** いまの時刻（24時間、小数で分も）。空の色を決める。 */
  get timeOfDay() { return this.dayMinutes / 60; }

  /** いまの場面。 */
  get scene() { return this._scene; }

  /** 切りかえ中の、前の場面（重ねて消えていく）。なければ null。 */
  get previous() { return this._fade < 1 ? this._previous : null; }

  /** 切りかえの進み（0〜1。1で切りかえおわり）。 */
  get fade() { return this._fade; }

  /**
   * ドラッグで回したい量（ラジアン）から、実際に回す量を返す。
   * 7:00 より前・21:00 より先には行かない。
   */
  limit(delta) {
    const want = delta / TURN * 60;
    const lo = PlazaWalkPlay.startHour * 60;
    const hi = PlazaWalkPlay.endHour * 60;
    const next = Math.min(hi, Math.max(lo, this.dayMinutes + want));
    return (next - this.dayMinutes) / 60 * TURN;
  }

  /** 針が動いたあとに呼ぶ。場面を見なおし、遊んだことを1度だけ記録する。 */
  onMoved() {
    this._sync();
    if (this._played) return;
    this._played = true;
    this._progress.setFlag(PlazaWalkPlay.playedKey, true);
  }

  update(dt) {
    this._sync();
    if (this._fade < 1) this._fade = Math.min(1, this._fade + dt / PlazaWalkPlay.fadeSeconds);
  }

  _sync() {
    const next = PlazaWalkPlay.sceneAt(this.dayMinutes);
    if (next === this._scene) return;
    this._previous = this._scene;
    this._scene = next;
    this._fade = 0;
  }
}
