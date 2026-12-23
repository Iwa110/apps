// えほんのページを時刻の順に横に並べる（lib/asobi/ehon_screen.dart の EhonPages）。
// C15 の最後・たなの「えほん」の見返し・C6 で保護者に見せるときに使う。見た目は css/ending.css。

import { ClockModel } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { kidText } from '../ui/kid_text.js';
import { img, illust } from '../ui/stage.js';
import { DayPart, ehonTimeLabel } from '../play/ehon_play.js';
import { ensureEndingCss } from '../ending/ending_css.js';

/** 時刻の時間帯（4〜9じ＝あさ、10〜17じ＝ひる、それ以外＝よる）。 */
export function dayPartLabelOf(hour24) {
  return DayPart.of(hour24).label;
}

/** えほんの1ページ（絵・時計・「あさの 7じ」・場面の名前）。 */
export function ehonPage(time) {
  const night = DayPart.of(time.hour) === DayPart.night;
  const p = document.createElement('div');
  p.className = `ehon-page${night ? ' night' : ''}`;
  p.appendChild(img(illust(time.scene.illust), '', 'ehon-page-art'));
  const view = new ClockView(new ClockModel({ hour: time.hour, minute: time.minute }), {
    canDrag: () => false, label: 'とけい',
  });
  view.svg.classList.add('ehon-page-clock');
  p.appendChild(view.svg);
  p.appendChild(kidText(`${dayPartLabelOf(time.hour)}の ${ehonTimeLabel(time.hour, time.minute)}`, { className: 'ehon-page-time' }));
  p.appendChild(kidText(time.scene.label, { className: 'ehon-page-label' }));
  return p;
}

/** ページを矢印でつないで横に並べた箱（入らなければ横にすべらせる）。 */
export function ehonPagesRow(pages) {
  ensureEndingCss();
  const row = document.createElement('div');
  row.className = 'ehon-pages';
  pages.forEach((t, i) => {
    if (i > 0) {
      const a = document.createElement('span');
      a.className = 'ehon-arrow';
      a.textContent = '→';
      a.setAttribute('aria-hidden', 'true');
      row.appendChild(a);
    }
    row.appendChild(ehonPage(t));
  });
  return row;
}

/**
 * えほんの並び row を、箱 box の高さに入るまで小さくする（大きくはしない）。
 * 絵がまだ読みこめていないと高さが正しくないので、そのときは false を返す（あとでもう一度呼ぶ）。
 */
export function fitEhonRow(box, row) {
  if (!box || !row) return false;
  if ([...row.querySelectorAll('img')].some((i) => !i.complete)) return false;
  row.style.zoom = '';
  const natural = row.scrollHeight;
  if (!natural || !box.clientHeight) return false;
  const k = Math.min(1, box.clientHeight / natural);
  if (k < 0.999) row.style.zoom = k.toFixed(3);
  return true;
}
