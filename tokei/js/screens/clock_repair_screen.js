// C14「とけいなおし やさん」の画面
// （lib/asobi/clock_repair_game.dart の ClockRepairScreen・RepairDone・RepairShelf・ClockRepairGame と、
// その元の lib/asobi/voice_clock_game.dart の VoiceClockGame の部品を移したもの）。
// 壊れた時計（種類の絵の まんなかに時計の顔）が届き、声の依頼の時刻に長い針を合わせて直す。
// 時刻は字で出さない。「もう いちど きく」で依頼をもう一度言う。下半分は作業台の木の色。
// 3台なおすと、棚に並んだ時計を見せて「おしまい」で onDone（もう いちど は ない。5問の ごほうび画面もない）。
// Flutter 版の ClockRepairGame は VoiceClockGame を受けつぐ。Web 版は voice_clock_screen.js の
// 置き場所の式（時計・「もう いちど きく」）を使い、枠の絵・作業台・棚の画面はここで描く。

import { ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { ClockRepairPlay, RepairKind, MatchPhase } from '../play/clock_repair_play.js';
import { practiceClockSvg } from '../illust/practice_clock.js';
import { Message, Curtain, place, placeClock, img, illust, ink } from '../ui/stage.js';
import { SeOnChange } from '../ui/loop.js';
import { kidText, setKidText } from '../ui/kid_text.js';
import { playScaffold } from './play_scaffold.js';
import { dialMark, hintCorner } from './five_stairs_screen.js';
import { clockLayout as voiceClockLayout, listenLayout, listenLabelSize } from './voice_clock_screen.js';
import { wideMessageBand } from './which_time_screen.js';

const NS = 'http://www.w3.org/2000/svg';
const cssHref = 'css/clock_repair.css';

const bg = '#FFF1DC';
const bench = '#E2C7A0';
const listenColor = '#F08AA6';

/** 時計の種類の絵（chara.js の repairClockG、仮。本番の絵は外注）。絵の まんなか（半径70/100）に時計の顔を重ねる。 */
export const repairArts = Object.freeze({
  [RepairKind.alarm.name]: 'repair_alarm',
  [RepairKind.cuckoo.name]: 'repair_cuckoo',
  [RepairKind.watch.name]: 'repair_watch',
  [RepairKind.owl.name]: 'repair_owl',
  [RepairKind.mantel.name]: 'repair_mantel',
  [RepairKind.pendulum.name]: 'repair_pendulum',
});
export const repairArtOf = (kind) => repairArts[kind.name];

/** 絵の幅に対する時計の顔の直径（chara.js の r70 / 箱100）。 */
export const repairFaceRatio = 0.7;

/** 時計の種類の色（この回の3台の印）。 */
export const repairColors = Object.freeze({
  [RepairKind.alarm.name]: '#E86A5A',
  [RepairKind.cuckoo.name]: '#9B6B43',
  [RepairKind.watch.name]: '#5B8DEF',
  [RepairKind.owl.name]: '#9A7AC8',
  [RepairKind.mantel.name]: '#5DB37E',
  [RepairKind.pendulum.name]: '#C9973F',
});
export const repairColorOf = (kind) => repairColors[kind.name];

export const isTall = (w, h) => h > w * 1.1;

/**
 * 画面の置き場所。faceRatio は時計の SVG の幅に対する文字盤の直径（190/R）。
 * clock：時計（枠の絵が入るよう こえで とけい の 0.72 倍）。frame：枠の絵の一辺。
 * listen：「もう いちど きく」。count：時計の名前と3台の印の、上の まんなか。message：上の文字。
 * 縦長は Dart と同じ。横長は Dart のままだと上の文字（ほめる文とお礼で5行）が枠の絵に重なるので、
 * 上に文字の帯を空け、枠の絵をその下に収める。また「もう いちど きく」と名前・印が右下のヒント
 * （Web 版は声のボタンもならぶ）にかからないよう、hint（ヒントの左上）があれば左へ寄せる。
 */
export function screenLayout(w, h, { faceRatio = 190 / 196, hint = null, nameSize = 22 } = {}) {
  const v = voiceClockLayout(w, h);
  const tall = isTall(w, h);
  let d = v.d * 0.72;
  let cy = v.cy;
  let top = 0;
  if (!tall) {
    top = wideMessageBand(h);
    // 枠の絵が帯の下に収まる大きさまで（Dart の式を上限にする）。
    d = Math.min(d, (h - top - 4) * repairFaceRatio / faceRatio);
    const f = d * faceRatio / repairFaceRatio;
    cy = Math.max(top + f / 2, Math.min(cy, h - f / 2 - 2));
  }
  const frame = d * faceRatio / repairFaceRatio;
  const clock = { cx: v.cx, cy, d };
  const listen = { ...listenLayout(w, h) };
  let count;
  if (tall) {
    count = { cx: clock.cx, top: clock.cy + frame / 2 + 4 };
  } else {
    // 名前（8文字ほど）と「もう いちど きく」の字の半分の幅。ヒントの左に収める。
    const half = Math.max(listen.r * 1.3, nameSize * 4);
    if (hint && listen.cx + half > hint.left - 8) listen.cx = Math.max(clock.cx + frame / 2 + half, hint.left - 8 - half);
    count = { cx: listen.cx, top: listen.cy + listen.r * 1.6 };
  }
  const message = tall
    ? (() => {
      const msgTop = Math.max(h * 0.05, 60);
      return { left: w * 0.05, top: msgTop, width: w * 0.9, band: clock.cy - frame / 2 - 8 - msgTop };
    })()
    // 左上の家ボタン（幅 60px）をよけて、上の帯に置く。
    : { left: 72, top: 8, width: w - 144, band: top - 12 };
  return { clock, frame, listen, count, message };
}

function ensureCss() {
  if (document.querySelector(`link[href="${cssHref}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cssHref;
  document.head.appendChild(link);
}

function svgEl(name, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, typeof v === 'number' ? v.toFixed(2) : String(v));
  if (parent) parent.appendChild(e);
  return e;
}

/** 5つの角の星（棚の、この回に直した時計の印）。 */
function starSvg(size) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? 11 : 4.6;
    d += `${i === 0 ? 'M' : 'L'}${(12 + Math.cos(a) * r).toFixed(2)} ${(12.5 + Math.sin(a) * r).toFixed(2)} `;
  }
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${d}Z" fill="#FFC83D"/></svg>`;
}

/**
 * 木の棚。直した時計を1段に6台まで並べる（Dart の RepairShelf）。
 * clocks は棚に並べる時計（はじめから ぜんぶ、古い順）。fresh は最後の何台に星の印を付けるか。
 */
export function repairShelf(clocks, fresh = 0) {
  const el = document.createElement('div');
  el.className = 'repair-shelf';
  el.dataset.key = 'repair-shelf';
  const rows = [];
  for (let i = 0; i < clocks.length; i += 6) rows.push(clocks.slice(i, i + 6));
  if (rows.length === 0) rows.push([]);
  rows.forEach((row, r) => {
    const rowEl = document.createElement('div');
    rowEl.className = 'repair-row';
    const items = document.createElement('div');
    items.className = 'repair-items';
    row.forEach((o, i) => {
      const item = document.createElement('div');
      item.className = 'repair-item';
      item.setAttribute('role', 'img');
      item.setAttribute('aria-label', `${o.kind.title} ${o.label}`);
      item.appendChild(img(illust(repairArtOf(o.kind)), '', 'repair-item-art'));
      const h = Math.trunc(o.dial / 60);
      const face = document.createElement('div');
      face.className = 'repair-item-face';
      face.innerHTML = practiceClockSvg(h === 0 ? 12 : h, o.dial % 60, { size: Math.round(64 * repairFaceRatio) });
      item.appendChild(face);
      // この回に直した時計には 小さな星。
      if (r * 6 + i >= clocks.length - fresh) {
        const star = document.createElement('div');
        star.className = 'repair-item-star';
        star.innerHTML = starSvg(24);
        item.appendChild(star);
      }
      items.appendChild(item);
    });
    const board = document.createElement('div');
    board.className = 'repair-board';
    rowEl.append(items, board);
    el.appendChild(rowEl);
  });
  return el;
}

/** 3台なおしたあと。棚に並んだ時計と「おしまい」（Dart の RepairDone）。 */
export function repairDone(app, { shelf, fresh = 0, onDone }) {
  const el = document.createElement('div');
  el.className = 'repair-done';
  el.dataset.key = 'repair-done';
  const inner = document.createElement('div');
  inner.className = 'repair-done-inner';
  el.appendChild(inner);
  inner.appendChild(kidText(ClockRepairPlay.doneLine, { className: 'repair-done-line' }));
  const shelfEl = repairShelf(shelf, fresh);
  inner.appendChild(shelfEl);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'repair-done-button';
  button.dataset.key = 'repair-done-button';
  button.appendChild(kidText('おしまい', { tag: 'span' }));
  button.addEventListener('click', () => {
    app.sound.se('tap');
    onDone?.();
  });
  inner.appendChild(button);

  /** 1段は6台まで。せまい画面では段ごと縮める（折り返さない）。 */
  function fit() {
    requestAnimationFrame(() => {
      for (const row of shelfEl.querySelectorAll('.repair-row')) {
        row.style.transform = '';
        const room = inner.clientWidth;
        const need = row.scrollWidth;
        if (need > room && room > 0) {
          const k = room / need;
          row.style.transform = `scale(${k.toFixed(3)})`;
          row.style.marginBottom = `${(-row.offsetHeight * (1 - k)).toFixed(1)}px`;
        } else {
          row.style.marginBottom = '';
        }
      }
    });
  }
  const ro = new ResizeObserver(fit);
  return {
    el,
    onShow() {
      ro.observe(el);
      fit();
      app.sound.se('stamp');
      app.sound.say(ClockRepairPlay.doneLine);
    },
    onHide() { ro.disconnect(); },
  };
}

/** スピーカーの形（四角と台形）と、音の弧2本（Dart の _speaker）。中心 (0,0)、大きさ s。 */
function speakerPath(s) {
  return `M${-s * 0.9} ${-s * 0.3} L${-s * 0.5} ${-s * 0.3} L${-s * 0.05} ${-s * 0.75} L${-s * 0.05} ${s * 0.75} `
    + `L${-s * 0.5} ${s * 0.3} L${-s * 0.9} ${s * 0.3} Z`;
}

/**
 * @param {object} o
 *   onShelf：家ボタンで たなへ。onDone：棚の画面の「おしまい」（省略すると onShelf）。
 *   repair・chapter・startIndex：テスト用。
 */
export function clockRepairScreen(app, { onShelf, onDone = null, repair = null, chapter = null, startIndex = null } = {}) {
  ensureCss();
  const r = repair ?? new ClockRepairPlay({ progress: app.store, chapter, startIndex });
  const p = r.clock;
  const counter = new HintCounter({ game: ClockRepairPlay.activity, store: app.store });

  let W = 0;
  let H = 0;
  let L = null;
  let message;
  let curtain;
  let msgBand = 0;
  /** 3台なおしたあとの棚の画面（出しているあいだだけ）。 */
  let done = null;
  /** 声を流した回（問いを出した・まちがえた・ほめた）。 */
  let saidRound = 0;
  /** 「もう いちど きく」を押したときに少し大きくする（0〜1）。 */
  let pop = 0;
  const keys = { frame: '', count: '', listen: '' };
  /** 時計の名前の字の大きさ（Dart の幅の 3.5%、14〜22）。 */
  const nameSizeOf = (w) => Math.min(22, Math.max(14, w * 0.035));

  const view = new ClockView(p.clock, {
    hand: ClockHand.minute,
    canDrag: () => p.canDrag,
    onGrabbed: () => p.grab(),
    onReleased: () => p.letGo(),
    minuteSnap: p.minuteStep,
    minuteMarks: p.minuteMarks,
    glowHand: () => p.flash.hand,
    label: 'ながい はりを まわして なおす とけい',
  });
  view.svg.classList.add('cr-clock');
  // やさしいの「針を置く数字」と、ヒント段階2の印（数字の後ろではなく、ふちの目もりの所）。
  const mark = dialMark(view);

  const se = new SeOnChange(app.sound, () => p.phase,
    (a, b) => (b === MatchPhase.praising ? 'correct' : b === MatchPhase.switching ? 'curtain' : null));

  const sc = playScaffold(app, {
    onShelf,
    background: bg,
    hint: { counter, onHint: (level) => p.showHint(level) },
    onLayout(w, h) {
      W = w;
      H = h;
      L = screenLayout(w, h, { faceRatio: 190 / view._R, hint: hintCorner(sc), nameSize: nameSizeOf(w) });
      placeClock(view, L.clock.cx, L.clock.cy, L.clock.d);
      for (const e of [backdrop, frame]) {
        e.setAttribute('viewBox', `0 0 ${w} ${h}`);
        place(e, 0, 0, w, h);
      }
      const { cx, cy, r: lr } = L.listen;
      place(listen, cx - lr, cy - lr, lr * 2, lr * 2);
      listenLabel.dataset.baseSize = `${listenLabelSize(lr).toFixed(1)}px`;
      listenLabel.style.fontSize = listenLabel.dataset.baseSize;
      place(listenLabel, cx - lr * 2, cy + lr + lr * 0.12, lr * 4);
      kindName.dataset.baseSize = `${nameSizeOf(w)}px`;
      kindName.style.fontSize = kindName.dataset.baseSize;
      place(kindName, L.count.cx - w * 0.3, L.count.top, w * 0.6);
      message.layout(w, h, 0.05);
      place(message.el, L.message.left, L.message.top, L.message.width);
      msgBand = L.message.band;
      message.text = null;
      keys.frame = keys.count = keys.listen = '';
      draw();
    },
    onTick(dt) {
      if (done) return;
      r.update(dt);
      pop = Math.max(0, pop - dt * 3);
      sayOnRound();
      se.update();
      draw();
      if (r.finished) showDone();
    },
  });

  const s = sc.stage.el;
  s.classList.add('clock-repair');
  // 後ろの色と作業台（下の木の色）。
  const backdrop = svgEl('svg', { class: 'cr-layer cr-backdrop', 'aria-hidden': 'true' });
  // 届いた時計の枠（種類の絵）と、まだ直していないあいだの ひび。
  const frame = svgEl('svg', { class: 'cr-layer cr-frame', 'aria-hidden': 'true' });
  const frameArt = svgEl('image', { preserveAspectRatio: 'xMidYMid meet' }, frame);
  const crack = svgEl('path', { fill: 'none', stroke: ink, 'stroke-linejoin': 'round' }, frame);
  // 「もう いちど きく」。押すと依頼をもう一度言う。
  const listen = document.createElement('button');
  listen.type = 'button';
  listen.className = 'cr-listen';
  listen.setAttribute('aria-label', 'もう いちど きく');
  listen.dataset.key = 'repair-listen';
  const listenIcon = svgEl('svg', { viewBox: '-1 -1 2 2', 'aria-hidden': 'true' });
  svgEl('path', { d: speakerPath(0.55), fill: '#FFFFFF' }, listenIcon);
  for (const rr of [0.55 * 0.45, 0.55 * 0.85]) {
    const a0 = -Math.PI / 4;
    const a1 = Math.PI / 4;
    const ox = 0.55 * 0.05;
    svgEl('path', {
      d: `M${ox + Math.cos(a0) * rr} ${Math.sin(a0) * rr} A${rr} ${rr} 0 0 1 ${ox + Math.cos(a1) * rr} ${Math.sin(a1) * rr}`,
      fill: 'none', stroke: '#FFFFFF', 'stroke-width': 0.55 * 0.16, 'stroke-linecap': 'round',
    }, listenIcon);
  }
  listen.appendChild(listenIcon);
  listen.addEventListener('click', () => {
    if (!p.canDrag || !p.speaksTime) return;
    pop = 1;
    app.sound.say(p.askLine);
  });
  const listenLabel = kidText('もう いちど きく', { className: 'cr-listen-label' });
  listenLabel.setAttribute('aria-hidden', 'true');
  // 時計の名前と、この回の3台の印（直した台は ぬる）。
  const kindName = kidText('', { className: 'cr-name' });
  const dots = svgEl('svg', { class: 'cr-dots', 'aria-hidden': 'true' });
  s.append(backdrop, frame, view.svg, listen, listenLabel, kindName, dots);
  message = new Message(s);
  curtain = new Curtain(s);

  function sayOnRound() {
    if (p.sayRound === saidRound) return;
    const t = p.voiceLine;
    if (!t) return; // 幕のあいだは待つ
    saidRound = p.sayRound;
    app.sound.say(t);
  }

  /** 上の文字が帯に収まらないときは、収まるまで文字を小さくする（12px まで）。 */
  function fitMessage() {
    const e = message.el;
    requestAnimationFrame(() => {
      for (let k = 0; k < 6 && msgBand > 0 && e.offsetHeight > msgBand; k++) {
        const f = parseFloat(getComputedStyle(e).fontSize);
        if (f <= 12) break;
        e.style.fontSize = `${Math.max(12, f * Math.max(0.7, msgBand / e.offsetHeight)).toFixed(1)}px`;
      }
    });
  }

  function drawBackdrop() {
    const key = `${W}|${H}`;
    if (backdrop.dataset.key === key) return;
    backdrop.dataset.key = key;
    backdrop.replaceChildren();
    svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: bg }, backdrop);
    svgEl('rect', { x: 0, y: H * 0.78, width: W, height: H * 0.22, fill: bench }, backdrop);
  }

  function drawFrame() {
    const on = !r.finished;
    const asking = p.phase === MatchPhase.asking;
    const key = on ? [W, H, r.current.kind.name, asking].join('|') : 'none';
    if (key === keys.frame) return;
    keys.frame = key;
    frame.style.display = on ? '' : 'none';
    if (!on) return;
    const { cx, cy } = L.clock;
    // 時計の顔が絵の顔の丸に重なる大きさ。
    const half = L.frame / 2;
    frameArt.setAttribute('href', illust(repairArtOf(r.current.kind)));
    for (const [k, v] of Object.entries({ x: cx - half, y: cy - half, width: half * 2, height: half * 2 })) {
      frameArt.setAttribute(k, v.toFixed(2));
    }
    // まだ なおしていないあいだは、ふちに ひびを1本。
    const rr = half * 0.86;
    crack.style.display = asking ? '' : 'none';
    crack.setAttribute('d', `M${(cx + rr * 0.62).toFixed(2)} ${(cy - rr * 0.78).toFixed(2)} `
      + `L${(cx + rr * 0.7).toFixed(2)} ${(cy - rr * 0.6).toFixed(2)} `
      + `L${(cx + rr * 0.62).toFixed(2)} ${(cy - rr * 0.5).toFixed(2)} `
      + `L${(cx + rr * 0.74).toFixed(2)} ${(cy - rr * 0.36).toFixed(2)}`);
    crack.setAttribute('stroke-width', Math.max(2, rr * 0.02).toFixed(2));
  }

  function drawListen() {
    const on = p.canDrag && p.speaksTime;
    const key = `${on}|${pop.toFixed(2)}`;
    if (key === keys.listen) return;
    keys.listen = key;
    listen.style.display = on ? '' : 'none';
    listenLabel.style.display = on ? '' : 'none';
    listen.style.transform = pop > 0 ? `scale(${(1 + 0.08 * pop).toFixed(3)})` : '';
    listen.style.background = listenColor;
  }

  function drawCount() {
    const on = !r.finished;
    const key = on ? [W, H, r.current.kind.name, p.cleared.length].join('|') : 'none';
    if (key === keys.count) return;
    keys.count = key;
    kindName.style.display = on ? '' : 'none';
    dots.style.display = on ? '' : 'none';
    if (!on) return;
    setKidText(kindName, r.current.kind.title);
    requestAnimationFrame(() => {
      const dotY = L.count.top + kindName.offsetHeight + 12;
      const n = ClockRepairPlay.perVisit;
      place(dots, L.count.cx - 40, dotY - 10, 80, 20);
      dots.setAttribute('viewBox', `${L.count.cx - 40} ${dotY - 10} 80 20`);
      dots.replaceChildren();
      for (let i = 0; i < n; i++) {
        const x = L.count.cx + (i - (n - 1) / 2) * 22;
        const filled = i < p.cleared.length;
        svgEl('circle', {
          cx: x, cy: dotY, r: 7,
          fill: filled ? repairColorOf(r.orders[i].kind) : 'none',
          stroke: filled ? repairColorOf(r.orders[i].kind) : ink,
          'stroke-width': 2,
        }, dots);
      }
    });
  }

  function draw() {
    if (!W || !H) return;
    view.update();
    mark.set(p.glowNumber);
    drawBackdrop();
    drawFrame();
    drawListen();
    drawCount();
    const text = r.finished ? '' : p.message;
    if (text !== message.text) {
      message.set(text);
      fitMessage();
    }
    curtain.set(p.curtain);
  }

  /** 3台なおしたあとの棚の画面。 */
  function showDone() {
    done = repairDone(app, {
      shelf: r.shelf,
      fresh: r.repaired.length,
      onDone: () => (onDone ?? onShelf)?.(),
    });
    sc.el.appendChild(done.el);
    done.onShow();
  }

  return {
    el: sc.el,
    play: r,
    clock: p.clock,
    view,
    activity: ClockRepairPlay.activity,
    get done() { return done; },
    get finished() { return r.finished; },
    /** いまの1台を終えた所か（時間が来たら、ここで おしまいへ。Dart の _atBreak）。 */
    atBreak() { return done != null || p.phase === MatchPhase.switching || r.finished; },
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); done?.onHide(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=clock_repair_screen（&chapter=3 で5分きざみ、&start=4 で5台めから）。 */
export function devScreen(app) {
  const q = new URLSearchParams(location.search);
  const c = q.get('chapter');
  const st = q.get('start');
  return clockRepairScreen(app, {
    onShelf: () => {},
    onDone: () => {},
    chapter: c == null ? null : Number(c),
    startIndex: st == null ? null : Number(st),
  });
}
