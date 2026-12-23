// 第5章あそび③「でかける じかんに まにあう？」の画面（lib/asobi/leave_time_screen.dart を移したもの）。
// したくの時刻表（おきる → したく3つ → でかける）と、分の目もりの出た時計。
// したくの分だけ長い針を進めて「できた」で表をうめ、最後に「まにあう／まにあわない」を答える。
// 縦長は上に表、下に時計。横長は左に表、まん中に時計、右に「できた」（まにあう？のときは2つのボタン）。

import { ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { LeaveTimePlay, LeavePhase, AnswerResult } from '../play/leave_time_play.js';
import { ShitakuTask } from '../play/shitaku.js';
import { Message, img, illust, place, placeClock } from '../ui/stage.js';
import { SayOnChange } from '../ui/loop.js';
import { kidText } from '../ui/kid_text.js';
import { playScaffold } from './play_scaffold.js';
import { hintCorner, MessageFit, dialMark } from './five_stairs_screen.js';
import { ensureShitakuCss, isTall, buttonHeight, doneButton, wordButton } from './shitaku_parts.js';

const bg = '#FFF4E2';
/** 時刻表の、縮める前の大きさ（css/shitaku.css の .lt-row 5行）。 */
export const tableW = 420;
export const tableH = 290;

/**
 * 表・時計・ボタンの置き場所。hint は右下のヒント（と声）のボタンの左上。
 * judge は「まにあう」「まにあわない」の2つのボタンの四角。
 */
export function leaveLayout(w, h, hint = null) {
  const bh = buttonHeight(w, h);
  const bw = bh * 2.4;
  const hl = hint ? hint.left : w - 160;
  const ht = hint ? hint.top : h - 96;
  if (isTall(w, h)) {
    const msgLimit = Math.max(h * 0.19, 150);
    const tTop = msgLimit + 4;
    const scale = Math.min((w * 0.96) / tableW, (h * 0.33) / tableH, 1.4);
    const table = { left: w / 2 - tableW * scale / 2, top: tTop, scale };
    // ボタンはヒントの左に、下をそろえる。
    const row = { left: 12, right: hl - 10 };
    const by = ht + (h - ht) / 2 - bh / 2 - 8;
    const btn = { left: Math.max(row.left, (row.left + row.right) / 2 - bw / 2), top: by, h: bh };
    // 2つのボタンの幅は字の数で分ける（「まにあわない」のほうが長い）。
    const room = row.right - row.left - 10;
    const jw0 = Math.min(room * 6 / 14, bh * 2.6);
    const jw1 = Math.min(room * 8 / 14, bh * 3.4);
    const jx = row.left + (room - jw0 - jw1) / 2;
    const judge = [
      { left: jx, top: by, w: jw0, h: bh },
      { left: jx + jw0 + 10, top: by, w: jw1, h: bh },
    ];
    const clockTop = tTop + tableH * scale + 10;
    const clockBottom = Math.min(by, ht) - 8;
    const d = Math.min(w * 0.92, clockBottom - clockTop);
    return { tall: true, msgLimit, table, clock: { cx: w / 2, cy: clockTop + d / 2, d }, btn, judge };
  }
  const msgLimit = Math.max(h * 0.2, 76);
  const top = msgLimit + 6;
  const leftW = w * 0.42;
  const scale = Math.min((leftW - 8) / tableW, (h - top - 8) / tableH, 1.4);
  const table = { left: leftW / 2 - tableW * scale / 2 + 4, top: top + (h - top - tableH * scale) / 2 - 4, scale };
  // 右の列：「できた」とヒントの上。まにあう？のときは2つを縦に。
  const colLeft = w - 16 - bw;
  const mid = (top + ht) / 2;
  const btn = { left: colLeft, top: Math.min(ht - bh - 16, mid - bh / 2), h: bh };
  const jh = bh * 0.9;
  const judge = [
    { left: colLeft, top: Math.min(ht - 2 * jh - 26, mid - jh - 6), w: bw, h: jh },
    { left: colLeft, top: Math.min(ht - jh - 16, mid + 6), w: bw, h: jh },
  ];
  const clockLeft = leftW;
  const clockRight = Math.min(colLeft, hl) - 12;
  const d = Math.min(clockRight - clockLeft, h - top - 8);
  return { tall: false, msgLimit, table, clock: { cx: (clockLeft + clockRight) / 2, cy: top + (h - top - 8) / 2, d }, btn, judge };
}

export function leaveTimeScreen(app, { onShelf, random = null, rounds = null } = {}) {
  ensureShitakuCss();
  const play = new LeaveTimePlay({ random, rounds, progress: app.store });
  const counter = new HintCounter({ game: LeaveTimePlay.activity, store: app.store });

  let W = 0;
  let H = 0;
  let L = null;
  let message;
  let fit;

  const view = new ClockView(play.clock, {
    hand: ClockHand.minute,
    canDrag: () => play.canDrag,
    minuteSnap: LeaveTimePlay.minuteSnap,
    minuteMarks: ClockView.minuteMarksFor(5),
    dayNight: ClockView.dayNightFor(5),
    glowHand: () => play.flash.hand,
  });
  view.svg.classList.add('lt-clock');
  // ヒント2の「おわりの数字」：数字の後ろには色を付けず、ふちの目もりに印。
  const mark = dialMark(view);

  const table = document.createElement('div');
  table.className = 'lt-table';

  const done = doneButton(() => {
    app.sound.se('tap');
    const r = play.answer();
    if (r === AnswerResult.correct) app.sound.se('correct');
  });
  const judge = (inTime) => () => {
    app.sound.se('tap');
    const r = play.judge({ inTime });
    if (r === AnswerResult.correct) app.sound.se('correct');
  };
  const inTimeBtn = wordButton('まにあう', '#6DBE7A', judge(true));
  const lateBtn = wordButton('まにあわない', '#E0513D', judge(false));
  inTimeBtn.el.classList.add('lt-in-time');
  lateBtn.el.classList.add('lt-late');

  const say = new SayOnChange(app.sound, () => play.message);

  let tableKey = null;
  /** 時刻表。まだの行は うすく、いまの行は金色のふち。 */
  function drawTable() {
    const r = play.round;
    const rows = play.rows;
    const key = [play.index, rows.length, play.phase === LeavePhase.done].join('|');
    if (key === tableKey) return;
    tableKey = key;
    const line = (task, time, { now = false, later = false } = {}) => {
      const row = document.createElement('div');
      row.className = `lt-row${now ? ' now' : ''}${later ? ' later' : ''}`;
      const t = kidText(task.label, { className: 'lt-task' });
      const tm = kidText(time, { className: 'lt-time' });
      row.append(img(illust(task.illust)), t, tm);
      row.setAttribute('aria-label', `${task.label} ${time}`);
      return row;
    };
    const lines = [line(ShitakuTask.wake, LeaveTimePlay.label(r.wake))];
    r.steps.forEach(([task], i) => {
      if (i < rows.length) {
        lines.push(line(task, `${LeaveTimePlay.label(rows[i].from)} → ${LeaveTimePlay.label(rows[i].to)}`));
      } else {
        const now = i === rows.length && play.phase === LeavePhase.setting;
        lines.push(line(task, '', { now, later: !now }));
      }
    });
    lines.push(line(ShitakuTask.leave, LeaveTimePlay.label(r.leave)));
    table.replaceChildren(...lines);
  }

  function drawButtons() {
    const judging = play.phase === LeavePhase.judging;
    done.set(play.phase === LeavePhase.setting, !judging && play.phase !== LeavePhase.done);
    inTimeBtn.show(judging);
    lateBtn.show(judging);
  }

  const sc = playScaffold(app, {
    onShelf,
    background: bg,
    hint: { counter, onHint: (level) => play.showHint(level) },
    onLayout(w, h) {
      W = w;
      H = h;
      L = leaveLayout(w, h, hintCorner(sc));
      placeClock(view, L.clock.cx, L.clock.cy, L.clock.d);
      place(table, L.table.left, L.table.top, tableW, tableH);
      table.style.transform = `scale(${L.table.scale.toFixed(4)})`;
      done.layout(L.btn.left, L.btn.top, L.btn.h);
      inTimeBtn.layout(L.judge[0].left, L.judge[0].top, L.judge[0].w, L.judge[0].h);
      lateBtn.layout(L.judge[1].left, L.judge[1].top, L.judge[1].w, L.judge[1].h);
      fit.layout(w, h, 0.06, L.msgLimit);
    },
    onTick(dt) {
      play.update(dt);
      say.update();
      message.set(play.message);
      if (W > 0 && L) {
        fit.update();
        mark.set(play.glowNumber);
        view.update();
        drawTable();
        drawButtons();
      }
    },
  });

  const s = sc.stage.el;
  s.classList.add('leave-time');
  s.append(table, view.svg, done.el, inTimeBtn.el, lateBtn.el);
  message = new Message(s);
  message.setColor('#4A3B2A');
  fit = new MessageFit(message);

  return {
    el: sc.el,
    play,
    clock: play.clock,
    activity: LeaveTimePlay.activity,
    get finished() { return play.phase === LeavePhase.done; },
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=leave_time_screen */
export function devScreen(app) {
  return leaveTimeScreen(app, { onShelf: () => {} });
}
