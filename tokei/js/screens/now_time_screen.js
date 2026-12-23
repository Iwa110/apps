// C11「いまの じかん あわせ」の画面（lib/asobi/now_time_game.dart の NowTimeScreen・NowTimeGame・HomeClockChooser を移したもの）。
// 背景は とけいだいの部屋で、窓の外は いまの朝・昼・夜。家の時計を見て、針を いまの時刻に合わせる。
// 1問で終わる：正解して短くほめたら onDone（元の画面へ戻る）。
// C1・C2 の「いまは なんじ？」ボタンからも、とけいひろば からも、同じ形で開く（Flutter 版も同じ画面）。
// A#102：おうちの とけいを まだ選んでいなければ、最初に選ぶ（アナログ／デジタル／ない）。

import { ClockModel, ClockHand } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { HintCounter } from '../progress/hint_counter.js';
import { showDigitalKey } from '../parent/settings_keys.js';
import {
  NowTimePlay, NowTimePhase, NowTimeStep, HomeClock, homeClockOf, saveHomeClock,
} from '../play/now_time_play.js';
import { TowerRoom, place, placeClock } from '../ui/stage.js';
import { SeOnChange } from '../ui/loop.js';
import { kidText, setKidText } from '../ui/kid_text.js';
import { playScaffold } from './play_scaffold.js';
import { hintCorner, messageSize } from './five_stairs_screen.js';
import { wideMessageBand } from './which_time_screen.js';

const cssHref = 'css/now_time.css';

/** 「おうちの とけいは どれ？」（声の文）。 */
export const homeClockQuestion = 'おうちの とけいは どれ？';

/** 選ぶボタンの字（声にはしない。Flutter 版も KidText）。 */
export const homeClockLabels = Object.freeze({
  [HomeClock.analog]: 'はりの とけい',
  [HomeClock.digital]: 'すうじの とけい',
  [HomeClock.none]: 'ない',
});

export const isTall = (w, h) => h > w * 1.1;

/**
 * 時計の下のデジタル表示（保護者の設定）の分、直径にかける長さの割合。
 * ClockView は viewBox の下に 90 足して字を書く（半径 R は分の目もりがあると 232、ないと 196）。
 */
export const digitalExtra = (minuteMarks) => 90 / (2 * (minuteMarks ? 232 : 196));

/**
 * 時計の中心と直径。Dart は 中心が高さの58%、直径が短い辺の70%。
 * 横長は Dart のままだと上の文字（まちがいの文は5行）が時計に重なるので、
 * どの じこく？ と同じく上に文字の帯を空けて、時計をその下に収める。
 * extra：時計の下のデジタル表示の分（digitalExtra。出さないなら 0）。
 */
export function clockLayout(w, h, extra = 0) {
  const d = Math.min(w, h) * 0.7;
  if (isTall(w, h)) {
    const dd = Math.min(d, (h - 8 - h * 0.58) / (0.5 + extra));
    return { cx: w / 2, cy: h * 0.58, d: dd };
  }
  const top = wideMessageBand(h);
  const region = h - top - 8;
  const dd = Math.min(d, region * 0.95 / (1 + extra));
  return { cx: w / 2, cy: top + (region - dd * (1 + extra)) / 2 + dd / 2, d: dd };
}

/**
 * 見本の時計（時計のない家だけ）の中心と直径。Dart の NowTimeGame.sampleLayout：縦長は下、横長は右。
 * 縦長は大きな時計（とデジタル表示）の下の空きに収め、Web 版の右下のヒント（と声のボタン）にかからないよう左に寄せる。
 */
export function sampleLayout(w, h, hint = null, extra = 0) {
  const main = clockLayout(w, h, extra);
  if (h > w * 1.2) {
    const mainBottom = main.cy + main.d / 2 + main.d * extra;
    const d = Math.max(56, Math.min(w * 0.3, h - 8 - (mainBottom + 8)));
    let cx = w * 0.5;
    const cy = Math.min(Math.max(h * 0.87, mainBottom + 8 + d / 2), h - 8 - d / 2);
    if (hint && cy + d / 2 > hint.top - 8) cx = Math.min(cx, hint.left - 12 - d / 2);
    return { cx, cy, d };
  }
  const d = Math.min(w * 0.2, h * 0.3, w - (main.cx + main.d / 2) - 24);
  let cy = h * 0.58;
  if (hint && cy + d / 2 > hint.top - 8) cy = hint.top - 8 - d / 2;
  return { cx: w * 0.87, cy, d };
}

