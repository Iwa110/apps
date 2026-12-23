// C13「うちの じかんわり」（第4章あそび③）。lib/asobi/house_schedule_screen.dart を移したもの。
// P8 で登録した家の時刻3つに、長い針（5分きざみ）を合わせて「できた」。合うと場面の絵が大きくなる。
// #91：P8 が未登録なら、止めずに見本の家「きなこの いえの じかんわり」で遊ぶ。
// 縦長は場面の絵を上、時計を下に。横長は文・絵・「できた」を左に、時計を右に大きく。

import { ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { HouseSchedulePlay, SchedulePhase, DayNightResult } from '../play/house_schedule_play.js';
import { kidText, setKidText } from '../ui/kid_text.js';
import { img, illust } from '../ui/stage.js';
import { playScaffold } from './play_scaffold.js';
import { dialMark } from './five_stairs_screen.js';
import {
  ensureCh4Css, doneButton, SayKeyed, placeClockInSlot, hintRect, rectIn, isTall,
} from './ch4_parts.js';

/** 合ったときに2匹が場面をしている時間（秒、#75）。 */
export const houseSchedulePraiseSeconds = 2.5;

/**
 * @param {object} app
 * @param {{onShelf?: () => void, onFinished?: () => void, play?: HouseSchedulePlay}} o
 *   onFinished：3つ終えたとき（章では finished を立てるだけ）。
 */
export function houseScheduleScreen(app, { onShelf, onFinished = null, play: given = null } = {}) {
  ensureCh4Css();
  const play = given ?? HouseSchedulePlay.of(app.store);
  const counter = new HintCounter({ game: HouseSchedulePlay.activity, store: app.store });
  const say = new SayKeyed(app.sound);
  let praiseLeft = -1;
  let W = 0;
  let H = 0;
  let drawnKey = null;
  let drawnDots = null;

  const view = new ClockView(play.clock, {
    hand: ClockHand.minute,
    minuteSnap: HouseSchedulePlay.minuteSnap,
    minuteMarks: true,
    dayNight: true,
    canDrag: () => play.phase === SchedulePhase.asking,
    glowHand: () => play.flash.hand,
  });
  view.svg.classList.add('c4-clock');
  // ヒント2の「長い針の行き先の数字」は、数字の後ろではなく ふちの目もりに印をつける（ユーザーの決まり）。
  const mark = dialMark(view);

  const body = document.createElement('div');
  body.className = 'c4-body';
  const sample = play.sample ? kidText(HouseSchedulePlay.sampleTitle, { className: 'c4-sub' }) : null;
  if (sample) sample.dataset.key = 'hs-sample';
  const msg = kidText('', { className: 'c4-msg hs-msg' });
  msg.dataset.key = 'hs-message';
  const pic = document.createElement('div');
  pic.className = 'hs-pic';
  const art = img(illust(play.times.length ? play.current.scene.illust : 'scene_wake'), '', '');
  pic.appendChild(art);
  const slot = document.createElement('div');
  slot.className = 'c4-slot';
  const bottom = document.createElement('div');
  bottom.className = 'hs-bottom';
  const dots = document.createElement('div');
  dots.className = 'c4-dots';
  const ok = doneButton(() => answer());
  ok.dataset.key = 'hs-ok';
  bottom.append(dots, ok);
  const main = document.createElement('div');
  main.className = 'hs-main';
  const left = document.createElement('div');
  left.className = 'hs-left';

  function answer() {
    app.sound.se('tap');
    const r = play.answer();
    if (r === DayNightResult.correct) {
      app.sound.se('correct');
      praiseLeft = houseSchedulePraiseSeconds;
    }
  }

  /** 縦長・横長で並べ方を変える。 */
  function arrange() {
    const tall = isTall(W, H);
    body.className = `c4-body hs-body ${tall ? 'tall' : 'wide'}`;
    if (tall) {
      // 縦長：点は絵の下、「できた」は右下のヒントと同じ高さの左に置き、時計を大きくする（試遊：時計が小さかった）。
      left.replaceChildren(pic, dots);
      bottom.replaceChildren(ok);
      main.replaceChildren(left, slot);
      body.replaceChildren(...[sample, msg, main, bottom].filter(Boolean));
    } else {
      bottom.replaceChildren(dots, ok);
      left.replaceChildren(...[sample, msg, pic, bottom].filter(Boolean));
      main.replaceChildren(left, slot);
      body.replaceChildren(main);
    }
  }

  function drawDots(praising) {
    const key = `${play.index}|${praising}`;
    if (key === drawnDots) return;
    drawnDots = key;
    dots.replaceChildren();
    for (let i = 0; i < play.times.length; i++) {
      const d = document.createElement('span');
      d.className = `c4-dot${i < play.index || (i === play.index && praising) ? ' on' : ''}`;
      dots.appendChild(d);
    }
  }

  const sc = playScaffold(app, {
    onShelf,
    background: '#F7EEDD',
    hint: { counter, onHint: (level) => play.showHint(level) },
    onLayout(w, h) {
      W = w;
      H = h;
      drawnKey = null;
    },
    onTick(dt) {
      if (W <= 0) return;
      play.flash.update(dt);
      if (praiseLeft >= 0) {
        praiseLeft -= dt;
        if (praiseLeft < 0) {
          play.next();
          if (play.phase === SchedulePhase.done) onFinished?.();
        }
      }
      const key = `${W}x${H}`;
      if (key !== drawnKey) {
        drawnKey = key;
        arrange();
      }
      const praising = play.phase !== SchedulePhase.asking;
      const text = play.message;
      if (msg.dataset.text !== text) setKidText(msg, text);
      say.update(text, play.index);
      const src = illust(play.current.scene.illust);
      if (!art.src.endsWith(src)) art.src = src;
      pic.classList.toggle('praise', praising);
      ok.disabled = praising;
      drawDots(praising);
      // 終わったら「できた」の段を消す（章の「つぎへ」が左下に重なるため）。
      bottom.style.visibility = play.phase === SchedulePhase.done ? 'hidden' : '';
      const home = sc.el.querySelector('.corner-home');
      placeClockInSlot(view, slot, sc.stage.el, [hintRect(sc), home ? rectIn(home, sc.stage.el) : null]);
      mark.set(play.glowNumber);
      view.update();
    },
  });
  sc.stage.el.append(body, view.svg);

  return {
    el: sc.el,
    play,
    clock: play.clock,
    activity: HouseSchedulePlay.activity,
    get finished() { return play.phase === SchedulePhase.done; },
    onShow() {
      sc.start();
      sc.stage.relayout();
    },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=house_schedule_screen（P8 が未登録なら見本の家）。 */
export function devScreen(app) {
  return houseScheduleScreen(app, { onShelf: () => {}, onFinished: () => {} });
}
