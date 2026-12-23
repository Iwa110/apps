// C15「じぶんの 1にち えほん」（第4章あそび①）。lib/asobi/ehon_screen.dart を移したもの。
// あさ・ひる・よるの順に、場面の絵を選ぶ -> 短い針で「〜じ」を合わせて「できた」。
// 3ページそろうと、えほん（時刻の順）を見せる。「できた」で onFinished（章では そのまま次へ）。

import { ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { EhonPlay, EhonPhase, DayPart, ehonTimeLabel } from '../play/ehon_play.js';
import { kidText, setKidText } from '../ui/kid_text.js';
import { img, illust } from '../ui/stage.js';
import { playScaffold } from './play_scaffold.js';
import { ehonPagesRow, fitEhonRow } from './ehon_pages.js';
import {
  ensureCh4Css, ch4Icons, doneButton, SayKeyed, fitDown, placeClockInSlot, hintRect, rectIn, isTall, endingCssReady,
} from './ch4_parts.js';
import { ensureEndingCss } from '../ending/ending_css.js';

const bgDay = '#FFF4E2';
const bgNight = '#DCD8F0';

/** 時間帯の印（あさ・ひる＝おひさま、よる＝おつきさま）。 */
function partMark(part) {
  const s = document.createElement('span');
  s.className = 'c4-mark';
  s.innerHTML = part === DayPart.night ? ch4Icons.moon(44, '#34407A') : ch4Icons.sun(44, '#F7B23B');
  return s;
}

/** 場面の絵のカード。onTap がなければ押せない絵だけ。 */
function sceneCard(scene, onTap = null) {
  const c = document.createElement(onTap ? 'button' : 'div');
  if (onTap) {
    c.type = 'button';
    c.addEventListener('click', onTap);
  }
  c.className = 'c4-scene';
  c.dataset.key = `ehon-${scene.name}`;
  c.setAttribute('aria-label', scene.label);
  c.append(img(illust(scene.illust), '', ''), kidText(scene.label, { tag: 'span' }));
  return c;
}

/**
 * @param {object} app
 * @param {{onShelf?: () => void, onFinished?: () => void, play?: EhonPlay, now?: () => Date}} o
 *   onFinished：えほんを見て「できた」を押したとき（章では次の場面へ）。省略すると onShelf。
 */
export function ehonScreen(app, { onShelf, onFinished = null, play: given = null, now = null } = {}) {
  ensureCh4Css();
  ensureEndingCss();
  const play = given ?? new EhonPlay({ progress: app.store, now });
  const counter = new HintCounter({ game: EhonPlay.activity, store: app.store });
  const say = new SayKeyed(app.sound);

  /** ヒントの一言を出しているか（ページが変わると消す）。 */
  let hinted = false;
  let W = 0;
  let H = 0;
  let drawnKey = null;
  let slot = null;
  let timeEl = null;
  let fitPairs = [];
  let book = null;

  const view = new ClockView(play.clock, {
    // ユーザーの希望で5分きざみ：短い針と長い針の両方を動かせる（アプリ版は短い針で「〜じ」だけ）。
    hand: ClockHand.hour,
    bothHands: true,
    minuteSnap: 5,
    minuteMarks: true,
    dayNight: true,
    canDrag: () => play.phase === EhonPhase.setting,
    onMoved: () => play.syncDay(),
    onReleased: () => play.syncDay(),
  });
  view.svg.classList.add('c4-clock');

  const body = document.createElement('div');
  body.className = 'c4-body';

  function step(action) {
    app.sound.se('tap');
    action();
    hinted = false;
  }

  function titleRow(text, mark = true) {
    const row = document.createElement('div');
    row.className = 'c4-title';
    if (mark) row.appendChild(partMark(play.part));
    const t = kidText(text);
    t.dataset.key = 'ehon-title';
    row.appendChild(t);
    return row;
  }

  function dots() {
    const row = document.createElement('div');
    row.className = 'c4-dots';
    for (let i = 0; i < DayPart.values.length; i++) {
      const d = document.createElement('span');
      d.className = `c4-dot${i < play.pages.length ? ' on' : i === play.part.index ? ' now' : ''}`;
      row.appendChild(d);
    }
    return row;
  }

  function hintLine() {
    const e = document.createElement('div');
    e.className = 'c4-hintline';
    if (hinted) {
      const t = kidText(play.hintSentence, { tag: 'span' });
      t.dataset.key = 'ehon-hint-text';
      e.appendChild(t);
    }
    return e;
  }

  function fitBox(inner) {
    const outer = document.createElement('div');
    outer.className = 'c4-fit';
    inner.classList.add('c4-fit-inner');
    outer.appendChild(inner);
    fitPairs.push([outer, inner]);
    return outer;
  }

  /** 段階が変わったら中身を作り直す。 */
  function render() {
    fitPairs = [];
    slot = null;
    book = null;
    timeEl = null;
    const tall = isTall(W, H);
    body.className = `c4-body ${tall ? 'tall' : 'wide'}`;
    sc.el.style.background = play.part === DayPart.night && play.phase !== EhonPhase.done ? bgNight : bgDay;
    const parts = [];
    let title;
    if (play.phase === EhonPhase.choosing) {
      title = `${play.part.label}は なにを する？`;
      const cards = document.createElement('div');
      cards.className = 'c4-cards';
      for (const s of play.part.scenes) cards.appendChild(sceneCard(s, () => step(() => play.choose(s))));
      parts.push(titleRow(title), dots(), hintLine(), fitBox(cards));
    } else if (play.phase === EhonPhase.setting) {
      const scene = play.chosen;
      title = `${scene.label}は なんじ？`;
      const split = document.createElement('div');
      split.className = 'c4-split';
      slot = document.createElement('div');
      slot.className = 'c4-slot';
      const card = fitBox(sceneCard(scene));
      timeEl = kidText('', { className: 'c4-time' });
      timeEl.dataset.key = 'ehon-time';
      const actions = document.createElement('div');
      actions.className = 'c4-actions';
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'c4-back';
      back.dataset.key = 'ehon-back';
      back.setAttribute('aria-label', 'えらびなおす');
      back.innerHTML = ch4Icons.back(40);
      back.addEventListener('click', () => step(() => play.reselect()));
      const ok = doneButton(() => step(() => play.confirm()));
      ok.dataset.key = 'ehon-ok';
      actions.append(back, ok);
      if (tall) {
        split.append(card, slot);
        parts.push(titleRow(title), dots(), hintLine(), split, timeEl, actions);
      } else {
        // 横長：カード・時刻・ボタンを左に、時計を右に大きく（Flutter 版は上下に並べて時計が小さかった）。
        const left = document.createElement('div');
        left.className = 'c4-left';
        left.append(card, timeEl, actions);
        split.append(left, slot);
        parts.push(titleRow(title), dots(), hintLine(), split);
      }
    } else {
      title = 'じぶんの 1にち えほん';
      const t = titleRow(title, false);
      t.querySelector('.kid').dataset.key = 'ehon-book';
      book = document.createElement('div');
      book.className = `c4-book${tall && W < 720 ? ' column' : ''}`;
      book.appendChild(ehonPagesRow(play.pages));
      const actions = document.createElement('div');
      actions.className = 'c4-actions';
      const done = document.createElement('button');
      done.type = 'button';
      done.className = 'c4-filled';
      done.dataset.key = 'ehon-done';
      done.appendChild(kidText('できた', { tag: 'span' }));
      done.addEventListener('click', () => {
        app.sound.se('tap');
        if (onFinished) onFinished(); else onShelf?.();
      });
      actions.appendChild(done);
      parts.push(t, book, actions);
    }
    body.replaceChildren(...parts);
    view.svg.style.display = play.phase === EhonPhase.setting ? '' : 'none';
    // えほんを見ている間はヒントを出さない（Flutter 版も出さない）。
    if (sc.hintEl) sc.hintEl.style.display = play.phase === EhonPhase.done ? 'none' : '';
    say.update(title);
    if (hinted) app.sound.say(play.hintSentence);
  }

  function layoutNow() {
    const hint = hintRect(sc);
    for (const [o, i] of fitPairs) fitDown(o, i, { stage: sc.stage.el, avoid: [hint] });
    if (book && !book.dataset.fitted && endingCssReady()) {
      // 横長で高さが足りないときは、えほん全体を小さくする（横に入らない分は Flutter 版と同じく すべらせる）。
      // 作り直したあとの1回だけ測る（大きさが変わると作り直す）。
      // 絵が読みこめてから測る（読みこむ前は高さが足りず、はみ出すことがある）。
      if (fitEhonRow(book, book.firstChild)) book.dataset.fitted = '1';
    }
    if (slot) {
      const home = sc.el.querySelector('.corner-home');
      placeClockInSlot(view, slot, sc.stage.el, [hint, home ? rectIn(home, sc.stage.el) : null]);
    }
  }

  const sc = playScaffold(app, {
    onShelf,
    background: bgDay,
    hint: {
      counter,
      onHint: () => {
        if (play.phase === EhonPhase.done) return;
        hinted = true;
        drawnKey = null;
      },
    },
    onLayout(w, h) {
      W = w;
      H = h;
      drawnKey = null;
    },
    onTick() {
      if (W <= 0) return;
      const key = [W, H, play.phase, play.part.name, play.chosen?.name ?? '', hinted].join('|');
      if (key !== drawnKey) {
        drawnKey = key;
        render();
      }
      if (timeEl) {
        const t = `${play.part.label}の ${ehonTimeLabel(play.hour24, play.minute)}`;
        if (timeEl.dataset.text !== t) setKidText(timeEl, t);
      }
      layoutNow();
      view.update();
    },
  });
  sc.stage.el.append(body, view.svg);

  return {
    el: sc.el,
    play,
    clock: play.clock,
    activity: EhonPlay.activity,
    get finished() { return play.phase === EhonPhase.done; },
    onShow() {
      sc.start();
      sc.stage.relayout();
    },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=ehon_screen */
export function devScreen(app) {
  return ehonScreen(app, { onShelf: () => {}, onFinished: () => {} });
}
