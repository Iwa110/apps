// 進み具合（章の開放と答えの記録）を保存する部品（lib/progress/progress_store.dart を移したもの）。
//
// 中身は toJson / ProgressStore.fromJson で1つのJSONにできる。変わるたびに onChanged を呼ぶ。
// 端末保存（localStorage、鍵 'tokei:progress'）は storage.js の LocalProgressStore。
// データは端末内だけに置く。

import { Difficulty } from './difficulty.js';
import { HomeTime, EhonBook } from './home_time.js';

const isInt = (v) => Number.isInteger(v);
const isMap = (v) => v != null && typeof v === 'object' && !Array.isArray(v);

/** 時刻の鍵。時は 1〜12（0時・12時・24時は 12）、分は2けた。例 '7:00' '12:30'。 */
export function timeKey(hour, minute) {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:${String(((minute % 60) + 60) % 60).padStart(2, '0')}`;
}

/** 分の読み方の種類（〜時＝'hour'・〜時半＝'half'・5分きざみ＝'five'）。 */
export function minuteKind(minute) {
  const m = ((minute % 60) + 60) % 60;
  return m === 0 ? 'hour' : m === 30 ? 'half' : 'five';
}

/** あそびと読み方の種類の鍵。例 'which_time:half'。 */
export function activityKindKey(activity, minute) {
  return `${activity}:${minuteKind(minute)}`;
}

/** DayRecord の鍵（その日の 'YYYY-MM-DD'、端末の時刻）。 */
export function dayKey(t) {
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${p(t.getFullYear(), 4)}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
}

/** 時刻ごとの集計。 */
export class TimeTally {
  constructor({ correct = 0, correctNoHint = 0, wrong = 0 } = {}) {
    this.correct = correct;
    this.correctNoHint = correctNoHint;
    this.wrong = wrong;
    Object.freeze(this);
  }
  add({ correct, usedHint }) {
    return new TimeTally({
      correct: this.correct + (correct ? 1 : 0),
      correctNoHint: this.correctNoHint + (correct && !usedHint ? 1 : 0),
      wrong: this.wrong + (correct ? 0 : 1),
    });
  }
  toJson() { return { c: this.correct, n: this.correctNoHint, w: this.wrong }; }
  static fromJson(json) {
    if (!isMap(json)) return new TimeTally();
    const read = (k) => (isInt(json[k]) && json[k] >= 0 ? json[k] : 0);
    return new TimeTally({ correct: read('c'), correctNoHint: read('n'), wrong: read('w') });
  }
}

/** あそびごとの集計。 */
export class ActivityTally {
  constructor({ correct = 0, wrong = 0 } = {}) {
    this.correct = correct;
    this.wrong = wrong;
    Object.freeze(this);
  }
  add(isCorrect) {
    return new ActivityTally({
      correct: this.correct + (isCorrect ? 1 : 0),
      wrong: this.wrong + (isCorrect ? 0 : 1),
    });
  }
  toJson() { return { c: this.correct, w: this.wrong }; }
  static fromJson(json) {
    if (!isMap(json)) return new ActivityTally();
    const read = (k) => (isInt(json[k]) && json[k] >= 0 ? json[k] : 0);
    return new ActivityTally({ correct: read('c'), wrong: read('w') });
  }
}

/** 続きから再開する位置（G6）。章・場面（'story' 'play1' など）・物語の場面の番号。 */
export class ResumePoint {
  constructor({ chapter, step, scene = 0 }) {
    this.chapter = chapter;
    this.step = step;
    this.scene = scene;
    Object.freeze(this);
  }
  toJson() { return { c: this.chapter, s: this.step, n: this.scene }; }
  static fromJson(json) {
    if (!isMap(json)) return null;
    const { c, s, n } = json;
    if (!isInt(c) || typeof s !== 'string') return null;
    return new ResumePoint({ chapter: c, step: s, scene: isInt(n) && n >= 0 ? n : 0 });
  }
  equals(o) {
    return o instanceof ResumePoint && o.chapter === this.chapter && o.step === this.step && o.scene === this.scene;
  }
}

/** 検証用の記録の1件（第2章あそび②「みじかい はりは どこ？」の1問ぶん）。 */
export class TrialRecord {
  constructor({ at, hour, picks, taps }) {
    this.at = at;
    this.hour = hour;
    this.picks = Object.freeze([...picks]);
    this.taps = taps;
    Object.freeze(this);
  }
  get firstTry() { return this.picks.length === 1; }
  toJson() { return { a: this.at.getTime(), h: this.hour, p: [...this.picks], t: this.taps }; }
  static fromJson(json) {
    if (!isMap(json)) return null;
    const { a, h, p, t } = json;
    if (!isInt(a) || !isInt(h) || !Array.isArray(p) || !isInt(t)) return null;
    return new TrialRecord({ at: new Date(a), hour: h, picks: p.filter((x) => typeof x === 'string'), taps: t });
  }
}

/** 1日の記録（A#111）。 */
export class DayRecord {
  constructor({ minutes = 0, chapter = null, selfEnd = false } = {}) {
    this.minutes = minutes;
    this.chapter = chapter;
    this.selfEnd = selfEnd;
    Object.freeze(this);
  }
  toJson() {
    const j = { m: this.minutes };
    if (this.chapter != null) j.c = this.chapter;
    if (this.selfEnd) j.s = true;
    return j;
  }
  static fromJson(json) {
    if (!isMap(json)) return new DayRecord();
    return new DayRecord({
      minutes: isInt(json.m) ? json.m : 0,
      chapter: isInt(json.c) ? json.c : null,
      selfEnd: json.s === true,
    });
  }
}

const parseDate = (v) => {
  if (typeof v !== 'string') return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

const sameDate = (a, b) => (a == null ? b == null : b != null && a.getTime() === b.getTime());

/** 進み具合。メモリに持ち、変わるたびに onChanged を呼ぶ。 */
export class ProgressStore {
  /** 最初のお店の数と最大（docs/chara-setting.md 3節）。 */
  static firstShops = 2;
  static maxShops = 6;
  /** 何回自分で終えると次のお店が建つか（仮）。 */
  static selfEndsPerShop = 3;
  static maxTrials = 60;
  /** 日ごとの記録は、この日数ぶんだけ残す。 */
  static keepDays = 31;

  static shopsFor(count) {
    const n = ProgressStore.firstShops + Math.trunc(count / ProgressStore.selfEndsPerShop);
    return n > ProgressStore.maxShops ? ProgressStore.maxShops : n;
  }

  constructor() {
    this._chapter = 1;
    this._byTime = new Map();
    this._byActivity = new Map();
    this._byActivityKind = new Map();
    this._zukanOpened = new Map();
    this._zukanSeen = new Set();
    this._difficulty = new Map();
    this._selfEnd = 0;
    this._rewardPending = false;
    this._resume = null;
    this._minutes = 15;
    this._flags = new Map();
    this._trials = [];
    this._mission = null;
    this._missionDone = 0;
    this._missionReward = false;
    this._rewardMission = null;
    this._days = new Map();
    this._lastDone = null;
    this._dayEndedAt = null;
    this._homeTimes = [];
    this._ehon = null;
    this._repairShelf = [];
    this._hints = new Map();
  }

  /** json から読み直す。形がちがう所は無視し、読めた所だけ使う。 */
  static fromJson(json, store = new ProgressStore()) {
    if (!isMap(json)) return store;
    if (isInt(json.chapter) && json.chapter > 1) store._chapter = json.chapter;
    const readMap = (obj, into, conv) => {
      if (!isMap(obj)) return;
      for (const [k, v] of Object.entries(obj)) into.set(k, conv(v));
    };
    readMap(json.times, store._byTime, TimeTally.fromJson);
    readMap(json.activities, store._byActivity, ActivityTally.fromJson);
    readMap(json.kinds, store._byActivityKind, TimeTally.fromJson);
    store._resume = ResumePoint.fromJson(json.resume);
    if (isInt(json.selfEnd) && json.selfEnd > 0) store._selfEnd = json.selfEnd;
    if (json.rewardPending === true) store._rewardPending = true;
    if (isInt(json.minutes) && json.minutes >= 1 && json.minutes <= 120) store._minutes = json.minutes;
    readMap(json.days, store._days, DayRecord.fromJson);
    const ld = json.lastDone;
    if (isMap(ld) && isInt(ld.c)) {
      const at = parseDate(ld.at);
      if (at) store._lastDone = { chapter: ld.c, at };
    }
    store._dayEndedAt = parseDate(json.dayEnded);
    if (isMap(json.flags)) {
      for (const [k, v] of Object.entries(json.flags)) if (typeof v === 'boolean') store._flags.set(k, v);
    }
    if (typeof json.mission === 'string') store._mission = json.mission;
    if (isInt(json.missionDone) && json.missionDone > 0) store._missionDone = json.missionDone;
    if (json.missionReward === true) store._missionReward = true;
    if (typeof json.rewardMission === 'string') store._rewardMission = json.rewardMission;
    if (Array.isArray(json.trials)) {
      for (const t of json.trials) {
        const r = TrialRecord.fromJson(t);
        if (r) store._trials.push(r);
      }
    }
    if (Array.isArray(json.homeTimes)) {
      for (const h of json.homeTimes) {
        const t = HomeTime.fromJson(h);
        if (t) store._homeTimes.push(t);
      }
    }
    store._ehon = EhonBook.fromJson(json.ehon);
    if (Array.isArray(json.repairShelf)) {
      for (const e of json.repairShelf) {
        if (Array.isArray(e) && e.length === 2 && isInt(e[0]) && isInt(e[1])) {
          store._repairShelf.push(Object.freeze({ kind: e[0], dial: e[1] }));
        }
      }
    }
    if (isMap(json.zukanOpened)) {
      for (const [k, v] of Object.entries(json.zukanOpened)) {
        const at = parseDate(v);
        if (at) store._zukanOpened.set(k, at);
      }
    }
    if (Array.isArray(json.zukanSeen)) {
      for (const s of json.zukanSeen) if (typeof s === 'string') store._zukanSeen.add(s);
    }
    if (isMap(json.difficulty)) {
      for (const [k, v] of Object.entries(json.difficulty)) {
        if (!isMap(v)) continue;
        store._difficulty.set(k, {
          level: isInt(v.l) ? Difficulty.clamp(v.l) : Difficulty.initial,
          streak: isInt(v.s) && v.s >= 0 ? v.s : 0,
        });
      }
    }
    if (isMap(json.hints)) {
      for (const [k, v] of Object.entries(json.hints)) if (isInt(v) && v >= 0) store._hints.set(k, v);
    }
    return store;
  }

  /** 中身が変わったときに呼ばれる。メモリだけのときは何もしない。 */
  onChanged() {}

  // --- 章 ---
  get unlockedChapter() { return this._chapter; }
  unlockChapter(chapter) {
    if (chapter <= this._chapter) return;
    this._chapter = chapter;
    this.onChanged();
  }

  // --- 答え ---
  recordAnswer({ activity, hour, minute, correct, usedHint }) {
    const key = timeKey(hour, minute);
    this._byTime.set(key, (this._byTime.get(key) ?? new TimeTally()).add({ correct, usedHint }));
    this._byActivity.set(activity, (this._byActivity.get(activity) ?? new ActivityTally()).add(correct));
    const kind = activityKindKey(activity, minute);
    this._byActivityKind.set(kind, (this._byActivityKind.get(kind) ?? new TimeTally()).add({ correct, usedHint }));
    this.onChanged();
  }
  get byTime() { return new Map(this._byTime); }
  get byActivity() { return new Map(this._byActivity); }
  get byActivityKind() { return new Map(this._byActivityKind); }
  tallyOf(hour, minute) { return this._byTime.get(timeKey(hour, minute)) ?? new TimeTally(); }
  activityTallyOf(activity) { return this._byActivity.get(activity) ?? new ActivityTally(); }

  /** 「できた」の地図：正解したことのある「〜時」の数字(1〜12)。 */
  get litHours() {
    const s = new Set();
    for (const [k, v] of this._byTime) if (v.correct > 0) s.add(parseInt(k.split(':')[0], 10));
    return s;
  }
  get dialGolden() { return this.litHours.size >= 12; }

  // --- できる ずかん ---
  get zukanOpened() { return new Map(this._zukanOpened); }
  markZukanOpened(id, at) {
    if (this._zukanOpened.has(id)) return;
    this._zukanOpened.set(id, at);
    this.onChanged();
  }
  get zukanSeen() { return new Set(this._zukanSeen); }
  markZukanSeen(ids) {
    const before = this._zukanSeen.size;
    for (const id of ids) this._zukanSeen.add(id);
    if (this._zukanSeen.size !== before) this.onChanged();
  }

  // --- 難易度 ---
  difficultyOf(activity) { return (this._difficulty.get(activity) ?? { level: Difficulty.initial }).level; }
  setDifficulty(activity, level) {
    this._difficulty.set(activity, { level: Difficulty.clamp(level), streak: 0 });
    this.onChanged();
  }
  difficultyStreakOf(activity) { return (this._difficulty.get(activity) ?? { streak: 0 }).streak; }
  setDifficultyStreak(activity, streak) {
    this._difficulty.set(activity, { level: this.difficultyOf(activity), streak: streak < 0 ? 0 : streak });
    this.onChanged();
  }

  // --- ヒントの使用回数（Flutter 版の PrefsHintStore。ここでは同じJSONに入れる） ---
  hintCountOf(game) { return this._hints.get(game) ?? 0; }
  setHintCount(game, count) {
    this._hints.set(game, count);
    this.onChanged();
  }

  // --- 続き ---
  get resumePoint() { return this._resume; }
  setResumePoint(point) {
    if (point == null ? this._resume == null : point.equals(this._resume)) return;
    this._resume = point ?? null;
    this.onChanged();
  }

  // --- 自分で終えた ---
  get selfEndCount() { return this._selfEnd; }
  recordSelfEnd() {
    this._selfEnd++;
    this._rewardPending = true;
    this.onChanged();
  }
  get selfEndRewardPending() { return this._rewardPending; }
  clearSelfEndReward() {
    if (!this._rewardPending) return;
    this._rewardPending = false;
    this.onChanged();
  }
  get shopCount() { return ProgressStore.shopsFor(this._selfEnd); }
  get lastSelfEndAddedShop() {
    return this._selfEnd > 0 && ProgressStore.shopsFor(this._selfEnd) > ProgressStore.shopsFor(this._selfEnd - 1);
  }

  /** P5 進み具合の復元：章の開放を chapter に、お店を shops 軒にする。 */
  restoreProgress({ chapter, shops }) {
    this._chapter = chapter < 1 ? 1 : chapter;
    const s = Math.min(Math.max(shops, ProgressStore.firstShops), ProgressStore.maxShops);
    this._selfEnd = (s - ProgressStore.firstShops) * ProgressStore.selfEndsPerShop;
    this._rewardPending = false;
    this.onChanged();
  }

  // --- 設定 ---
  flag(key, fallback = true) { return this._flags.has(key) ? this._flags.get(key) : fallback; }
  setFlag(key, value) {
    if (this._flags.get(key) === value) return;
    this._flags.set(key, value);
    this.onChanged();
  }

  // --- 日ごと ---
  get days() { return new Map(this._days); }
  recordDay(at, { minutes = 0, chapter = null, selfEnd = false } = {}) {
    const k = dayKey(at);
    const old = this._days.get(k) ?? new DayRecord();
    this._days.set(k, new DayRecord({
      minutes: old.minutes + minutes,
      chapter: chapter ?? old.chapter,
      selfEnd: old.selfEnd || selfEnd,
    }));
    const keys = [...this._days.keys()].sort();
    for (const o of keys.slice(0, Math.max(0, keys.length - ProgressStore.keepDays))) this._days.delete(o);
    this.onChanged();
  }
  get lastDone() { return this._lastDone; }
  setLastDone(chapter, at) {
    this._lastDone = { chapter, at };
    this.onChanged();
  }
  get dayEndedAt() { return this._dayEndedAt; }
  setDayEndedAt(time) {
    if (sameDate(time ?? null, this._dayEndedAt)) return;
    this._dayEndedAt = time ?? null;
    this.onChanged();
  }
  get sessionMinutes() { return this._minutes; }
  setSessionMinutes(minutes) {
    if (minutes === this._minutes || minutes < 1) return;
    this._minutes = minutes;
    this.onChanged();
  }

  // --- ミッション ---
  get pendingMission() { return this._mission; }
  setPendingMission(mission) {
    if ((mission ?? null) === this._mission) return;
    this._mission = mission ?? null;
    this.onChanged();
  }
  resolveMission({ done }) {
    if (this._mission == null) return;
    if (done) {
      this._missionDone++;
      this._missionReward = true;
      this._rewardMission = this._mission;
    }
    this._mission = null;
    this.onChanged();
  }
  get missionRewardPending() { return this._missionReward; }
  get rewardMission() { return this._missionReward ? this._rewardMission : null; }
  get missionDoneCount() { return this._missionDone; }
  clearMissionReward() {
    if (!this._missionReward) return;
    this._missionReward = false;
    this._rewardMission = null;
    this.onChanged();
  }
  get showRewardOnStart() { return this.missionRewardPending || this.selfEndRewardPending; }

  // --- 検証用の記録 ---
  get trials() { return [...this._trials]; }
  addTrial(record) {
    this._trials.push(record);
    while (this._trials.length > ProgressStore.maxTrials) this._trials.shift();
    this.onChanged();
  }
  clearTrials() {
    if (this._trials.length === 0) return;
    this._trials = [];
    this.onChanged();
  }

  // --- うちの じかん・えほん・とけいなおし ---
  get homeTimes() { return [...this._homeTimes]; }
  setHomeTimes(times) {
    this._homeTimes = [...times].sort((a, b) => a.minuteOfDay - b.minuteOfDay);
    this.onChanged();
  }
  get ehon() { return this._ehon; }
  setEhon(book) {
    this._ehon = book;
    this.onChanged();
  }
  get repairShelf() { return [...this._repairShelf]; }
  addRepair({ kind, dial }) {
    this._repairShelf.push(Object.freeze({ kind, dial }));
    this.onChanged();
  }

  /** 保存するJSONの形。版を変えるときは 'v' を上げる。 */
  toJson() {
    const obj = (m, f = (v) => v.toJson()) => Object.fromEntries([...m].map(([k, v]) => [k, f(v)]));
    const j = {
      v: 1,
      chapter: this._chapter,
      times: obj(this._byTime),
      activities: obj(this._byActivity),
      zukanOpened: obj(this._zukanOpened, (d) => d.toISOString()),
      zukanSeen: [...this._zukanSeen],
      kinds: obj(this._byActivityKind),
      difficulty: obj(this._difficulty, (d) => ({ l: d.level, s: d.streak })),
      selfEnd: this._selfEnd,
      rewardPending: this._rewardPending,
      minutes: this._minutes,
      flags: Object.fromEntries(this._flags),
      missionDone: this._missionDone,
      missionReward: this._missionReward,
    };
    if (this._resume) j.resume = this._resume.toJson();
    if (this._days.size) j.days = obj(this._days);
    if (this._lastDone) j.lastDone = { c: this._lastDone.chapter, at: this._lastDone.at.toISOString() };
    if (this._dayEndedAt) j.dayEnded = this._dayEndedAt.toISOString();
    if (this._mission != null) j.mission = this._mission;
    if (this._rewardMission != null) j.rewardMission = this._rewardMission;
    if (this._trials.length) j.trials = this._trials.map((t) => t.toJson());
    if (this._homeTimes.length) j.homeTimes = this._homeTimes.map((t) => t.toJson());
    if (this._ehon) j.ehon = this._ehon.toJson();
    if (this._repairShelf.length) j.repairShelf = this._repairShelf.map((r) => [r.kind, r.dial]);
    if (this._hints.size) j.hints = Object.fromEntries(this._hints);
    return j;
  }
}
