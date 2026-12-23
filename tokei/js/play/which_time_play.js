// ミニゲーム「どの じこく？」と、章の前の「まえの おさらい！」（lib/asobi/which_time_play.dart を移したもの）。
// 画面を知らない。時間は update(dt) で進める。

import { ClockModel } from '../clock/clock_model.js';
import { dialLabel } from '../clock/time_label.js';
import { Difficulty, DifficultyTracker } from '../progress/difficulty.js';
import { ProgressStore } from '../progress/progress_store.js';
import { HandFlash, withLookAtHand, withPraise, praiseFocusOf, PraiseFocus, wrongHandOf } from './wrong_hand.js';
import { AnswerResult } from './wake_sleep_play.js';
import { SeededRandom, shuffle } from './random.js';
import { MatchPhase } from './match_phase.js';

export { MatchPhase, AnswerResult };

/** 場面の絵の札（絵は assets/illust/scene_<id>.svg）。時刻は決まっている（偶然要素なし）。 */
export function whichScene(id, word, dial) {
  return Object.freeze({ id, word, dial });
}

/** 場面の札。第1章の物語・あそびで出てきた生活の時刻（〜時ちょうど）。 */
export const whichScenes = Object.freeze([
  whichScene('wake', 'おきる', 7 * 60),
  whichScene('lunch', 'おひるごはん', 0),
  whichScene('snack', 'おやつ', 3 * 60),
  whichScene('sleep', 'ねる', 8 * 60),
]);

/** 問題の種類。どの章の読み方か。 */
export const WhichKind = Object.freeze({
  /** 〜時ちょうど（第1章）。 */
  hour: 'hour',
  /** 〜時半（第2章）。 */
  half: 'half',
  /** 5分きざみ（第3章）。 */
  five: 'five',
  /** 場面の絵（〜時ちょうど）。 */
  scene: 'scene',
});

/** Dart の WhichKind.values の順（index に使う）。 */
export const whichKinds = Object.freeze([WhichKind.hour, WhichKind.half, WhichKind.five, WhichKind.scene]);
export const kindIndex = (kind) => whichKinds.indexOf(kind);

/** 札 c のデジタル表示（3:30）。 */
export function digitalOf(c) {
  const h = Math.trunc(c / 60) % 12;
  return `${h === 0 ? 12 : h}:${String(c % 60).padStart(2, '0')}`;
}

/** 場面の札なら、時刻 c の場面。 */
export function sceneOf(c) {
  return whichScenes.find((s) => s.dial === c) ?? null;
}

/**
 * 1問。時計が指す時刻と、ならべる3つの札。
 * dial: 時計の時刻（12時からの分、0〜719）。
 * choices: ならべる札の時刻（正解をふくむ3つ、まぜる前。正解が先頭）。
 */
export function whichQuestion(dial, kind, choices) {
  return Object.freeze({
    dial,
    kind,
    choices: Object.freeze([...choices]),
    get hour() { return Math.trunc(dial / 60) === 0 ? 12 : Math.trunc(dial / 60); },
    get minute() { return dial % 60; },
    /** 「3じはん」。 */
    get label() { return dialLabel(dial); },
  });
}

const at = (h, m) => (h % 12) * 60 + m;

/**
 * 時刻 dial の札（正解が先頭）。まちがいの札は、その読み方でよくある読みちがい。
 * 〜時：となりの時。〜時半：次の時の半（短い針の読みちがい）と〜時ちょうど。
 * 5分きざみ：長い針の数字のまま（3:03）と5分となり。
 * やさしい・むずかしいは level で変える（クラスの説明）。
 */
