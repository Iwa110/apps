// C16「きょうは おしまい」（lib/ending/day_end_screen.dart を移したもの。R#1、レビューの #7 も含む）。
//
// P2 のあとに出る、2匹がねむる画面。子どもが押せるのは何もない（H1 へは右上の大人マーク
// -> P0 保護者ゲートを通る。onParent で渡す）。声・ブザー・点滅なし（G5）。
// おしまいにしてから30分（同じ日）のあいだは、開き直しても この画面から始める。

import { kidText } from '../ui/kid_text.js';
import { img, illust } from '../ui/stage.js';
import { ensureEndingCss, endingIcons } from '../ending/ending_css.js';
import { scaleFor } from '../ending/time_watch.js';
import { introSeenKey, needsIntro } from '../parent/intro.js';

/** 「きょうは おしまい」にしてから、開き直しても この画面から始める長さ（R#1、ミリ秒）。 */
export const dayEndHoldMs = 30 * 60 * 1000;

// H0 はじめに を出すか（R#5）は js/parent/intro.js を使う。
export { introSeenKey, needsIntro };

/**
 * now のとき、まだ「きょうは おしまい」（C16）から始めるか。
 * P2 のあとから30分のあいだ、かつ同じ日だけ（日付が変わったら解く）。
 * 時刻が戻っていたら（おしまいより前）も解かない（Dart と同じ：差がマイナスなら30分より短い）。
 */
export function dayEndLocked(store, now) {
  const ended = store.dayEndedAt;
  if (ended == null) return false;
  const sameDay = ended.getFullYear() === now.getFullYear() && ended.getMonth() === now.getMonth()
    && ended.getDate() === now.getDate();
  if (!sameDay) return false;
  return now.getTime() - ended.getTime() < dayEndHoldMs;
}

/**
 * 起動したときの最初の画面：初めては 'intro'（H0）、おしまいのあと30分のうちは 'dayEnd'（C16）、
 * ほかは 'handoffSetup'（H1）。
 */
export function firstScreenKind(store, now) {
  if (needsIntro(store)) return 'intro';
  return dayEndLocked(store, now) ? 'dayEnd' : 'handoffSetup';
}

/**
 * @param {object} app
 * @param {{onParent?: () => void}} o onParent：右上の大人マーク（P0 保護者ゲート -> H1）
 */
export function dayEndScreen(app, { onParent = null } = {}) {
  ensureEndingCss();
  const el = document.createElement('div');
  el.className = 'day-end-screen';

  const adult = document.createElement('button');
  adult.type = 'button';
  adult.className = 'day-end-adult';
  adult.setAttribute('aria-label', '保護者の方へ');
  adult.title = '保護者の方へ';
  adult.innerHTML = endingIcons.adults(36);
  adult.addEventListener('click', () => onParent?.());

  const moon = document.createElement('div');
  moon.className = 'day-end-moon';
  moon.innerHTML = endingIcons.moon(56);

  const center = document.createElement('div');
  center.className = 'day-end-center';
  const inner = document.createElement('div');
  inner.className = 'day-end-inner';
  inner.appendChild(kidText('きょうは おしまい', { className: 'day-end-title' }));
  inner.appendChild(kidText('また こんど あそぼうね', { className: 'day-end-sub' }));
  const pals = document.createElement('div');
  pals.className = 'day-end-pals';
  pals.append(img(illust('kinako_sleepy'), 'きなこ', 'day-end-pal'), img(illust('komugi_sleepy'), 'こむぎ', 'day-end-pal'));
  inner.appendChild(pals);
  const note = document.createElement('p');
  note.className = 'day-end-note';
  note.textContent = '保護者の方へ：もう一度遊ぶときは、右上のマークから';
  inner.appendChild(note);
  center.appendChild(inner);

  el.append(center, moon, adult);
  const scale = () => el.style.setProperty('--k', String(scaleFor(window.innerWidth, window.innerHeight)));

  return {
    el,
    // 声は出さない（G5）。iPad では文字と2匹を ほかの子どもの画面と同じ割合で大きくする。
    onShow() { scale(); window.addEventListener('resize', scale); },
    onHide() { window.removeEventListener('resize', scale); },
    onBack() {},
  };
}

export function devScreen(app) {
  return dayEndScreen(app, { onParent: () => {} });
}
