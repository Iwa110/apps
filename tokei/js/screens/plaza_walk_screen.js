// ミニゲーム「はりの おさんぽ」（ひろば版）の画面
// （lib/asobi/plaza_walk_game.dart の PlazaWalkGame と PlazaWalkScreen を移したもの）。
// 空と丘の上に、場面の絵（2匹の生活、白いカードの上）と時計をならべる。長い針を前にも後ろにも回せる。
// 正解・5問・ごほうび画面はない。右下の「おしまい」を自分で押すと onDone（C8 へ）。
// 第2章の「はりの おさんぽ」（hand_walk_screen.js）とは別のあそび。空は同じ js/illust/plaza_sky.js。

import { ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { PlazaWalkPlay } from '../play/plaza_walk_play.js';
import { PlazaSky, drawPlazaSky } from '../illust/plaza_sky.js';
import { place, placeClock, img, illust, stand, ink } from '../ui/stage.js';
import { kidText, setKidText } from '../ui/kid_text.js';
import { playScaffold } from './play_scaffold.js';

const NS = 'http://www.w3.org/2000/svg';
const cssHref = 'css/plaza_walk.css';

export const isTall = (w, h) => h > w * 1.1;

/** 右下の「おしまい」の下の端からの高さ（ボタンの高さ64 ＋ 下の余白16。Dart と同じ）。 */
const doneReach = 16 + 64;
/** 場面の名前の字のぶん（絵の下に足す高さ）。 */
const labelRoom = 40;
/** 横長で、右上（すみの時計）をよけて空ける高さ。 */
const wideTop = 64;

/**
 * 場面の絵の中心と一辺（名前の字は、そのすぐ下）。時計と重ならない（Dart の PlazaWalkGame.sceneLayout）。
 * 横長の低い画面では Dart のままだと名前の字が右下の「おしまい」に重なるので、
 * 名前の字までが「おしまい」の上に収まるよう、絵を上へ寄せて小さくする（大きさは Dart の式を上限にする）。
 */
export function sceneLayout(w, h) {
  if (isTall(w, h)) {
    const side = Math.min(w * 0.6, h * 0.28);
    return { cx: w * 0.5, cy: h * 0.1 + side / 2, side };
  }
  const bottom = h - doneReach - 8;
  const side = Math.max(60, Math.min(w * 0.32, h * 0.62, bottom - labelRoom - wideTop));
  const cy = Math.max(wideTop + side / 2, Math.min(h * 0.48, bottom - labelRoom - side / 2));
  return { cx: w * 0.79, cy, side };
}

/** 時計の中心と直径（Dart の PlazaWalkGame.clockLayout。横長は こえで とけい と同じ）。 */
export function clockLayout(w, h) {
  if (!isTall(w, h)) {
    const d = Math.min(w * 0.5, h * 0.66);
    return { cx: w * 0.36, cy: h * 0.6, d };
  }
  const d = Math.min(w * 0.74, h * 0.4);
  return { cx: w * 0.5, cy: h * 0.67, d };
}

function ensureCss() {
  if (document.querySelector(`link[href="${cssHref}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cssHref;
  document.head.appendChild(link);
}

/**
 * @param {object} o
 *   onShelf：家ボタン。onDone：「おしまい」（省略すると onShelf）。chapter・play：テスト用。
 */
export function plazaWalkScreen(app, { onShelf, onDone = null, chapter = null, play = null } = {}) {
  ensureCss();
  const p = play ?? new PlazaWalkPlay({ progress: app.store, chapter });

  let W = 0;
  let H = 0;
  let L = null;
  const keys = { sky: '', card: '' };

  const view = new ClockView(p.clock, {
    hand: ClockHand.minute,
    limitDelta: (d) => p.limit(d),
    onMoved: () => p.onMoved(),
    minuteSnap: p.minuteStep,
    minuteMarks: p.minuteMarks,
    label: 'ながい はりを まわす とけい',
  });
  view.svg.classList.add('pw-clock');

  const sc = playScaffold(app, {
    onShelf,
    onLayout(w, h) {
      W = w;
      H = h;
      const c = clockLayout(w, h);
      placeClock(view, c.cx, c.cy, c.d);
      L = sceneLayout(w, h);
      sky.setAttribute('viewBox', `0 0 ${w} ${h}`);
      place(sky, 0, 0, w, h);
      const { cx, cy, side } = L;
      place(card, cx - side / 2, cy - side / 2, side, side);
      card.style.borderRadius = `${side * 0.1}px`;
      const inner = side * 0.06;
      for (const a of [art, artPrev]) place(a, inner, inner, side - inner * 2, side - inner * 2);
      const ph = side * 0.36;
      const foot = side - side * 0.03;
      for (const [e, x] of [[kinako, ph * 0.5], [komugi, side - ph * 0.5], [kinakoPrev, ph * 0.5], [komugiPrev, side - ph * 0.5]]) {
        stand(e, x, foot, ph);
      }
      label.dataset.baseSize = `${Math.min(26, Math.max(16, w * 0.05))}px`;
      label.style.fontSize = label.dataset.baseSize;
      place(label, cx - side / 2 - 20, cy + side / 2 + 6, side + 40);
      keys.sky = keys.card = '';
      draw();
    },
    onTick(dt) {
      p.update(dt);
      draw();
    },
  });

  const s = sc.stage.el;
  s.classList.add('plaza-walk');
  const sky = document.createElementNS(NS, 'svg');
  sky.setAttribute('class', 'pw-sky');
  sky.setAttribute('aria-hidden', 'true');
  // 場面の絵（白いカード）。前の場面（重ねて消えていく）を下に、いまの場面を上に置く。
  const card = document.createElement('div');
  card.className = 'pw-card';
  const artPrev = img(illust(p.scene.illust), '', 'pw-art');
  const kinakoPrev = img(illust('kinako_happy'), '', 'pw-pal');
  const komugiPrev = img(illust('komugi_happy'), '', 'pw-pal');
  const art = img(illust(p.scene.illust), '', 'pw-art');
  const kinako = img(illust('kinako_happy'), '', 'pw-pal');
  const komugi = img(illust('komugi_happy'), '', 'pw-pal');
  card.append(artPrev, kinakoPrev, komugiPrev, art, kinako, komugi);
  const label = kidText(p.scene.label, { className: 'pw-label' });
  const done = document.createElement('button');
  done.type = 'button';
  done.className = 'pw-done';
  done.dataset.key = 'plaza-walk-done';
  done.setAttribute('aria-label', 'おしまい');
  done.appendChild(kidText('おしまい', { tag: 'span' }));
  done.addEventListener('click', () => {
    app.sound.se('tap');
    (onDone ?? onShelf)?.();
  });
  s.append(sky, card, label, view.svg);
  sc.el.appendChild(done);

  /** 場面の絵と2匹（opacity は重ねるときの濃さ）。 */
  function showScene(scene, artEl, kEl, mEl, opacity) {
    if (scene == null || opacity <= 0) {
      for (const e of [artEl, kEl, mEl]) e.style.display = 'none';
      return;
    }
    const src = illust(scene.illust);
    if (!artEl.src.endsWith(src)) artEl.src = src;
    artEl.style.display = '';
    artEl.style.opacity = String(opacity);
    const pals = PlazaWalkPlay.palsOf(scene);
    [[kEl, pals[0]], [mEl, pals[1]]].forEach(([e, name]) => {
      if (name == null) {
        e.style.display = 'none';
        return;
      }
      const ps = illust(name);
      if (!e.src.endsWith(ps)) e.src = ps;
      e.style.display = '';
      e.style.opacity = String(opacity);
    });
  }

  function draw() {
    if (!W || !H) return;
    view.update();
    // 時刻の空（針を回すとなめらかに変わる）。
    const t = Math.round(p.timeOfDay * 120) / 120;
    const skyKey = `${W}|${H}|${t}`;
    if (skyKey !== keys.sky) {
      keys.sky = skyKey;
      sky.replaceChildren();
      drawPlazaSky(sky, W, H, PlazaSky.at(t));
    }
    const night = PlazaSky.at(p.timeOfDay).night > 0.5;
    const prev = p.previous;
    const cardKey = [p.scene.name, prev?.name ?? '', p.fade.toFixed(3), night].join('|');
    if (cardKey === keys.card) return;
    keys.card = cardKey;
    showScene(prev, artPrev, kinakoPrev, komugiPrev, prev ? 1 - p.fade : 0);
    showScene(p.scene, art, kinako, komugi, p.fade);
    if (label.dataset.text !== p.scene.label) setKidText(label, p.scene.label);
    // 夜の空では名前の字を白くする。
    label.style.color = night ? '#FFFFFF' : ink;
  }

  return {
    el: sc.el,
    play: p,
    clock: p.clock,
    view,
    activity: PlazaWalkPlay.activity,
    onShow() { sc.start(); sc.stage.relayout(); },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=plaza_walk_screen（&chapter=3 で5分きざみ）。 */
export function devScreen(app) {
  const c = new URLSearchParams(location.search).get('chapter');
  return plazaWalkScreen(app, { onShelf: () => {}, onDone: () => {}, chapter: c == null ? null : Number(c) });
}
