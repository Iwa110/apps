// 第5章あそび①「したくの じゅんばん」の画面（lib/asobi/shitaku_order_screen.dart を移したもの）。
// 上に「1・2・3」の枠、下に したくのカード（絵・時計・名前）。はやい時刻から順にタップすると、
// カードが小さくなって枠に入る。章の場面なので「つぎへ」は章の画面が出す（finished を見る）。

import { HintCounter } from '../progress/hint_counter.js';
import { ShitakuOrderPlay, OrderResult } from '../play/shitaku_order_play.js';
import { practiceClockSvg } from '../illust/practice_clock.js';
import { Message, img, illust, place } from '../ui/stage.js';
import { SayOnChange } from '../ui/loop.js';
import { kidText, setKidText } from '../ui/kid_text.js';
import { playScaffold } from './play_scaffold.js';
import { hintCorner, MessageFit } from './five_stairs_screen.js';
import { ensureShitakuCss, svgEl, isTall } from './shitaku_parts.js';

const bg = '#FFF4E2';
/** カードの縦と横の比（絵・時計・名前）。 */
const cardAspect = 1.32;
const arrowW = 30;

/**
 * 枠とカードの置き場所。hint は右下のヒント（と声）のボタンの左上。
 * 縦長：文字の下に枠、その下にカード3枚を横に。横長：枠の下にカード3枚（右下のボタンを左右同じだけよける）。
 */
export function orderLayout(w, h, hint = null) {
  const tall = isTall(w, h);
  const slotsTop = tall ? Math.max(h * 0.19, 140) : Math.max(h * 0.22, 84);
  const s = Math.min(120, (w * 0.94 - 2 * arrowW - 24) / 3, tall ? h * 0.15 : h * 0.24);
  const slotsLeft = w / 2 - (3 * s + 2 * arrowW + 24) / 2;
  const slots = [0, 1, 2].map((i) => ({ left: slotsLeft + i * (s + arrowW + 12), top: slotsTop, size: s }));
  // カードの場所。下はヒントのボタンの上（縦長）か、舞台の下（横長）。
  const gap = Math.max(10, Math.min(24, w * 0.025));
  const top = slotsTop + s + gap;
  let bottom;
  let width;
  if (tall) {
    bottom = (hint ? hint.top : h - 96) - 8;
    width = w * 0.94;
  } else {
    bottom = h - 8;
    const side = hint ? w - hint.left + 8 : 160;
    width = w - side * 2;
  }
  const cw = Math.max(60, Math.min(200, (width - 2 * gap) / 3, (bottom - top) / cardAspect));
  const ch = cw * cardAspect;
  const cy = (top + bottom) / 2;
  const left0 = w / 2 - (3 * cw + 2 * gap) / 2;
  const cards = [0, 1, 2].map((i) => ({ left: left0 + i * (cw + gap), top: cy - ch / 2, w: cw, h: ch }));
  return { slots, cards, msgLimit: slotsTop - 6 };
}

/** カードの絵を入れる箱（絵・時計・名前）。大きさは layout で決める。 */
function cardBody(className) {
  const art = img('', '', `${className}-art`);
  const clock = document.createElement('span');
  clock.className = `${className}-clock`;
  const label = kidText('', { className: `${className}-label` });
  return { art, clock, label };
}