export function choicesFor(dial, kind, { level = Difficulty.normal } = {}) {
  const h = Math.trunc(dial / 60);
  const m = dial % 60;
  if (level <= Difficulty.easy) {
    switch (kind) {
      case WhichKind.hour: return [dial, at(h + 4, 0), at(h + 8, 0)];
      case WhichKind.half: return [dial, at(h + 4, 30), at(h + 8, 0)];
      case WhichKind.five: return [dial, at(h, m + 20 <= 55 ? m + 20 : m - 20), at(h + 4, m)];
      default: break;
    }
  }
  if (level >= Difficulty.hard) {
    switch (kind) {
      case WhichKind.half: return [dial, at(h + 1, 30), at(h + 11, 30)];
      case WhichKind.five: return [dial, at(h, m + 5 <= 55 ? m + 5 : m - 5), at(h + 1, m)];
      default: break;
    }
  }
  switch (kind) {
    case WhichKind.hour:
      return [dial, at(h + 11, 0), at(h + 1, 0)];
    case WhichKind.half:
      return [dial, at(h + 1, 30), at(h, 0)];
    case WhichKind.five: {
      const n = Math.trunc(m / 5);
      const next = m + 5 <= 55 ? m + 5 : m - 5;
      return [dial, at(h, n), at(h, next)];
    }
    default:
      return [dial, ...whichScenes.filter((s) => s.dial !== dial).map((s) => s.dial).slice(0, 2)];
  }
}

const fiveMinutes = [5, 10, 15, 20, 25, 35, 40, 45, 50, 55];

/**
 * ミニゲーム「どの じこく？」（C8 とけいひろば、無料）。
 *
 * アナログ時計を見て、デジタル表示か場面の絵の札3枚から同じ時刻を選ぶ。1回5問。
 * 遊べる章（開いた章）の読み方の範囲で出題する：第1章＝〜時、第2章＝〜時半も、
 * 第3章＝5分きざみも。5問のうち2問（2・4問め）は場面の絵の札。
 *
 * 難易度（3段階、DifficultyTracker）は、デジタルの札のまちがいの選び方を変える：
 * - 1（やさしい）：時刻が大きくはなれた札（4時間ちがい・20ふんちがい）。
 * - 2（ふつう）：よくある読みちがい（choicesFor）。
 * - 3（むずかしい）：短い針の読みちがいを両がわから（前後の時の半、次の時の同じ分）。
 * 場面の札はどの段階も同じ。
 * ヒント：1回目＝一言、2回目＝正しい札を一瞬光らせる。
 */
export class WhichTimePlay {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'which_time';
  /** 「まえの おさらい！」の声（#145）。 */
  static reviewLine = 'まえの おさらい！';
  static praiseSeconds = 2.5; // #75：ほめる声＋時刻の文が入る間
  static switchSeconds = 0.8;
  /** 段階2で光らせる時間（秒）。 */
  static peekSeconds = 0.9;

  /**
   * questions を渡すとその問題で遊ぶ（テスト用）。なければ毎回つくる。
   * chapter は出題の範囲（省略すると開いている章、最大3）。
   */
  constructor({
    questions = null, random = null, count = 5, shuffle: doShuffle = true, chapter = null,
    progress = null, difficulty = null, review = false,
  } = {}) {
    this._fixed = questions;
    this._random = random ?? new SeededRandom();
    /** 記録の口（ごほうび画面で ずかん を見るときに使う）。 */
    this.progress = progress ?? new ProgressStore();
    /** 段階の上げ下げ。 */
    this.difficulty = difficulty ?? new DifficultyTracker({ activity: WhichTimePlay.activity, store: this.progress });
    /** 1回に出す問題の数。 */
    this.count = count;
    this.shuffle = doShuffle;
    /** 出題の範囲（1〜3）。 */
    this.chapter = Math.min(3, Math.max(1, chapter ?? this.progress.unlockedChapter));
    /** 章の前の おさらいか（はじめの一言に reviewLine を付ける）。 */
    this.review = review;

    this.clock = new ClockModel();
    /** 左（縦長では上）からならべる札の時刻。問題ごとにまぜる。 */
    this.order = [];
    /** この問題でまちがえた札（うすくして、もう選べないようにする）。 */
    this.wrong = new Set();
    /** 正解した問題（ごほうび画面にならべる）。 */
    this.cleared = [];
    /** #74：直前のまちがいで ちがった針と、その針を1回光らせる。 */
    this._missHand = null;
    this.flash = new HandFlash();

    this._index = 0;
    this._phase = MatchPhase.asking;
    this._timer = 0;
    this._hintLevel = 0;
    this._peekTimer = null;

    this._questions = this._fixed ?? this._makeQuestions();
    this._show();
  }