function ensureCss() {
  if (document.querySelector(`link[href="${cssHref}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = cssHref;
  document.head.appendChild(link);
}

/** 「はりの とけい」のボタンの絵：3じの小さな時計（Flutter 版の PracticeClockIcon）。 */
function analogArt() {
  const v = new ClockView(new ClockModel({ hour: 3, minute: 0 }), { canDrag: () => false, label: 'はりの とけい' });
  v.svg.classList.add('nt-choice-clock');
  v.svg.setAttribute('aria-hidden', 'true');
  return v.svg;
}

/** 「すうじの とけい」のボタンの絵：暗い札に光る「3:00」。 */
function digitalArt() {
  const e = document.createElement('span');
  e.className = 'nt-choice-digital clock-num';
  e.textContent = '3:00';
  return e;
}

/** 「ない」のボタンの絵：丸の中の「？」（Flutter 版の Icons.help_outline）。 */
function noneArt() {
  const e = document.createElement('span');
  e.className = 'nt-choice-none';
  e.innerHTML = '<svg viewBox="0 0 24 24" width="90" height="90" aria-hidden="true"><path fill="#B0A28A" d="M11 18h2v-2h-2v2zm1-16C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-14c-2.21 0-4 1.79-4 4h2c0-1.1.9-2 2-2s2 .9 2 2c0 2-3 1.75-3 5h2c0-2.25 3-2.5 3-5 0-2.21-1.79-4-4-4z"/></svg>';
  return e;
}

/** A#102：「おうちの とけいは どれ？」。絵の大きなボタン3つ。 */
function homeClockChooser(onChosen) {
  const el = document.createElement('div');
  el.className = 'nt-chooser';
  const inner = document.createElement('div');
  inner.className = 'nt-chooser-inner';
  inner.appendChild(kidText(homeClockQuestion, { className: 'nt-chooser-q' }));
  const row = document.createElement('div');
  row.className = 'nt-choices';
  for (const [h, art] of [[HomeClock.analog, analogArt()], [HomeClock.digital, digitalArt()], [HomeClock.none, noneArt()]]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'nt-choice';
    b.dataset.key = `home-clock-${h}`;
    b.setAttribute('aria-label', homeClockLabels[h]);
    const pic = document.createElement('span');
    pic.className = 'nt-choice-art';
    pic.appendChild(art);
    b.append(pic, kidText(homeClockLabels[h], { tag: 'span', className: 'nt-choice-word' }));
    b.addEventListener('click', () => onChosen(h));
    row.appendChild(b);
  }
  inner.appendChild(row);
  el.appendChild(inner);
  return el;
}

/**
 * C11 の画面。
 * @param {object} o
 *   onShelf：家ボタン。onDone：1問おわって ほめたあと（省略すると onShelf）。
 *   random：ほかのミニゲームと形をそろえるため受け取る（このあそびに偶然はない）。
 *   now・step・homeClock：テスト用（homeClock を渡すと選ぶ画面を出さない）。
 */
export function nowTimeScreen(app, { onShelf, onDone = null, random = null, now = null, step = null, homeClock = null } = {}) {
  ensureCss();
  const store = app.store;
  const counter = new HintCounter({ game: NowTimePlay.activity, store });
  let home = homeClock ?? homeClockOf(store);
  const theStep = step ?? NowTimeStep.forChapter(store.unlockedChapter);

  const clock = new ClockModel();
  const play = new NowTimePlay(clock, { now, step: theStep, progress: store, homeClock: home ?? HomeClock.analog });
  const sample = new ClockModel();

  let W = 0;
  let H = 0;
  let room;
  let notified = false;
  let chooser = null;

  const view = new ClockView(clock, {
    hand: theStep === NowTimeStep.hour ? ClockHand.hour : ClockHand.minute,
    minuteSnap: theStep,
    minuteMarks: theStep === NowTimeStep.fiveMinutes,
    canDrag: () => play.canDrag && chooser == null,
    showDigital: () => store.flag(showDigitalKey, false),
    onReleased: () => play.letGo(),
    onGrabbed: () => play.grab(),
    litNumbers: () => play.litHours,
    glowHand: () => play.flash.hand,
  });
  view.svg.classList.add('nt-clock');
  const sampleView = new ClockView(sample, { canDrag: () => false, minuteMarks: false, label: 'いまの じかん' });
  sampleView.svg.classList.add('nt-sample');

  // 上の文字（案内）と、その下の小さな一言（デジタルの とけいの家だけ）。
  const text = document.createElement('div');
  text.className = 'nt-text';
  text.setAttribute('aria-live', 'polite');
  const msgEl = document.createElement('p');
  msgEl.className = 'nt-msg';
  const noteEl = document.createElement('p');
  noteEl.className = 'nt-note';
  text.append(msgEl, noteEl);
  const shown = { msg: null, note: null, band: 0, base: 16 };

  // 声：案内と一言を まとめて、変わったときに流す（Flutter 版の SayOnChange と同じ文）。
  let lastSaid = '';
  function sayOnChange() {
    if (chooser) return;
    const t = play.note ? `${play.message}\n\n${play.note}` : play.message;
    if (t === lastSaid) return;
    lastSaid = t;
    app.sound.say(t);
  }
  const se = new SeOnChange(app.sound, () => play.phase, (a, b) => (b === NowTimePhase.praising ? 'correct' : null));

  const sc = playScaffold(app, {
    onShelf,
    hint: { counter, onHint: (level) => play.showHint(level) },
    onLayout(w, h) {
      W = w;
      H = h;
      // デジタル表示（保護者の設定）を出すときは、その字の分も場所をとる。
      const extra = store.flag(showDigitalKey, false) ? digitalExtra(theStep === NowTimeStep.fiveMinutes) : 0;
      const c = clockLayout(w, h, extra);
      placeClock(view, c.cx, c.cy, c.d);
      const hint = hintCorner(sc);
      const smp = sampleLayout(w, h, hint, extra);
      placeClock(sampleView, smp.cx, smp.cy, smp.d);
      const tall = isTall(w, h);
      const top = tall ? Math.max(h * 0.05, 60) : Math.max(h * 0.04, 8);
      const side = tall ? w * 0.05 : 76;
      place(text, side, top, w - side * 2);
      shown.band = c.cy - c.d / 2 - 6 - top;
      shown.base = tall ? Math.min(30, Math.max(16, w * 0.045)) : messageSize(w, h);
      shown.msg = null;
      const avoid = [
        { left: c.cx - c.d / 2, top: c.cy - c.d / 2, right: c.cx + c.d / 2, bottom: c.cy + c.d / 2 },
        { left: side, top, right: w - side, bottom: top + shown.base * 1.4 * 2 },
      ];
      if (home === HomeClock.none) {
        avoid.push({ left: smp.cx - smp.d / 2, top: smp.cy - smp.d / 2, right: smp.cx + smp.d / 2, bottom: smp.cy + smp.d / 2 });
      }
      room.layout(w, h, { windowTop: 0.22, avoid });
      draw();
    },
    onTick(dt) {
      if (chooser) return;
      if (home === HomeClock.none) {
        const n = play.now();
        sample.setTime(n.getHours() % 12, n.getMinutes());
      }
      play.update(dt);
      sayOnChange();
      se.update();
      draw();
      if (play.phase === NowTimePhase.finished && !notified) {
        notified = true;
        (onDone ?? onShelf)?.();
      }
    },
  });

  const s = sc.stage.el;
  s.classList.add('now-time');
  room = new TowerRoom(s);
  s.append(view.svg, sampleView.svg, text);

  /** 文字を帯に収める（はみ出すときは 14px まで小さくする）。 */
  function fitText() {
    const base = shown.base;
    msgEl.style.fontSize = `${base.toFixed(1)}px`;
    noteEl.style.fontSize = `${Math.min(22, Math.max(13, W * 0.032)).toFixed(1)}px`;
    text.style.fontSize = '';
    for (let k = 0; k < 8 && text.offsetHeight > shown.band; k++) {
      const f = parseFloat(msgEl.style.fontSize);
      if (f <= 14) break;
      const next = Math.max(14, f * Math.max(0.75, shown.band / text.offsetHeight));
      msgEl.style.fontSize = `${next.toFixed(1)}px`;
      noteEl.style.fontSize = `${Math.max(12, next * 0.72).toFixed(1)}px`;
    }
  }

  function draw() {
    if (!W || !H) return;
    room.setWindow(play.isNight ? 'night' : play.now().getHours() < 10 ? 'morning' : 'day');
    view.update();
    sampleView.svg.style.display = home === HomeClock.none && !chooser ? '' : 'none';
    if (home === HomeClock.none) sampleView.update();
    const m = play.message;
    const n = play.note;
    if (m !== shown.msg || n !== shown.note) {
      shown.msg = m;
      shown.note = n;
      setKidText(msgEl, m);
      setKidText(noteEl, n);
      noteEl.style.display = n ? '' : 'none';
      fitText();
    }
  }

  function showChooser() {
    chooser = homeClockChooser((h) => {
      app.sound.se('tap');
      saveHomeClock(store, h);
      home = h;
      play.homeClock = h;
      chooser.remove();
      chooser = null;
      if (sc.hintEl) sc.hintEl.style.visibility = '';
      sc.stage.relayout();
      sayOnChange();
    });
    if (sc.hintEl) sc.hintEl.style.visibility = 'hidden';
    sc.el.insertBefore(chooser, sc.hintEl ?? null);
  }
  if (home == null) showChooser();

  return {
    el: sc.el,
    play,
    clock,
    view,
    activity: NowTimePlay.activity,
    get chooser() { return chooser; },
    get finished() { return play.phase === NowTimePhase.finished; },
    /**
     * 区切りは作らない（Dart も atBreak は false）。1問を終えて戻った先（C2・ひろば）が区切りになる。
     */
    atBreak() { return false; },
    onShow() {
      app.sound.bgm('hiroba');
      sc.start();
      sc.stage.relayout();
      if (chooser) app.sound.say(homeClockQuestion);
    },
    onHide() { sc.stop(); },
    onBack() { sc.back(); },
  };
}

/** 開発用：?screen=now_time_screen（&step=30 で第2章の刻み、&home=none などで選ぶ画面をとばす）。 */
export function devScreen(app) {
  const q = new URLSearchParams(location.search);
  const step = q.get('step');
  const home = q.get('home');
  return nowTimeScreen(app, {
    onShelf: () => {},
    onDone: () => { document.body.dataset.nowTimeDone = '1'; },
    step: step == null ? null : Number(step),
    homeClock: home,
  });
}
