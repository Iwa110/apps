// 第4章あそび②「あさの7じ」と「よるの7じ」を見分ける（lib/asobi/day_night_play.dart を移したもの）。
// 画面を知らない。時間は update(dt) で進める。
//
// 同じ「〜じ」の時計を2枚（あさの場面とおひさま／よるの場面とおつきさま）見せ、
// 「よるの 7じは どっち？」のように聞く。時計の針は同じで、ちがうのは朝か夜か。

import { HomeScene } from '../progress/home_time.js';
import { Difficulty, DifficultyTracker } from '../progress/difficulty.js';
import { ProgressStore } from '../progress/progress_store.js';
import { SeededRandom, shuffle } from './random.js';

/** 答えた結果。 */
export const DayNightResult = Object.freeze({ correct: 'correct', wrong: 'wrong', ignored: 'ignored' });

/** 「あさの7じ」と「よるの7じ」の1問。 */
export class DayNightQuestion {
  /**
   * @param {{hour: number, askNight: boolean, morning: object, night: object, nightOnLeft: boolean}} o
   * hour は文字盤の「〜じ」（1〜12、2枚とも同じ）。askNight は「よるの 〜じ」を聞くか。
   * morning・night は あさの場面と よるの場面。nightOnLeft は よるのカードが左か。
   */
  constructor({ hour, askNight, morning, night, nightOnLeft }) {
    this.hour = hour;
    this.askNight = askNight;
    this.morning = morning;
    this.night = night;
    this.nightOnLeft = nightOnLeft;
    Object.freeze(this);
  }

  /** 問題の文（例「よるの 7じは どっち？」）。 */
  get prompt() { return `${this.askNight ? 'よる' : 'あさ'}の ${this.hour}じは どっち？`; }

  /** 答えの24時間の時。 */
  get hour24() { return this.askNight ? this.hour + 12 : this.hour; }
}

export class DayNightPlay {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'day_night';
  /** 短い針が1時間ぶん進む秒数（G5：ゆっくり）。 */
  static introSecondsPerHour = 0.7;
  /** 針が止まってから聞くまでの間。 */
  static introRestSeconds = 0.6;
  /** 見せたあとの問い（声2本）。 */
  static lap1Prompt = 'いまは 1しゅうめ。あさ？ よる？';
  static lap2Prompt = 'いまは 2しゅうめ。あさ？ よる？';
  /** 出す時刻（朝にも夜にもある時刻）。 */
  static hours = Object.freeze([6, 7, 8, 9]);
  static morningScenes = Object.freeze([HomeScene.wake, HomeScene.breakfast, HomeScene.leave]);
  static nightScenes = Object.freeze([HomeScene.dinner, HomeScene.bath, HomeScene.sleep]);

  /**
   * @param {{questions?: DayNightQuestion[], random?: SeededRandom, count?: number, progress?: ProgressStore, intro?: boolean}} o
   * intro：#87 問題の前に、短い針が まわるのを見せるか（章では見せる）。
   * よるの問題は あさの 〜じ から1周して よるの 〜じ（2しゅうめ）まで、
   * あさの問題は 0じ（よなか）から あさの 〜じ（1しゅうめ）まで。
   * 見せ終わったら「いまは 2しゅうめ。あさ？ よる？」と聞く。
   */
  constructor({ questions = null, random = null, count = 4, progress = null, intro = false } = {}) {
    this.count = count;
    this.intro = intro;
    this._random = random ?? new SeededRandom();
    this._progress = progress ?? new ProgressStore();
    this._questions = Object.freeze(questions ? [...questions] : this._make());
    /**
     * 3段階の難易度。1＝カードに おひさま・おつきさまと朝夜の色、2＝色だけ（印なし）、
     * 3＝場面の絵だけ（色も印もなし）。
     */
    this.difficulty = new DifficultyTracker({ activity: DayNightPlay.activity, store: this._progress });
    this._introducing = intro;
    this._introT = 0;
    /** ヒントの段階（0＝なし、1＝印と一言、2＝正解のカードを光らせる）。 */
    this._hint = 0;
    this._index = 0;
    this._answered = false;
    /** いまの問題でまちがえたカード（true＝よる）。null ならまだ。 */
    this._wrong = null;
    this._finished = false;
  }

