// ミニゲーム「どの じこく？」と、章の前の「まえの おさらい！」の画面
// （lib/asobi/which_time_game.dart の WhichTimeGame と WhichTimeScreen を移したもの）。
// 時計と、デジタル表示か場面の絵の札3枚。正しい札をタップすると金色になる。
// 横長では時計の右に札を縦に、縦長では時計の下に札を横にならべる。
// reviewOf（前の章の番号）を渡すと、章の前の おさらい（1問、終わると章の「つぎへ」を待つ）。
// 渡さないとミニゲーム（5問のあとは必ず ごほうび画面で区切る。「おしまい」で onDone）。

import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { WhichTimePlay, WhichKind, MatchPhase, digitalOf, sceneOf } from '../play/which_time_play.js';
import { Message, Curtain, place, placeClock, img, illust } from '../ui/stage.js';
import { SayOnChange, SeOnChange } from '../ui/loop.js';
import { setKidText } from '../ui/kid_text.js';
import { playScaffold } from './play_scaffold.js';
import { miniReward } from './mini_reward.js';
import { takeNewZukan } from '../zukan/zukan.js';
import { appNow } from '../clock/app_now.js';
import { zukanRenderer } from './zukan_screen.js';

const cssHref = 'css/which_time.css';
const backdrop = '#E8F6E0';

/** 場面の札の絵（chara.js の sceneCardG）。 */
export const sceneIllusts = Object.freeze({
  wake: 'scene_wake',
  lunch: 'scene_lunch',
  snack: 'scene_snack',
  sleep: 'scene_sleep',
});

export const isTall = (w, h) => h > w * 1.1;

/** 時計の中心と直径（Dart の WhichTimeGame.clockLayout）。 */
export function clockLayout(w, h) {
  if (isTall(w, h)) {
    const d = Math.min(w * 0.66, h * 0.38);
    return { cx: w * 0.5, cy: h * 0.42, d };
  }
  const d = Math.min(w * 0.44, h * 0.6);
  return { cx: w * 0.3, cy: h * 0.6, d };
}

/** i 番目の札の四角（中心と幅・高さ。Dart の WhichTimeGame.cardRect）。 */
export function cardRect(w, h, i) {
  if (isTall(w, h)) {
    const cw = w * 0.28;
    return { cx: w * (0.18 + i * 0.32), cy: h * 0.82, w: cw, h: Math.min(cw * 0.6, h * 0.11) };
  }
  return { cx: w * 0.74, cy: h * (0.38 + i * 0.22), w: Math.min(w * 0.3, h * 0.42), h: h * 0.17 };
}

/** 横長で、上の文字のために空ける帯の高さ（px）。低い画面は高さの3割、高い画面は2割（130px 以上）。 */
export const wideMessageBand = (h) => Math.min(h * 0.3, Math.max(130, h * 0.2));

/**
 * 画面の置き場所。縦長は Dart と同じ。横長は Dart のままだと上の文字（2〜5行）が時計と札に
 * 重なり、右下のヒントが3枚目の札に重なるので、上に文字の帯を空け、時計と札をその下に収め、
 * 札の列はヒントの左に寄せる（大きさは Dart の式を上限にする）。
 * hintLeft：右下のヒントの左の端（舞台の座標）。
 */
export function screenLayout(w, h, hintLeft = w) {
  if (isTall(w, h)) {
    const clock = clockLayout(w, h);
    const msgTop = Math.max(h * 0.06, 60);
    return {
      clock,
      cards: [0, 1, 2].map((i) => cardRect(w, h, i)),
      message: { left: w * 0.05, top: msgTop, width: w * 0.9, band: clock.cy - clock.d / 2 - 8 - msgTop },
    };
  }
  const top = wideMessageBand(h);
  const region = h - top;
  const dart = clockLayout(w, h);
  const d = Math.min(dart.d, region * 0.92);
  const clock = { cx: dart.cx, cy: top + region / 2, d };
  const cards = [0, 1, 2].map((i) => {
    const r = cardRect(w, h, i);
    const ch = Math.min(r.h, region / 3 - 10);
    // 時計の右とヒントの左のあいだに収める（入らなければ札の幅をせまくする）。
    const from = clock.cx + d / 2 + 12;
    const to = hintLeft - 12;
    const cw = Math.max(44, Math.min(r.w, to - from));
    const cx = Math.max(from + cw / 2, Math.min(r.cx, to - cw / 2));
    return { cx, cy: top + region * (i + 0.5) / 3, w: cw, h: ch };
  });
  // 左上の家ボタン（幅 60px）をよけて、上の帯に置く。
  return { clock, cards, message: { left: 72, top: 8, width: w - 144, band: top - 12 } };
}

