// C2 章えらび（本棚。lib/home/chapter_select_screen.dart を移したもの）。
// 開いた章の本だけ起きている。1回押すと題を読み、もう1回押すと章を始める。
// 眠っている本を押すと、ゆれて「まえの おはなしが おわったら おきるよ」か「いまは ねてるよ」。
// Web 版は全部無料なので、有料の印・「おうちの方へ」の札はない。
// R#14：ひろば・ずかん・いまは なんじ？は 本と重ならない帯の中へ。縦は下の帯（本が入りきらなければ
// 本だけ縦にスクロール）、横は右の帯。帯のボタンは、渡されたコールバック（onPlaza・onZukan・onNow）の
// ぶんだけ出す（どれも渡さなければ帯を出さない）。えほん は W6（onEhon と、保存した絵本があるときだけ出す）。

import { ClockModel } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { homeButton } from '../ui/buttons.js';
import { kidText } from '../ui/kid_text.js';
import { stampSvg } from '../ui/stamp.js';
import { illust } from '../ui/stage.js';
import { builtChapters } from './chapter_screen.js';
import { withChildFrame } from './child_frame.js';

export const shelfBooks = Object.freeze([
  { chapter: 1, title: 'みじかい はりの おしごと', color: '#F08AA6', hour: 7, minute: 0 },
  { chapter: 2, title: 'ながい はりは ひとまわり', color: '#3F7FD0', hour: 3, minute: 30 },
  { chapter: 3, title: '5ふんずつ すすもう', color: '#6DBE7A', hour: 8, minute: 25 },
  { chapter: 4, title: 'いちにちは 24じかん', color: '#B08AD8', hour: 3, minute: 0 },
  { chapter: 5, title: 'あさの したく', color: '#F2A65A', hour: 3, minute: 0 },
]);

export const resumeLine = 'つづきが あるよ';
export const sleepyWaitLine = 'まえの おはなしが おわったら おきるよ';
export const sleepyNowLine = 'いまは ねてるよ';

/** 本が起きているか（開いた章で、作ってある章）。 */
export function bookAwake(book, store, playable = builtChapters) {
  return book.chapter <= store.unlockedChapter && playable.has(book.chapter);
}

function lerpColor(a, b, t) {
  const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
}

const bandCss = 'css/select_band.css';

