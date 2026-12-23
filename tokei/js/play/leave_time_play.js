// 第5章あそび③「でかける じかんに まにあう？」（lib/asobi/leave_time_play.dart を移したもの）。
// 画面を知らない。ほめたあとの間は update(dt) で進める（Flutter 版は画面の Timer だった）。

import { ClockModel, ClockHand } from '../clock/clock_model.js';
import { dialLabel } from '../clock/time_label.js';
import { Difficulty, DifficultyTracker } from '../progress/difficulty.js';
import { ProgressStore } from '../progress/progress_store.js';
import { HandFlash, withLookAtHand } from './wrong_hand.js';
import { AnswerResult } from './wake_sleep_play.js';
import { FiveStairsPlay } from './five_stairs_play.js';
import { FiveMinutesPlay } from './five_minutes_play.js';
import { SeededRandom, shuffle } from './random.js';
import { ShitakuTask } from './shitaku.js';

export { AnswerResult };

/** 「でかける じかんに まにあう？」の1組：おきる時刻、でかける時刻、したくと かかる分。 */
export class LeaveRound {
  /**
   * @param {{wake: number, leave: number, steps: Array<[object, number]>}} o
   *   wake おきる時刻（一日の中の分）、leave でかける時刻、steps したくと かかる分（順番どおり）。
   */
  constructor({ wake, leave, steps }) {
    this.wake = wake;
    this.leave = leave;
    this.steps = Object.freeze(steps.map((s) => Object.freeze([...s])));
    Object.freeze(this);
  }

  /** したくが ぜんぶ おわる時刻。 */
  get end() { return this.wake + this.steps.reduce((a, s) => a + s[1], 0); }

  /** まにあうか（おわる時刻が でかける時刻より前か同じ）。 */
  get inTime() { return this.end <= this.leave; }
}

/** 時刻表の1行（したくと、はじめ・おわりの時刻）。 */
export class LeaveRow {
  constructor(task, from, to) {
    this.task = task;
    this.from = from;
    this.to = to;
    Object.freeze(this);
  }
}

export const LeavePhase = Object.freeze({
  /** したくの おわる時刻まで、長い針を進める。 */
  setting: 'setting',
  /** 「まにあう？」に答える。 */
  judging: 'judging',
  /** 答えが合っていた（次の組を待つ）。 */
  praising: 'praising',
  /** ぜんぶ終わった。 */
  done: 'done',
});

/**
 * 第5章あそび③「でかける じかんに まにあう？」（支度の時刻表を作る）。
 *
 * おきる時刻から、きがえ・あさごはん・はみがきの分だけ長い針を進めて、時刻表を作る。
 * 最後に、でかける時刻に「まにあう？」を答える。まにあう組と まにあわない組が1つずつ。
 */
export class LeaveTimePlay {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'leave_time';
  /** 「まにあう？」のときのヒントの一言。 */
  static judgeHint = 'おわりの じかんと でかける じかんを くらべよう';
  static minuteSnap = 5;
  /** ほめてから次の組へ行くまで（秒。Flutter 版の LeaveTimeScreen.praise）。 */
  static praiseSeconds = 2.0;

  /** したくと かかる分（あさごはんは 15ふんか 20ぷん）。 */
  static stepsFor(breakfast) {
    return [[ShitakuTask.change, 10], [ShitakuTask.breakfast, breakfast], [ShitakuTask.teeth, 5]];
  }

  static label(minuteOfDay) { return dialLabel(minuteOfDay); }

  constructor({ rounds = null, random = null, progress = null, difficulty = null } = {}) {
    this._random = random ?? new SeededRandom();
    this._progress = progress ?? new ProgressStore();
    /**
     * 3段階の難易度。1＝あさごはん 15ふん・まにあうかの差が10ぷん（わかりやすい）、
     * 2＝あさごはん 15か20ぷん・差が5か10ぷん、3＝あさごはん 20ぷん・差が5ふん。
     */
    this.difficulty = difficulty ?? new DifficultyTracker({ activity: LeaveTimePlay.activity, store: this._progress });
    this.clock = new ClockModel();
    /** #74：まちがえたとき長い針を1回光らせる（update で進める）。 */
    this.flash = new HandFlash();
    /** ヒントの段階（0＝なし、1＝一言、2＝おわりの数字を光らせる）。いまの したくだけ。 */
    this._hint = 0;
    this._index = 0;
    /** できた時刻表の行。 */
    this._rows = [];
    this._phase = LeavePhase.setting;
    this._missed = false;
    /** 「まにあう？」でまちがえたか。 */
    this._judgedWrong = false;
    this._timer = 0;
    this._rounds = rounds ?? this._make();
    this._setUp();
  }

  get hint() { return this._hint; }
  get canHint() { return this._phase === LeavePhase.setting || this._phase === LeavePhase.judging; }

  showHint(level) {
    if (!this.canHint) return;
    if (level > this._hint) this._hint = level;
  }

  /** 光らせる数字（ヒント2のとき、いまの したくの おわりの長い針の行き先）。 */
  get glowNumber() {
    if (this._hint < 2 || this._phase !== LeavePhase.setting) return null;
    const n = Math.trunc(((this.now + this.step[1]) % 60) / 5);
    return n === 0 ? 12 : n;
  }

  get rounds() { return this._rounds; }
  get index() { return this._index; }
  get round() { return this._rounds[this._index]; }
  get rows() { return [...this._rows]; }

