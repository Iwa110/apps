// P8 うちの じかん（lib/parent/home_times_screen.dart を移したもの。保護者ゲートの奥、P1 から）。
// 家の定番の時刻3つを、場面の絵から選び、5分刻みで登録する。自由入力・写真はなし。記録は端末内だけ。

import { HomeTime, homeScenes } from '../progress/home_time.js';
import { initialHomeTimes, takenScenes, pickScene, shiftTime, timeSteps } from '../parent/home_times_edit.js';
import { parentPage, note, toast, button } from '../parent/parent_ui.js';
import { ensureParentCss, make, illustImg } from '../parent/parent_parts.js';

export { initialHomeTimes, takenScenes, pickScene, shiftTime };

/** P8。onClose は「閉じる」と「戻る」。登録したあとは onSaved（省くと onClose）。 */
export function homeTimesScreen(app, { onClose, onSaved = null } = {}) {
  ensureParentCss();
  const store = app.store;
  let times = initialHomeTimes(store);
  const page = parentPage('pa-p8', 'うちの じかん', { onClose });
  page.el.dataset.screen = 'home-times';
  const body = page.body;

  body.appendChild(make('p', {
    class: 'pa-text15',
    text: 'おうちで毎日だいたい決まっている時刻を3つ選んでください。「うちの じかんわり」で、お子さんがこの時刻に針を合わせて遊びます。',
  }));
  const slots = make('div', { class: 'pa-slots' });
  body.appendChild(slots);
  const save = button('この3つで登録する', () => {
    store.setHomeTimes(times);
    toast('登録しました');
    (onSaved ?? onClose)();
  }, { kind: 'filled', id: 'p8-save' });
  save.classList.add('pa-p8-save');
  body.appendChild(save);
  body.appendChild(note('記録はこの端末の中だけに置きます。あとから保護者メニューでいつでも変えられます。'));

  function render() {
    slots.replaceChildren(...times.map((t, i) => slot(t, i)));
  }

  function slot(t, i) {
    const used = takenScenes(times, i);
    const chips = make('div', { class: 'pa-scenes' });
    for (const s of homeScenes) {
      const selected = s === t.scene;
      const disabled = used.has(s);
      chips.appendChild(make('button', {
        type: 'button', class: `pa-scene${selected ? ' on' : ''}`, dataset: { key: `p8-${i}-${s.name}` },
        disabled, 'aria-pressed': selected ? 'true' : 'false', 'aria-label': s.label,
        onclick: () => { times = pickScene(times, i, s); render(); },
      }, illustImg(s.illust, 'pa-scene-img'), make('span', { class: 'pa-scene-label', text: s.label })));
    }
    const step = ([label, delta]) => make('button', {
      type: 'button', class: 'parent-btn outlined pa-step', dataset: { key: `p8-${i}-${delta}` }, text: label,
      onclick: () => { times = shiftTime(times, i, delta); render(); },
    });
    return make('div', { class: 'pa-card pa-slot' },
      make('h2', { class: 'parent-head', text: `${i + 1}つめ：${t.scene.label}` }),
      chips,
      make('div', { class: 'pa-time-row' },
        make('div', { class: 'pa-step-group' }, step(timeSteps[0]), step(timeSteps[1])),
        make('span', { class: 'pa-time', dataset: { key: `p8-${i}-time` }, text: t.label }),
        make('div', { class: 'pa-step-group' }, step(timeSteps[2]), step(timeSteps[3]))));
  }
  render();

  return {
    el: page.el,
    onShow() {},
    onHide() {},
    onBack() { onClose(); },
  };
}

/** ?screen=home_times_screen で開く確認用。 */
export function devScreen(app) {
  return homeTimesScreen(app, { onClose: () => {} });
}

export { HomeTime };