function ensureCss() {
  if (document.querySelector(`link[href="${cssHref}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cssHref;
  document.head.appendChild(link);
}

/**
 * @param {object} o
 *   onShelf：家ボタンで たなへ。reviewOf：前の章の番号（おさらい）。null ならミニゲーム。
 *   onDone：ミニゲームの ごほうび画面の「おしまい」（省略すると onShelf）。
 *   random・play：テスト用。
 */
export function whichTimeScreen(app, { onShelf, reviewOf = null, onDone = null, random = null, play = null } = {}) {
  ensureCss();
  const p = play ?? (reviewOf != null
    ? WhichTimePlay.review(reviewOf, { random, progress: app.store })
    : new WhichTimePlay({ random, progress: app.store }));
  const review = reviewOf != null;
  const counter = new HintCounter({ game: WhichTimePlay.activity, store: app.store });

  let W = 0;
  let H = 0;
  let message;
  let curtain;
  /** ミニゲームの ごほうび画面（出しているあいだだけ）。 */
  let reward = null;
  /** 上の文字が使える高さ。超えたら文字を小さくする。 */
  let msgBand = 0;

  const view = new ClockView(p.clock, {
    canDrag: () => false,
    minuteMarks: p.minuteMarks,
    glowHand: () => p.flash.hand,
  });
  view.svg.classList.add('wt-clock');

  // デジタルか場面の絵の札。まちがえた札はうすく、正解の札は金色。
  const cards = [0, 1, 2].map((i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'wt-card';
    const digital = document.createElement('span');
    digital.className = 'wt-digital clock-num';
    const art = img(illust(sceneIllusts.wake), '', 'wt-art');
    const word = document.createElement('span');
    word.className = 'wt-word';
    button.append(digital, art, word);
    button.addEventListener('click', () => {
      if (p.phase !== MatchPhase.asking) return;
      app.sound.se('tap');
      p.choose(i);
    });
    return { button, digital, art, word, key: '' };
  });

  const say = new SayOnChange(app.sound, () => (reward ? '' : p.message));
  const se = new SeOnChange(app.sound, () => p.phase,
    (a, b) => (b === MatchPhase.praising ? 'correct' : b === MatchPhase.switching ? 'curtain' : null));

  const sc = playScaffold(app, {
    onShelf,
    background: backdrop,
    hint: { counter, onHint: (level) => p.showHint(level) },
    onLayout(w, h) {
      W = w;
      H = h;
      const L = screenLayout(w, h, hintLeftOf(w));
      placeClock(view, L.clock.cx, L.clock.cy, L.clock.d);
      cards.forEach((card, i) => {
        const r = L.cards[i];
        place(card.button, r.cx - r.w / 2, r.cy - r.h / 2, r.w, r.h);
        card.button.style.borderRadius = `${r.h * 0.2}px`;
        card.digital.style.fontSize = `${Math.min(r.h * 0.5, r.w * 0.26)}px`;
        // 絵は札の まん中より少し上（一辺は札の高さの 62%）、ことばは下（3 は札の縁の太さ）。
        const side = r.h * 0.62;
        place(card.art, r.w / 2 - side / 2 - 3, r.h / 2 - r.h * 0.14 - side / 2 - 3, side, side);
        // ことばの大きさは Dart と同じ式。縦長の小さい札では読めないほど小さくなるので 13px より小さくしない。
        // 札の幅を超えるときは fitWords が縮める。
        place(card.word, 4 - 3, r.h * 0.8 - 3, r.w - 8);
        card.word.dataset.baseSize = `${Math.max(13, Math.min(r.h * 0.16, r.w * 0.1)).toFixed(1)}px`;
        card.word.style.fontSize = card.word.dataset.baseSize;
        card.key = '';
      });
      message.layout(w, h, 0.06);
      place(message.el, L.message.left, L.message.top, L.message.width);
      msgBand = L.message.band;
      message.text = null;
      draw();
    },
    onTick(dt) {
      if (reward) return;
      p.update(dt);
      say.update();
      se.update();
      draw();
      if (!review && p.phase === MatchPhase.finished) showReward();
    },
  });

  const s = sc.stage.el;
  s.classList.add('which-time');
  s.appendChild(view.svg);
  for (const c of cards) s.appendChild(c.button);
  message = new Message(s);
  curtain = new Curtain(s);

  function drawCard(i) {
    const card = cards[i];
    const c = p.order[i];
    const hidden = p.phase === MatchPhase.finished || (p.phase === MatchPhase.switching && p.curtain > 0.5);
    const right = p.phase === MatchPhase.praising && c === p.current.dial;
    const dim = p.wrong.has(c);
    const peek = p.peeking && c === p.current.dial ? p.peekProgress : 0;
    const scene = p.current.kind === WhichKind.scene ? sceneOf(c) : null;
    const key = [hidden, c, right, dim, peek.toFixed(2), scene?.id ?? ''].join('|');
    if (key === card.key) return;
    card.key = key;
    const b = card.button;
    b.style.visibility = hidden ? 'hidden' : '';
    b.classList.toggle('right', right);
    b.classList.toggle('dim', dim);
    // ヒント2回目：正しい札のまわりを一瞬光らせる（1から0へ）。
    b.style.boxShadow = peek > 0 ? `0 0 ${(b.offsetHeight * 0.25).toFixed(1)}px ${(b.offsetHeight * 0.1 * peek).toFixed(1)}px rgba(255,211,77,${(0.9 * peek).toFixed(2)})` : '';
    b.classList.toggle('scene', scene != null);
    if (scene == null) {
      card.digital.textContent = digitalOf(c);
      b.setAttribute('aria-label', digitalOf(c));
    } else {
      const src = illust(sceneIllusts[scene.id]);
      if (!card.art.src.endsWith(src)) card.art.src = src;
      setKidText(card.word, scene.word);
      b.setAttribute('aria-label', scene.word);
    }
  }

  /** 右下のヒントの左の端（舞台の座標）。まだ測れなければ、ふつうの幅から見積もる。 */
  function hintLeftOf(w) {
    const r = sc.hintEl?.getBoundingClientRect();
    const sr = s.getBoundingClientRect();
    return r && r.width > 0 ? r.left - sr.left : w - 170;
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

  function draw() {
    if (!W || !H) return;
    view.update();
    for (let i = 0; i < cards.length; i++) drawCard(i);
    const finished = p.phase === MatchPhase.finished;
    const text = finished ? '' : p.message;
    if (text !== message.text) {
      message.set(text);
      fitMessage();
    }
    message.el.style.visibility = finished ? 'hidden' : '';
    curtain.set(p.curtain);
  }

  /** 5問のあとの ごほうび画面（MiniReward）。「もう いちど」で次の5問。新しく開いた ずかん も見せる。 */
  function showReward() {
    reward = miniReward(app, {
      labels: p.cleared.map((q) => q.label),
      newZukan: takeNewZukan(p.progress, appNow()),
      renderZukan: zukanRenderer(app),
      onAgain: () => {
        app.sound.se('tap');
        reward.el.remove();
        reward = null;
        p.restart();
        say.update();
        draw();
      },
      onDone: () => {
        app.sound.se('tap');
        (onDone ?? onShelf)?.();
      },
    });
    reward.el.classList.add('which-time-reward');
    sc.el.appendChild(reward.el);
    reward.onShow();
  }

  return {
    el: sc.el,
    play: p,
    clock: p.clock,
    activity: WhichTimePlay.activity,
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

/** 開発用：?screen=which_time_screen（&review=2 で第3章の前の おさらい）。 */
export function devScreen(app) {
  const r = new URLSearchParams(location.search).get('review');
  return whichTimeScreen(app, { onShelf: () => {}, reviewOf: r == null ? null : Number(r) });
}
