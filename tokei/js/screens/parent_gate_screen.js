// P0 保護者ゲート（lib/parent/parent_gate.dart の ParentGateScreen を移したもの）。
//
// 子どもが見る画面なので、ブラウザの「戻る」では閉じない（× だけで閉じる）。
// かけ算（6〜9の段）か漢数字（四〜九を3つ順に押す）。どちらにするかは P5 の設定（gateKanjiKey）。
// 3回続けてまちがえると30秒待つ（A#110）。待つ画面は子ども向けの字と、保護者向けの小さな字。
// 声は「おうちのひとに わたしてね」を、開いたとき（speak が true のとき）と、待つ画面を出すたびに1回。

import { ClockModel } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { gateKanjiKey } from '../parent/settings_keys.js';
import { GateMode, ParentGatePlay } from '../parent/parent_gate_play.js';
import { kidText } from '../ui/kid_text.js';
import { ensureSettingsCss } from '../parent/parent_ui.js';
import { ensureParentCss, make, illustImg, parentIcons } from '../parent/parent_parts.js';

export { GateMode, ParentGatePlay };

/** 開いたときと待つ画面の声。 */
export const gateHandoffLine = 'おうちのひとに わたしてね';

/** P5 の設定から問題のしかたを決める。 */
export function gateModeOf(store) {
  return store.flag(gateKanjiKey, false) ? GateMode.kanji : GateMode.multiply;
}

/**
 * P0。onPass は通ったとき（置きかえる画面は呼ぶ側が決める）、onClose は × のとき。
 * speak：開いたときに声で案内するか（手前の画面がもう案内しているときは false。試遊1 #6）。
 * mode・random・now は確認用（省くと設定・乱数・端末の時刻）。
 */
export function parentGateScreen(app, { onPass, onClose, speak = true, mode = null, random = null, now = null } = {}) {
  ensureSettingsCss();
  ensureParentCss();
  const play = new ParentGatePlay({ random, mode: mode ?? gateModeOf(app.store), now });
  const el = make('div', { class: 'pa-gate', dataset: { screen: 'gate' } });
  let tick = 0;
  let wasLocked = false;
  let passed = false;

  const closeBtn = () => make('button', {
    type: 'button', class: 'pa-icon-btn pa-gate-close', dataset: { key: 'gate-back' }, 'aria-label': '閉じる',
    html: parentIcons.close(24), onclick: () => onClose(),
  });

  // --- 問題の画面 ---
  const guide = make('p', { class: 'pa-gate-guide', text: play.guide });
  const question = make('p', { class: 'pa-gate-question', dataset: { key: 'gate-question' } });
  const input = make('p', { class: 'pa-gate-input', 'aria-live': 'polite' });
  const missNote = make('p', { class: 'pa-gate-miss', text: '違う問題になりました' });
  const pad = make('div', { class: 'pa-gate-pad' });
  const key = (label, onTap, k, aria = label) => make('button', {
    type: 'button', class: 'pa-gate-key', dataset: { key: k }, 'aria-label': aria, onclick: onTap,
  }, kidText(label, { tag: 'span' }));
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) pad.appendChild(key(String(n), () => tap(n), `gate-${n}`));
  pad.appendChild(make('span', { class: 'pa-gate-blank' }));
  pad.appendChild(key('0', () => tap(0), 'gate-0'));
  pad.appendChild(key('←', () => { play.back(); paint(); }, 'gate-del', '1文字けす'));
  const askView = make('div', { class: 'pa-gate-view' },
    make('div', { class: 'pa-gate-bar' }, closeBtn()),
    make('div', { class: 'pa-gate-main' }, guide, question, input, missNote, pad));

  // --- 待つ画面 ---
  const waitClock = new ClockView(new ClockModel({ hour: 12, minute: 0 }), { canDrag: () => false, label: 'まつ とけい' });
  waitClock.svg.classList.add('pa-gate-wait-clock');
  const lockView = make('div', { class: 'pa-gate-view pa-gate-locked', dataset: { key: 'gate-locked' } },
    make('div', { class: 'pa-gate-bar' }, closeBtn()),
    make('div', { class: 'pa-gate-main' },
      make('div', { class: 'pa-gate-pals' }, illustImg('kinako_normal', 'pa-gate-pal'), illustImg('komugi_normal', 'pa-gate-pal')),
      kidText(gateHandoffLine, { className: 'pa-gate-handoff' }),
      waitClock.svg,
      make('p', { class: 'parent-note pa-gate-wait', dataset: { key: 'gate-wait' }, text: `しばらく お待ちください（${ParentGatePlay.lockSeconds}秒）` })));

  function tap(d) {
    if (passed) return;
    play.digit(d);
    if (play.passed) {
      passed = true;
      onPass();
      return;
    }
    paint();
  }

  function paint() {
    const locked = play.locked;
    if (locked) {
      // 時計の絵：待つあいだに長い針がゆっくり進む（30秒で半周）。
      const gone = ParentGatePlay.lockSeconds - play.lockLeftSeconds;
      waitClock.model.setTime(12, gone);
      waitClock.update();
      if (!wasLocked) {
        el.replaceChildren(lockView);
        app.sound.say(gateHandoffLine);
        clearInterval(tick);
        tick = setInterval(paint, 500);
      }
      wasLocked = true;
      return;
    }
    if (wasLocked || !el.firstChild) {
      clearInterval(tick);
      el.replaceChildren(askView);
    }
    wasLocked = false;
    question.textContent = play.question;
    input.textContent = play.inputText;
    missNote.hidden = play.misses === 0;
  }

  return {
    el,
    play,
    onShow() {
      const lockedAtOpen = play.locked;
      paint();
      // 待つ画面はもう声を流している。そうでなければ開いたときの案内。
      if (!lockedAtOpen && speak) app.sound.say(gateHandoffLine);
    },
    onHide() { clearInterval(tick); },
    onBack() { /* 子どもの画面なので、ブラウザの「戻る」では閉じない（× だけ）。 */ },
  };
}

/** ?screen=parent_gate_screen で開く確認用（?kanji=1 で漢数字）。 */
export function devScreen(app) {
  const kanji = new URLSearchParams(location.search).get('kanji') === '1';
  return parentGateScreen(app, { onPass: () => {}, onClose: () => {}, mode: kanji ? GateMode.kanji : null });
}
