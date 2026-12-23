// 章の外の子どもの画面（C1・C2）の枠（lib/home/child_screen.dart と home_parts.dart の AdultMark）。
// 右上に「大人マーク」（P0 保護者ゲートへ）と、その左に すみの小さな時計（おしまいの時刻を見る。R#3）。

import { createTimeWatch } from '../ending/time_watch.js';

/** supervisor_account に似た2人の絵（保護者の方へ）。 */
const adultIcon = `<svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true" fill="currentColor">
  <circle cx="9" cy="8" r="3.4"/><circle cx="16.5" cy="9" r="2.7"/>
  <path d="M2.5 19c0-3.3 3-5.5 6.5-5.5s6.5 2.2 6.5 5.5z"/><path d="M15.2 13.6c3.2-.3 6.3 1.4 6.3 4.6v.8h-4.6c0-2.2-.6-4-1.7-5.4z"/></svg>`;

/**
 * screen に大人マークと時計を足す。
 * @param {object} app
 * @param {object} screen 画面（{ el, onShow, onHide, onBack }）
 * @param {{onAdult?: () => void, watch?: boolean, onTimeUp?: (app: object) => void}} o
 */
export function withChildFrame(app, screen, { onAdult = null, watch = true, onTimeUp = null } = {}) {
  let tw = null;
  if (onAdult) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'adult-mark';
    b.setAttribute('aria-label', '保護者の方へ');
    b.innerHTML = adultIcon;
    b.addEventListener('click', () => onAdult());
    screen.el.appendChild(b);
  }
  if (watch) {
    // ミニゲームは いまの1問を終えるまで待つ（画面が atBreak を持っていれば使う）。
    const atBreak = typeof screen.atBreak === 'function' ? () => screen.atBreak() : null;
    tw = createTimeWatch(app, { clockRight: onAdult ? 72 : 12, onTimeUp, atBreak });
    if (tw.el) screen.el.appendChild(tw.el);
  }
  const show = screen.onShow?.bind(screen);
  const hide = screen.onHide?.bind(screen);
  screen.onShow = () => { show?.(); tw?.start(); };
  screen.onHide = () => { tw?.stop(); hide?.(); };
  screen.timeWatch = tw;
  return screen;
}
