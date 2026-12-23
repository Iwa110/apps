// C12 できる ずかん の一覧（lib/home/zukan_screen.dart を移したもの。C2 から。子どもの画面）。
// 14枚のカードをならべる。開いたカードは文を見せ、タップすると声で読み上げる。
// まだのカードは「？」（タップしても何もしない）。キラキラのカードは金色にして星をつける。
// 点数・順位・あと何問かは出さない。
// Web 版は全部無料なので、買っていない家の10枚・「あたらしい ページ」の区別はなく、14枚を1つにならべる。
// 14枚とも開くと上に「ぜんぶ あつめた！」（第4・5章のカードは W6 の あそびで開く）。
//
// ほかの画面で使う部品：
// - zukanCardView：カード1枚（C12・ごほうび画面・P2）。
// - renderZukanCards：区切りの画面（C5・ミニゲームのごほうび画面）に出す、新しく開いたカードの列
//   （mini_reward.js の renderZukan に渡す）。
// - todayZukanCards：P2「きょう ひらいた ずかん」の絵（mission_select_screen.js の todayZukan に渡す）。

import { ProgressStore } from '../progress/progress_store.js';
import { homeButton } from '../ui/buttons.js';
import { kidText } from '../ui/kid_text.js';
import { withChildFrame } from './child_frame.js';
import { practiceClockSvg } from '../illust/practice_clock.js';
import {
  zukanCards, ZukanState, zukanStateOf, zukanAllOpen, zukanExampleTime, zukanNewSentence, zukanAllSentence,
  zukanOpenedOn,
} from '../zukan/zukan.js';

const cssHref = 'css/zukan.css';

