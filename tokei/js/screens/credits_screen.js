// クレジット（lib/credits_screen.dart を移したもの）。音声・音楽・効果音の出典。
// 保護者ゲートの奥の P7 このアプリについて から開く。規約は docs/license-memo.md。

import { parentPage, h } from '../parent/parent_ui.js';

/** 見出しと出典。VOICEVOX と 魔王魂 の表記は規約どおり変えない。 */
export const credits = Object.freeze([
  ['こえ', 'VOICEVOX:ずんだもん'],
  ['おんがく', '音楽：魔王魂'],
  ['こうかおん', '効果音：効果音ラボ'],
]);

export function creditsScreen(app, { onClose } = {}) {
  const { el, body } = parentPage('credits', 'クレジット', { onClose: () => onClose?.(), color: '#FFF1C9' });
  const list = h('div', 'credits-list');
  for (const [title, name] of credits) {
    const sec = h('section', 'credits-item');
    sec.append(h('h2', 'credits-head', title), h('p', 'credits-name', name));
    list.appendChild(sec);
  }
  body.appendChild(list);
  return {
    el,
    onShow() { window.scrollTo(0, 0); },
    onHide() {},
    onBack() { onClose?.(); },
  };
}

/** 開発用：?screen=credits_screen */
export function devScreen(app) {
  return creditsScreen(app, { onClose: () => {} });
}