  /** #145：章の前の「まえの おさらい！」（1問）。前の章 fromChapter の読み方から。 */
  static review(fromChapter, { random = null, progress = null } = {}) {
    const r = random ?? new SeededRandom();
    const kind = fromChapter === 1 ? WhichKind.hour : fromChapter === 2 ? WhichKind.half : WhichKind.five;
    const h = 1 + r.nextInt(11);
    const m = kind === WhichKind.half ? 30 : kind === WhichKind.five ? 5 * (1 + r.nextInt(11)) : 0;
    const dial = h * 60 + m;
    return new WhichTimePlay({
      questions: [whichQuestion(dial, kind, choicesFor(dial, kind))],
      count: 1,
      random: r,
      progress,
      review: true,
    });
  }

  /** ヒントの一言（読み方ごと）。 */
  static hintSentence(kind) {
    switch (kind) {
      case WhichKind.half: return 'ながい はりが 6なら「はん」だよ';
      case WhichKind.five: return 'ながい はりの すうじまで、\n5、10、15と かぞえよう';
      default: return 'みじかい はりが さしている\nすうじを よもう';
    }
  }

  /** まちがえたときの一言（叱らず、見るところを言う）。 */
  static wrongSentence(kind) {
    switch (kind) {
      case WhichKind.half: return 'みじかい はりは すうじの あいだ。\nまえの すうじを よもう。';
      case WhichKind.five: return 'ながい はりの すうじを 5ずつ かぞえてみよう。';
      default: return 'みじかい はりの すうじを みてみよう。';
    }
  }

  get questions() { return this._questions; }
  get index() { return this._index; }
  get current() { return this._questions[this._index]; }
  get phase() { return this._phase; }
  get canTap() { return this._phase === MatchPhase.asking; }
  get canHint() { return this._phase === MatchPhase.asking; }

  /** ヒントの段階。0=まだ、1=一言、2=一言に加えて正しい札を光らせた。 */
  get hintLevel() { return this._hintLevel; }
  /** この問題でヒントを使ったか（記録と難易度に使う）。 */
  get usedHint() { return this._hintLevel > 0; }
  /** 正しい札を光らせているか。 */
  get peeking() { return this._peekTimer != null; }
  /** 光の強さ（1から0へ）。 */
  get peekProgress() {
    return this.peeking ? Math.min(1, Math.max(0, this._peekTimer / WhichTimePlay.peekSeconds)) : 0;
  }

  /** 正解をほめている演出の進み（0〜1）。 */
  get praiseProgress() {
    return this._phase === MatchPhase.praising ? Math.min(1, this._timer / WhichTimePlay.praiseSeconds) : 0;
  }

  /** 分の目もりを出すか（第3章の範囲から）。 */
  get minuteMarks() { return this.chapter >= 3; }

  /** 場面を隠す幕の濃さ（0〜1）。 */
  get curtain() {
    if (this._phase !== MatchPhase.switching) return 0;
    const t = this._timer / WhichTimePlay.switchSeconds;
    return t < 0.5 ? t * 2 : (1 - t) * 2;
  }

  get message() {
    const q = this.current;
    switch (this._phase) {
      case MatchPhase.asking: {
        if (this._hintLevel >= 1) return WhichTimePlay.hintSentence(q.kind);
        if (this.wrong.size > 0) {
          return withLookAtHand(this._missHand, `${WhichTimePlay.wrongSentence(q.kind)}\nもう いちど`);
        }
        const ask = q.kind === WhichKind.scene ? 'この じかんに することは どれ？' : 'この とけいは どれ？';
        return this.review ? `${WhichTimePlay.reviewLine}\n\n${ask}` : ask;
      }
      case MatchPhase.praising: {
        const s = sceneOf(q.dial);
        return withPraise(
          praiseFocusOf(PraiseFocus.look, this.flash.missed),
          q.kind === WhichKind.scene && s != null ? `そう！ ${q.label}は ${s.word} じかん` : `そう！ ${q.label}`,
        );
      }
      case MatchPhase.switching:
        return '';
      default:
        return 'ぜんぶ できたね！';
    }
  }