  get questions() { return this._questions; }
  get index() { return this._index; }
  get current() { return this._questions[this._index]; }
  /** いまの問題に正解して、次を待っているか。 */
  get answered() { return this._answered; }
  get wrongPick() { return this._wrong; }
  get finished() { return this._finished; }
  get hint() { return this._hint; }

  /** 針を まわして見せている間か（その間はカードを えらべない）。 */
  get introducing() { return this._introducing; }
  /** 見せはじめの時（24時間）。 */
  get introFrom() { return this.current.askNight ? this.current.hour : 0; }
  /** 見せ終わりの時（24時間）＝答えの時。 */
  get introTo() { return this.current.hour24; }

  /** いまの針の時（24時間、小数つき）。 */
  get introHour24() {
    const span = this.introTo - this.introFrom;
    const h = this.introFrom + this._introT / DayNightPlay.introSecondsPerHour;
    return h > this.introFrom + span ? this.introFrom + span : h;
  }

  /** 何しゅうめか（0〜12時が1、12〜24時が2）。 */
  get lap() { return (this._introducing ? this.introHour24 : this.introTo) < 12 ? 1 : 2; }

  /** 問題の文。針を見せたあとは 何しゅうめかで聞く。 */
  get prompt() {
    if (!this.intro) return this.current.prompt;
    return this.current.askNight ? DayNightPlay.lap2Prompt : DayNightPlay.lap1Prompt;
  }

  /** 時間を進める（針を見せている間だけ）。 */
  update(dt) {
    if (!this._introducing) return;
    this._introT += dt;
    const total = (this.introTo - this.introFrom) * DayNightPlay.introSecondsPerHour + DayNightPlay.introRestSeconds;
    if (this._introT >= total) this._introducing = false;
  }

  /** カードに おひさま・おつきさまの印を出すか（段階1、またはヒントの1段め）。 */
  get showMarks() { return this.difficulty.level <= Difficulty.easy || this._hint >= 1; }

  /** カードを朝・夜の色にするか（段階1・2、またはヒント）。 */
  get showColors() { return this.difficulty.level <= Difficulty.normal || this._hint >= 1; }

  /** ヒントの一言。 */
  get hintSentence() {
    return this.current.askNight ? 'よるは おつきさまが でているよ' : 'あさは おひさまが でているよ';
  }

  /** ヒントを出す（いまの問題だけ）。 */
  showHint(level) {
    if (this._answered || this._finished || this._introducing) return;
    if (level > this._hint) this._hint = level;
  }

  _make() {
    const r = this._random;
    const hs = shuffle([...DayNightPlay.hours], r);
    const list = [];
    for (let i = 0; i < this.count; i++) {
      list.push(new DayNightQuestion({
        hour: hs[i % hs.length],
        // 朝と夜を半分ずつ（順番はばらばら）。
        askNight: i % 2 === 0,
        morning: DayNightPlay.morningScenes[r.nextInt(DayNightPlay.morningScenes.length)],
        night: DayNightPlay.nightScenes[r.nextInt(DayNightPlay.nightScenes.length)],
        nightOnLeft: r.nextInt(2) === 1,
      }));
    }
    return shuffle(list, r);
  }

  /** カードを選ぶ。night は よるのカードを選んだか。 */
  pick({ night }) {
    if (this._answered || this._finished || this._introducing) return DayNightResult.ignored;
    const q = this.current;
    const ok = night === q.askNight;
    const usedHint = this._hint > 0;
    if (this._wrong == null) {
      // 1問につき、最初の答えだけを記録する。
      this._progress.recordAnswer({ activity: DayNightPlay.activity, hour: q.hour24, minute: 0, correct: ok, usedHint });
    }
    if (ok) {
      this._answered = true;
      if (this._wrong == null) this.difficulty.onCorrect({ usedHint });
      return DayNightResult.correct;
    }
    if (this._wrong == null) this.difficulty.onWrong();
    this._wrong = night;
    return DayNightResult.wrong;
  }

  /** 正解のあと、次の問題へ（最後なら終わり）。 */
  next() {
    if (!this._answered) return;
    this._answered = false;
    this._wrong = null;
    this._hint = 0;
    if (this._index + 1 >= this._questions.length) {
      this._finished = true;
      return;
    }
    this._index++;
    this._introducing = this.intro;
    this._introT = 0;
  }
}
