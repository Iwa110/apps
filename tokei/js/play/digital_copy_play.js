// ミニゲーム「デジタル まね」（lib/asobi/digital_copy_play.dart を移したもの）。
// 中身は「こえで とけい」（voice_clock_play.js の VoiceClockPlay）。デジタル表示を出すのは画面のしごと。

import { ProgressStore } from '../progress/progress_store.js';
import { VoiceClockPlay, VoiceQuestion, MatchPhase, AnswerResult } from './voice_clock_play.js';
import { NowTimePlay } from './now_time_play.js';

export { VoiceClockPlay, VoiceQuestion, MatchPhase, AnswerResult };

/** 問い q のデジタル表示の字（12時間、例 3:30・12:05）。 */
export function digitalOfQuestion(q) {
  const h = q.hour === 0 ? 12 : q.hour;
  return `${h}:${String(q.minute).padStart(2, '0')}`;
}

/**
 * ミニゲーム「デジタル まね」（C8 とけいひろば）。
 *
 * デジタル表示（例「3:30」）を見て、アナログ時計の長い針を回して同じ時刻に合わせる。1回5問。
 * 中身は「こえで とけい」（VoiceClockPlay）：出題と刻みは同じ（開いている章の刻み。
 * 第1章＝〜じ、第2章＝〜じはんも、第3章＝5分きざみも）。
 * ちがうのは問いの出し方だけ：時刻は声で言わず（VoiceClockPlay の speaksTime）、
 * 画面のデジタル表示を見て合わせる。合わせたあとは ほめる文で時刻を言う。
 * 3段階：やさしい＝答えの〜じから始めて針を置く数字を光らせる、ふつう＝12じから、
 * むずかしい＝答えと反対がわの時から（言い直しがないので始まりを遠くする）。
 * ヒント：1回目＝「：」の まえが なんじ（声は C11 の now.digital）、2回目＝数字を一瞬光らせる。
 */
export class DigitalCopyPlay {
  /** 記録と難易度の鍵、ひろばの札の id。 */
  static activity = 'digital_copy';
  static shownAsk = 'おなじ じかんに\nとけいを あわせよう';
  /** ヒントの一言（「：」の まえが なんじ。C11 と同じ文で、声もある）。 */
  static hint = NowTimePlay.digitalNote;

  constructor({ progress = null, chapter = null, random = null, count = 5, questions = null } = {}) {
    this.progress = progress ?? new ProgressStore();
    /** 中身（こえで とけい）。 */
    this.clock = new VoiceClockPlay({
      questions,
      random,
      count,
      chapter,
      progress: this.progress,
      name: DigitalCopyPlay.activity,
      shownAsk: DigitalCopyPlay.shownAsk,
      speaksTime: false,
      hintText: () => DigitalCopyPlay.hint,
    });
  }

  /** いまの問いのデジタル表示。 */
  get digital() { return digitalOfQuestion(this.clock.current); }

  update(dt) { this.clock.update(dt); }
}