export function ensureZukanCss() {
  if (typeof document === 'undefined') return;
  if (document.querySelector(`link[href="${cssHref}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cssHref;
  document.head.appendChild(link);
}

/** キラキラの星（左・上の割合と、幅に対する大きさ）。 */
const sparkles = [[0.02, 0.02, 0.12], [0.8, 0.06, 0.09], [0.78, 0.82, 0.13]];

function starSvg(px) {
  let d = '';
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 - Math.PI / 2;
    const r = i % 2 === 0 ? 1 : 0.35;
    d += `${i === 0 ? 'M' : 'L'}${(Math.cos(a) * r).toFixed(3)} ${(Math.sin(a) * r).toFixed(3)} `;
  }
  return `<svg viewBox="-1 -1 2 2" width="${px}" height="${px}" aria-hidden="true"><path d="${d}Z" fill="#FFFFFF"/></svg>`;
}

/**
 * ずかんのカード1枚。
 * @param {object} card zukanCards の1枚
 * @param {string} state ZukanState
 * @param {{onTap?: (card: object) => void, width?: number}} o
 */
export function zukanCardView(card, state, { onTap = null, width = 150 } = {}) {
  ensureZukanCss();
  const locked = state === ZukanState.locked;
  const sparkle = state === ZukanState.sparkle;
  const el = document.createElement(locked || !onTap ? 'div' : 'button');
  if (el.tagName === 'BUTTON') el.type = 'button';
  el.className = `zukan-card${locked ? ' locked' : ''}${sparkle ? ' sparkle' : ''}`;
  el.dataset.key = `zukan-${card.id}`;
  el.style.setProperty('--w', `${width}px`);
  el.setAttribute('aria-label', locked ? '？' : card.title);
  el.appendChild(kidText(String(card.number), { tag: 'span', className: 'zukan-no' }));
  const body = document.createElement('div');
  body.className = 'zukan-body';
  if (locked) {
    body.appendChild(kidText('？', { tag: 'span', className: 'zukan-q' }));
  } else {
    const [hh, mm] = zukanExampleTime(card.id);
    body.insertAdjacentHTML('beforeend', practiceClockSvg(hh, mm, { size: Math.round(width * 0.36), className: 'zukan-clock' }));
    body.appendChild(kidText(card.title, { className: 'zukan-title' }));
  }
  el.appendChild(body);
  if (sparkle) {
    sparkles.forEach(([dx, dy, r]) => {
      const s = document.createElement('span');
      s.className = 'zukan-star';
      s.dataset.key = `sparkle-${card.id}-${dx}`;
      s.style.left = `${width * dx}px`;
      s.style.top = `${width * 1.3 * dy}px`;
      s.innerHTML = starSvg(Math.round(width * r));
      el.appendChild(s);
    });
  }
  if (!locked && onTap) el.addEventListener('click', () => onTap(card));
  return el;
}

/**
 * 区切りの画面に出す、新しく開いたカードの列（lib/home/zukan_screen.dart の NewZukanRow）。
 * 文「あたらしい ずかんが ひらいたよ」と、幅120のカード。カードがなければ空の要素。
 * mini_reward.js の renderZukan にそのまま渡せる。app を渡すと、カードのタップで文を読み上げる。
 * @param {object[]} cards
 * @param {{app?: object, width?: number}} o
 */
export function renderZukanCards(cards, { app = null, width = 120 } = {}) {
  ensureZukanCss();
  const el = document.createElement('div');
  el.className = 'new-zukan';
  if (!cards || cards.length === 0) return el;
  el.dataset.key = 'new-zukan';
  el.appendChild(kidText(zukanNewSentence, { className: 'new-zukan-text' }));
  const row = document.createElement('div');
  row.className = 'new-zukan-cards';
  for (const c of cards) {
    row.appendChild(zukanCardView(c, ZukanState.open, {
      width,
      onTap: app ? (card) => app.sound.say(card.title) : null,
    }));
  }
  el.appendChild(row);
  return el;
}

/** mini_reward の renderZukan に渡す関数（カードのタップで読み上げる）。 */
export const zukanRenderer = (app) => (cards) => renderZukanCards(cards, { app });

/** P2「きょう ひらいた ずかん」のカードの絵（mission_select_screen.js の todayZukan に渡す）。 */
export function todayZukanCards(store, now) {
  return zukanOpenedOn(store, now).map((c) => zukanCardView(c, zukanStateOf(c, store), { width: 110 }));
}

/**
 * C12 できる ずかん。
 * @param {object} app
 * @param {{onBack: () => void}} o 左上の家のボタン（C2 へ）
 */
export function zukanScreen(app, { onBack } = {}) {
  ensureZukanCss();
  const store = app.store;
  const el = document.createElement('div');
  el.className = 'zukan-screen';
  const back = homeButton(() => onBack?.());
  back.classList.add('corner-home');
  back.dataset.key = 'zukan-back';
  el.appendChild(back);

  const page = document.createElement('div');
  page.className = 'zukan-page';
  el.appendChild(page);
  const all = zukanAllOpen(store);
  if (all) {
    const t = kidText(zukanAllSentence, { className: 'zukan-all' });
    t.dataset.key = 'zukan-all';
    page.appendChild(t);
  }
  const grid = document.createElement('div');
  grid.className = 'zukan-grid';
  for (const c of zukanCards) {
    grid.appendChild(zukanCardView(c, zukanStateOf(c, store), { onTap: (card) => app.sound.say(card.title) }));
  }
  page.appendChild(grid);

  return {
    el,
    onShow() {
      if (all) app.sound.say(zukanAllSentence);
    },
    onHide() {},
    onBack() { onBack?.(); },
  };
}

/** 開発用：?screen=zukan_screen（保存しない見本の記録で、数枚開いた状態で出す）。 */
export function devScreen(app) {
  const mem = new ProgressStore();
  const rec = (activity, minute, usedHint, n) => {
    for (let i = 0; i < n; i++) mem.recordAnswer({ activity, hour: 3, minute, correct: true, usedHint });
  };
  rec('now_time', 0, false, 6);
  rec('wake_sleep', 0, true, 5);
  rec('hand_walk', 0, false, 3);
  return withChildFrame(app, zukanScreen(Object.create(app, { store: { value: mem } }), { onBack: () => { document.title = 'back'; } }));
}
