// 子どもの画面の共通ボタン（家・ヒント・もう一度きく）と「たなに もどる？」。
// lib/home/home_button.dart・lib/hint/hint_button.dart を移したもの。

import { icons } from './icons.js';
import { kidText } from './kid_text.js';

/** はじめの1回だけの案内の声（R#17）。 */
export const hintFirstLine = 'こまったら ここを おしてね';
/** ヒントの案内を聞いたか（1回だけ）。 */
export const hintIntroKey = 'hint_intro_said';

function button(className, label, html) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.setAttribute('aria-label', label);
  b.innerHTML = html;
  return b;
}

/** 子どもの画面の「もどる」（家の絵の小さい丸ボタン、左上）。 */
export function homeButton(onPressed) {
  const b = button('btn-home', 'もどる', icons.home(26));
  b.addEventListener('click', onPressed);
  return b;
}

/** 章の途中の家ボタン。押すと「たなに もどる？」の2択を出し、たなを選んだら onShelf。 */
export function chapterHomeButton(app, onShelf) {
  return homeButton(async () => {
    if (await askGoShelf(app)) onShelf();
  });
}

/** 「たなに もどる？」の2択。つづけるを大きく、たなを小さく。true ならたなへ。 */
export function askGoShelf(app) {
  const question = 'たなに もどる？';
  return new Promise((done) => {
    const back = document.createElement('div');
    back.className = 'dialog-back';
    const card = document.createElement('div');
    card.className = 'dialog-card';
    card.setAttribute('role', 'dialog');
    card.appendChild(kidText(question, { className: 'dialog-q' }));
    const row = document.createElement('div');
    row.className = 'dialog-row';
    const shelf = document.createElement('button');
    shelf.type = 'button';
    shelf.className = 'btn-shelf';
    shelf.appendChild(kidText('たな', { tag: 'span' }));
    const stay = document.createElement('button');
    stay.type = 'button';
    stay.className = 'btn-stay';
    stay.appendChild(kidText('つづける', { tag: 'span' }));
    row.append(shelf, stay);
    card.appendChild(row);
    back.appendChild(card);
    const close = (v) => {
      back.remove();
      done(v);
    };
    shelf.addEventListener('click', () => close(true));
    stay.addEventListener('click', () => close(false));
    document.body.appendChild(back);
    app.sound.say(question);
  });
}

/** R#11：いまの問題の声を もう一度 聞く（青いスピーカー）。 */
export function replayButton(app) {
  const b = button('btn-replay', 'もう一度 きく', icons.speaker(32));
  b.addEventListener('click', () => app.sound.replay());
  return b;
}

/**
 * こまったら ヒント（黄色い丸に電球、下に「ヒント」）と、左にスピーカー。
 * 押すと counter.press() で回数を1増やし、その段階（1 か 2）を onHint に渡す。
 * アプリで はじめて出たときだけ、前の声が終わってから「こまったら ここを おしてね」。
 */
export function hintButtons(app, counter, onHint) {
  const wrap = document.createElement('div');
  wrap.className = 'hint-row';
  const hint = document.createElement('button');
  hint.type = 'button';
  hint.className = 'btn-hint';
  hint.setAttribute('aria-label', 'ヒント');
  const circle = document.createElement('span');
  circle.className = 'hint-circle';
  circle.innerHTML = icons.bulb(34);
  hint.append(circle, kidText('ヒント', { tag: 'span', className: 'hint-label' }));
  hint.addEventListener('click', () => {
    app.sound.se('tap');
    onHint(counter.press());
  });
  wrap.append(replayButton(app), hint);

  const store = app.store;
  if (!store.flag(hintIntroKey, false)) {
    store.setFlag(hintIntroKey, true);
    let waited = 0;
    const t = setInterval(() => {
      waited += 500;
      if (!wrap.isConnected && waited > 1000) { clearInterval(t); return; }
      if (waited < 1500) return;
      if (app.sound.speaking && waited < 10000) return;
      clearInterval(t);
      if (wrap.isConnected) app.sound.say(hintFirstLine);
    }, 500);
  }
  return wrap;
}
