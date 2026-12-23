// 章の流れ（lib/chapter/chapter_flow.dart を移したもの）。
// 物語 -> あそび3つ -> C5 できたカード。第2章からは物語の前に前の章の おさらいを1問。
// いまの場面を記録に保存し、ChapterFlow.resume で続きから始める（G6）。

import { ResumePoint } from '../progress/progress_store.js';

export const ChapterStep = Object.freeze(['review', 'story', 'play1', 'play2', 'play3', 'done']);

export class ChapterFlow {
  static hasReview(chapter) { return chapter >= 2 && chapter <= 5; }

  constructor({ chapter = 1, start = 'story', store, resumeScene = 0, now = () => new Date() }) {
    this.chapter = chapter;
    this._step = start;
    this.store = store;
    this.resumeScene = resumeScene;
    this._now = now;
    this._openedNext = false;
  }

  /** 保存してある続きの位置から始める。同じ章の続きがなければ最初から。 */
  static resume({ chapter = 1, store, now }) {
    const point = store.resumePoint;
    const first = ChapterFlow.hasReview(chapter) ? 'review' : 'story';
    if (!point || point.chapter !== chapter || !ChapterStep.includes(point.step) || point.step === 'done') {
      return new ChapterFlow({ chapter, store, start: first, now });
    }
    return new ChapterFlow({
      chapter, store, start: point.step, now, resumeScene: point.step === 'story' ? point.scene : 0,
    });
  }

  get step() { return this._step; }
  get isDone() { return this._step === 'done'; }
  get openedNext() { return this._openedNext; }
  get playNumber() { return { play1: 1, play2: 2, play3: 3 }[this._step] ?? null; }

  /** いまの場面を続きの位置として保存する。物語なら scene も残す。 */
  savePosition(scene = 0) {
    if (this.isDone) return;
    this.store.setResumePoint(new ResumePoint({
      chapter: this.chapter, step: this._step, scene: this._step === 'story' ? scene : 0,
    }));
  }

  /** 次の場面へ進む。C5 では何もしない。 */
  next() {
    if (this.isDone) return;
    this._step = ChapterStep[ChapterStep.indexOf(this._step) + 1];
    this.savePosition();
    if (this.isDone) {
      this.store.setResumePoint(null);
      this.store.setLastDone(this.chapter, this._now());
      const before = this.store.unlockedChapter;
      this.store.unlockChapter(this.chapter + 1);
      this._openedNext = this.store.unlockedChapter > before;
    }
  }
}
