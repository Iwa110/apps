// 第4章あそび①「じぶんの 1にち えほん」（lib/asobi/ehon_play.dart を移したもの）。
// 画面を知らない。あさ・ひる・よるの順に、場面の絵を1つ選び、短い針で「〜じ」を合わせる。
// 3ページそろうと時刻の順に並べ、端末内に保存する（たなの「えほん」から見返せる）。
// 正解・まちがいはない（自分の1日を作るあそび）。

import { dialLabel } from '../clock/time_label.js';
import { ClockModel } from '../clock/clock_model.js';
import { appNow } from '../clock/app_now.js';
import { HomeScene, HomeTime, EhonBook } from '../progress/home_time.js';
import { ProgressStore } from '../progress/progress_store.js';

/** 1日のうちの時間帯（えほんの1ページずつ）。 */
export class DayPart {
  constructor(name, label, index, scenes) {
    this.name = name;
    this.label = label;
    this.index = index;
    /** この時間帯に選べる場面。 */
    this.scenes = Object.freeze(scenes);
    Object.freeze(this);
  }

  /** 24時間の時 hour24 の時間帯（4〜9じ＝あさ、10〜17じ＝ひる、それ以外＝よる）。 */
  static of(hour24) {
    return hour24 >= 4 && hour24 < 10 ? DayPart.morning : hour24 >= 10 && hour24 < 18 ? DayPart.noon : DayPart.night;
  }

  /**
   * 文字盤の「〜じ」（0〜11、0は12）を、この時間帯の24時間の時にする。
   * あさ＝午前、よる＝午後。ひるは10・11じが午前、12じ〜9じが午後。
   */
  hour24(dialHour) {
    const h = ((dialHour % 12) + 12) % 12;
    if (this === DayPart.morning) return h;
    if (this === DayPart.night) return h + 12;
    return h >= 10 ? h : h + 12;
  }
}

DayPart.morning = new DayPart('morning', 'あさ', 0, [HomeScene.wake, HomeScene.breakfast, HomeScene.leave]);
DayPart.noon = new DayPart('noon', 'ひる', 1, [HomeScene.lunch, HomeScene.snack]);
DayPart.night = new DayPart('night', 'よる', 2, [HomeScene.dinner, HomeScene.bath, HomeScene.sleep]);
DayPart.values = Object.freeze([DayPart.morning, DayPart.noon, DayPart.night]);

/** えほんの段階。 */
export const EhonPhase = Object.freeze({
  /** 場面の絵を選ぶ。 */
  choosing: 'choosing',
  /** 短い針で「〜じ」を合わせる。 */
  setting: 'setting',
  /** 3ページそろった（時刻の順に並べて保存した）。 */
  done: 'done',
});

/** 文字盤の「〜じ」（1〜12）。 */
export const dialHourOf = (hour24) => (hour24 % 12 === 0 ? 12 : hour24 % 12);

/** えほんの時刻の読み（「7じ」「7じはん」「7じ 35ふん」）。 */
export const ehonTimeLabel = (hour24, minute = 0) => dialLabel((hour24 % 12) * 60 + minute);

/** 時刻の時間帯（えほんのページの見出し）。 */
export const partOf = (time) => DayPart.of(time.hour);

export class EhonPlay {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'ehon';

  /** @param {{progress?: ProgressStore, now?: () => Date}} o */
  constructor({ progress = null, now = null } = {}) {
    this._progress = progress ?? new ProgressStore();
    this._now = now ?? appNow;
    /** 時計の短い針をつかむ前の時刻（12じ）。 */
    this.clock = new ClockModel();
    this._index = 0;
    this._phase = EhonPhase.choosing;
    this._chosen = null;
    this._pages = [];
  }

  get part() { return DayPart.values[Math.min(2, Math.max(0, this._index))]; }
  get phase() { return this._phase; }
  get chosen() { return this._chosen; }

  /** できたページ（そろうと時刻の順）。 */
  get pages() { return [...this._pages]; }

  /** 場面を選ぶ。選びなおしてもよい。時計は12じから。 */
  choose(scene) {
    if (this._phase === EhonPhase.done || !this.part.scenes.includes(scene)) return;
    this._chosen = scene;
    this.clock.setTime(0, 0);
    this.syncDay();
    this._phase = EhonPhase.setting;
  }

  /** 時計の午前・午後を、この時間帯に合わせる（おひさま・おつきさまが合う）。針が動くたびに呼ぶ。 */
  syncDay() {
    if (this.clock.afternoon !== (this.hour24 >= 12)) this.clock.toggleAfternoon();
  }

  /** ヒントの一言（難易度はない：正解・まちがいのない あそびのため）。 */
  get hintSentence() {
    return this._phase === EhonPhase.setting
      ? `みじかい はりを うごかして、${this._chosen.label}の じかんに しよう`
      : `${this.part.label}に する ことを 1つ えらんでね`;
  }

  /** 場面を選びなおす（同じ時間帯のまま）。 */
  reselect() {
    if (this._phase !== EhonPhase.setting) return;
    this._chosen = null;
    this._phase = EhonPhase.choosing;
  }

  /** いまの時計の時刻（24時間の時）。 */
  get hour24() { return this.part.hour24(this.clock.hour); }

  /** いまの時計の分（Web 版は5分きざみ。ユーザーの希望で、アプリ版の「〜じ」だけから変えた）。 */
  get minute() { return this.clock.minute; }

  /** 合わせた時刻でページを決める。 */
  confirm() {
    const s = this._chosen;
    if (this._phase !== EhonPhase.setting || s == null) return;
    this._pages.push(new HomeTime(s, this.hour24, this.minute));
    this._chosen = null;
    if (this._index < DayPart.values.length - 1) {
      this._index++;
      this._phase = EhonPhase.choosing;
      return;
    }
    this._pages.sort((a, b) => a.minuteOfDay - b.minuteOfDay);
    this._phase = EhonPhase.done;
    this._progress.setEhon(new EhonBook(this._now(), this._pages));
  }
}
