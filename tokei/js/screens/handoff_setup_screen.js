// H1 手渡し画面（lib/parent/handoff_setup_screen.dart）と、渡した直後の
// C1a「きょうは ここまで」（lib/ending/promise_screen.dart）を移したもの。
//
// H1（毎回の起動時、保護者が見る）：
// 1. 前回のミッションがあれば「できた／まだ」を1タップ（子どもの自己申告にしない）。
// 2. 「なんじまで」を 10・15・20分 か、5分きざみの任意の分で決める（初期値は前回、30分まで）。
// 3. P8 で うちの じかん を登録してあれば、「このあと」を1タップで選べる（G4。毎回「なし」から）。
// 4. 「子どもに渡す」で、おしまいの時刻を決めて C1a へ。
// 開いたとき1回だけ「おうちのひとを よんでね」と言い、きなこが手をふる（A#56）。
//
// C1a：大きな時計（おしまいの位置に ほしの印）と2匹、声1本で おしまいを約束する。
// 画面を押すと、時計がゆっくり（約1秒）右上へ縮んで すみの小さな時計の場所へ行き、onHandOff。
// 「子どもに渡す」を押した時に音が使えるようになる（js/app.js の pointerdown）ので、約束の声はそのあとに流れる。

import { appNow } from '../clock/app_now.js';
import { EndClock } from '../clock/end_clock.js';
import { cornerClockSize } from '../clock/corner_clock.js';
import {
  h1Cream, h1Yellow, h1Purple, sessionPresets, sessionMinMinutes, sessionMaxMinutes, sessionStepMinutes,
  callParentLine, clampMinutes, initialMinutes, endAtOf, endLabel, shortNote, nextLabel, missionAnsweredText, handOff,
} from '../parent/handoff_setup.js';
import { kidText } from '../ui/kid_text.js';
import { ensureSettingsCss, note } from '../parent/parent_ui.js';
import { ensureParentCss, make, illustImg, parentIcons } from '../parent/parent_parts.js';

export {
  sessionPresets, sessionMinMinutes, sessionMaxMinutes, sessionStepMinutes, clampMinutes, endLabel, handOff,
};

/** 約束の声（試遊1 #12。時刻によらない1本）。 */
export const promiseLine = 'ながい はりが ほしの ところに きたら おしまい だよ';
/** 縮む長さ（ミリ秒）。 */
export const promiseShrinkMs = 1000;
/** 縮んだ先の、右からの位置（C1 のすみの時計と同じ。大人マークの左）。 */
export const promiseClockRight = 72;
/** きなこが手をふる長さ（ミリ秒。ゆっくり3回）。 */
export const waveMs = 2400;

/**
 * H1。onHandOff({ session, reward }) は約束の時計が縮み終えたとき（reward が true なら C0 から）。
 * onParent は受け取るが使わない（Dart の H1 には保護者メニューへの入口がない。P1 へは C1 の大人マーク→P0）。
 * now は確認用（省くと appNow）。
 */
