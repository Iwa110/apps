// P0 保護者ゲートの問題（lib/parent/parent_gate.dart の ParentGatePlay を移したもの）。DOM を使わない。
//
// GateMode.multiply：6〜9の段のかけ算（例「7 × 8 = ?」）を、数字のボタンで入力する。
// GateMode.kanji：「七 ・ 四 ・ 九」を見て、7→4→9 と順に押す。
// 4〜6歳には難しく、大人にはすぐ解ける。案内は漢字で書く（子どもが読めないように）。
// まちがえたら別の問題にかえる（同じ問題を総当たりで通らないように）。

import { SeededRandom } from '../play/random.js';

export const GateMode = Object.freeze({ multiply: 'multiply', kanji: 'kanji' });

/** 漢数字（ゲートで使うのは四〜九だけ。一・二・三は読める子がいるため）。 */
const kanji = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/** ゲートを閉じて開き直しても待ちは続く（ページを開いているあいだ）。 */
const lock = { until: null, missRun: 0 };

export class ParentGatePlay {
  /** 続けてまちがえるとこの回数で待つ（A#110）。 */
  static lockMisses = 3;
  /** 待つ長さ(秒)。 */
  static lockSeconds = 30;

  /** テスト用：待ちと、続けてまちがえた数を消す。 */
  static resetLock() {
    lock.until = null;
    lock.missRun = 0;
  }

  /** @param {{random?: {nextInt(n:number):number}, mode?: string, now?: () => Date}} o */
  constructor({ random = null, mode = GateMode.multiply, now = null } = {}) {
    this._random = random ?? new SeededRandom();
    this.mode = mode;
    this._now = now ?? (() => new Date());
    /** まちがえた回数（画面の案内に使う）。 */
    this.misses = 0;
    this._passed = false;
    this._input = '';
    this._newProblem();
  }

  /** 待っているあいだ、のこり何秒か（待っていなければ 0）。 */
  get lockLeftSeconds() {
    if (lock.until == null) return 0;
    const left = lock.until.getTime() - this._now().getTime();
    if (left <= 0) return 0;
    return Math.ceil(left / 1000);
  }

  /** 3回まちがえて待っているか。 */
  get locked() { return this.lockLeftSeconds > 0; }

  /** 正しい入力（数字の並び）。 */
  get answer() { return this.mode === GateMode.kanji ? this.digits.join('') : String(this.a * this.b); }

  get input() { return this._input; }
  get passed() { return this._passed; }

  /** 問題の文。 */
  get question() {
    return this.mode === GateMode.kanji ? this.digits.map((d) => kanji[d]).join(' ・ ') : `${this.a} × ${this.b} = ?`;
  }

  /** 問題の上の案内（保護者向け、漢字）。 */
  get guide() {
    return this.mode === GateMode.kanji
      ? '保護者の方へ\n次の数字を順に押してください'
      : '保護者の方へ\n次の計算の答えを入力してください';
  }

  /** 入力の表示（まだのけたは「＿」）。 */
  get inputText() { return this._input.padEnd(this.answer.length, '＿'); }

  _newProblem() {
    // かけ算は 6〜9 の段（答えは 36〜81 の2けた）。漢数字は 四〜九 を3つ。
    this.a = 6 + this._random.nextInt(4);
    this.b = 6 + this._random.nextInt(4);
    this.digits = [0, 1, 2].map(() => 4 + this._random.nextInt(6));
    this._input = '';
  }

  /** 数字のボタン。答えのけた数まで入ったら答え合わせ。戻り値は通ったか。 */
  digit(d) {
    const want = this.answer;
    if (this._passed || this.locked || this._input.length >= want.length) return this._passed;
    this._input += String(d);
    if (this._input.length === want.length) {
      if (this._input === want) {
        this._passed = true;
        lock.missRun = 0;
      } else {
        this.misses++;
        lock.missRun++;
        if (lock.missRun >= ParentGatePlay.lockMisses) {
          lock.missRun = 0;
          lock.until = new Date(this._now().getTime() + ParentGatePlay.lockSeconds * 1000);
        }
        this._newProblem();
      }
    }
    return this._passed;
  }

  /** 1文字けす。 */
  back() {
    if (this._input.length) this._input = this._input.slice(0, -1);
  }
}
