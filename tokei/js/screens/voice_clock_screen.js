// ミニゲーム「こえで とけい」の画面（lib/asobi/voice_clock_game.dart の VoiceClockGame と VoiceClockScreen を移したもの）。
// 「えで とけい」「デジタル まね」の画面も、ここの voiceClockGame に そばの絵（extra）を足して作る
// （Flutter 版も PictureClockGame・DigitalCopyGame が VoiceClockGame を受けついでいる）。
// 時計と「もう いちど きく」の大きな丸いボタン。時刻は字で出さない。
// 横長では時計の右にボタン、縦長では時計の下にボタン。5問おわると ごほうび画面（miniReward）。

import { ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { VoiceClockPlay, MatchPhase } from '../play/voice_clock_play.js';
import { Message, Curtain, place, placeClock } from '../ui/stage.js';
import { SeOnChange } from '../ui/loop.js';
import { kidText } from '../ui/kid_text.js';
import { icons } from '../ui/icons.js';
import { playScaffold } from './play_scaffold.js';
import { miniReward } from './mini_reward.js';
import { dialMark, hintCorner, MessageFit, messageSize } from './five_stairs_screen.js';
import { wideMessageBand } from './which_time_screen.js';
import { takeNewZukan } from '../zukan/zukan.js';
import { appNow } from '../clock/app_now.js';
import { zukanRenderer } from './zukan_screen.js';

const cssHref = 'css/voice_clock.css';
const backdrop = '#FFF1DC';

export const isTall = (w, h) => h > w * 1.1;

/** 時計の中心と直径（Dart の VoiceClockGame.clockLayout）。 */
export function clockLayout(w, h) {
  if (isTall(w, h)) {
    const d = Math.min(w * 0.78, h * 0.46);
    return { cx: w * 0.5, cy: h * 0.5, d };
  }
  const d = Math.min(w * 0.5, h * 0.66);
  return { cx: w * 0.36, cy: h * 0.6, d };
}

/** 「もう いちど きく」ボタンの中心と半径（Dart の VoiceClockGame.listenLayout）。 */
export function listenLayout(w, h) {
  if (isTall(w, h)) {
    // 右下のヒントのボタンと重ならないよう左に寄せる。
    return { cx: w * 0.3, cy: h * 0.86, r: Math.min(w, h) * 0.11 };
  }
  return { cx: w * 0.8, cy: h * 0.58, r: Math.min(w, h) * 0.13 };
}

/** ボタンの下の「もう いちど きく」の字の大きさと、その行の高さ。 */
export const listenLabelSize = (r) => Math.min(22, Math.max(12, r * 0.32));
const listenLabelH = (r) => r * 0.12 + listenLabelSize(r) * 1.3;

/** 場面の絵の札の一辺（Dart の PictureClockGame.sceneLayout の大きさ）。 */
const sceneSide = (w, h) => (isTall(w, h) ? Math.min(w * 0.44, h * 0.2) : Math.min(w * 0.28, h * 0.2));
/** デジタル表示の札の幅（高さは半分。Dart の DigitalCopyGame.cardLayout の大きさ）。 */
const digitalWidth = (w, h) => (isTall(w, h) ? Math.min(w * 0.55, h * 0.26) : Math.min(w * 0.3, h * 0.5));
/** 場面の名前の字の大きさ。 */
export const sceneLabelSize = (w) => Math.min(22, Math.max(14, w * 0.04));

/**
 * 画面の置き場所。kind は 'voice'（こえで とけい）・'picture'（えで とけい）・'digital'（デジタル まね）。
 * 縦長は Dart と同じ並び（上から 文字・絵・時計・ボタン）。ただし Dart のままだと
 * まちがいの文（4〜5行）が絵や時計に重なるので、上に文字の帯を空け、絵はその下と時計のあいだに収める。
 * 横長は どの じこく？ と同じく上に文字の帯を空けて、時計をその下に収め、
 * 右の空きに ボタン（えで とけい は絵とボタンを横にならべる、デジタル まね は表示だけ）を置く。
 * hint：右下のヒント（と声）のボタンの左上（舞台の座標）。
 * 返す値：clock {cx, cy, d}、listen {cx, cy, r} か null、card {cx, cy, w, h} か null（絵は名前の字を除く）、
 * message {wide, limit}（limit は文字の下の端の上限）。
 */
export function screenLayout(w, h, kind = 'voice', hint = null) {
  const hintTop = hint ? hint.top : h - 100;
  const hintLeft = hint ? hint.left : w - 170;
  const label = sceneLabelSize(w) * 1.3 + 4;
  if (isTall(w, h)) {
    const msgTop = Math.max(h * 0.05, 60);
    const msgBottom = msgTop + messageSize(w, h) * 1.4 * 4;
    const dart = clockLayout(w, h);
    const clock = kind === 'voice' ? dart : { cx: dart.cx, cy: h * 0.57, d: dart.d * 0.84 };
    let listen = null;
    if (kind !== 'digital') {
      const l = listenLayout(w, h);
      // ボタンの下の字が、画面の下の端とヒントの行にかからない高さにする。
      const bottom = Math.min(h - 8, l.cx + l.r > hintLeft - 8 ? hintTop - 8 : h - 8);
      const cy = Math.min(l.cy, bottom - l.r - listenLabelH(l.r));
      listen = { cx: l.cx, cy: Math.max(cy, clock.cy + clock.d / 2 + l.r + 8), r: l.r };
    }
    let card = null;
    const clockTop = clock.cy - clock.d / 2;
    if (kind === 'picture') {
      const room = clockTop - 10 - label - msgBottom;
      const side = Math.max(60, Math.min(sceneSide(w, h), room));
      const top = Math.max(msgBottom, msgBottom + (room - side) / 2);
      card = { cx: w / 2, cy: top + side / 2, w: side, h: side };
    } else if (kind === 'digital') {
      const room = clockTop - 10 - msgBottom;
      const cw = Math.max(90, Math.min(digitalWidth(w, h), room * 2 / 1.05));
      const ch = cw * 0.5;
      const top = Math.max(msgBottom, msgBottom + (room - ch * 1.05) / 2);
      card = { cx: w / 2, cy: top + ch / 2, w: cw, h: ch };
    }
    return { clock, listen, card, message: { wide: false, limit: card ? card.cy - card.h / 2 - 6 : clockTop - 6 } };
  }

  // 横長：上に文字の帯、下の左に時計、右の空きに ボタンと絵。
  const top = wideMessageBand(h);
  const region = h - top;
  const dart = clockLayout(w, h);
  const d = Math.min(dart.d, region * 0.92);
  const clock = { cx: dart.cx, cy: top + region / 2, d };
  const left = clock.cx + d / 2 + 16;
  const right = w - 16;
  const areaTop = top;
  const areaBottom = hintTop - 8;
  const areaH = areaBottom - areaTop;
  let listen = null;
  let card = null;
  const fitListen = (x0, x1) => {
    const want = listenLayout(w, h).r;
    let r = Math.min(want, (x1 - x0) / 2 * 0.9);
    r = Math.min(r, (areaH - 0.12 * r - 30) / 2);
    r = Math.max(28, r);
    const lh = listenLabelH(r);
    return { cx: (x0 + x1) / 2, cy: areaTop + (areaH - lh) / 2, r };
  };
  if (kind === 'voice') {
    listen = fitListen(left, right);
  } else if (kind === 'picture') {
    const mid = (left + right) / 2;
    const side = Math.max(56, Math.min(sceneSide(w, h) * 1.6, (mid - left) * 0.9, areaH - label - 8));
    card = { cx: (left + mid) / 2, cy: areaTop + (areaH - label) / 2, w: side, h: side };
    listen = fitListen(mid, right);
  } else {
    const cw = Math.max(90, Math.min(digitalWidth(w, h), (right - left) * 0.9, (areaH - 8) * 2 / 1.05));
    card = { cx: (left + right) / 2, cy: areaTop + areaH / 2, w: cw, h: cw * 0.5 };
  }
  return { clock, listen, card, message: { wide: true, limit: top - 4 } };
}

function ensureCss() {
  if (document.querySelector(`link[href="${cssHref}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cssHref;
  document.head.appendChild(link);
}

/**
 * こえで とけい の仕組みの画面（3つのミニゲームで使う）。
 * @param {object} o
 *   play：VoiceClockPlay。activity：記録とヒントの鍵。kind：screenLayout の kind。
 *   extra：そばの絵 { el, draw(play, card) }（えで とけい・デジタル まね）。
 *   onShelf：家ボタンで たなへ。onDone：ごほうび画面の「おしまい」（省略すると onShelf）。
 */
export function voiceClockGame(app, { play, activity, kind = 'voice', extra = null, className = '', onShelf, onDone = null }) {
  ensureCss();
  const p = play;
  const counter = new HintCounter({ game: activity, store: app.store });

  let W = 0;
  let H = 0;
  let L = null;
  let message;
  let fit;
  let curtain;
  /** ごほうび画面（出しているあいだだけ）。 */
  let reward = null;

  const view = new ClockView(p.clock, {
    hand: ClockHand.minute,
    canDrag: () => p.canDrag && !reward,
    onGrabbed: () => p.grab(),
    onReleased: () => p.letGo(),
    minuteSnap: p.minuteStep,
    minuteMarks: p.minuteMarks,
    glowHand: () => p.flash.hand,
  });
  view.svg.classList.add('vc-clock');
  // やさしいの「針を置く数字」と、ヒント段階2の光（数字の後ろではなく、ふちの目もりの所）。
  const mark = dialMark(view);

  // 「もう いちど きく」。押すと時刻の問いをもう一度言う。
  const listen = document.createElement('button');
  listen.type = 'button';
  listen.className = 'vc-listen';
  listen.setAttribute('aria-label', 'もう いちど きく');
  const disc = document.createElement('span');
  disc.className = 'vc-listen-disc';
  disc.innerHTML = icons.speaker(48, '#FFFFFF');
  const listenWord = kidText('もう いちど きく', { tag: 'span', className: 'vc-listen-word' });
  listen.append(disc, listenWord);
  let pop = 0;
  listen.addEventListener('click', () => {
    if (!p.canDrag || !p.speaksTime) return;
    pop = 1;
    app.sound.say(p.askLine);
  });

  /** 問いを出した・まちがえた・ほめたときに声を流す（針をつかんだだけでは流さない）。 */
  let lastRound = 0;
  function sayOnRound() {
    if (p.sayRound === lastRound) return;
    const t = p.voiceLine;
    if (!t) return; // 幕のあいだは待つ
    lastRound = p.sayRound;
    app.sound.say(t);
  }
  const se = new SeOnChange(app.sound, () => p.phase,
    (a, b) => (b === MatchPhase.praising ? 'correct' : b === MatchPhase.switching ? 'curtain' : null));

  const sc = playScaffold(app, {
    onShelf,
    background: backdrop,
    hint: { counter, onHint: (level) => p.showHint(level) },
    onLayout(w, h) {
      W = w;
      H = h;
      L = screenLayout(w, h, kind, hintCorner(sc));
      placeClock(view, L.clock.cx, L.clock.cy, L.clock.d);
      if (L.listen) {
        const { cx, cy, r } = L.listen;
        const size = listenLabelSize(r);
        place(listen, cx - r * 2, cy - r, r * 4, r * 2 + listenLabelH(r));
        disc.style.left = `${r}px`;
        disc.style.width = `${r * 2}px`;
        disc.style.height = `${r * 2}px`;
        disc.querySelector('svg')?.setAttribute('width', `${(r * 1.1).toFixed(1)}`);
        disc.querySelector('svg')?.setAttribute('height', `${(r * 1.1).toFixed(1)}`);
        listenWord.style.top = `${r * 2 + r * 0.12}px`;
        listenWord.dataset.baseSize = `${size.toFixed(1)}px`;
        listenWord.style.fontSize = listenWord.dataset.baseSize;
      }
      if (L.message.wide) {
        fit.layout(w, h, 0.04, L.message.limit);
      } else {
        fit.layout(w, h, 0.05, L.message.limit);
      }
      extra?.layout?.(L.card, w, h);
      draw(true);
    },
    onTick(dt) {
      if (reward) return;
      p.update(dt);
      pop = Math.max(0, pop - dt * 3);
      sayOnRound();
      se.update();
      draw(false);
      if (p.phase === MatchPhase.finished) showReward();
    },
  });

  const s = sc.stage.el;
  s.classList.add('voice-clock');
  if (className) s.classList.add(className);
  if (extra) s.appendChild(extra.el);
  s.append(view.svg, listen);
  message = new Message(s);
  fit = new MessageFit(message);
  curtain = new Curtain(s);

  const drawn = { listen: '', extra: '' };

  function draw(force) {
    if (!W || !H) return;
    view.update();
    mark.set(p.glowNumber);
    message.set(p.message);
    fit.update();
    curtain.set(p.curtain);
    const show = L.listen != null && p.canDrag && p.speaksTime;
    const lk = `${show}|${pop.toFixed(2)}`;
    if (force || lk !== drawn.listen) {
      drawn.listen = lk;
      listen.style.visibility = show ? '' : 'hidden';
      listen.disabled = !show;
      disc.style.transform = pop > 0 ? `scale(${(1 + 0.08 * pop).toFixed(3)})` : '';
    }
    if (extra) {
      const finished = p.phase === MatchPhase.finished;
      const ek = `${finished}|${p.index}|${p.current.dial}`;
      if (force || ek !== drawn.extra) {
        drawn.extra = ek;
        extra.el.style.visibility = finished ? 'hidden' : '';
        extra.draw(p, L.card);
      }
    }
  }

  /** 5問のあとの ごほうび画面（MiniReward）。「もう いちど」で次の5問。新しく開いた ずかん も見せる。 */
  function showReward() {
    if (reward) return;
    reward = miniReward(app, {
      labels: p.cleared.map((q) => q.label),
      newZukan: takeNewZukan(p.progress, appNow()),
      renderZukan: zukanRenderer(app),
      onAgain: () => {
        app.sound.se('tap');
        reward.el.remove();
        reward = null;
        p.restart();
        sayOnRound();
        draw(true);
      },
      onDone: () => {
        app.sound.se('tap');
        (onDone ?? onShelf)?.();
      },
    });
    reward.el.classList.add('voice-clock-reward');
    sc.el.appendChild(reward.el);
    reward.onShow();
  }

  return {
    el: sc.el,
    play: p,
    clock: p.clock,
    view,
    activity,
    get layout() { return L; },
    get reward() { return reward; },
    get finished() { return p.phase === MatchPhase.finished; },
    /**
     * いまの1問を終えた所か（Dart の _atBreak。時間が来たら、ここで おしまいへ）。
     * ほめ終えて次の問題へ移るとき・5問のあとのごほうび画面。
     */
    atBreak() { return reward != null || p.phase === MatchPhase.switching || p.phase === MatchPhase.finished; },
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/**
 * ミニゲーム「こえで とけい」（C8 とけいひろば から開く）。
 * @param {object} o onShelf・onDone・random（テスト用）・play（テスト用）。
 */
export function voiceClockScreen(app, { onShelf, onDone = null, random = null, play = null } = {}) {
  const p = play ?? new VoiceClockPlay({ random, progress: app.store });
  return voiceClockGame(app, { play: p, activity: p.name, kind: 'voice', onShelf, onDone });
}

/** 開発用：?screen=voice_clock_screen */
export function devScreen(app) {
  return voiceClockScreen(app, { onShelf: () => {} });
}
