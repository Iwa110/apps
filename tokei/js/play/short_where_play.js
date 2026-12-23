// 第2章あそび②：みじかい はりは どこ？（lib/asobi/short_where_play.dart を移したもの）。
// 画面を知らない。時間は update(dt) で進める。

import { ClockModel, mod } from '../clock/clock_model.js';
import { appNow } from '../clock/app_now.js';
import { Difficulty, DifficultyTracker } from '../progress/difficulty.js';
import { ProgressStore, TrialRecord } from '../progress/progress_store.js';
import { trialShortWhereKey } from '../parent/settings_keys.js';
import { AnswerResult } from './wake_sleep_play.js';
import { SeededRandom, shuffle as shuffleList } from './random.js';
import { MatchPhase } from './match_phase.js';

export { MatchPhase, AnswerResult };

/** 短い針を置く場所（「3じはん」なら 3の上・3と4のあいだ・4の上・9の上）。名前は検証の記録にも使う。 */
export const ShortSpot = Object.freeze({
  /** 「〜」の数字の上（3じはんなら3の上）。「〜じ ちょうど」の正解。 */
  on: 'on',
  /** 「〜」と次の数字のあいだ（3と4のあいだ）。「〜じはん」の正解。 */
  between: 'between',
  /** 次の数字の上（4の上）。 */
  next: 'next',
  /** 反対がわの数字の上（9の上）。やさしい段階で「次の上」のかわりに出す。 */
  far: 'far',
});

/** Dart の ShortSpot.values の順。 */
export const shortSpotValues = Object.freeze([ShortSpot.on, ShortSpot.between, ShortSpot.next, ShortSpot.far]);

const normalSpots = Object.freeze([ShortSpot.on, ShortSpot.between, ShortSpot.next]);
const easySpots = Object.freeze([ShortSpot.on, ShortSpot.between, ShortSpot.far]);

const label = (hour) => (mod(hour, 12) === 0 ? 12 : mod(hour, 12));

/**
 * 1問。「〜じはん」（長い針が6）か、むずかしい段階でまぜる「〜じ」（長い針が12）。
 * hour：「〜時」（1〜12）。half：「〜じはん」か（false なら「〜じ ちょうど」）。
 * spots：ならべる3つの場所（まぜる前）。
 */
export function shortWhereQuestion(hour, { half = true, spots }) {
  const s = Object.freeze([...spots]);
  return Object.freeze({
    hour,
    half,
    spots: s,
    get answer() { return half ? ShortSpot.between : ShortSpot.on; },
    /** 「3じはん」「5じ」。 */
    get label() { return `${label(hour)}じ${half ? 'はん' : ''}`; },
  });
}

/**
 * 第2章あそび②「みじかい はりは どこ？」。
 *
 * 「3じはん」と聞き、長い針が6を指した大きな時計を1つ出す。短い針の場所の候補
 * 「3の上」「3と4のあいだ」「4の上」を光る印で見せ、正しい印をタップする（A#84）。
 *
 * 難易度（3段階、DifficultyTracker）：
 * - 1（やさしい）：「〜じはん」だけ。まちがいの時計は「〜の上」と反対がわの数字の上（「次の上」を出さない）。
 * - 2（ふつう）：「〜じはん」だけ。「〜の上」「あいだ」「次の上」。
 * - 3（むずかしい）：ふつうの3問のうち1問を「〜じ ちょうど」（長い針12、正解は「〜の上」）にする。
 *
 * 検証のしかた（P5、trial）では、段階によらず「ふつう」で、1問目は3じはん。
 * ヒントは出さず、段階も変えず、1問ごとに TrialRecord を残す（第13週の「3時半」の検証）。
 * Flutter 版では試遊・テスター版のビルド（showDevTools）だけ。ここでは devTools で渡す。
 */
export class ShortWherePlay {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'short_where';
  static praiseSeconds = 1.5;
  static switchSeconds = 0.8;
  /** 段階2のヒントで正解の時計を光らせる時間（秒）。 */
  static peekSeconds = 0.9;
  /** ヒントの一言。 */
  static hintHalf = 'ながい はりが はんぶん まわると、みじかい はりも はんぶん すすむよ';
  static hintExact = 'ながい はりが 12の ときは、みじかい はりは すうじの うえ';

