// C6 ミッションをもらう（と C7z のあとの案内）。lib/ending/handoff_screen.dart を移したもの。
//
// 子どもには声で「おうちのひとに わたしてね」と案内し、保護者が下の白い帯のボタンを押す。
// 保護者のボタンの先は P0 保護者ゲート -> P2 ミッションを選ぶ -> H1（onParent で渡す）。
// C7z のあとは P2 で選ばなくてもよい（onParent(reason) の reason で分かる）。

import { appNow } from '../clock/app_now.js';
import { kidText } from '../ui/kid_text.js';
import { img, illust } from '../ui/stage.js';
import { ensureEndingCss } from '../ending/ending_css.js';
import { scaleFor } from '../ending/time_watch.js';
import { dayPartLabelOf, ehonPagesRow } from './ehon_pages.js';

export { dayPartLabelOf };

/** 保護者へ渡す案内の種類。 */
export const HandoffReason = Object.freeze({
  /** C6：C7 で自分で終えたあと。「さいごの もんだい（とけいがかり ミッション）を もらおう」。 */
  mission: 'mission',
  /** C7z のあと：おしまいの時間を過ぎても終えなかったとき。叱らない・ごほうびは減らない。 */
  sleepy: 'sleepy',
});

/** えほんを見せる回の案内。 */
export const ehonHandoffMessage = 'つくった えほんを おうちのひとに みせてね。\nそれから、さいごの もんだいを もらおう';

/** 子どもへの案内。 */
export function handoffMessageOf(reason) {
  return reason === HandoffReason.sleepy
    ? 'きなこと こむぎは ねむく なっちゃった。\nおうちのひとに わたしてね'
    : 'おうちのひとに わたして、\nさいごの もんだいを もらおう';
}

/** 帯の1行の説明。 */
export function handoffBandNoteOf(reason) {
  return reason === HandoffReason.sleepy
    ? 'ミッションは選ばなくても大丈夫です（約1分）'
    : 'おうちの時計で試すミッションを1つ選びます（約1分）';
}

/** きょう えほん（C15）を作ったか（lib/parent/mission_select_screen.dart の ehonMadeToday）。 */
export function ehonMadeToday(store, now) {
  const made = store.ehon?.made;
  return made != null && made.getFullYear() === now.getFullYear() && made.getMonth() === now.getMonth()
    && made.getDate() === now.getDate();
}

/** C6 で保護者に見せる えほん（きょう作ったときだけ、C6 のときだけ）。なければ null。 */
export function ehonToShowOf(reason, store, now) {
  if (reason !== HandoffReason.mission) return null;
  return ehonMadeToday(store, now) ? store.ehon : null;
}

/**
 * @param {object} app
 * @param {{reason?: string, onParent?: (reason: string) => void, now?: () => Date}} o
 */
export function handoffScreen(app, { reason = HandoffReason.mission, onParent = null, now = null } = {}) {
  ensureEndingCss();
  const night = reason === HandoffReason.sleepy;
  const ehon = ehonToShowOf(reason, app.store, (now ?? appNow)());
  const message = ehon ? ehonHandoffMessage : handoffMessageOf(reason);

  const el = document.createElement('div');
  el.className = `handoff-screen${night ? ' night' : ''}`;
  const body = document.createElement('div');
  body.className = 'handoff-body';
  const inner = document.createElement('div');
  inner.className = 'handoff-inner';
  const faces = document.createElement('div');
  faces.className = 'handoff-faces';
  faces.append(
    img(illust(night ? 'kinako_sleepy' : 'kinako_normal'), 'きなこ', 'handoff-face'),
    img(illust(night ? 'komugi_sleepy' : 'komugi_normal'), 'こむぎ', 'handoff-face'),
  );
  inner.appendChild(faces);
  if (ehon) {
    inner.appendChild(ehonPagesRow(ehon.pages));
  }
  inner.appendChild(kidText(message, { className: 'handoff-msg' }));
  body.appendChild(inner);

  // R#6 案B：下の保護者用の白い帯（子どもの画面と保護者の画面の境目）。
  const band = document.createElement('div');
  band.className = 'handoff-band';
  const title = document.createElement('p');
  title.className = 'handoff-band-title';
  title.textContent = 'おうちの方へ';
  const note = document.createElement('p');
  note.className = 'handoff-band-note';
  // 「（約1分）」の中では折り返さない。
  const noteText = handoffBandNoteOf(reason);
  const cut = noteText.indexOf('（');
  note.textContent = cut > 0 ? noteText.slice(0, cut) : noteText;
  if (cut > 0) {
    const tail = document.createElement('span');
    tail.style.whiteSpace = 'nowrap';
    tail.textContent = noteText.slice(cut);
    note.appendChild(tail);
  }
  const parent = document.createElement('button');
  parent.type = 'button';
  parent.className = 'handoff-parent';
  parent.textContent = 'ミッションを選ぶ';
  parent.addEventListener('click', () => onParent?.(reason));
  band.append(title, note, parent);
  el.append(body, band);

  // iPad では キャラ・文・保護者の帯をそのまま大きくする（ScaleUp と同じ割合）。
  const scale = () => el.style.setProperty('--k', String(scaleFor(window.innerWidth, window.innerHeight)));

  return {
    el,
    reason,
    message,
    onShow() {
      scale();
      window.addEventListener('resize', scale);
      app.sound.say(message);
    },
    onHide() { window.removeEventListener('resize', scale); },
    onBack() {},
  };
}

export function devScreen(app) {
  const reason = new URLSearchParams(location.search).get('reason') === 'sleepy' ? HandoffReason.sleepy : HandoffReason.mission;
  return handoffScreen(app, { reason, onParent: () => {} });
}
