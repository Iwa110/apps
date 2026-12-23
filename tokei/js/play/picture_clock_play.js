// ミニゲーム「えで とけい」（lib/asobi/picture_clock_play.dart を移したもの）。
// 中身は「こえで とけい」（voice_clock_play.js の VoiceClockPlay）。場面の絵を出すのは画面のしごと。

import { homeScenes } from '../progress/home_time.js';
import { ProgressStore } from '../progress/progress_store.js';
import { VoiceClockPlay, VoiceQuestion, MatchPhase, AnswerResult } from './voice_clock_play.js';
import { SeededRandom, shuffle } from './random.js';

export { VoiceClockPlay, VoiceQuestion, MatchPhase, AnswerResult };

/** 1問。場面の絵と、その場面の時刻（12時からの分）。 */
export class PictureQuestion extends VoiceQuestion {
  constructor(scene, dial) {
    super(dial);
    this.scene = scene;
  }
}

/**
 * 場面 scene の時刻（12時からの分）。絵と時刻の対応は決まっている（HomeScene の時刻）。
 * 第1章は〜じ ちょうどだけなので、半の場面も〜じに丸める（7じはん → 7じ）。
 */
export function pictureDialOf(scene, chapter) {
  const minute = chapter >= 2 ? scene.minute : 0;
  return (scene.hour % 12) * 60 + minute;
}

/** 8場面からまぜて count 問（同じ場面は1回に1度だけ）。順番だけ偶然。 */
export function pictureQuestions({ chapter, random, count = 5 }) {
  const scenes = shuffle([...homeScenes], random);
  return scenes.slice(0, Math.min(count, scenes.length)).map((s) => new PictureQuestion(s, pictureDialOf(s, chapter)));
}

/**
 * ミニゲーム「えで とけい」（C8 とけいひろば）。
 *
 * 場面の絵（HomeScene の8枚）を見て、その場面の時刻に長い針を合わせる。1回5問。
 * 中身は「こえで とけい」（VoiceClockPlay）：声で「7じはん に してね」と言い、
 * 絵は時計のそばに出す。刻みは開いている章（第1章＝〜じ、第2章から＝〜じはんも）。
 */
export class PictureClockPlay {
  /** 記録と難易度の鍵、ひろばの札の id。 */
  static activity = 'picture_clock';
  static shownAsk = 'えを みて\nとけいを あわせよう';

  constructor({ progress = null, chapter = null, random = null, count = 5, questions = null } = {}) {
    this.progress = progress ?? new ProgressStore();
    const c = Math.min(3, Math.max(1, chapter ?? this.progress.unlockedChapter));
    const rnd = random ?? new SeededRandom();
    /** 中身（こえで とけい）。 */
    this.clock = new VoiceClockPlay({
      questions,
      makeQuestions: () => pictureQuestions({ chapter: c, random: rnd, count }),
      count,
      chapter: c,
      progress: this.progress,
      name: PictureClockPlay.activity,
      shownAsk: PictureClockPlay.shownAsk,
    });
  }

  /** いまの場面。 */
  get scene() { return this.clock.current.scene; }

  update(dt) { this.clock.update(dt); }
}