  /**
   * hours を渡すとその「〜時」の「〜じはん」（ふつう）で遊ぶ（テスト用）。
   * questions を渡すとその問題で遊ぶ（テスト用）。どちらもなければ段階で毎回つくる。
   * shuffle が false なら、ならびは問題の spots のまま（テスト用）。
   * devTools：検証のしかたを使える版か（Flutter 版の showDevTools。R#32）。true のときだけ
   * P5 の設定（trialShortWhereKey、初めは ON）を見る。
   */
  constructor({
    hours = null, questions = null, random = null, count = 3, shuffle = true,
    progress = null, difficulty = null, now = null, devTools = false,
  } = {}) {
    this._fixed = questions ?? (hours ? hours.map((h) => shortWhereQuestion(h, { spots: normalSpots })) : null);
    this._random = random ?? new SeededRandom();
    /** 1回に出す問題の数。 */
    this.count = count;
    this.shuffle = shuffle;
    /** 答えの記録先。 */
    this._store = progress ?? new ProgressStore();
    this._now = now ?? appNow;
    /** 段階の上げ下げ。 */
    this.difficulty = difficulty ?? new DifficultyTracker({ activity: ShortWherePlay.activity, store: this._store });
    /** 検証のしかたで遊ぶか（P5 の設定）。ヒントを出さず、1問ごとに TrialRecord を残す。 */
    this.trial = devTools && this._store.flag(trialShortWhereKey);

    /** この問題でえらんだ場所の順と、時計を押した回数（検証の記録）。 */
    this.picks = [];
    this._taps = 0;
    /** 左からならべる場所。問題ごとにまぜる。 */
    this.order = [...normalSpots];
    this._index = 0;
    /** 見せる時計（「〜じはん」なら長い針が6、「〜じ」なら12）。 */
    this.clock = new ClockModel();
    this._phase = MatchPhase.asking;
    /** 直前に選んだ場所。 */
    this._chosen = null;
    /** この問題でまちがえた場所（うすくして、もう選べないようにする）。 */
    this.wrong = new Set();
    /** 正解した問題（終わりの画面に「3じはん」などをならべる）。 */
    this.cleared = [];
    this._timer = 0;
    /** ヒントの段階。0=まだ、1=一言、2=一言に加えて正解の時計を光らせた。 */
    this._hintLevel = 0;
    this._peekTimer = null;

    this._questions = this._fixed ?? this._makeQuestions();
    this._showClock();
  }

  get taps() { return this._taps; }
  get questions() { return this._questions; }
  /** 問題の「〜時」（1〜12）。 */
  get hours() { return this._questions.map((q) => q.hour); }
  get index() { return this._index; }
  get current() { return this._questions[this._index]; }
  get hour() { return this.current.hour; }
  get phase() { return this._phase; }
  get chosen() { return this._chosen; }
  get hintLevel() { return this._hintLevel; }

  /** 正解の時計を光らせているか。光っているあいだはタップを受けない。 */
  get peeking() { return this._peekTimer != null; }

  /** 光の進み（0〜1）。 */
  get peekProgress() {
    return this.peeking ? clamp01(1 - this._peekTimer / ShortWherePlay.peekSeconds) : 0;
  }

  get canTap() { return this._phase === MatchPhase.asking && !this.peeking; }

  /** 正解したときの演出の進み（0〜1）。 */
  get praiseProgress() {
    return this._phase === MatchPhase.praising ? clamp01(this._timer / ShortWherePlay.praiseSeconds) : 0;
  }

  /** 場面を隠す幕の濃さ（0〜1）。 */
  get curtain() {
    if (this._phase !== MatchPhase.switching) return 0;
    const t = this._timer / ShortWherePlay.switchSeconds;
    return t < 0.5 ? t * 2 : (1 - t) * 2;
  }

  /** spot の場所の向き（ラジアン、12時が0）。短い針の向きに使う。 */
  angleOf(spot) { return ShortWherePlay.spotSteps(this.hour, spot) / 12 * 2 * Math.PI; }

  /** hour 時の問題で、spot が12から数字いくつぶんの向きか。 */
  static spotSteps(hour, spot) {
    const h = mod(hour, 12);
    switch (spot) {
      case ShortSpot.on: return h;
      case ShortSpot.between: return h + 0.5;
      case ShortSpot.next: return h + 1.0;
      default: return h + 6.0;
    }
  }

  /** spot の場所の言いかた（例「3と 4の あいだ」）。 */
  spotLabel(spot) { return ShortWherePlay.spotLabelOf(this.hour, spot); }

  /** hour 時の問題で、spot の場所の言いかた（P1 の検証の記録にも使う）。 */
  static spotLabelOf(hour, spot) {
    const h = label(hour);
    const n = label(hour + 1);
    switch (spot) {
      case ShortSpot.on: return `${h}の うえ`;
      case ShortSpot.between: return `${h}と ${n}の あいだ`;
      case ShortSpot.next: return `${n}の うえ`;
      default: return `${label(hour + 6)}の うえ`;
    }
  }

  get message() {
    const q = this.current;
    switch (this._phase) {
      case MatchPhase.asking: {
        if (this._hintLevel >= 1) return q.half ? ShortWherePlay.hintHalf : ShortWherePlay.hintExact;
        const c = this._chosen;
        if (c != null && this.wrong.has(c)) {
          return q.half
            ? 'ながい はりが はんぶん まわったから、\nみじかい はりも すこし うごくよ。もう いちど'
            : 'ながい はりが 12の ときは、\nみじかい はりは すうじの うえだよ。もう いちど';
        }
        return `${q.label}\nみじかい はりは どこ？`;
      }
      case MatchPhase.praising:
        return q.half
          ? `そう！ すうじと すうじの まんなか\n${q.label}`
          : `そう！ すうじの うえ\n${q.label}`;
      case MatchPhase.switching:
        return '';
      default:
        return 'みじかい はりは どこ？ ぜんぶ できたね！';
    }
  }

