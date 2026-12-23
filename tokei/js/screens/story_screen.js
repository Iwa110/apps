// C3 物語の画面（lib/asobi/story_game.dart・story_next_button.dart を移したもの）。
// 部屋・窓・2匹（話している方がはねて口が動く）・時計（針を光らせる）・小物・文字・幕。
// 画面のどこを押しても次へ。声が終わると右下に「つぎへ」が出る。

import { ClockModel, ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { StoryPlay, StoryPhase, chapter1Story } from '../play/story_play.js';
import { TowerRoom, Message, Curtain, img, illust, stand, placeClock, place } from '../ui/stage.js';
import { SayOnChange, SeOnChange } from '../ui/loop.js';
import { kidText } from '../ui/kid_text.js';
import { playScaffold } from './play_scaffold.js';
import { showDigitalKey } from '../parent/settings_keys.js';

const darkWall = '#2F3A66';
const propIllust = {
  cakeHalf: 'cake_half', cookies: 'cookie_plate', sceneWake: 'scene_wake', sceneBath: 'scene_bath',
  sceneSleep: 'scene_sleep', sceneBreakfast: 'scene_breakfast', sceneLeave: 'scene_leave',
};
const isCard = (p) => p.startsWith('scene');
const quietTalkSeconds = 2.0;

/**
 * @param {object} o scenes・startIndex・minuteMarks・dayNight・onShelf・onScene(index)
 */
export function storyScreen(app, o = {}) {
  const play = new StoryPlay({ scenes: o.scenes ?? chapter1Story, startIndex: o.startIndex ?? 0 });
  const clock = new ClockModel();
  const view = new ClockView(clock, {
    canDrag: () => false,
    minuteMarks: o.minuteMarks ?? false,
    dayNight: o.dayNight ?? false,
    showDigital: () => app.store.flag(showDigitalKey, false),
    glowHand: () => (play.phase === StoryPhase.finished ? null
      : { short: ClockHand.hour, long: ClockHand.minute }[play.current.glow] ?? null),
  });

  let room;
  let kinako;
  let komugi;
  let mouth;
  let prop;
  let table;
  let card;
  let message;
  let curtain;
  let darkWin;
  let restart;
  let next;
  let size = [0, 0];
  let t = 0;
  let sceneT = 0;
  let lastScene = -1;
  let shownNext = false;
  let pulse = 0;

  const say = new SayOnChange(app.sound, () => play.message);
  const se = new SeOnChange(app.sound, () => play.phase, (a, b) => (b === StoryPhase.switching ? 'curtain' : null));

  function showTime() {
    const s = play.current;
    const extra = s.minutesAt(play.shown) - ((s.hour % 12) * 60 + s.minute);
    const want = (((s.hour * 60 + s.minute + extra) % 1440) + 1440) % 1440;
    if (Math.abs(clock.dayMinutes - want) > 1e-9) {
      clock.setTime(s.hour, s.minute);
      clock.advance(extra);
    }
  }

  function windowLeft(w, h) {
    const m = Math.min(w, h);
    const ww = m * 0.3;
    const top = h * 0.2;
    const clockTop = h / 2 - m * 0.24;
    const clockRight = w / 2 + m * 0.24;
    const left = top + ww * 0.75 < clockTop - 8 ? w - ww * 1.1 : Math.max(clockRight + ww * 0.08, w - ww * 1.1);
    return { left, top, ww };
  }

  function layoutAll() {
    const [w, h] = size;
    if (!w) return;
    const m = Math.min(w, h);
    placeClock(view, w / 2, h / 2, m * 0.48);
    const { left, top, ww } = windowLeft(w, h);
    place(room.window, left, top, ww, ww * 0.75);
    room.window.style.display = '';
    place(darkWin, left, top, ww, ww * 0.75);
    message.layout(w, h);
    // 小物
    const p = play.phase === StoryPhase.finished ? 'none' : play.current.prop;
    if (p !== 'none' && isCard(p)) {
      const d = m * 0.22;
      place(card, w / 2 - d / 2 - m * 0.01, h - m * 0.135 - d / 2 - m * 0.01, d + m * 0.02, d + m * 0.02);
      card.style.borderRadius = `${m * 0.03}px`;
      card.style.padding = `${m * 0.01}px`;
    } else if (p !== 'none') {
      const tw = m * 0.3;
      const tt = h * 0.87;
      place(table, w / 2 - tw / 2, tt - m * 0.0175, tw, h - tt + m * 0.0175);
      table.style.setProperty('--top', `${m * 0.035}px`);
      table.style.setProperty('--leg', `${m * 0.05}px`);
      // ケーキは奥行きのある絵（はんぶんの ケーキを2つ、切り口を手前に）なので つぶさない。
      const [sz, squash, bottom] = p === 'cookies' ? [0.7, 1.0, 0.76] : [0.95, 1.0, 0.62];
      const d = tw * sz;
      const cy = tt - m * 0.017 - d / 2 * bottom * squash;
      place(prop, w / 2 - d / 2, cy - d / 2, d, d);
      prop.style.transform = `scaleY(${squash})`;
    }
    const rw = Math.min(w * 0.5, 320);
    place(restart, w / 2 - rw / 2, h * 0.8 - rw * 0.14, rw, rw * 0.28);
    restart.style.fontSize = `${rw * 0.28 * 0.42}px`;
  }

  function render(dt) {
    const [w, h] = size;
    if (!w) return;
    t += dt;
    if (play.index !== lastScene) { lastScene = play.index; sceneT = 0; layoutAll(); }
    sceneT += dt;
    const finished = play.phase === StoryPhase.finished;
    const s = play.current;
    const night = !finished && s.sky === 'night';
    const dark = !finished && s.darkRoom;
    sc.el.style.background = finished ? '#FFF1C9' : dark ? darkWall : night ? '#EFD9AE' : '#F6EAD2';
    room.el.style.display = finished ? 'none' : '';
    room.setWindow(s.sky);
    room.el.classList.toggle('dark', dark);
    room.window.style.visibility = dark ? 'hidden' : 'visible';
    darkWin.style.display = dark && !finished ? '' : 'none';
    view.svg.style.visibility = finished ? 'hidden' : 'visible';
    message.set(play.message);
    message.setColor(dark ? '#FFFFFF' : '#3A3A3A');

    // 2匹
    const ph = Math.min(w, h) * 0.26;
    const talk = s.who !== 'none' && (app.sound.speaking || sceneT < quietTalkSeconds);
    const bounce = talk ? Math.abs(Math.sin(t * 6)) * ph * 0.06 : 0;
    for (const [pal, x, e] of [['kinako', 0.16, kinako], ['komugi', 0.84, komugi]]) {
      e.style.display = finished ? 'none' : '';
      const me = s.who === pal;
      const name = dark ? `${pal}_pajama` : me ? `${pal}_happy` : night ? `${pal}_sleepy` : `${pal}_normal`;
      if (!e.src.endsWith(illust(name))) e.src = illust(name);
      const fy = h * 0.8 - (me ? bounce : 0);
      stand(e, w * x, fy, ph);
    }
    // 口の楕円は重ねない（絵の顔に もう口があり、口が2つに見えるため）。話している方は跳ねるだけ。
    mouth.style.display = 'none';

    // 小物
    const p = finished ? 'none' : s.prop;
    card.style.display = p !== 'none' && isCard(p) ? '' : 'none';
    table.style.display = p !== 'none' && !isCard(p) ? '' : 'none';
    prop.style.display = table.style.display;
    if (p !== 'none') {
      const src = illust(propIllust[p]);
      const target = isCard(p) ? card.firstChild : prop;
      if (!target.src.endsWith(src)) target.src = src;
    }

    restart.style.display = finished ? '' : 'none';
    curtain.set(play.curtain);

    // 「つぎへ」：読める時間がたち、声が終わってから。
    const show = play.showNext && play.phase === StoryPhase.showing && !app.sound.speaking;
    if (show !== shownNext) { shownNext = show; pulse = 0; next.style.display = show ? '' : 'none'; }
    if (show) {
      pulse = Math.min(1.2, pulse + dt);
      const k = pulse / 1.2;
      next.style.transform = `scale(${1 + 0.08 * (k < 0.5 ? k * 2 : (1 - k) * 2)})`;
    }
  }

  const sc = playScaffold(app, {
    onShelf: o.onShelf,
    onLayout(w, h) { size = [w, h]; layoutAll(); },
    onTick(dt) {
      play.update(dt);
      showTime();
      say.update();
      se.update();
      view.update();
      render(dt);
      o.onScene?.(play.index);
    },
  });

  const s = sc.stage.el;
  room = new TowerRoom(s);
  darkWin = document.createElement('div');
  darkWin.className = 'story-dark-window';
  darkWin.innerHTML = `<svg viewBox="0 0 100 75" preserveAspectRatio="none" aria-hidden="true">
    <rect x="-4" y="-4" width="108" height="83" rx="5" fill="#8A6A4A"/><rect width="100" height="75" fill="#1B2550"/>
    <circle cx="68" cy="26" r="12" fill="#FFE89A"/><circle cx="73.4" cy="22.4" r="10.2" fill="#1B2550"/>
    <circle cx="20" cy="18.75" r="1.5" fill="#FFF6D0"/><circle cx="38" cy="41.25" r="1.5" fill="#FFF6D0"/>
    <circle cx="15" cy="46.5" r="1.5" fill="#FFF6D0"/></svg>`;
  s.appendChild(darkWin);
  kinako = img(illust('kinako_normal'), 'きなこ', 'pal');
  komugi = img(illust('komugi_normal'), 'こむぎ', 'pal');
  mouth = document.createElement('div');
  mouth.className = 'story-mouth';
  table = document.createElement('div');
  table.className = 'story-table';
  prop = img(illust('cake_half'), '', 'story-prop');
  card = document.createElement('div');
  card.className = 'story-card';
  card.appendChild(img(illust('scene_wake'), ''));
  s.append(view.svg, kinako, komugi, mouth, table, prop, card);
  message = new Message(s);

  // 画面を押すと次へ（おしまいのあとは「もう いちど」だけ）。
  const tapArea = document.createElement('button');
  tapArea.type = 'button';
  tapArea.className = 'story-tap';
  tapArea.setAttribute('aria-label', 'つぎの ばめん');
  tapArea.addEventListener('click', () => {
    if (play.phase === StoryPhase.finished) return;
    if (play.canTap) app.sound.se('tap');
    play.tap();
  });
  s.appendChild(tapArea);

  restart = document.createElement('button');
  restart.type = 'button';
  restart.className = 'story-restart';
  restart.appendChild(kidText('もう いちど', { tag: 'span' }));
  restart.addEventListener('click', () => play.restart());
  s.appendChild(restart);
  curtain = new Curtain(s);

  next = document.createElement('button');
  next.type = 'button';
  next.className = 'btn-next story-next';
  next.innerHTML = '<span class="arrow" aria-hidden="true">→</span>';
  next.appendChild(kidText('つぎへ', { tag: 'span' }));
  next.style.display = 'none';
  next.addEventListener('click', () => {
    if (!play.canTap) return;
    app.sound.se('tap');
    play.tap();
  });
  sc.el.appendChild(next);

  return {
    el: sc.el,
    play,
    clock,
    get finished() { return play.phase === StoryPhase.finished; },
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}
