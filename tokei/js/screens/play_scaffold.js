// あそび・物語の画面の共通の枠：全画面の舞台、左上の家ボタン、右下のヒント。
// 章の途中の家ボタンは「たなに もどる？」を出し、たなを選んだら onShelf。

import { createStage } from '../ui/stage.js';
import { homeButton, askGoShelf, hintButtons } from '../ui/buttons.js';
import { Loop } from '../ui/loop.js';

export function playScaffold(app, { onLayout, onTick, onShelf, hint = null, background = null }) {
  const el = document.createElement('div');
  el.className = 'play-screen';
  if (background) el.style.background = background;
  const stage = createStage(onLayout);
  el.appendChild(stage.el);

  const home = homeButton(async () => {
    if (await askGoShelf(app)) onShelf?.();
  });
  home.classList.add('corner-home');
  el.appendChild(home);

  let hintEl = null;
  if (hint) {
    hintEl = hintButtons(app, hint.counter, hint.onHint);
    hintEl.classList.add('corner-hint');
    el.appendChild(hintEl);
  }

  const loop = new Loop((dt) => onTick(dt));
  return {
    el,
    stage,
    hintEl,
    start() { loop.start(); },
    stop() { loop.stop(); stage.dispose(); },
    async back() { if (await askGoShelf(app)) onShelf?.(); },
  };
}
