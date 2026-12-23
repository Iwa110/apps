// ミニゲーム「デジタル まね」の画面（lib/asobi/digital_copy_game.dart を移したもの）。
// 画面の仕組みは「こえで とけい」と同じ（voice_clock_screen.js の voiceClockGame。5問おわると ごほうび画面）。
// デジタル表示（白い札の上の、暗い画面に光る字）を時計のそばに大きく出す。
// 時刻は声で言わないので「もう いちど きく」は出ない。

import { DigitalCopyPlay, digitalOfQuestion } from '../play/digital_copy_play.js';
import { place } from '../ui/stage.js';
import { voiceClockGame } from './voice_clock_screen.js';

/** デジタル表示の札。 */
function digitalCard() {
  const el = document.createElement('div');
  el.className = 'vc-digital';
  const screen = document.createElement('div');
  screen.className = 'vc-digital-screen';
  const digits = document.createElement('span');
  digits.className = 'vc-digital-digits clock-num';
  screen.appendChild(digits);
  el.appendChild(screen);
  return {
    el,
    layout(card) {
      if (!card) return;
      const h = card.h;
      place(el, card.cx - card.w / 2, card.cy - h / 2, card.w, h);
      el.style.borderRadius = `${h * 0.16}px`;
      el.style.borderWidth = `${Math.max(1, h * 0.02)}px`;
      el.style.boxShadow = `0 ${(h * 0.05).toFixed(1)}px 0 rgba(0,0,0,0.2)`;
      const inset = h * 0.12;
      place(screen, inset, inset, card.w - inset * 2, h - inset * 2);
      screen.style.borderRadius = `${h * 0.1}px`;
      screen.style.borderWidth = `${h * 0.04}px`;
      digits.style.fontSize = `${h * 0.42}px`;
    },
    draw(play) {
      const t = digitalOfQuestion(play.current);
      digits.textContent = t;
      el.setAttribute('aria-label', t);
    },
  };
}

/**
 * ミニゲーム「デジタル まね」（C8 とけいひろば から開く）。
 * @param {object} o onShelf・onDone・random（テスト用）・digital（テスト用の DigitalCopyPlay）。
 */
export function digitalCopyScreen(app, { onShelf, onDone = null, random = null, digital = null } = {}) {
  const dig = digital ?? new DigitalCopyPlay({ random, progress: app.store });
  const screen = voiceClockGame(app, {
    play: dig.clock,
    activity: DigitalCopyPlay.activity,
    kind: 'digital',
    extra: digitalCard(),
    className: 'digital-copy',
    onShelf,
    onDone,
  });
  screen.digital = dig;
  return screen;
}

/** 開発用：?screen=digital_copy_screen */
export function devScreen(app) {
  return digitalCopyScreen(app, { onShelf: () => {} });
}
