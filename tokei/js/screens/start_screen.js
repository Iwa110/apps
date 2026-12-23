// C1 スタート（lib/home/start_screen.dart・tower_nudge.dart を移したもの）。
// とけいひろば の絵。どこを押しても本棚（C2）へ。3秒さわらないと、とけいだいに輪が出て
// 「とけいだいを おしてね」。
// W2 では右上の大人マーク（保護者の画面）と左上の「いまは なんじ？」はまだ出さない（W3・W5）。

import { PlazaView, plazaLayoutFor, towerOn } from '../illust/plaza_view.js';
import { createStage } from '../ui/stage.js';
import { Loop } from '../ui/loop.js';

export const towerNudgeLine = 'とけいだいを おしてね';
const nudgeAfter = 3000;

export function startScreen(app, { onOpen }) {
  const el = document.createElement('div');
  el.className = 'start-screen';
  let plaza;
  let ring;
  let size = [0, 0];
  let idle = 0;
  let nudge = false;
  let nudgeT = 0;
  let voice = 0;

  const stage = createStage((w, h) => {
    size = [w, h];
    plaza.layout(w, h);
  });
  stage.el.classList.add('start-stage');
  el.appendChild(stage.el);
  plaza = new PlazaView(stage.el, { shops: app.store.shopCount });
  ring = document.createElement('div');
  ring.className = 'tower-nudge';
  ring.style.display = 'none';
  stage.el.appendChild(ring);

  const tap = document.createElement('button');
  tap.type = 'button';
  tap.className = 'start-tap';
  tap.setAttribute('aria-label', 'とけいだい');
  tap.addEventListener('click', () => {
    app.sound.se('tap');
    stopNudge();
    onOpen();
  });
  el.appendChild(tap);

  function startNudge() {
    nudge = true;
    nudgeT = 0;
    ring.style.display = '';
    let waited = 0;
    voice = setInterval(() => {
      waited += 300;
      if (app.sound.speaking && waited < 8000) return;
      clearInterval(voice);
      if (nudge) app.sound.say(towerNudgeLine);
    }, 300);
  }
  function stopNudge() {
    nudge = false;
    clearTimeout(idle);
    clearInterval(voice);
    ring.style.display = 'none';
  }

  let secs = 0;
  const loop = new Loop((dt) => {
    secs += dt;
    if (secs > 0.05) { secs = 0; plaza.tick(); }
    if (nudge && size[0]) {
      nudgeT += dt;
      const [w, h] = size;
      const t = towerOn(plazaLayoutFor(w, h), w, h);
      const r = 78 * t.scale;
      const sway = Math.sin(nudgeT / 2.4 * 2 * Math.PI);
      const x = t.x + sway * 6 * t.scale;
      ring.style.left = `${x - r}px`;
      ring.style.top = `${t.y - r}px`;
      ring.style.width = `${r * 2}px`;
      ring.style.height = `${r * 2}px`;
      ring.style.borderWidth = `${Math.max(4, 8 * t.scale)}px`;
      ring.style.transform = `rotate(${sway * 0.06}rad)`;
    }
  });

  return {
    el,
    onShow() {
      loop.start();
      stage.relayout();
      app.sound.bgm('hiroba');
      idle = setTimeout(startNudge, nudgeAfter);
    },
    onHide() { loop.stop(); stopNudge(); stage.dispose(); },
    onBack() {},
  };
}
