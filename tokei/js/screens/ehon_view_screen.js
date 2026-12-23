// たなの「えほん」ボタンの先：C15 で作った「じぶんの 1にち えほん」の見返し（lib/home/ehon_view_screen.dart を移したもの）。
// えほんは store.ehon（いちばん新しい1冊）。たなのボタンは えほんを作ったことがあるときだけ出る（chapter_select_screen.js）。

import { homeButton } from '../ui/buttons.js';
import { kidText } from '../ui/kid_text.js';
import { ensureEndingCss } from '../ending/ending_css.js';
import { ehonPagesRow, fitEhonRow } from './ehon_pages.js';
import { ensureCh4Css, endingCssReady } from './ch4_parts.js';
import { EhonBook, HomeTime, HomeScene } from '../progress/home_time.js';

/**
 * @param {object} app
 * @param {{onBack?: () => void, book?: object}} o onBack：左上の家ボタン（たなへ）。book を省くと app.store.ehon。
 */
export function ehonViewScreen(app, { onBack, book = null } = {}) {
  ensureCh4Css();
  ensureEndingCss();
  const ehon = book ?? app.store.ehon;
  const el = document.createElement('div');
  el.className = 'ehon-view';
  const home = homeButton(() => {
    app.sound.se('tap');
    onBack?.();
  });
  home.classList.add('corner-home');
  home.dataset.key = 'ehon-view-back';
  const title = document.createElement('div');
  title.className = 'c4-title';
  title.appendChild(kidText('じぶんの 1にち えほん'));
  const shelf = document.createElement('div');
  shelf.className = 'c4-book';
  if (ehon) shelf.appendChild(ehonPagesRow(ehon.pages));
  el.append(home, title, shelf);

  let timer = 0;
  let size = '';
  /** 横に入らない幅は上から下へ並べ、高さに入らなければ小さくする（えほんの画面と同じ）。 */
  function fit() {
    const row = shelf.firstChild;
    if (!row || !endingCssReady()) return;
    const key = `${innerWidth}x${innerHeight}`;
    if (key === size) return;
    shelf.classList.toggle('column', innerWidth < innerHeight && innerWidth < 720);
    // 絵が読みこめてから測る（試遊：iPhone で、絵の前に測ってページが題名に重なった）。
    if (fitEhonRow(shelf, row)) size = key;
  }

  return {
    el,
    onShow() {
      fit();
      timer = setInterval(fit, 200);
    },
    onHide() { clearInterval(timer); },
    onBack() { onBack?.(); },
  };
}

/** 開発用：?screen=ehon_view_screen（えほんがなければ見本の1冊）。 */
export function devScreen(app) {
  const book = app.store.ehon ?? new EhonBook(new Date(), [
    new HomeTime(HomeScene.wake, 7, 0), new HomeTime(HomeScene.snack, 15, 0), new HomeTime(HomeScene.bath, 19, 0),
  ]);
  return ehonViewScreen(app, { onBack: () => {}, book });
}
