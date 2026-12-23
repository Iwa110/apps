// C7b つづきの チラ見せ（lib/ending/teaser_screen.dart と chapter_screen.dart の teaserSceneOf を移したもの）。
//
// 物語・あそびの途中で おしまいの時刻が来たとき、C7 の前に次の場面を1カットだけ見せる。
// 場面の文と声のあとに「つづきは また こんど！」を出し、少しして onDone（C7 へ）。
// 文が出てからは、タップでも先へ進める。場面そのものはタップで進まない。

import { scene, storyOf } from '../play/story_play.js';
import { ClockView } from '../clock/clock_view.js';
import { storyScreen } from './story_screen.js';
import { kidText } from '../ui/kid_text.js';
import { Loop } from '../ui/loop.js';
import { ensureEndingCss } from '../ending/ending_css.js';

/** あそびの途中で時間が来たときの C7b の場面。 */
export const waitingScene = scene('きなこと こむぎが\nつづきを まってるよ', { hour: 10, who: 'kinako' });

/**
 * C7b で見せる次の場面（1カット）。物語の途中なら物語の次の場面、
 * それ以外（物語の最後・あそびの途中）は2匹が つづきを待っている場面。
 * @param {number} chapter
 * @param {string} step ChapterStep（'story'・'play1' など）
 * @param {number} storyIndex 物語の いまの場面
 */
export function teaserSceneOf(chapter, step, storyIndex) {
  const story = storyOf(chapter);
  if (step === 'story' && storyIndex + 1 < story.length) return story[storyIndex + 1];
  return waitingScene;
}

/** 見せる時間の進み方（DOM なし）。 */
export class TeaserPlay {
  /** 場面を見せてから「つづきは また こんど！」を出すまで（秒）。 */
  static captionAfter = 3.5;
  /** 「つづきは また こんど！」を出してから C7 へ進むまで（秒）。 */
  static doneAfter = 3.0;
  static caption = 'つづきは また こんど！';

  constructor() {
    this._t = 0;
    this._done = false;
  }

  get caption() { return this._t >= TeaserPlay.captionAfter; }
  get done() { return this._done; }

  /** 進める。この呼び出しで終わったら true。 */
  update(dt) {
    if (this._done) return false;
    this._t += dt;
    if (this._t >= TeaserPlay.captionAfter + TeaserPlay.doneAfter) {
      this._done = true;
      return true;
    }
    return false;
  }

  /** 画面をタップした。文が出たあとだけ先へ進む。この呼び出しで終わったら true。 */
  tap() {
    if (this._done || !this.caption) return false;
    this._done = true;
    return true;
  }
}

/**
 * @param {object} app
 * @param {{scene: object, chapter?: number, onDone?: () => void}} o
 */
export function teaserScreen(app, { scene: sc = waitingScene, chapter = 1, onDone = null } = {}) {
  ensureEndingCss();
  const play = new TeaserPlay();
  const story = storyScreen(app, {
    scenes: [sc],
    minuteMarks: ClockView.minuteMarksFor(chapter),
    dayNight: ClockView.dayNightFor(chapter),
    onShelf: () => {},
  });
  const el = document.createElement('div');
  el.className = 'teaser-screen';
  // 場面は見せるだけ（押しても進まない・家ボタンや「つぎへ」も出さない）。
  story.el.classList.add('teaser-story');
  story.el.setAttribute('aria-hidden', 'false');
  el.appendChild(story.el);

  const cap = kidText(TeaserPlay.caption, { className: 'teaser-caption' });
  cap.style.display = 'none';
  el.appendChild(cap);

  const finish = () => onDone?.();
  el.addEventListener('click', () => { if (play.tap()) finish(); });

  let shownCaption = false;
  const loop = new Loop((dt) => {
    const ended = play.update(dt);
    if (play.caption && !shownCaption) {
      shownCaption = true;
      cap.style.display = '';
      app.sound.say(TeaserPlay.caption);
    }
    if (ended) finish();
  });

  return {
    el,
    play,
    story,
    onShow() { story.onShow(); loop.start(); },
    onHide() { loop.stop(); story.onHide(); },
    onBack() {},
  };
}

export function devScreen(app) {
  const p = new URLSearchParams(location.search);
  const chapter = Number(p.get('chapter') ?? 1) || 1;
  const sc = p.has('index') ? teaserSceneOf(chapter, 'story', Number(p.get('index'))) : waitingScene;
  return teaserScreen(app, { scene: sc, chapter, onDone: () => {} });
}
