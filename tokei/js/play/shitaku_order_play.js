// 第5章あそび①「したくの じゅんばん」（lib/asobi/shitaku_order_play.dart を移したもの）。
// 画面を知らない。並べ終えたあとの間は update(dt) で進める（Flutter 版は画面の Timer だった）。

import { dialLabel } from '../clock/time_label.js';
import { Difficulty, DifficultyTracker } from '../progress/difficulty.js';
import { ProgressStore } from '../progress/progress_store.js';
import { SeededRandom, shuffle } from './random.js';
import { ShitakuTask, ShitakuTime } from './shitaku.js';

/** 選んだ結果。 */
export const OrderResult = Object.freeze({ correct: 'correct', wrong: 'wrong', ignored: 'ignored' });

/**
 * 第5章あそび①「したくの じゅんばん」（着替え・ごはん・歯みがきを時刻に並べる）。
 *
 * したくのカード3枚に、それぞれの時刻の時計がついている。はやい時刻から順にタップして、
 * 上の「1・2・3」の枠に並べる。並べる順は時刻で決まる（したくの種類の順ではない）。
 * 1回に count 組。
 */
export class ShitakuOrderPlay {
  /** あそびの名前（記録の鍵）。 */
  static activity = 'shitaku_order';
  /** ヒントの一言。 */
  static hintSentence = 'いちばん はやい じかんは どれかな。みじかい はりから くらべよう';
  /** 並べ終えてから次の組に行くまで（秒。Flutter 版の ShitakuOrderScreen.praise）。 */
  static praiseSeconds = 1.6;
  /** 並べる したく（3つ）。 */
  static tasks = Object.freeze([ShitakuTask.change, ShitakuTask.breakfast, ShitakuTask.teeth]);
  /** はじめの時刻の候補（あさ 6じ30ぷん〜7じ30ぷん）。 */
  static firstTimes = Object.freeze([390, 400, 410, 420, 430, 440, 450]);
  /** となりの したくとの間（分。段階2）。 */
  static gaps = Object.freeze([10, 15, 20]);

  /** 時計の読み（例「7じ 15ふん」）。 */
  static label(t) { return dialLabel(t.minuteOfDay); }

  /**
   * rounds を渡すとその組で遊ぶ（テスト用）。progress を省くと、その場かぎりの記録先を使う。
   */
  constructor({ rounds = null, random = null, count = 2, progress = null, difficulty = null } = {}) {
    this._random = random ?? new SeededRandom();
    this.count = count;
    this._progress = progress ?? new ProgressStore();
    /**
     * 3段階の難易度。となりの したくとの間が、1＝30ぷん（〜じ・〜じはんだけ）、
     * 2＝10〜20ぷん、3＝5〜10ぷん（時計が にていて くらべにくい）。
     */
    this.difficulty = difficulty ?? new DifficultyTracker({ activity: ShitakuOrderPlay.activity, store: this._progress });
    /** ヒントの段階（0＝なし、1＝一言、2＝次のカードを光らせる）。いまの枠だけ。 */
    this._hint = 0;
    this._index = 0;
    /** 並べ終えたカード（枠の1から）。 */
    this._placed = [];
    this._finished = false;
    /** いまの枠でまちがえたカード。 */
    this._wrong = null;
    /** 並べ終えてからの秒。 */
    this._timer = 0;
    this._rounds = rounds ?? Array.from({ length: count }, () => this._make());
  }

  get hint() { return this._hint; }

  showHint(level) {
    if (this._finished || this.roundDone) return;
    if (level > this._hint) this._hint = level;
  }

  /** 光らせるカード（ヒント2のとき、次に置くカード）。 */
  get glowCard() { return this._hint >= 2 ? this.nextCard : null; }

  get _gaps() {
    const l = this.difficulty.level;
    if (l === Difficulty.easy) return [30];
    if (l === Difficulty.hard) return [5, 10];
    return ShitakuOrderPlay.gaps;
  }

