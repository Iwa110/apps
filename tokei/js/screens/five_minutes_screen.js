// 第5章あそび②「5ふんって どれくらい？」の画面（lib/asobi/five_minutes_screen.dart を移したもの）。
// したくの絵と1分ずつの丸、分の目もりの出た時計。長い針を おわる時刻まで回して「できた」。
// 合っていたら針がゆっくり進み、丸がたまる。章では はじめに1回「1ぷんって どれくらい？」
// （本当の1分。はみがきの絵がゆれ、長い針が1目もり進むあいだ緑の扇がのびる。秒針は出さない）。
// 1分は appNow() の差で測る（確認では appNowState.offsetMs をずらすと待たずに進む）。
// 縦長は上に絵と丸、下に時計。横長は左に絵と丸、まん中に時計、右に「できた」。

import { ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { endFanColor } from '../clock/end_clock.js';
import { appNow } from '../clock/app_now.js';
import { HintCounter } from '../progress/hint_counter.js';
import { FiveMinutesPlay, FivePhase, AnswerResult } from '../play/five_minutes_play.js';
import { ShitakuTask } from '../play/shitaku.js';
import { Message, img, illust, place, placeClock } from '../ui/stage.js';
import { SayOnChange } from '../ui/loop.js';
import { kidText, setKidText } from '../ui/kid_text.js';
import { playScaffold } from './play_scaffold.js';
import { hintCorner, MessageFit, dialMark } from './five_stairs_screen.js';
import { ensureShitakuCss, svgEl, isTall, buttonHeight, doneButton } from './shitaku_parts.js';

const bg = '#F3F8EC';
const dotOn = '#3F7FD0';
const dotOff = '#D8D2C6';

/**
 * 絵・丸・時計・「できた」の置き場所。hint は右下のヒント（と声）のボタンの左上。
 * 時計は分の数字（外がわ）までふくめた大きさ d。
 */
export function fiveLayout(w, h, hint = null) {
  const bh = buttonHeight(w, h);
  const bw = bh * 2.4;
  const hl = hint ? hint.left : w - 160;
  const ht = hint ? hint.top : h - 96;
  if (isTall(w, h)) {
    const msgLimit = Math.max(h * 0.17, 130);
    const art = { top: msgLimit + 4, h: Math.min(h * 0.14, w * 0.3) };
    const label = art.top + art.h + 4;
    const fs = Math.max(16, Math.min(22, w * 0.05));
    const dotsTop = label + fs * 1.5;
    const dotsH = Math.min(h * 0.08, 76);
    // 「できた」はヒントの左、下にそろえる。
    const btn = { left: Math.max(12, (hl - 8) / 2 - bw / 2), top: ht + (h - ht) / 2 - bh / 2 - 8, w: bw, h: bh };
    const clockTop = dotsTop + dotsH + 8;
    const clockBottom = Math.min(btn.top, ht) - 8;
    const d = Math.min(w * 0.92, clockBottom - clockTop);
    return {
      tall: true,
      msgLimit,
      art: { cx: w / 2, top: art.top, w: art.h * 4 / 3, h: art.h },
      label: { cx: w / 2, top: label, size: fs },
      dots: { cx: w / 2, top: dotsTop, h: dotsH },
      clock: { cx: w / 2, cy: clockTop + d / 2, d },
      btn,
    };
  }
  const msgLimit = Math.max(h * 0.2, 70);
  const leftW = w * 0.34;
  const top = msgLimit + 6;
  // 右の列：「できた」をヒントの上に。
  const rightLeft = Math.min(hl, w - bw - 16);
  const btn = { left: w - 16 - bw, top: Math.min(ht - bh - 16, (top + ht) / 2 - bh / 2), w: bw, h: bh };
  const clockLeft = leftW;
  const clockRight = Math.min(rightLeft, btn.left) - 12;
  const d = Math.min(clockRight - clockLeft, h - top - 8);
  const cx = (clockLeft + clockRight) / 2;
  const artH = Math.min(h * 0.3, leftW * 0.55);
  const fs = Math.max(16, Math.min(22, w * 0.03));
  const dotsH = Math.min(h * 0.2, 76);
  const blockH = artH + 4 + fs * 1.5 + dotsH;
  const artTop = top + Math.max(0, (h - top - blockH) / 2 - 8);
  return {
    tall: false,
    msgLimit,
    art: { cx: leftW / 2, top: artTop, w: artH * 4 / 3, h: artH },
    label: { cx: leftW / 2, top: artTop + artH + 4, size: fs },
    dots: { cx: leftW / 2, top: artTop + artH + 4 + fs * 1.5, h: dotsH },
    clock: { cx, cy: top + (h - top - 8) / 2, d },
    btn,
  };
}

export function fiveMinutesScreen(app, { onShelf, random = null, oneMinute = true, questions = null, now = appNow } = {}) {
  ensureShitakuCss();
  const play = new FiveMinutesPlay({ random, questions, oneMinute, progress: app.store });
  const counter = new HintCounter({ game: FiveMinutesPlay.activity, store: app.store });

  let W = 0;
  let H = 0;
  let L = null;
  let message;
  let fit;
  /** 1分の体験の、前に測った時刻（ミリ秒）。 */
  let lastNow = null;
  /** 絵をゆらす時間（秒）。 */
  let elapsed = 0;

  const view = new ClockView(play.clock, {
    hand: ClockHand.minute,
    canDrag: () => play.canDrag,
    minuteSnap: FiveMinutesPlay.minuteSnap,
    minuteMarks: ClockView.minuteMarksFor(5),
    dayNight: ClockView.dayNightFor(5),
    glowHand: () => play.flash.hand,
  });
  view.svg.classList.add('fm-clock');
  // ヒント2の「おわりの数字」：数字の後ろには色を付けず、ふちの目もりに印。
  const mark = dialMark(view);
  // #88：1分の体験の緑の扇（12 から いまの長い針まで）。針の下に入れる。
  const fan = svgEl('path', { fill: endFanColor, 'pointer-events': 'none' });
  view.svg.insertBefore(fan, view._handGlowG ?? null);

  const art = img('', '', 'fm-art');
  const label = kidText('', { className: 'fm-label' });
  const dots = svgEl('svg', { class: 'fm-dots', 'aria-hidden': 'true' });

  const done = doneButton(() => {
    app.sound.se('tap');
    const r = play.answer();
    if (r === AnswerResult.correct) app.sound.se('correct');
  });

  const say = new SayOnChange(app.sound, () => play.message);

  const drawn = { art: '', dots: '', fan: '' };

  /** 1分の体験の時間を、本当の時刻の差で進める（裏に回っていた分も数える）。 */
  function tickOneMinute() {
    if (play.phase !== FivePhase.oneMinute) { lastNow = null; return; }
    const t = now().getTime();
    if (lastNow != null) play.updateOneMinute((t - lastNow) / 1000);
    lastNow = t;
  }

  function drawFan() {
    const p = play.phase === FivePhase.oneMinute ? play.oneMinuteProgress : 0;
    const key = p.toFixed(4);
    if (key === drawn.fan) return;
    drawn.fan = key;
    if (p <= 0) { fan.setAttribute('d', ''); return; }
    const r = 182;
    const a = p * 6 * Math.PI / 180;
    fan.setAttribute('d', `M0 0 L0 ${-r} A${r} ${r} 0 0 1 ${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)} Z`);
  }

  function drawArt() {
    const minute = play.phase === FivePhase.oneMinute;
    const task = minute ? ShitakuTask.teeth : play.current.task;
    const a = L.art;
    // #88：1分の体験は はみがきの絵が ゆっくり左右にゆれる（まね）。
    const dx = minute && !play.oneMinuteDone ? Math.sin(elapsed * 5) * 8 : 0;
    const key = [W, H, task.name, dx.toFixed(1)].join('|');
    if (key === drawn.art) return;
    drawn.art = key;
    const src = illust(task.illust);
    if (!art.src.endsWith(src)) art.src = src;
    place(art, a.cx - a.w / 2 + dx, a.top, a.w, a.h);
    if (label.dataset.text !== task.label) setKidText(label, task.label);
    label.style.fontSize = `${L.label.size}px`;
    place(label, L.label.cx - 120, L.label.top, 240);
  }

  /** 1分ずつの丸（5つで1列）。針が進むと たまっていく。1分の体験では出さない。 */
  function drawDots() {
    const minute = play.phase === FivePhase.oneMinute;
    const n = minute ? 0 : play.current.minutes;
    const lit = minute ? 0 : play.watchedMinutes;
    const key = [W, H, n, lit].join('|');
    if (key === drawn.dots) return;
    drawn.dots = key;
    dots.replaceChildren();
    const rows = Math.trunc(n / 5);
    const d = L.dots;
    const cell = Math.min(32, d.h / Math.max(2, rows));
    const wdt = cell * 5;
    dots.setAttribute('viewBox', `0 0 ${wdt.toFixed(2)} ${(cell * Math.max(rows, 1)).toFixed(2)}`);
    place(dots, d.cx - wdt / 2, d.top, wdt, cell * Math.max(rows, 1));
    for (let row = 0; row < rows; row++) {
      for (let i = 0; i < 5; i++) {
        svgEl('circle', { cx: cell * (i + 0.5), cy: cell * (row + 0.5), r: cell * 0.375, fill: row * 5 + i < lit ? dotOn : dotOff }, dots);
      }
    }
  }

  const sc = playScaffold(app, {
    onShelf,
    background: bg,
    hint: { counter, onHint: (level) => play.showHint(level) },
    onLayout(w, h) {
      W = w;
      H = h;
      L = fiveLayout(w, h, hintCorner(sc));
      placeClock(view, L.clock.cx, L.clock.cy, L.clock.d);
      done.layout(L.btn.left, L.btn.top, L.btn.h);
      fit.layout(w, h, 0.06, L.msgLimit);
      drawn.art = '';
      drawn.dots = '';
    },
    onTick(dt) {
      tickOneMinute();
      elapsed += dt;
      play.update(dt);
      say.update();
      message.set(play.message);
      if (W > 0 && L) {
        fit.update();
        mark.set(play.glowNumber);
        drawFan();
        view.update();
        drawArt();
        drawDots();
        done.set(play.phase === FivePhase.asking, play.phase !== FivePhase.done);
      }
    },
  });

  const s = sc.stage.el;
  s.classList.add('five-minutes');
  s.append(art, label, dots, view.svg, done.el);
  message = new Message(s);
  message.setColor('#4A3B2A');
  fit = new MessageFit(message);

  return {
    el: sc.el,
    play,
    clock: play.clock,
    activity: FiveMinutesPlay.activity,
    get finished() { return play.phase === FivePhase.done; },
    onShow() { lastNow = null; sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=five_minutes_screen（章と同じく1分の体験から）。 */
export function devScreen(app) {
  return fiveMinutesScreen(app, { onShelf: () => {} });
}
