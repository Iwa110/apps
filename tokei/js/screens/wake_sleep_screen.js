// 第1章あそび①の画面（lib/asobi/wake_sleep_game.dart と WakeSleepScreen を移したもの）。

import { ClockModel, ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { WakeSleepPlay, PlayPhase, Scene } from '../play/wake_sleep_play.js';
import { TowerRoom, Message, Curtain, img, illust, stand, placeClock } from '../ui/stage.js';
import { SayOnChange, SeOnChange } from '../ui/loop.js';
import { playScaffold } from './play_scaffold.js';
import { FingerDemo } from '../ui/finger_demo.js';

import { showDigitalKey } from '../parent/settings_keys.js';

export { showDigitalKey };

/** 2匹の足もとと高さ（時計の横に空きがあれば横、なければ時計の上）。 */
function palLayout(w, h) {
  const r = Math.min(w, h) * 0.35;
  const cy = h * 0.58;
  const side = w / 2 - r;
  if (side > h * 0.2) {
    return { h: Math.min(side * 1.1, h * 0.32), kinako: [side / 2, cy + r], komugi: [w - side / 2, cy + r] };
  }
  return {
    h: Math.min(Math.max((cy - r) - h * 0.18, 0), h * 0.2),
    kinako: [w * 0.25, cy - r],
    komugi: [w * 0.75, cy - r],
  };
}

export function wakeSleepScreen(app, { onShelf, demo = true } = {}) {
  const clock = new ClockModel();
  const play = new WakeSleepPlay(clock, { progress: app.store });
  const counter = new HintCounter({ game: WakeSleepPlay.activity, store: app.store });

  let room;
  let kinako;
  let komugi;
  let message;
  let curtain;
  let finger = null;

  const view = new ClockView(clock, {
    hand: ClockHand.hour,
    canDrag: () => play.canDrag,
    showDigital: () => app.store.flag(showDigitalKey, false),
    onReleased: () => play.letGo(),
    onGrabbed: () => play.grab(),
    limitDelta: (d) => play.limitHourDelta(d),
    glowNumber: () => play.glowHour,
    glowHand: () => play.flash.hand,
  });

  const say = new SayOnChange(app.sound, () => play.message);
  const se = new SeOnChange(app.sound, () => play.phase,
    (a, b) => (b === PlayPhase.celebrating ? 'correct' : b === PlayPhase.switching ? 'curtain' : null));

  const sc = playScaffold(app, {
    onShelf,
    hint: { counter, onHint: (level) => play.showHint(level) },
    onLayout(w, h) {
      const r = Math.min(w, h) * 0.35;
      const pals = palLayout(w, h);
      placeClock(view, w / 2, h * 0.58, r * 2);
      stand(kinako, pals.kinako[0], pals.kinako[1], pals.h);
      stand(komugi, pals.komugi[0], pals.komugi[1], pals.h);
      room.layout(w, h, {
        windowTop: 0.22,
        avoid: [
          { left: w / 2 - r, top: h * 0.58 - r, right: w / 2 + r, bottom: h * 0.58 + r },
          ...[pals.kinako, pals.komugi].map(([x, y]) => ({
            left: x - pals.h * 0.45, top: y - pals.h, right: x + pals.h * 0.45, bottom: y,
          })),
        ],
      });
      message.layout(w, h);
      finger?.layout(w / 2, h * 0.58, r);
    },
    onTick(dt) {
      play.update(dt);
      say.update();
      se.update();
      room.setWindow({ [Scene.morning]: 'morning', [Scene.day]: 'day', [Scene.night]: 'night' }[play.current.scene]);
      const sleepy = play.palsAsleep;
      const k = illust(sleepy ? 'kinako_sleepy' : 'kinako_normal');
      const c = illust(sleepy ? 'komugi_sleepy' : 'komugi_normal');
      if (!kinako.src.endsWith(k)) kinako.src = k;
      if (!komugi.src.endsWith(c)) komugi.src = c;
      message.set(play.message);
      curtain.set(play.curtain);
      view.update();
      if (finger && play.index > 0) finger.stop();
      finger?.update(dt, (clock.dayMinutes % 720) / 720 * 2 * Math.PI);
    },
  });

  const s = sc.stage.el;
  room = new TowerRoom(s);
  kinako = img(illust('kinako_sleepy'), 'きなこ', 'pal');
  komugi = img(illust('komugi_sleepy'), 'こむぎ', 'pal');
  s.append(kinako, komugi, view.svg);
  message = new Message(s);
  if (demo) finger = new FingerDemo(app, s);
  curtain = new Curtain(s);

  return {
    el: sc.el,
    play,
    clock,
    activity: WakeSleepPlay.activity,
    get finished() { return play.phase === PlayPhase.finished; },
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); finger?.dispose(); },
    onBack() { sc.back(); },
  };
}
