// ミニゲーム「えで とけい」の画面（lib/asobi/picture_clock_game.dart を移したもの）。
// 画面の仕組みは「こえで とけい」と同じ（voice_clock_screen.js の voiceClockGame。5問おわると ごほうび画面）。
// 場面の絵（白い札の上）と場面の名前を、時計のそばに出す。絵と時計は重ならない。

import { PictureClockPlay } from '../play/picture_clock_play.js';
import { img, illust, place } from '../ui/stage.js';
import { setKidText } from '../ui/kid_text.js';
import { voiceClockGame, sceneLabelSize } from './voice_clock_screen.js';

/** 場面の絵の札（白いカードの上の絵と、その下の名前）。 */
function sceneCard() {
  const el = document.createElement('div');
  el.className = 'vc-scene';
  const paper = document.createElement('div');
  paper.className = 'vc-scene-paper';
  const art = img(illust('scene_wake'), '', 'vc-scene-art');
  paper.appendChild(art);
  const word = document.createElement('p');
  word.className = 'vc-scene-word';
  el.append(paper, word);
  let W = 0;
  return {
    el,
    layout(card, w) {
      W = w;
      if (!card) return;
      place(el, card.cx - card.w / 2, card.cy - card.h / 2, card.w);
      paper.style.width = `${card.w}px`;
      paper.style.height = `${card.h}px`;
      paper.style.borderRadius = `${card.w * 0.1}px`;
      paper.style.padding = `${card.w * 0.06}px`;
      word.dataset.baseSize = `${sceneLabelSize(W).toFixed(1)}px`;
      word.style.fontSize = word.dataset.baseSize;
    },
    draw(play) {
      const scene = play.current.scene;
      const src = illust(scene.illust);
      if (!art.src.endsWith(src)) art.src = src;
      art.alt = scene.label;
      art.removeAttribute('aria-hidden');
      setKidText(word, scene.label);
    },
  };
}

/**
 * ミニゲーム「えで とけい」（C8 とけいひろば から開く）。
 * @param {object} o onShelf・onDone・random（テスト用）・picture（テスト用の PictureClockPlay）。
 */
export function pictureClockScreen(app, { onShelf, onDone = null, random = null, picture = null } = {}) {
  const pic = picture ?? new PictureClockPlay({ random, progress: app.store });
  const screen = voiceClockGame(app, {
    play: pic.clock,
    activity: PictureClockPlay.activity,
    kind: 'picture',
    extra: sceneCard(),
    className: 'picture-clock',
    onShelf,
    onDone,
  });
  screen.picture = pic;
  return screen;
}

/** 開発用：?screen=picture_clock_screen */
export function devScreen(app) {
  return pictureClockScreen(app, { onShelf: () => {} });
}
