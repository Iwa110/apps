// H0 はじめに（lib/parent/intro_screen.dart を移したもの。R#5 案A。初回だけ、保護者向けの3枚）。
//
// ①時間を決めて渡す ②子どもが自分でおしまい ③おうちの時計でミッション。
// 右上の「とばす」と、さいごの「はじめる」で onDone（H1 へ）。どちらでも2回目からは出ない。
// 登録・許可は求めない。声なし（保護者の画面）。横にすべらせても めくれる。

import { EndClock } from '../clock/end_clock.js';
import { introPages, markIntroSeen, needsIntro, introSeenKey } from '../parent/intro.js';
import { h1Cream, h1Purple } from '../parent/handoff_setup.js';
import { ensureParentCss, make, illustImg, parentIcons } from '../parent/parent_parts.js';

export { needsIntro, introSeenKey };

/** 1枚目の時計の時刻（3時から15分）。 */
const sampleNow = new Date(2026, 0, 1, 15, 0);
const sampleEnd = new Date(2026, 0, 1, 15, 15);

/** H0。onDone は「とばす」か「はじめる」のとき（記録はここで済ませる）。 */
export function introScreen(app, { onDone }) {
  ensureParentCss();
  const store = app.store;
  let index = 0;
  let finished = false;

  const el = make('div', { class: 'pa-intro', dataset: { screen: 'intro' } });
  el.style.background = h1Cream;
  const inner = make('div', { class: 'pa-intro-inner' });
  el.appendChild(inner);

  const done = () => {
    if (finished) return;
    finished = true;
    markIntroSeen(store);
    onDone();
  };

  const skip = make('button', { type: 'button', class: 'pa-text-btn pa-intro-skip', dataset: { key: 'intro-skip' }, text: 'とばす', onclick: done });
  inner.appendChild(make('div', { class: 'pa-intro-top' }, skip));

  // 絵（大きさは --art で決める）。
  const clock = new EndClock({ now: sampleNow, endAt: sampleEnd, size: 160 });
  clock.el.classList.add('pa-intro-clock');
  const arts = [
    make('div', { class: 'pa-intro-art' }, clock.el),
    make('div', { class: 'pa-intro-art' }, illustImg('kinako_sleepy', 'pa-art-half'), illustImg('komugi_sleepy', 'pa-art-half')),
    make('div', { class: 'pa-intro-art' }, illustImg('kinako_happy', 'pa-art-45'),
      make('span', { class: 'pa-art-icon', html: parentIcons.clockFilled(24) })),
  ];

  const pager = make('div', { class: 'pa-intro-pager' });
  introPages.forEach((p, i) => {
    pager.appendChild(make('section', { class: 'pa-intro-page', 'aria-label': p.title },
      make('div', { class: 'pa-intro-page-inner' },
        arts[i],
        make('h2', { class: 'pa-intro-title', text: p.title }),
        make('p', { class: 'pa-intro-body', text: p.body }))));
  });
  inner.appendChild(pager);

  const dots = make('div', { class: 'pa-intro-dots', 'aria-hidden': 'true' });
  const dotEls = introPages.map(() => dots.appendChild(make('span', { class: 'pa-dot' })));
  inner.appendChild(dots);

  const next = make('button', { type: 'button', class: 'pa-primary pa-intro-next', dataset: { key: 'intro-next' } });
  next.style.background = h1Purple;
  inner.appendChild(make('div', { class: 'pa-intro-bottom' }, next));

  const paint = () => {
    dotEls.forEach((d, i) => d.classList.toggle('on', i === index));
    next.textContent = index === introPages.length - 1 ? 'はじめる' : 'つぎへ';
  };
  paint();

  next.addEventListener('click', () => {
    if (index >= introPages.length - 1) {
      done();
      return;
    }
    index++;
    paint();
    pager.scrollTo({ left: index * pager.clientWidth, behavior: 'smooth' });
  });

  let scrollTimer = 0;
  pager.addEventListener('scroll', () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      const w = pager.clientWidth;
      if (!w) return;
      const i = Math.round(pager.scrollLeft / w);
      if (i !== index) {
        index = Math.min(Math.max(i, 0), introPages.length - 1);
        paint();
      }
    }, 80);
  });

  // 絵の大きさ：ページの高さの45%（120〜260）。
  const ro = new ResizeObserver(() => {
    const hgt = pager.clientHeight;
    const art = Math.min(Math.max(hgt * 0.45, 120), 260);
    el.style.setProperty('--art', `${art}px`);
    clock.setSize(art);
    pager.scrollLeft = index * pager.clientWidth;
  });

  return {
    el,
    onShow() { ro.observe(pager); },
    onHide() { ro.disconnect(); clearTimeout(scrollTimer); },
    onBack() { /* H0 はアプリの一番下の画面。戻っても何もしない。 */ },
  };
}

/** ?screen=intro_screen で開く確認用。 */
export function devScreen(app) {
  return introScreen(app, { onDone: () => {} });
}
