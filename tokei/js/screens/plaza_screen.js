// C8 とけいひろば（lib/home/plaza_screen.dart を移したもの。C2 から。子どもの画面）。
// ミニゲームの札を7つならべる。札をタップすると onPlay(id)（そのミニゲームへ）。
// 景色と2匹の様子は、画面を開いた時点の時刻で朝・昼・夕・夜（PlazaView が開いたときに1回だけ決める。
// 夜は20時から うとうと の版）。遊んでいる途中では切り替えない。建ったお店（G3、最大6）も重ねる。
// Web 版は全部無料なので、有料の札（眠っている札・「いまは ねてるよ」）はなく、7つとも起きている。

import { PlazaView } from '../illust/plaza_view.js';
import { practiceClockSvg } from '../illust/practice_clock.js';
import { appNow } from '../clock/app_now.js';
import { createStage, illust } from '../ui/stage.js';
import { Loop } from '../ui/loop.js';
import { homeButton } from '../ui/buttons.js';
import { kidText } from '../ui/kid_text.js';
import { withChildFrame } from './child_frame.js';

const cssHref = 'css/plaza.css';

/**
 * C8 に並ぶミニゲーム（Flutter と同じ順）。id は記録や画面の鍵。
 * hour・minute は札の絵の れんしゅうの とけい、art はあれば場面の絵。
 */
export const plazaGames = Object.freeze([
  { id: 'which_time', title: 'どの じこく？', hour: 3, minute: 0, art: 'scene_snack' },
  { id: 'now_time', title: 'いまの じかん あわせ', hour: 10, minute: 10, art: null },
  { id: 'clock_repair', title: 'とけいなおし やさん', hour: 3, minute: 30, art: null },
  { id: 'voice_clock', title: 'こえで とけい', hour: 12, minute: 0, art: null },
  { id: 'picture_clock', title: 'えで とけい', hour: 7, minute: 0, art: null },
  { id: 'digital_copy', title: 'デジタル まね', hour: 2, minute: 30, art: null },
  { id: 'plaza_walk', title: 'はりの おさんぽ', hour: 7, minute: 30, art: 'scene_breakfast' },
].map((g) => Object.freeze(g)));

/** ひろばのお店（建つ順、docs/chara-setting.md 3節）。6軒めは えき（電車が走る）。 */
export const plazaShops = Object.freeze(['パンや', 'おもちゃや', 'ケーキや', 'はなや', 'ほんや', 'えき']);

/** Flutter の札の大きさと すきま（px）。 */
export const plazaTileMax = 170;
export const plazaTileMin = 120;
export const plazaTileGap = 16;
/** 札の並びの上下の余白（上は家のボタンと すみの時計のぶん）。 */
export const plazaPadTop = 72;
export const plazaPadBottom = 32;
export const plazaPadSide = 16;

/**
 * 札の大きさ。Flutter は 170 のまま（入らなければ縦にスクロール）だが、横長のスマホでは
 * 2段めが隠れるので、7つが画面に収まるところまで小さくする（下限 120。それでも入らなければスクロール）。
 * w・h は安全領域の内側の大きさ。
 */
export function plazaTileSize(w, h, count = plazaGames.length) {
  for (let s = plazaTileMax; s >= plazaTileMin; s -= 2) {
    const cols = Math.max(1, Math.floor((w - plazaPadSide * 2 + plazaTileGap) / (s + plazaTileGap)));
    const rows = Math.ceil(count / cols);
    if (rows * s + (rows - 1) * plazaTileGap + plazaPadTop + plazaPadBottom <= h) return s;
  }
  return plazaTileMin;
}

function ensureCss() {
  if (document.querySelector(`link[href="${cssHref}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cssHref;
  document.head.appendChild(link);
}

function tile(g, onOpen) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'plaza-tile';
  b.dataset.key = `plaza-${g.id}`;
  // #46：読み上げでは ミニゲームの名前の ボタン。
  b.setAttribute('aria-label', g.title);
  const row = document.createElement('div');
  row.className = 'plaza-tile-art';
  if (g.art) {
    const i = document.createElement('img');
    i.src = illust(g.art);
    i.alt = '';
    i.draggable = false;
    i.className = 'plaza-tile-scene';
    row.appendChild(i);
  }
  row.insertAdjacentHTML('beforeend', practiceClockSvg(g.hour, g.minute, { size: 56, className: 'plaza-tile-clock' }));
  b.appendChild(row);
  b.appendChild(kidText(g.title, { className: 'plaza-tile-title' }));
  b.addEventListener('click', () => onOpen(g.id));
  return b;
}

/**
 * C8 とけいひろば。
 * @param {object} app
 * @param {{onBack: () => void, onPlay: (id: string) => void, now?: () => Date}} o
 *   onBack：左上の家のボタン（C2 へ）。onPlay：札をタップしたとき（ミニゲームの id）。
 */
export function plazaScreen(app, { onBack, onPlay, now = appNow } = {}) {
  ensureCss();
  const el = document.createElement('div');
  el.className = 'plaza-screen';
  const shops = app.store.shopCount;
  el.dataset.shops = String(shops);

  let plaza;
  const stage = createStage((w, h) => {
    plaza.layout(w, h);
    fitTiles(w, h);
  });
  stage.el.classList.add('plaza-stage');
  el.appendChild(stage.el);
  plaza = new PlazaView(stage.el, { shops, now });
  el.dataset.art = plaza.art;

  const scroll = document.createElement('div');
  scroll.className = 'plaza-scroll';
  const wrap = document.createElement('div');
  wrap.className = 'plaza-tiles';
  for (const g of plazaGames) wrap.appendChild(tile(g, (id) => onPlay?.(id)));
  scroll.appendChild(wrap);
  el.appendChild(scroll);

  const back = homeButton(() => onBack?.());
  back.classList.add('corner-home');
  back.dataset.key = 'plaza-back';
  el.appendChild(back);

  function fitTiles(w, h) {
    el.style.setProperty('--tile', `${plazaTileSize(w, h)}px`);
  }

  let secs = 0;
  const loop = new Loop((dt) => {
    secs += dt;
    if (secs > 0.05) { secs = 0; plaza.tick(); }
  });

  return {
    el,
    onShow() {
      loop.start();
      stage.relayout();
      app.sound.bgm('hiroba');
    },
    onHide() { loop.stop(); stage.dispose(); },
    onBack() { onBack?.(); },
  };
}

/** 開発用：?screen=plaza_screen（すみの時計も重ねる。&art=night などで景色を選ぶ）。 */
export function devScreen(app) {
  const art = new URLSearchParams(location.search).get('art');
  const hour = { morning: 7, day: 12, evening: 17, night: 19, late: 21 }[art];
  const now = hour == null ? appNow : () => { const d = appNow(); d.setHours(hour); return d; };
  return withChildFrame(app, plazaScreen(app, {
    now, onBack: () => { document.title = 'back'; }, onPlay: (id) => { document.title = `play:${id}`; },
  }));
}
