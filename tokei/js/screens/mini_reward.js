// ミニゲームの5問のあとの ごほうび画面（lib/home/mini_reward.dart を移したもの。子どもの画面）。
// 企画：5問終わると必ず区切る。スタンプと2匹がよろこぶ絵、読めた時刻をならべる（点数・順位は出さない）。
// 「もう いちど」で同じミニゲームの次の5問、「おしまい」で C2 へ。
// 新しく開いた できる ずかん のカードがあれば、時刻の下に見せる（カードの絵は W5 で移す。
// それまでは renderZukan で要素を渡されたときだけ並べる）。

import { kidText } from '../ui/kid_text.js';
import { stampSvg } from '../ui/stamp.js';
import { illust } from '../ui/stage.js';
import { ensureSettingsCss, h } from '../parent/parent_ui.js';

export const miniPraise = '5もん できたね！';
/** lib/zukan/zukan.dart の zukanNewSentence。 */
export const zukanNewSentence = 'あたらしい ずかんが ひらいたよ';

/** 開いたときに流す声の文。 */
export function miniRewardText(newZukanCount = 0) {
  return [miniPraise, ...(newZukanCount > 0 ? [zukanNewSentence] : [])].join('\n\n');
}

/**
 * @param {object} o
 *   labels：読めた時刻（「3じはん」など）。
 *   onAgain・onDone：「もう いちど」「おしまい」。
 *   newZukan：新しく開いた できる ずかん のカード。
 *   renderZukan：(cards) => 要素。カードの並び（W5 で渡す）。なければ一言だけ出す。
 */
export function miniReward(app, { labels = [], onAgain, onDone, newZukan = [], renderZukan = null } = {}) {
  ensureSettingsCss();
  const el = h('div', 'reward-screen mini-reward');
  el.dataset.key = 'mini-reward';
  const inner = h('div', 'reward-inner');
  el.appendChild(inner);
  inner.appendChild(kidText(miniPraise, { className: 'reward-big' }));
  const stamp = h('div', 'mini-stamp');
  stamp.innerHTML = stampSvg(96);
  inner.appendChild(stamp);
  const pals = h('div', 'mini-pals');
  for (const p of ['kinako', 'komugi']) {
    const i = document.createElement('img');
    i.src = illust(`${p}_happy`);
    i.alt = '';
    i.draggable = false;
    i.className = 'mini-pal';
    pals.appendChild(i);
  }
  inner.appendChild(pals);
  const chips = h('div', 'mini-chips');
  for (const l of labels) chips.appendChild(kidText(l, { tag: 'span', className: 'mini-chip' }));
  inner.appendChild(chips);
  if (newZukan.length > 0) {
    const z = renderZukan ? renderZukan(newZukan) : kidText(zukanNewSentence, { className: 'mini-zukan' });
    z.classList.add('mini-zukan-row');
    inner.appendChild(z);
    inner.classList.add('has-zukan');
  }
  const row = h('div', 'mini-buttons');
  const again = h('button', 'mini-btn again');
  again.type = 'button';
  again.dataset.key = 'mini-again';
  again.appendChild(kidText('もう いちど', { tag: 'span' }));
  again.addEventListener('click', () => onAgain?.());
  const done = h('button', 'mini-btn done');
  done.type = 'button';
  done.dataset.key = 'mini-done';
  done.appendChild(kidText('おしまい', { tag: 'span' }));
  done.addEventListener('click', () => onDone?.());
  row.append(again, done);
  inner.appendChild(row);

  return {
    el,
    onShow() {
      app.sound.se('stamp');
      app.sound.say(miniRewardText(newZukan.length));
    },
    onHide() {},
    onBack() {},
  };
}

/** 開発用：?screen=mini_reward */
export function devScreen(app) {
  return miniReward(app, { labels: ['3じ', '3じはん', '7じ', '10じはん', '12じ'], onAgain: () => {}, onDone: () => {} });
}
