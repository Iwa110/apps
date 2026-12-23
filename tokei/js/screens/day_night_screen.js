// 第4章あそび②「あさの7じ」と「よるの7じ」の画面（lib/asobi/day_night_screen.dart を移したもの）。
// 同じ「〜じ」の時計のカードを2枚（あさの場面／よるの場面）ならべ、聞かれたほうをタップする。
// 章では #87：問題の前に、短い針が まわるのを見せる（intro: true）。

import { HintCounter } from '../progress/hint_counter.js';
import { DayNightPlay, DayNightResult } from '../play/day_night_play.js';
import { practiceClockSvg } from '../illust/practice_clock.js';
import { kidText, setKidText } from '../ui/kid_text.js';
import { img, illust } from '../ui/stage.js';
import { playScaffold } from './play_scaffold.js';
import { ensureCh4Css, ch4Icons, SayKeyed, fitDown, hintRect, isTall, chapterNextRect } from './ch4_parts.js';

/** 正解をほめてから次の問題に行くまで（秒）。 */
export const dayNightPraiseSeconds = 1.4;

const mix = (a, b, t) => {
  const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const x = p(a);
  const y = p(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
};

/** #87：空の色（よる→あさ→ひる→ゆうがた→よる）。h は24時間の時。 */
export function skyAt(h) {
  const night = '#34407A';
  const dawn = '#F6C9A0';
  const day = '#BFE3F7';
  const evening = '#F2A15E';
  const t = ((h % 24) + 24) % 24;
  if (t < 5) return night;
  if (t < 6) return mix(night, dawn, t - 5);
  if (t < 7) return mix(dawn, day, t - 6);
  if (t < 16) return day;
  if (t < 17) return mix(day, evening, t - 16);
  if (t < 18) return evening;
  if (t < 19) return mix(evening, night, t - 18);
  return night;
}

/** 画面の上の文（正解・まちがい・ヒント・問い）。 */
export function dayNightMessage(play) {
  const q = play.current;
  if (play.answered) return `そう！ ${q.askNight ? 'よる' : 'あさ'}の ${q.hour}じ！`;
  if (play.wrongPick != null) return `そっちは ${play.wrongPick ? 'よる' : 'あさ'}の ${q.hour}じ だね`;
  if (play.hint > 0) return play.hintSentence;
  return play.prompt;
}

/**
 * @param {object} app
 * @param {{onShelf?: () => void, onFinished?: () => void, intro?: boolean, random?: object, play?: DayNightPlay}} o
 *   intro：章では true（短い針を まわして見せてから聞く）。onFinished：ぜんぶ答えたとき（章では何もしない）。
 */
export function dayNightScreen(app, { onShelf, onFinished = null, intro = true, random = null, play: given = null } = {}) {
  ensureCh4Css();
  const play = given ?? new DayNightPlay({ intro, random, progress: app.store });
  const counter = new HintCounter({ game: DayNightPlay.activity, store: app.store });
  const say = new SayKeyed(app.sound);
  let praiseLeft = -1;
  /** 終わったあとに残す ほめる文（Flutter 版は最後の問いの文に戻っていた）。 */
  let lastMessage = '';
  let W = 0;
  let H = 0;
  let drawnKey = null;

  const body = document.createElement('div');
  body.className = 'c4-body';
  const msg = kidText('', { className: 'c4-msg' });
  msg.dataset.key = 'dn-message';
  const fit = document.createElement('div');
  fit.className = 'c4-fit';
  const count = document.createElement('div');
  count.className = 'dn-count';
  body.append(msg, fit, count);
  let inner = null;

  function pick(night) {
    const r = play.pick({ night });
    if (r === DayNightResult.ignored) return;
    app.sound.se(r === DayNightResult.correct ? 'correct' : 'tap');
    if (r === DayNightResult.correct) praiseLeft = dayNightPraiseSeconds;
  }

  function card(night) {
    const q = play.current;
    const scene = night ? q.night : q.morning;
    const right = play.answered && night === q.askNight;
    const wrong = play.wrongPick === night;
    const glow = play.hint >= 2 && !play.answered && night === q.askNight;
    const colored = play.showColors;
    const c = document.createElement('button');
    c.type = 'button';
    c.className = ['dn-card', night ? 'night' : 'morning', colored ? 'colored' : 'plain', right ? 'right' : '',
      glow ? 'glow' : '', wrong ? 'wrong' : ''].filter(Boolean).join(' ');
    if (!colored) c.classList.remove('night');
    c.dataset.key = night ? 'dn-night' : 'dn-morning';
    c.setAttribute('aria-label', `${night ? 'よる' : 'あさ'}の ${scene.label}`);
    // おひさま・おつきさまの印（Flutter 版は段階にかかわらず いつも出している）。
    const mark = document.createElement('span');
    mark.innerHTML = night ? ch4Icons.moon(40, '#F2E6A0') : ch4Icons.sun(40, '#F7B23B');
    c.append(mark, img(illust(scene.illust), '', ''));
    c.insertAdjacentHTML('beforeend', practiceClockSvg(q.hour, 0, { size: 110 }));
    c.appendChild(kidText(scene.label, { tag: 'span' }));
    c.addEventListener('click', () => pick(night));
    return c;
  }

  function lapPanel() {
    const h = play.introHour24;
    const t = h % 24;
    const dark = t < 6 || t >= 18;
    const hour = Math.floor(h) % 12 === 0 ? 12 : Math.floor(h) % 12;
    const minute = Math.floor((h - Math.floor(h)) * 60);
    const p = document.createElement('div');
    p.className = `dn-lap${dark ? ' dark' : ''}`;
    p.dataset.key = 'dn-lap';
    p.style.background = skyAt(h);
    const mark = document.createElement('span');
    mark.innerHTML = dark ? ch4Icons.moon(56, '#F2E6A0') : ch4Icons.sun(56, '#F7B23B');
    p.appendChild(mark);
    p.insertAdjacentHTML('beforeend', practiceClockSvg(hour, minute, { size: 220 }));
    p.appendChild(kidText(`${play.lap}しゅうめ`));
    return p;
  }

  function render() {
    body.className = `c4-body ${isTall(W, H) ? 'tall' : 'wide'}`;
    const introducing = play.introducing;
    if (introducing) {
      inner = lapPanel();
    } else {
      inner = document.createElement('div');
      inner.className = 'dn-cards';
      const cards = [card(false), card(true)];
      inner.append(...(play.current.nightOnLeft ? cards.reverse() : cards));
      // 2枚が横に入る幅なら左右、入らなければ上下（Flutter 版の Wrap と同じ。並べたあとで全体を縮める）。
      inner.style.flexDirection = W >= 2 * 230 + 32 + 32 ? 'row' : 'column';
      inner.style.flexWrap = 'nowrap';
    }
    inner.classList.add('c4-fit-inner');
    fit.replaceChildren(inner);
    count.textContent = `${play.index + 1} / ${play.questions.length}`;
  }

  const sc = playScaffold(app, {
    onShelf,
    background: '#F7EEDD',
    hint: { counter, onHint: (level) => { play.showHint(level); } },
    onLayout(w, h) {
      W = w;
      H = h;
      drawnKey = null;
    },
    onTick(dt) {
      if (W <= 0) return;
      play.update(dt);
      if (praiseLeft >= 0) {
        praiseLeft -= dt;
        if (praiseLeft < 0) {
          play.next();
          if (play.finished) onFinished?.();
        }
      }
      const introducing = play.introducing;
      // 終わったら最後の ほめる文のまま（声も流しなおさない）。
      const text = play.finished ? lastMessage : dayNightMessage(play);
      if (!play.finished) lastMessage = text;
      // #87：針を まわしている間は文を出さない（見せ終わってから聞く）。
      msg.classList.toggle('blank', introducing);
      if (msg.dataset.text !== text) setKidText(msg, text);
      if (!introducing && !play.finished) say.update(text, play.index);
      const key = [W, H, play.index, play.answered, play.wrongPick, play.hint, play.showColors, play.finished,
        introducing, introducing ? play.introHour24.toFixed(2) : ''].join('|');
      if (key !== drawnKey) {
        drawnKey = key;
        render();
      }
      if (inner) {
        fitDown(fit, inner, { stage: sc.stage.el, avoid: [hintRect(sc), play.finished ? chapterNextRect(sc) : null] });
      }
    },
  });
  sc.stage.el.appendChild(body);

  return {
    el: sc.el,
    play,
    activity: DayNightPlay.activity,
    get finished() { return play.finished; },
    onShow() {
      sc.start();
      sc.stage.relayout();
    },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=day_night_screen（&intro=0 で針を見せない）。 */
export function devScreen(app) {
  const intro = new URLSearchParams(location.search).get('intro') !== '0';
  return dayNightScreen(app, { onShelf: () => {}, intro });
}