export function handoffSetupScreen(app, { onHandOff, onParent = null, now = null } = {}) {
  void onParent;
  ensureSettingsCss();
  ensureParentCss();
  const store = app.store;
  const nowFn = now ?? appNow;
  let minutes = initialMinutes(store);
  let next = null;
  const mission = store.pendingMission;
  let handed = false;

  const el = make('div', { class: 'pa-h1', dataset: { screen: 'h1' } });
  el.style.background = h1Cream;
  const list = make('div', { class: 'pa-h1-list' });
  el.appendChild(list);

  // --- 上の帯：きなこ・こむぎと、おしまいの時刻の時計 ---
  const top = make('div', { class: 'pa-h1-top', dataset: { key: 'h1-top' } });
  top.style.background = h1Yellow;
  const pal = illustImg('kinako_up', 'pa-h1-pal waving');
  pal.dataset.key = 'pal-waving';
  const clock = new EndClock({ now: nowFn(), endAt: endAtOf(nowFn(), minutes), size: 160 });
  clock.el.dataset.key = 'h1-clock';
  const clockBox = make('div', { class: 'pa-h1-clock' }, clock.el);
  const komugi = illustImg('komugi_normal', 'pa-h1-pal');
  top.append(make('div', { class: 'pa-h1-palbox' }, pal), clockBox, make('div', { class: 'pa-h1-palbox' }, komugi));
  list.appendChild(top);

  list.appendChild(make('h1', { class: 'pa-h1-title', text: 'お子さんに渡す前に' }));

  // --- 前回のミッション ---
  if (mission != null) {
    const actions = make('div', { class: 'pa-row' });
    const card = make('div', { class: 'pa-card pa-mission' },
      make('p', { class: 'pa-card-head', text: '前回のミッション、できましたか？' }),
      make('p', { class: 'pa-mission-text', text: mission }),
      actions);
    const answer = (done) => {
      store.resolveMission({ done });
      actions.replaceWith(make('p', { class: 'pa-ok', dataset: { key: 'mission-answered' }, text: missionAnsweredText(done) }));
    };
    actions.append(
      make('button', { type: 'button', class: 'parent-btn filled', dataset: { key: 'mission-done' }, text: 'できた', onclick: () => answer(true) }),
      make('button', { type: 'button', class: 'parent-btn outlined', dataset: { key: 'mission-not-yet' }, text: 'まだ', onclick: () => answer(false) }));
    list.appendChild(card);
  }

  // --- 何分あそびますか ---
  list.appendChild(make('h2', { class: 'pa-h1-head', text: '何分あそびますか' }));
  list.appendChild(note('時間になると、アプリの中の時計で「おしまい」を知らせ、お子さんが自分で終えます。'));
  const presets = make('div', { class: 'pa-chips', role: 'radiogroup', 'aria-label': '遊ぶ時間' });
  const presetBtns = sessionPresets.map((p) => {
    const b = make('button', {
      type: 'button', class: 'pa-chip pa-chip-big', role: 'radio', dataset: { key: `preset-${p}` },
      onclick: () => setMinutes(p),
    }, make('span', { class: 'pa-chip-check', html: parentIcons.check(18) }), make('span', { text: `${p}分` }));
    presets.appendChild(b);
    return [p, b];
  });
  list.appendChild(presets);

  const minus = make('button', {
    type: 'button', class: 'pa-icon-btn', dataset: { key: 'minutes-minus' }, 'aria-label': `${sessionStepMinutes}分へらす`,
    html: parentIcons.minus(36), onclick: () => setMinutes(minutes - sessionStepMinutes),
  });
  const plus = make('button', {
    type: 'button', class: 'pa-icon-btn', dataset: { key: 'minutes-plus' }, 'aria-label': `${sessionStepMinutes}分ふやす`,
    html: parentIcons.plus(36), onclick: () => setMinutes(minutes + sessionStepMinutes),
  });
  const minutesText = make('span', { class: 'pa-minutes', dataset: { key: 'minutes' }, 'aria-live': 'polite' });
  const endText = make('span', { class: 'pa-end-label', dataset: { key: 'end-label' } });
  list.appendChild(make('div', { class: 'pa-stepper-wrap' },
    make('div', { class: 'pa-stepper' }, minus, minutesText, plus), endText));
  const short = make('p', { class: 'pa-short-note', dataset: { key: 'short-note' } });
  list.appendChild(short);

  // --- このあと（G4） ---
  const homeTimes = store.homeTimes;
  const nextBtns = [];
  if (homeTimes.length) {
    list.appendChild(make('h2', { class: 'pa-h1-head pa-gap', text: 'このあと' }));
    list.appendChild(note('あそびの区切りで「このあとは ○○だよ」と一言そえます。'));
    const chips = make('div', { class: 'pa-chips', role: 'radiogroup', 'aria-label': 'このあと' });
    const choice = (label, value, key) => {
      const b = make('button', {
        type: 'button', class: 'pa-chip', role: 'radio', dataset: { key },
        onclick: () => { next = value; paint(); },
      }, make('span', { class: 'pa-chip-check', html: parentIcons.check(18) }), make('span', { text: label }));
      nextBtns.push([value, b]);
      chips.appendChild(b);
    };
    choice('なし', null, 'next-none');
    for (const t of homeTimes) choice(nextLabel(t), t, `next-${t.scene.name}`);
    list.appendChild(chips);
  }

  const hand = make('button', { type: 'button', class: 'pa-primary pa-hand', dataset: { key: 'hand-over' }, text: '子どもに渡す' });
  hand.style.background = h1Purple;
  list.appendChild(hand);

  function setMinutes(m) {
    minutes = clampMinutes(m);
    paint();
  }

  function paint() {
    const t = nowFn();
    for (const [p, b] of presetBtns) {
      const on = minutes === p;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    }
    minutesText.textContent = `${minutes}分`;
    endText.textContent = endLabel(t, minutes);
    minus.disabled = minutes <= sessionMinMinutes;
    plus.disabled = minutes >= sessionMaxMinutes;
    const s = shortNote(minutes);
    short.textContent = s ?? '';
    short.hidden = s == null;
    for (const [v, b] of nextBtns) {
      const on = v === next;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    }
    clock.set(t, endAtOf(t, minutes));
  }
  paint();

  // 上の帯の大きさ：高さは画面の35%まで（120〜260）。横は 時計＋2匹 が入る大きさに。
  const layoutTop = () => {
    const w = top.clientWidth;
    if (!w) return;
    const hgt = Math.min(Math.max(window.innerHeight * 0.35, 120), 260);
    const c = Math.min(hgt * 0.86, w * 0.48);
    const p = Math.max(24, Math.min(hgt * 0.5, (w - c) / 2 - 8));
    top.style.height = `${hgt}px`;
    clock.setSize(c);
    clockBox.style.paddingBottom = `${(hgt - c) / 2}px`;
    for (const i of [pal, komugi]) { i.style.width = `${p}px`; i.style.height = `${p}px`; }
  };
  const ro = new ResizeObserver(layoutTop);

  let waveTimer = 0;
  let tick = 0;
  let promise = null;

  hand.addEventListener('click', () => {
    if (handed) return;
    handed = true;
    const result = handOff(store, { minutes, next, now: nowFn() });
    clearInterval(tick);
    promise = promiseView(app, { session: result.session, now: nowFn, onDone: () => onHandOff(result) });
    el.replaceChildren(promise.el);
    promise.start();
  });

  return {
    el,
    onShow() {
      ro.observe(top);
      layoutTop();
      app.sound.say(callParentLine);
      waveTimer = setTimeout(() => {
        pal.src = 'assets/illust/kinako_normal.svg';
        pal.classList.remove('waving');
        pal.dataset.key = 'pal-still';
      }, waveMs);
      // 開いたままでも、おしまいの時刻と時計を いまに合わせる。
      tick = setInterval(() => { if (!handed) paint(); }, 10000);
    },
    onHide() {
      ro.disconnect();
      clearTimeout(waveTimer);
      clearInterval(tick);
      promise?.dispose();
    },
    onBack() { /* H1 はアプリの一番下の画面（子どもの画面へは戻れない）。C1a の間も戻らない。 */ },
  };
}