  /** いま進めている したく（setting のとき）。 */
  get step() { return this.round.steps[this._rows.length]; }

  /** いまの時刻（したくを始める時刻）。 */
  get now() { return this._rows.length === 0 ? this.round.wake : this._rows[this._rows.length - 1].to; }

  get phase() { return this._phase; }
  get missed() { return this._missed; }
  get judgedWrong() { return this._judgedWrong; }
  /** 長い針を動かせるか。 */
  get canDrag() { return this._phase === LeavePhase.setting; }

  _make() {
    // でかけるのは 8じ か 8じはん。まにあう組（5〜10ぷん まえに おわる）と、
    // まにあわない組（5〜10ぷん おくれる）を1つずつ、ばらばらの順で。
    const level = this.difficulty.level;
    const r = this._random;
    const bool = () => r.nextInt(2) === 1;
    const out = [];
    for (const late of shuffle([false, true], r)) {
      const leave = bool() ? 8 * 60 : 8 * 60 + 30;
      const breakfast = level === Difficulty.easy ? 15 : level === Difficulty.hard ? 20 : (bool() ? 15 : 20);
      const steps = LeaveTimePlay.stepsFor(breakfast);
      const total = steps.reduce((a, s) => a + s[1], 0);
      const gap = level === Difficulty.easy ? 10 : level === Difficulty.hard ? 5 : (bool() ? 5 : 10);
      const margin = gap * (late ? -1 : 1);
      out.push(new LeaveRound({ wake: leave - total - margin, leave, steps }));
    }
    return out;
  }

  _setUp() {
    this._rows = [];
    this._phase = LeavePhase.setting;
    this._setClock(this.round.wake);
    this._missed = false;
    this._judgedWrong = false;
    this._hint = 0;
    this._timer = 0;
  }

  _setClock(m) { this.clock.setTime(Math.trunc(m / 60), m % 60); }

  /** 案内の文。 */
  get message() {
    const r = this.round;
    const label = LeaveTimePlay.label;
    switch (this._phase) {
      case LeavePhase.setting: {
        if (this._hint > 0) return FiveMinutesPlay.hintSentence;
        if (this._missed) return withLookAtHand(ClockHand.minute, 'ながい はりは すうじ 1つで 5ふん。もう いちど');
        const [task, m] = this.step;
        const head = this._rows.length === 0 ? `${label(r.wake)}に おきたよ。\n` : '';
        return `${head}${task.label}は ${FiveStairsPlay.minuteLabel(m)}。おわる じかんまで ながい はりを すすめよう`;
      }
      case LeavePhase.judging:
        if (this._hint > 0) return LeaveTimePlay.judgeHint;
        if (this._judgedWrong) return `もう いちど みてみよう。おわりは ${label(r.end)}、でかけるのは ${label(r.leave)}`;
        return `でかけるのは ${label(r.leave)}。まにあう？`;
      case LeavePhase.praising:
        return r.inTime ? 'まにあうね！ いってきます！' : 'そう、まにあわないね。どうしたら まにあうかな？';
      default:
        return 'したくの じかんひょう、できたね！';
    }
  }

  /** いまの時計が、いまの したくの おわる時刻か。 */
  get matches() { return Math.abs(this.clock.totalMinutes - ((this.now + this.step[1]) % 720)) < 1e-6; }

  /** 「できた」を押したとき（setting）。 */
  answer() {
    if (this._phase !== LeavePhase.setting) return AnswerResult.ignored;
    const ok = this.matches;
    const to = this.now + this.step[1];
    const usedHint = this._hint > 0;
    if (!this._missed) {
      this._progress.recordAnswer({
        activity: LeaveTimePlay.activity,
        hour: Math.trunc(to / 60),
        minute: to % 60,
        correct: ok,
        usedHint,
      });
      if (ok) this.difficulty.onCorrect({ usedHint });
      else this.difficulty.onWrong();
    }
    if (!ok) {
      this._missed = true;
      this.flash.flash(ClockHand.minute);
      return AnswerResult.wrong;
    }
    this._rows.push(new LeaveRow(this.step[0], this.now, to));
    this._missed = false;
    this._hint = 0;
    if (this._rows.length >= this.round.steps.length) this._phase = LeavePhase.judging;
    return AnswerResult.correct;
  }

  /** 「まにあう／まにあわない」を答える。 */
  judge({ inTime }) {
    if (this._phase !== LeavePhase.judging) return AnswerResult.ignored;
    if (inTime !== this.round.inTime) {
      this._judgedWrong = true;
      this._hint = 0;
      return AnswerResult.wrong;
    }
    this._phase = LeavePhase.praising;
    this._timer = 0;
    return AnswerResult.correct;
  }

  /** ほめ終わったら次の組へ（最後なら終わり）。 */
  next() {
    if (this._phase !== LeavePhase.praising) return;
    if (this._index + 1 >= this._rounds.length) {
      this._phase = LeavePhase.done;
      return;
    }
    this._index++;
    this._setUp();
  }

  /** 時間を進める：光る針と、ほめてから次の組への間。 */
  update(dt) {
    this.flash.update(dt);
    if (this._phase !== LeavePhase.praising) return;
    this._timer += dt;
    if (this._timer >= LeaveTimePlay.praiseSeconds) this.next();
  }
}