export function shitakuOrderScreen(app, { onShelf, random = null, rounds = null } = {}) {
  ensureShitakuCss();
  const play = new ShitakuOrderPlay({ random, rounds, progress: app.store });
  const counter = new HintCounter({ game: ShitakuOrderPlay.activity, store: app.store });

  let W = 0;
  let H = 0;
  let L = null;
  let message;
  let fit;

  // 「1・2・3」の枠と、あいだの矢印。
  const slots = [0, 1, 2].map((i) => {
    const el = document.createElement('div');
    el.className = 'so-slot';
    return { el, i, key: null };
  });
  const arrows = [0, 1].map(() => {
    const a = svgEl('svg', { class: 'so-arrow', viewBox: '0 0 24 24', 'aria-hidden': 'true' });
    svgEl('path', { d: 'M4 12 H18 M12 6 L18 12 L12 18', stroke: '#B0A08A', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, a);
    return a;
  });

  // したくのカード3枚。
  const cards = [0, 1, 2].map((i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'so-card';
    const body = cardBody('so-card');
    b.append(body.art, body.clock, body.label);
    b.addEventListener('click', () => {
      const card = play.cards[i];
      if (play.finished || play.isPlaced(card)) return;
      app.sound.se('tap');
      const r = play.pickAt(i);
      if (r === OrderResult.correct && play.roundDone) app.sound.se('correct');
    });
    return { b, ...body, key: null };
  });

  const countEl = kidText('', { className: 'so-count' });

  const say = new SayOnChange(app.sound, () => play.message);

  /** 枠の中（並べたカードは小さくして入れる）。 */
  function drawSlots() {
    slots.forEach((sl) => {
      const r = L.slots[sl.i];
      const t = sl.i < play.placed.length ? play.placed[sl.i] : null;
      const key = [W, H, t ? `${t.task.name}${t.minuteOfDay}` : '-'].join('|');
      if (key === sl.key) return;
      sl.key = key;
      place(sl.el, r.left, r.top, r.size, r.size);
      sl.el.replaceChildren();
      if (t == null) {
        const n = kidText(String(sl.i + 1), { tag: 'span', className: 'so-slot-num clock-num' });
        n.style.fontSize = `${r.size * 0.36}px`;
        sl.el.appendChild(n);
        sl.el.setAttribute('aria-label', String(sl.i + 1));
        return;
      }
      const art = img(illust(t.task.illust), '', 'so-small-art');
      art.style.width = `${r.size * 0.6}px`;
      art.style.height = `${r.size * 0.44}px`;
      const label = kidText(t.task.label, { className: 'so-small-label' });
      label.style.fontSize = `${Math.max(10, r.size * 0.12)}px`;
      const time = kidText(ShitakuOrderPlay.label(t), { className: 'so-small-time' });
      time.style.fontSize = `${Math.max(11, r.size * 0.14)}px`;
      sl.el.append(art, label, time);
      sl.el.setAttribute('aria-label', `${t.task.label} ${ShitakuOrderPlay.label(t)}`);
    });
    arrows.forEach((a, i) => {
      const r = L.slots[i];
      const x = r.left + r.size + 6;
      place(a, x, r.top + r.size / 2 - arrowW / 2, arrowW, arrowW);
    });
  }

  /** カード。並べたカードはうすく（終わったら隠す）、まちがえたカードは半分うすく、ヒント2は光らせる。 */
  function drawCards() {
    cards.forEach((c, i) => {
      const r = L.cards[i];
      const t = play.cards[i];
      const placed = play.isPlaced(t);
      const wrong = play.wrongPick === t;
      const glow = play.glowCard === t;
      const hidden = play.finished;
      const key = [W, H, play.index, t.task.name, t.minuteOfDay, placed, wrong, glow, hidden].join('|');
      if (key === c.key) return;
      c.key = key;
      c.b.style.display = hidden ? 'none' : '';
      c.b.tabIndex = hidden || placed ? -1 : 0;
      place(c.b, r.left, r.top, r.w, r.h);
      c.b.style.opacity = placed ? '0.2' : wrong ? '0.5' : '1';
      c.b.classList.toggle('glow', glow);
      c.b.style.borderWidth = `${glow ? Math.max(6, r.w * 0.04) : Math.max(3, r.w * 0.02)}px`;
      c.b.style.borderRadius = `${r.w * 0.09}px`;
      c.b.style.padding = `${r.w * 0.04}px`;
      c.b.style.gap = `${r.w * 0.02}px`;
      c.b.setAttribute('aria-label', `${t.task.label} ${ShitakuOrderPlay.label(t)}`);
      c.b.setAttribute('aria-disabled', placed ? 'true' : 'false');
      const src = illust(t.task.illust);
      if (!c.art.src.endsWith(src)) c.art.src = src;
      c.art.style.width = `${r.w * 0.75}px`;
      c.art.style.height = `${r.w * 0.48}px`;
      const d = r.w * 0.55;
      c.clock.innerHTML = practiceClockSvg(t.hour % 12, t.minute, { size: Math.round(d) });
      setKidText(c.label, t.task.label);
      c.label.style.fontSize = `${Math.max(12, r.w * 0.1)}px`;
    });
  }

  function drawCount() {
    const text = `${play.index + 1} / ${play.rounds.length}`;
    if (countEl.dataset.text !== text) setKidText(countEl, text);
    countEl.style.display = play.finished ? 'none' : '';
  }

  const sc = playScaffold(app, {
    onShelf,
    background: bg,
    hint: { counter, onHint: (level) => play.showHint(level) },
    onLayout(w, h) {
      W = w;
      H = h;
      L = orderLayout(w, h, hintCorner(sc));
      fit.layout(w, h, 0.06, L.msgLimit);
      countEl.style.fontSize = `${Math.max(14, Math.min(18, w * 0.04))}px`;
      place(countEl, 16, h - 44);
      slots.forEach((s) => { s.key = null; });
      cards.forEach((c) => { c.key = null; });
    },
    onTick(dt) {
      play.update(dt);
      say.update();
      message.set(play.message);
      if (W > 0 && L) {
        fit.update();
        drawSlots();
        drawCards();
        drawCount();
      }
    },
  });

  const s = sc.stage.el;
  s.classList.add('shitaku-order');
  s.append(...slots.map((x) => x.el), ...arrows, ...cards.map((c) => c.b), countEl);
  message = new Message(s);
  message.setColor('#4A3B2A');
  fit = new MessageFit(message);

  return {
    el: sc.el,
    play,
    activity: ShitakuOrderPlay.activity,
    get finished() { return play.finished; },
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=shitaku_order_screen */
export function devScreen(app) {
  return shitakuOrderScreen(app, { onShelf: () => {} });
}