function ensureBandCss() {
  if (document.querySelector(`link[href="${bandCss}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = bandCss;
  document.head.appendChild(link);
}

/** Material のアイコンに似せた帯のボタンの絵（park・collections_bookmark・menu_book・access_time）。 */
const bandIcons = {
  plaza: 'M17 12h2L12 2 5.05 12H7l-3.9 6h6.92v4h3.95v-4H21z',
  zukan: 'M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 10l-2.5-1.5L15 12V4h5v8z',
  ehon: 'M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .25.25.5.5.5.1 0 .15-.05.25-.05C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.25 0 .5-.25.5-.5V6c-.6-.45-1.25-.75-2-1zm0 13.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z',
  now: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
};

/** 帯のボタン（lib の PlazaButton・ZukanButton・EhonButton・NowTimeButton）。 */
export const bandButtons = Object.freeze([
  { key: 'plaza', label: 'とけいひろば', color: '#6DBE7A', option: 'onPlaza' },
  { key: 'zukan', label: 'ずかん', color: '#F2A65A', option: 'onZukan' },
  { key: 'ehon-view', label: 'えほん', color: '#B08AD8', option: 'onEhon', icon: 'ehon' },
  { key: 'now-time', label: 'いまは なんじ？', color: '#3F7FD0', option: 'onNow', icon: 'now' },
]);

/** 帯に出すボタン（コールバックがあるもの。えほんは保存した絵本があるときだけ）。 */
export function bandButtonsFor(options, store) {
  return bandButtons.filter((b) => typeof options[b.option] === 'function' && (b.option !== 'onEhon' || store.ehon != null));
}

/**
 * @param {object} app
 * @param {{onBack: () => void, onOpen: (chapter: number) => void, onPlaza?: () => void, onZukan?: () => void,
 *   onNow?: () => void, onEhon?: () => void}} options
 */
export function chapterSelectScreen(app, options) {
  const { onBack, onOpen } = options;
  const store = app.store;
  const el = document.createElement('div');
  el.className = 'select-screen';
  const back = homeButton(() => onBack());
  back.classList.add('corner-home');
  el.appendChild(back);

  let picked = null;
  let voice = 0;
  const band = bandButtonsFor(options, store);
  const shelf = document.createElement('div');
  shelf.className = 'shelf';
  if (band.length === 0) {
    el.appendChild(shelf);
  } else {
    ensureBandCss();
    el.classList.add('has-band');
    const area = document.createElement('div');
    area.className = 'select-books';
    area.appendChild(shelf);
    el.appendChild(area);
    const bar = document.createElement('div');
    bar.className = 'select-band';
    bar.dataset.key = 'select-band';
    for (const b of band) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'band-btn';
      btn.dataset.key = b.key;
      btn.style.background = b.color;
      btn.setAttribute('aria-label', b.label);
      btn.innerHTML = `<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path fill="currentColor" d="${bandIcons[b.icon ?? b.key]}"/></svg>`;
      btn.appendChild(kidText(b.label, { tag: 'span', className: 'band-label' }));
      btn.addEventListener('click', () => {
        clearInterval(voice);
        options[b.option]();
      });
      bar.appendChild(btn);
    }
    el.appendChild(bar);
  }
  const books = new Map();

  for (const b of shelfBooks) {
    const awake = bookAwake(b, store);
    const waiting = b.chapter > store.unlockedChapter;
    const done = b.chapter < store.unlockedChapter;
    const resume = store.resumePoint?.chapter === b.chapter;
    const color = awake ? b.color : lerpColor(b.color, '#B8B4AE', 0.85);

    const item = document.createElement('div');
    item.className = 'shelf-item';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `book${awake ? '' : ' sleeping'}`;
    btn.setAttribute('aria-label', b.title);
    btn.dataset.chapter = String(b.chapter);

    const cover = document.createElement('div');
    cover.className = 'book-cover';
    cover.style.background = color;
    cover.appendChild(kidText(String(b.chapter), { tag: 'span', className: 'book-no' }));
    const row = document.createElement('div');
    row.className = 'book-row';
    const face = (pal) => {
      const i = document.createElement('img');
      i.src = illust(`${pal}_${awake ? 'normal' : 'sleepy'}`);
      i.alt = '';
      i.className = 'book-face';
      return i;
    };
    const clock = new ClockView(new ClockModel({ hour: b.hour, minute: b.minute }), { canDrag: () => false });
    clock.svg.classList.add('book-clock');
    clock.svg.setAttribute('aria-hidden', 'true');
    row.append(face('kinako'), clock.svg, face('komugi'));
    cover.appendChild(row);

    const wrap = document.createElement('div');
    wrap.className = 'book-wrap';
    if (resume && awake) {
      const ribbon = document.createElement('div');
      ribbon.className = 'book-ribbon';
      wrap.appendChild(ribbon);
    }
    wrap.appendChild(cover);
    if (done && awake) wrap.insertAdjacentHTML('beforeend', `<span class="book-stamp">${stampSvg(52)}</span>`);
    if (!awake) {
      wrap.insertAdjacentHTML('beforeend',
        '<span class="book-lock" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24"><path fill="#fff" d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg></span>');
    }
    btn.appendChild(wrap);
    btn.appendChild(kidText(b.title, { className: 'book-label' }));
    btn.addEventListener('click', () => {
      clearInterval(voice);
      if (!awake) {
        btn.classList.remove('sway');
        void btn.offsetWidth;
        btn.classList.add('sway');
        app.sound.say(waiting ? sleepyWaitLine : sleepyNowLine);
        return;
      }
      if (picked === b.chapter) {
        picked = null;
        onOpen(b.chapter);
        return;
      }
      picked = b.chapter;
      for (const [c, e] of books) e.classList.toggle('picked', c === picked);
      app.sound.say(b.title);
    });
    books.set(b.chapter, btn);
    item.appendChild(btn);
    const plank = document.createElement('div');
    plank.className = 'shelf-plank';
    item.appendChild(plank);
    shelf.appendChild(item);
  }

  return {
    el,
    onShow() {
      app.sound.bgm('hiroba');
      if (shelfBooks.some((b) => bookAwake(b, store) && store.resumePoint?.chapter === b.chapter)) {
        let waited = 0;
        voice = setInterval(() => {
          waited += 300;
          if (waited < 600) return;
          if (app.sound.speaking && waited < 8000) return;
          clearInterval(voice);
          if (picked == null) app.sound.say(resumeLine);
        }, 300);
      }
    },
    onHide() { clearInterval(voice); },
    onBack() { onBack(); },
  };
}

/** 開発用：?screen=chapter_select_screen（帯つき。大人マークと すみの時計も重ねて、重なりを見る）。 */
export function devScreen(app) {
  const mark = (what) => () => { document.title = what; };
  return withChildFrame(app, chapterSelectScreen(app, {
    onBack: mark('back'), onOpen: (c) => { document.title = `open:${c}`; },
    onPlaza: mark('plaza'), onZukan: mark('zukan'), onNow: mark('now'), onEhon: mark('ehon'),
  }), { onAdult: mark('adult') });
}