/** safe-area の上の幅（px）。 */
function safeTop() {
  const p = make('div', { style: 'position:fixed;top:0;height:0;padding-top:env(safe-area-inset-top,0px);visibility:hidden' });
  document.body.appendChild(p);
  const v = parseFloat(getComputedStyle(p).paddingTop) || 0;
  p.remove();
  return v;
}

/**
 * C1a「きょうは ここまで」の中身。start() で声を流し、押されたら縮んで onDone。
 * @param {{session: import('../ending/ending_play.js').PlaySession, now: () => Date, onDone: () => void}} o
 */
export function promiseView(app, { session, now, onDone }) {
  const el = make('div', { class: 'pa-promise', dataset: { key: 'promise' }, role: 'button', 'aria-label': 'きょうは ここまで' });
  const title = kidText('きょうは ここまで', { className: 'pa-promise-title' });
  const pill = kidText('ながい はりが ほしまで', { className: 'pa-promise-pill' });
  const pals = make('div', { class: 'pa-promise-pals' }, illustImg('kinako_happy', 'pa-promise-pal'), illustImg('komugi_happy', 'pa-promise-pal'));
  const bottom = make('div', { class: 'pa-promise-bottom' }, pill, pals);
  const t0 = now();
  const clock = new EndClock({ now: t0, endAt: session.endAtFor(t0), size: 200 });
  clock.el.dataset.key = 'promise-clock';
  const clockBox = make('div', { class: 'pa-promise-clock' }, clock.el);
  el.append(title, clockBox, bottom);

  let going = false;
  let timers = [];
  let start = null;

  const layout = () => {
    if (going) return;
    const w = el.clientWidth || window.innerWidth;
    const hh = el.clientHeight || window.innerHeight;
    const top = safeTop();
    const big = Math.min(w * 0.7, hh * 0.42);
    start = { left: w / 2 - big / 2, top: hh * 0.45 - big / 2, size: big };
    clock.setSize(big);
    clockBox.style.left = `${start.left}px`;
    clockBox.style.top = `${start.top}px`;
    title.style.top = `${top + hh * 0.08}px`;
    // 横の低い画面：2匹は左右のすみ、札は時計の下（下にまとめると時計に重なるため）。
    const wide = w > hh * 1.2;
    el.classList.toggle('wide', wide);
    pill.style.top = wide ? `${start.top + big + 12}px` : '';
    const p = wide ? Math.min(hh * 0.36, w * 0.2, 140) : Math.min(w * 0.26, 140);
    for (const i of pals.children) { i.style.width = `${p}px`; i.style.height = `${p}px`; }
  };
  const ro = new ResizeObserver(layout);

  const go = () => {
    if (going) return;
    layout();
    going = true;
    const w = el.clientWidth || window.innerWidth;
    const end = { left: w - promiseClockRight - cornerClockSize, top: safeTop() + 8, size: cornerClockSize };
    const s = end.size / start.size;
    clockBox.style.transition = `transform ${promiseShrinkMs}ms ease-in-out`;
    clockBox.style.transform = `translate(${end.left - start.left}px, ${end.top - start.top}px) scale(${s})`;
    el.classList.add('going');
    // 縮むと数字が読めなくなるので、半分を過ぎたら すみの時計と同じ目もりに。
    timers.push(setTimeout(() => clock.setNumbers(false), promiseShrinkMs / 2));
    timers.push(setTimeout(() => onDone(), promiseShrinkMs + 30));
  };
  el.addEventListener('click', go);
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') go(); });
  el.tabIndex = 0;

  // 時計を いまに合わせる（縮むまで）。
  timers.push(setInterval(() => {
    if (going) return;
    const t = now();
    clock.set(t, session.endAtFor(t));
  }, 5000));

  return {
    el,
    start() {
      ro.observe(el);
      layout();
      app.sound.say(promiseLine);
    },
    dispose() {
      ro.disconnect();
      for (const t of timers) { clearTimeout(t); clearInterval(t); }
      timers = [];
    },
  };
}

/** ?screen=handoff_setup_screen で開く確認用。 */
export function devScreen(app) {
  return handoffSetupScreen(app, { onHandOff: () => {}, onParent: () => {} });
}