  /**
   * ヒントボタンが押されたときに呼ぶ（段階は HintCounter が決める）。
   * 検証のしかたでは何もしない。段階2は正解の時計を peekSeconds 秒光らせる。
   */
  showHint(level) {
    if (this.trial || this._phase !== MatchPhase.asking) return;
    if (level >= 2) {
      this._hintLevel = 2;
      this._peekTimer ??= ShortWherePlay.peekSeconds;
    } else if (this._hintLevel < 1) {
      this._hintLevel = 1;
    }
  }

  /** spot を選んだときに呼ぶ。 */
  choose(spot) {
    if (!this.canTap || !this.order.includes(spot)) return AnswerResult.ignored;
    this._taps++;
    if (this.wrong.has(spot)) return AnswerResult.ignored;
    this._chosen = spot;
    this.picks.push(spot);
    const q = this.current;
    const correct = spot === q.answer;
    this._store.recordAnswer({
      activity: ShortWherePlay.activity,
      hour: q.hour,
      minute: q.half ? 30 : 0,
      correct,
      usedHint: this._hintLevel > 0,
    });
    if (correct) {
      if (this.trial) {
        this._store.addTrial(new TrialRecord({
          at: this._now(),
          hour: label(q.hour),
          picks: [...this.picks],
          taps: this._taps,
        }));
      } else {
        this.difficulty.onCorrect({ usedHint: this._hintLevel > 0 });
      }
      this.cleared.push(q);
      this._phase = MatchPhase.praising;
      this._timer = 0;
      return AnswerResult.correct;
    }
    this.wrong.add(spot);
    if (!this.trial) this.difficulty.onWrong();
    return AnswerResult.wrong;
  }

  update(dt) {
    switch (this._phase) {
      case MatchPhase.asking: {
        const left = this._peekTimer;
        if (left == null) return;
        this._peekTimer = left - dt;
        if (this._peekTimer <= 0) this._peekTimer = null;
        return;
      }
      case MatchPhase.finished:
        return;
      case MatchPhase.praising:
        this._timer += dt;
        if (this._timer >= ShortWherePlay.praiseSeconds) {
          if (this._index + 1 >= this._questions.length) {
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
        const half = ShortWherePlay.switchSeconds / 2;
        // 幕がいちばん濃いところで次の問題にかえる。
        if (before < half && this._timer >= half) {
          this._index++;
          this._resetQuestion();
          this._showClock();
        }
        if (this._timer >= ShortWherePlay.switchSeconds) {
          this._phase = MatchPhase.asking;
          this._timer = 0;
        }
        return;
      }
    }
  }

  /** 終わったあとに「もう いちど」。問題をつくり直して1問目から。 */
  restart() {
    if (this._phase !== MatchPhase.finished) return;
    this._questions = this._fixed ?? this._makeQuestions();
    this._index = 0;
    this._phase = MatchPhase.asking;
    this._timer = 0;
    this._resetQuestion();
    this.cleared.length = 0;
    this._showClock();
  }

  _resetQuestion() {
    this._chosen = null;
    this.wrong.clear();
    this.picks.length = 0;
    this._taps = 0;
    this._hintLevel = 0;
    this._peekTimer = null;
  }

  /** 段階で問題をつくる。検証のしかたでは1問目3じはん・ふつう。 */
  _makeQuestions() {
    const level = this.trial ? Difficulty.normal : this.difficulty.level;
    let pool = shuffleList(Array.from({ length: 12 }, (_, i) => i + 1), this._random);
    if (this.trial) pool = [3, ...pool.filter((h) => h !== 3)];
    const spots = level <= Difficulty.easy ? easySpots : normalSpots;
    const list = pool.slice(0, this.count).map((h) => shortWhereQuestion(h, { spots }));
    if (level >= Difficulty.hard && list.length > 1) {
      // 1問目以外のどれか1問を「〜じ ちょうど」にする。
      const i = 1 + this._random.nextInt(list.length - 1);
      list[i] = shortWhereQuestion(list[i].hour, { half: false, spots: normalSpots });
    }
    return list;
  }

  _showClock() {
    this.clock.setTime(mod(this.hour, 12), this.current.half ? 30 : 0);
    this.order = [...this.current.spots];
    if (this.shuffle) shuffleList(this.order, this._random);
  }
}

/** 検証の記録の1行（例「12/9 19:05　3じはん　3の うえ → 3と 4の あいだ（押した回数 2）」）。 */
export function trialLine(t) {
  const at = t.at;
  const when = `${at.getMonth() + 1}/${at.getDate()} ${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`;
  const picks = [];
  for (const p of t.picks) {
    for (const s of shortSpotValues) if (s === p) picks.push(ShortWherePlay.spotLabelOf(t.hour, s));
  }
  return `${when}　${t.hour}じはん　${picks.join(' → ')}（押した回数 ${t.taps}）`;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
