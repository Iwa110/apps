// うちの じかん と えほん の形（lib/progress/home_time.dart を移したもの）。

/** P8 うちの じかん の場面（絵から選ぶ）。絵は assets/illust/<illust>.svg。 */
export const HomeScene = Object.freeze(Object.fromEntries([
  ['wake', 'おきる', 'scene_wake', 7, 0],
  ['breakfast', 'あさごはん', 'scene_breakfast', 7, 30],
  ['leave', 'でかける', 'scene_leave', 8, 30],
  ['lunch', 'おひるごはん', 'scene_lunch', 12, 0],
  ['snack', 'おやつ', 'scene_snack', 15, 0],
  ['dinner', 'ばんごはん', 'scene_dinner', 18, 30],
  ['bath', 'おふろ', 'scene_bath', 19, 30],
  ['sleep', 'ねる', 'scene_sleep', 20, 30],
].map(([name, label, illust, hour, minute], index) =>
  [name, Object.freeze({ name, label, illust, hour, minute, index })])));

export const homeScenes = Object.freeze(Object.values(HomeScene));

export function homeSceneByName(name) {
  return Object.prototype.hasOwnProperty.call(HomeScene, name) ? HomeScene[name] : null;
}

/** 家の定番の時刻1つ（24時間、5分刻み）。 */
export class HomeTime {
  constructor(scene, hour, minute) {
    this.scene = scene;
    this.hour = hour;
    this.minute = minute;
    Object.freeze(this);
  }

  static of(scene) { return new HomeTime(scene, scene.hour, scene.minute); }

  get minuteOfDay() { return this.hour * 60 + this.minute; }

  /** delta 分ずらす（5分刻みにそろえ、0:00〜23:55 で回る）。 */
  shift(delta) {
    const raw = Math.trunc((this.minuteOfDay + delta) / 5) * 5;
    const m = ((raw % 1440) + 1440) % 1440;
    return new HomeTime(this.scene, Math.trunc(m / 60), m % 60);
  }

  withScene(s) { return new HomeTime(s, this.hour, this.minute); }

  get morning() { return this.hour < 12; }

  /** 保護者向けの表し方（例「午前7:00」「午後6:30」）。 */
  get label() {
    return `${this.morning ? '午前' : '午後'}${this.hour % 12}:${String(this.minute).padStart(2, '0')}`;
  }

  toJson() { return { s: this.scene.name, h: this.hour, m: this.minute }; }

  static fromJson(json) {
    if (json == null || typeof json !== 'object') return null;
    const s = homeSceneByName(json.s);
    const { h, m } = json;
    if (!s || !Number.isInteger(h) || !Number.isInteger(m)) return null;
    if (h < 0 || h > 23 || m < 0 || m > 55 || m % 5 !== 0) return null;
    return new HomeTime(s, h, m);
  }

  equals(o) {
    return o instanceof HomeTime && o.scene === this.scene && o.hour === this.hour && o.minute === this.minute;
  }
}

export const homeTimeCount = 3;

export const defaultHomeTimes = Object.freeze([
  HomeTime.of(HomeScene.wake),
  HomeTime.of(HomeScene.dinner),
  HomeTime.of(HomeScene.sleep),
]);

/** P8 が未登録のときに遊ぶ見本の家。 */
export const sampleHomeTimes = defaultHomeTimes;

/** C15 じぶんの 1にち えほん（いちばん新しい1冊）。 */
export class EhonBook {
  constructor(made, pages) {
    this.made = made;
    this.pages = Object.freeze([...pages]);
    Object.freeze(this);
  }

  toJson() { return { at: this.made.toISOString(), pages: this.pages.map((p) => p.toJson()) }; }

  static fromJson(json) {
    if (json == null || typeof json !== 'object') return null;
    const made = typeof json.at === 'string' ? new Date(json.at) : null;
    if (!made || Number.isNaN(made.getTime()) || !Array.isArray(json.pages)) return null;
    const pages = json.pages.map((p) => HomeTime.fromJson(p)).filter((p) => p);
    return pages.length ? new EhonBook(made, pages) : null;
  }
}