  /** ヒントボタンが押されたときに呼ぶ（段階は HintCounter が決める）。 */
  showHint(level) {
    if (!this.canHint) return;
    if (level >= 2) {
      this._hintLevel = 2;
      this._peekTimer ??= WhichTimePlay.peekSeconds;
    } else if (this._hintLevel < 1) {
      this._hintLevel = 1;
    }
  }

  _resetHint() {
    this._hintLevel = 0;
    this._peekTimer = null;
  }

  /** i 番目の札を選んだときに呼ぶ。 */
  choose(i) {
    if (!this.canTap || i < 0 || i >= this.order.length) return AnswerResult.ignored;
    const c = this.order[i];
    if (this.wrong.has(c)) return AnswerResult.ignored;
    const q = this.current;
    const correct = c === q.dial;
    this.progress.recordAnswer({
      activity: WhichTimePlay.activity,
      hour: q.hour,
      minute: q.minute,
      correct,
      usedHint: this.usedHint,
    });
    if (!correct) {
      this.wrong.add(c);
      // #74：選んだ札の時刻とくらべて、ちがった針。
      this._missHand = wrongHandOf({
        hour: Math.trunc(c / 60),
        minute: c % 60,
        answerHour: Math.trunc(q.dial / 60),
        answerMinute: q.minute,
      });
      if (this._missHand != null) this.flash.flash(this._missHand);
      this.difficulty.onWrong();
      return AnswerResult.wrong;
    }
    this.difficulty.onCorrect({ usedHint: this.usedHint });
    this.cleared.push(q);
    this._phase = MatchPhase.praising;
    this._timer = 0;
    return AnswerResult.correct;
  }

  update(dt) {
    this.flash.update(dt);
    switch (this._phase) {
      case MatchPhase.asking: {
        const left = this._peekTimer;
        if (left == null) return;
        this._peekTimer = left - dt <= 0 ? null : left - dt;
        return;
      }
      case MatchPhase.finished:
        return;
      case MatchPhase.praising:
        this._timer += dt;
        if (this._timer >= WhichTimePlay.praiseSeconds) {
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
        const half = WhichTimePlay.switchSeconds / 2;
        if (before < half && this._timer >= half) {
          this._index++;
          this.flash.reset();
          this._show();
        }
        if (this._timer >= WhichTimePlay.switchSeconds) {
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
    this.flash.reset();
    this._phase = MatchPhase.asking;
    this._timer = 0;
    this.cleared.length = 0;
    this._show();
  }

  _show() {
    const q = this.current;
    this.clock.setTime(Math.trunc(q.dial / 60), q.minute);
    this.wrong.clear();
    this._resetHint();
    this.order = [...q.choices];
    if (this.shuffle) shuffle(this.order, this._random);
  }

  _makeQuestions() {
    const scenes = shuffle([...whichScenes], this._random);
    // 場面の問題の時刻は先に決めておき、デジタルの問題と重ねない。
    const used = new Set();
    for (let i = 1; i < this.count; i += 2) used.add(scenes[Math.trunc(i / 2) % scenes.length].dial);
    const list = [];
    for (let i = 0; i < this.count; i++) {
      if (i % 2 === 1) {
        const s = scenes[Math.trunc(i / 2) % scenes.length];
        const others = shuffle(whichScenes.filter((o) => o.dial !== s.dial).map((o) => o.dial), this._random);
        list.push(whichQuestion(s.dial, WhichKind.scene, [s.dial, others[0], others[1]]));
        continue;
      }
      // 開いた章の読み方から1つ（新しい章だけにかたよらない）。
      const kind = whichKinds[this._random.nextInt(this.chapter)];
      let dial;
      do {
        const h = this._random.nextInt(12);
        const m = kind === WhichKind.half ? 30 : kind === WhichKind.five ? fiveMinutes[this._random.nextInt(10)] : 0;
        dial = h * 60 + m;
      } while (used.has(dial));
      used.add(dial);
      list.push(whichQuestion(dial, kind, choicesFor(dial, kind, { level: this.difficulty.level })));
    }
    return list;
  }
}
