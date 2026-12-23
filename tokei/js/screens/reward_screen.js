// C0 ごほうび（lib/home/reward_screen.dart を移したもの）。
// H1 で渡したあと、前回のミッションが「できた」か、自分で終えた変化があるときに出す（子どもの画面）。
//
// ミッション：「とけいがかり できたね！」と ほめる一言、スタンプを並べる（できた回数ぶん、最大10）。
// 自分で終えた：とけいひろばの絵（いまの時刻）を見せ、お店が増えた回は新しいお店に きらきら。
// 「つぎへ」で印を消して onDone（C1 へ）。

import { appNow } from '../clock/app_now.js';
import { missionPraiseFor } from '../parent/missions.js';
import { PlazaView } from '../illust/plaza_view.js';
import { kidText } from '../ui/kid_text.js';
import { stampSvg } from '../ui/stamp.js';
import { ensureSettingsCss, h } from '../parent/parent_ui.js';

export const rewardMaxStamps = 10;
export const missionDoneLine = 'とけいがかり できたね！';
export const selfEndLine = 'じぶんで おしまいに できたね';
export const newShopLine = 'とけいひろばに あたらしい おみせが できたよ';

/** C0 を出すか（ProgressStore.showRewardOnStart：ミッションが「できた」か、自分で終えた印がある）。 */
export function rewardShouldShow(store) {
  return store.missionRewardPending || store.selfEndRewardPending;
}

/** C0 に出すもの（画面に頼らない）。text は開いたときに流す声の文。 */
export function rewardContent(store) {
  const mission = store.missionRewardPending;
  const selfEnd = store.selfEndRewardPending;
  const newShop = selfEnd && store.lastSelfEndAddedShop;
  const stamps = Math.min(Math.max(store.missionDoneCount, 0), rewardMaxStamps);
  // #57：何のごほうびかを言う（ミッションの中身）。
  const praise = mission ? missionPraiseFor(store.rewardMission) : null;
  const selfLine = selfEnd ? (newShop ? newShopLine : selfEndLine) : null;
  const text = [
    ...(mission ? [missionDoneLine] : []),
    ...(praise != null ? [praise] : []),
    ...(selfLine ? [selfLine] : []),
  ].join('\n\n');
  return {
    mission, selfEnd, newShop, stamps, praise, selfLine, text,
    shops: store.shopCount,
    sparkle: newShop ? store.shopCount - 1 : null,
  };
}

/** 「つぎへ」：印を消す。 */
export function clearReward(store) {
  store.clearMissionReward();
  store.clearSelfEndReward();
}

/**
 * @param {object} o onDone（「つぎへ」のあと。C1 へ）・now（ひろばの時刻。テスト用）
 */
export function rewardScreen(app, { onDone, now = appNow } = {}) {
  ensureSettingsCss();
  const store = app.store;
  const r = rewardContent(store);
  const el = h('div', 'reward-screen');
  const inner = h('div', 'reward-inner');
  el.appendChild(inner);
  let plaza = null;
  let ro = null;
  let tick = 0;

  if (r.mission) {
    inner.appendChild(kidText(missionDoneLine, { className: 'reward-big' }));
    if (r.praise != null) {
      const p = kidText(r.praise, { className: 'reward-praise' });
      p.dataset.key = 'reward-mission-praise';
      inner.appendChild(p);
    }
    const stamps = h('div', 'reward-stamps');
    stamps.dataset.key = 'reward-stamps';
    let html = '';
    for (let i = 0; i < r.stamps; i++) html += stampSvg(48, i !== r.stamps - 1);
    stamps.innerHTML = html;
    inner.appendChild(stamps);
  }
  if (r.selfEnd) {
    inner.appendChild(kidText(r.selfLine, { className: 'reward-self' }));
    inner.classList.add('has-plaza');
    const box = h('div', 'reward-plaza');
    box.dataset.key = 'reward-shops';
    plaza = new PlazaView(box, { shops: r.shops, sparkle: r.sparkle, now });
    inner.appendChild(box);
    ro = new ResizeObserver(() => {
      const b = box.getBoundingClientRect();
      if (b.width > 0 && b.height > 0) plaza.layout(b.width, b.height);
    });
    ro.observe(box);
  }
  const next = h('button', 'reward-next');
  next.type = 'button';
  next.dataset.key = 'reward-next';
  next.appendChild(kidText('つぎへ', { tag: 'span' }));
  next.addEventListener('click', () => {
    clearReward(store);
    onDone?.();
  });
  inner.appendChild(next);

  return {
    el,
    content: r,
    onShow() {
      app.sound.se('stamp');
      if (r.text) app.sound.say(r.text);
      if (plaza) tick = setInterval(() => plaza.tick(), 1000);
    },
    onHide() {
      clearInterval(tick);
      ro?.disconnect();
    },
    // 子どもの画面：ブラウザの「戻る」では抜けない（画面の「つぎへ」でだけ進む）。
    onBack() {},
  };
}

/** 開発用：?screen=reward_screen（印がなければ、見本の印を付けてから開く。メモリだけ）。 */
export function devScreen(app) {
  const s = app.store;
  if (!rewardShouldShow(s)) {
    s.onChanged = () => {}; // 確かめのための印は保存しない。
    s.setPendingMission('ながい はりが 6に きたら、おしえてね');
    s.resolveMission({ done: true });
    s.recordSelfEnd();
  }
  return rewardScreen(app, { onDone: () => {} });
}