  get _firsts() {
    return this.difficulty.level === Difficulty.easy ? [390, 420] : ShitakuOrderPlay.firstTimes;
  }

  /** 組ごとのカード（並んでいる順。左から）。 */
  get rounds() { return this._rounds; }
  get index() { return this._index; }
  /** いまの組のカード（左から）。 */
  get cards() { return this._rounds[this._index]; }
  get placed() { return [...this._placed]; }

  /** 正しい順（はやい時刻から）。 */
  get answer() { return [...this.cards].sort((a, b) => a.minuteOfDay - b.minuteOfDay); }

  /** 次に置くカード。 */
  get nextCard() { return this.roundDone ? null : this.answer[this._placed.length]; }

  /** いまの組を並べ終えたか。 */
  get roundDone() { return this._placed.length >= this.cards.length; }

  get finished() { return this._finished; }

  get wrongPick() { return this._wrong; }

  /** カードが置いてあるか。 */
  isPlaced(card) { return this._placed.includes(card); }

  _make() {
    const ts = shuffle([...ShitakuOrderPlay.tasks], this._random);
    const firsts = this._firsts;
    const gs = this._gaps;
    let t = firsts[this._random.nextInt(firsts.length)];
    const out = [];
    for (const task of ts) {
      out.push(new ShitakuTime(task, t));
      t += gs[this._random.nextInt(gs.length)];
    }
    return shuffle(out, this._random);
  }

  /** 案内の文。 */
  get message() {
    // 終わったあとも「したく できた！」のまま（Flutter 版は最初の問いの文に戻っていた）。
    if (this._finished || this.roundDone) return 'したく できた！';
    if (this._hint > 0) return ShitakuOrderPlay.hintSentence;
    const w = this._wrong;
    if (w != null) return `そっちは ${ShitakuOrderPlay.label(w)}。もっと はやいのが あるよ`;
    if (this._placed.length === 0) return 'はやい じかんから じゅんばんに ならべよう';
    const last = this._placed[this._placed.length - 1];
    return `${last.task.label}は ${ShitakuOrderPlay.label(last)}。つぎは どれ？`;
  }

  /** カードを選ぶ（card は cards の1つ）。 */
  pick(card) {
    if (this._finished || this.roundDone || card == null || this._placed.includes(card)) {
      return OrderResult.ignored;
    }
    const want = this.nextCard;
    const ok = card === want || card.equals(want);
    const usedHint = this._hint > 0;
    if (this._wrong == null) {
      // 枠ごとに、最初の答えだけを記録する。
      this._progress.recordAnswer({
        activity: ShitakuOrderPlay.activity,
        hour: want.hour,
        minute: want.minute,
        correct: ok,
        usedHint,
      });
      if (ok) this.difficulty.onCorrect({ usedHint });
      else this.difficulty.onWrong();
    }
    if (!ok) {
      this._wrong = card;
      return OrderResult.wrong;
    }
    this._wrong = null;
    this._hint = 0;
    this._placed.push(card);
    this._timer = 0;
    return OrderResult.correct;
  }

  /** 左から i 番目のカードを選ぶ。 */
  pickAt(i) { return this.pick(this.cards[i]); }

  /** 並べ終えたあと、次の組へ（最後なら終わり。終わりは並べたカードを残す）。 */
  next() {
    if (!this.roundDone || this._finished) return;
    if (this._index + 1 >= this._rounds.length) {
      this._finished = true;
      return;
    }
    this._placed = [];
    this._wrong = null;
    this._hint = 0;
    this._index++;
  }

  /** 時間を進める。並べ終えて praiseSeconds たったら次の組へ。 */
  update(dt) {
    if (this._finished || !this.roundDone) return;
    this._timer += dt;
    if (this._timer >= ShitakuOrderPlay.praiseSeconds) this.next();
  }
}
