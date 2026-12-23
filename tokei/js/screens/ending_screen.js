// C7 おわりの演出 と C7z ねむくなる（lib/ending/ending_screen.dart を移したもの）。
//
// 上に「いま」と「おしまい」の2つの時計、下に2匹とボタン。
// 自分で終えると、見送り（昼）・おやすみ（夜）の絵がだんだん出る。
// 昼：「いってらっしゃい」を押すと2匹が右へ出かけ、画面が明るくなって閉じる。
// 夜：「でんきを けす」を押すと画面が暗くなり、2匹が目を閉じて、夜8時の時計が浮かぶ。
// おしまいを1分過ぎても押さないと C7z：2匹が眠くなり、8秒かけて暗くなる。
// 演出が終わると onDone(reason) を呼ぶ。reason は C6 の案内の種類（'mission' か 'sleepy'）。

import { ClockModel } from '../clock/clock_model.js';
import { ClockView } from '../clock/clock_view.js';
import { EndingPlay, EndingKind, EndingPhase } from '../ending/ending_play.js';
import { HandoffReason } from './handoff_screen.js';
import { createStage, img, illust, stand, place, placeClock } from '../ui/stage.js';
import { setKidText, kidText, fitWords } from '../ui/kid_text.js';
import { Loop, SayOnChange, SeOnChange } from '../ui/loop.js';
import { ensureEndingCss, endingIcons } from '../ending/ending_css.js';

const daySky = [0xE3, 0xF2, 0xFF];
const dayBright = [0xFF, 0xF8, 0xDC];
const nightRoom = '#3A4270';
const textColor = '#3A3A3A';

/** 夜の演出で浮かぶ時計の「分」（第1章＝8時、第2章＝8時半、第3章＝駅の時計の8時25分）。 */
export function eightMinuteOf(chapter) {
  return chapter === 2 ? 30 : chapter === 3 ? 25 : 0;
}

/** 夜の演出で浮かぶ時計の「時」。第4章からは1日ぶんの時計（24時間の表し方）で よるの 8じ。 */
export function eightHourOf(chapter) { return chapter >= 4 ? 20 : 8; }

/** 夜の演出の時計が駅の時計か（第3章。柱に立って、分の目もりが出る）。 */
export function stationClockOf(chapter) { return chapter === 3; }

/** 自分で終えたときの絵の濃さ（0〜1）。ボタンを押したあと、進みの 0.2〜0.6 で出てくる。 */
export function sceneOpacityOf(play) {
  if (!play.endedBySelf) return 0;
  return Math.min(Math.max((play.progress - 0.2) / 0.4, 0), 1);
}

/** 自分で終えたときの絵（assets/illust の名前）。昼は いちばん新しいお店へ（増えた日は きらきら）。 */
export function sceneFileOf(play) {
  if (!play.endedBySelf) return null;
  if (play.kind === EndingKind.night) return 'ending_night';
  const n = Math.min(Math.max(play.shopCount, 2), 6);
  return `ending_day_${n}${play.newShop ? '_new' : ''}`;
}

/** 2匹の絵の名前 [きなこ, こむぎ]。見送り・おやすみの絵が出きったら null（絵の中の2匹だけにする）。 */
export function palIllustsOf(play) {
  if (sceneOpacityOf(play) >= 1) return null;
  const t = play.progress;
  const night = play.kind === EndingKind.night;
  const selfDay = !night && play.endedBySelf;
  // 夜に電気を消したとき・C7z で眠くなったときは目を閉じる。
  const sleeping = (night || play.phase === EndingPhase.sleepy
    || (play.phase === EndingPhase.closed && !play.endedBySelf)) && t > 0.4;
  if (sleeping) return ['kinako_sleepy', 'komugi_sleepy'];
  if (selfDay) return ['kinako_out', 'komugi_out'];
  if (night) return ['kinako_pajama', 'komugi_pajama'];
  return ['kinako_happy', 'komugi_happy'];
}

/** 昼に自分で終えたとき、2匹が右へ出かける長さ（画面の幅に対する割合）。 */
export function palWalkOf(play) {
  return play.kind === EndingKind.day && play.endedBySelf ? play.progress * 0.8 : 0;
}

/** 暗さ（0〜）。夜は電気を消すとゆっくり暗く、C7z は眠くなると暗く。急な暗転はしない。 */
export function darkAlphaOf(play) {
  const sleepy = play.phase === EndingPhase.sleepy || (play.phase === EndingPhase.closed && !play.endedBySelf);
  if (play.kind !== EndingKind.night && !sleepy) return 0;
  // 夜に自分で電気を消したときは、暗い部屋の絵が出るので暗さは軽く。
  const most = play.kind === EndingKind.night && play.endedBySelf ? 0.3 : 0.75;
  return Math.min(Math.max(play.progress * most, 0), most);
}

/** 背景の色。昼は見送ると明るい景色へ（C7z のときは明るくしない）。 */
export function backdropOf(play) {
  if (play.kind !== EndingKind.day) return nightRoom;
  const t = play.endedBySelf ? play.progress : 0;
  const c = daySky.map((a, i) => Math.round(a + (dayBright[i] - a) * t));
  return `rgb(${c.join(',')})`;
}

/** 夜に自分で終えて暗くなったあと、夜8時の時計を出すか。 */
export function showEightClockOf(play) {
  return play.kind === EndingKind.night && play.endedBySelf && play.progress > 0.5;
}

/** 段階が変わったときの効果音。 */
export function endingSeOf(kind, phase) {
  if (phase === EndingPhase.closing) return kind === EndingKind.day ? 'itterasshai' : 'light_off';
  if (phase === EndingPhase.sleepy) return 'curtain';
  return null;
}

/** C7 のあとは C6（さいごの もんだいを もらおう）、C7z のあとは「おうちのひとに わたしてね」。 */
export function handoffReasonOf(play) {
  return play.endedBySelf ? HandoffReason.mission : HandoffReason.sleepy;
}

/**
 * 置き場所（DOM なし）。Dart の割合（時計の中心 0.3、左右 0.28・0.72、2匹の足もと 0.66）を元に、
 * 上の文字と時計、2匹とボタンが重ならないようにずらす。
 */
/**
 * 電気を消した（見送った）あと、保護者へ渡す画面へ移るまでの待ち方。
 * 暗くなってから少なくとも minSeconds 見せ、声が終わってから quietSeconds 待ち、
 * fadeSeconds かけて画面を薄くしてから移る（声が止まらなくても maxSeconds で移る）。
 */
export const handoffHold = Object.freeze({ minSeconds: 4, quietSeconds: 2, maxSeconds: 15, fadeSeconds: 0.8 });

/** 移り始めてよいか。sinceClosed は暗くなってからの秒、quietFor は声が止まってからの秒。 */
export function handoffReady(sinceClosed, quietFor) {
  if (sinceClosed >= handoffHold.maxSeconds) return true;
  return sinceClosed >= handoffHold.minSeconds && quietFor >= handoffHold.quietSeconds;
}

export function endingLayout(w, h, { buttonH = 72 } = {}) {
  const m = Math.min(w, h);
  const font = Math.min(Math.max(m * 0.05, 16), 32);
  const msgTop = Math.max(h * 0.04, 12);
  const msgH = font * 1.45 * 2;
  const d = Math.min(w * 0.4, h * 0.36);
  const clockY = Math.max(h * 0.3, msgTop + msgH + 10 + d / 2);
  const labelTop = clockY + d / 2 + 6;
  // 縦長では2匹が小さく見えるので、幅の3割（高さの16%まで）を下限にする。
  const ph = Math.max(m * 0.24, Math.min(w * 0.3, h * 0.16));
  const buttonTop = h - 32 - buttonH;
  const foot = Math.min(Math.max(h * 0.66 + ph * 0.4, labelTop + font * 1.6 + ph), buttonTop - 6);
  return { m, font, msgTop, d, clockY, nowX: w * 0.28, endX: w * 0.72, labelTop, ph, foot, buttonTop };
}

/**
 * @param {object} app
 * @param {{chapter?: number, onDone?: (reason: string) => void, play?: EndingPlay}} o
 */
export function endingScreen(app, { chapter = 1, onDone = null, play: given = null } = {}) {
  ensureEndingCss();
  const play = given ?? new EndingPlay({ store: app.store });
  const night = play.kind === EndingKind.night;

  const el = document.createElement('div');
  el.className = `ending-screen${night ? ' night' : ''}`;
  const stage = createStage(() => layout());
  el.appendChild(stage.el);
  const s = stage.el;

  const nowModel = new ClockModel();
  const endModel = new ClockModel();
  const nowView = new ClockView(nowModel, { canDrag: () => false, label: 'いまの とけい' });
  const endView = new ClockView(endModel, { canDrag: () => false, label: 'おしまいの とけい' });
  const nowLabel = kidText('いま', { className: 'ending-label' });
  const endLabel = kidText('おしまい', { className: 'ending-label' });
  const kinako = img(illust('kinako_happy'), 'きなこ', 'pal ending-pal');
  const komugi = img(illust('komugi_happy'), 'こむぎ', 'pal ending-pal');

  // 自分で終えたときの絵（800x450 を まんなかに。すきまは上が空、下が床・地面の色）。
  const scene = document.createElement('div');
  scene.className = `ending-scene${night ? ' night' : ''}`;
  const sceneImg = img('', '', 'ending-scene-img');
  scene.appendChild(sceneImg);

  const dark = document.createElement('div');
  dark.className = 'ending-dark';

  // 夜8時の時計（と第3章の駅の柱）。
  const eightModel = new ClockModel({ hour: eightHourOf(chapter), minute: eightMinuteOf(chapter) });
  const dayClock = ClockView.dayNightFor(chapter);
  const station = stationClockOf(chapter);
  const eightView = new ClockView(eightModel, {
    canDrag: () => false, minuteMarks: station || dayClock, dayNight: dayClock, label: 'よるの とけい',
  });
  eightView.svg.classList.add('ending-eight');
  const pillar = document.createElement('div');
  pillar.className = 'ending-pillar';
  pillar.innerHTML = '<div class="ending-pillar-post"></div><div class="ending-pillar-base"></div>';

  const msg = document.createElement('p');
  msg.className = 'ending-msg kid';
  msg.setAttribute('aria-live', 'polite');

  s.append(nowView.svg, endView.svg, nowLabel, endLabel, kinako, komugi, scene, dark, pillar, eightView.svg, msg);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = `ending-button${night ? ' night' : ''}`;
  button.innerHTML = night ? endingIcons.bulbOutline(32) : endingIcons.hand(32);
  button.appendChild(kidText(play.buttonLabel, { tag: 'span' }));
  button.addEventListener('click', () => {
    if (play.press()) button.style.display = 'none';
  });
  el.appendChild(button);

  const say = new SayOnChange(app.sound, () => play.message);
  const se = new SeOnChange(app.sound, () => play.phase, (a, b) => endingSeOf(play.kind, b));
  let lastPhase = play.phase;
  let notified = false;
  let closedT = 0;
  let quietT = 0;
  let fadeT = -1;
  let lastMsg = null;
  let L = null;

  function setClocks() {
    const n = play.now;
    nowModel.setTime(n.getHours(), n.getMinutes());
    const e = play.endAt;
    endModel.setTime(e.getHours(), e.getMinutes());
    nowView.update();
    endView.update();
  }

  function layout() {
    const w = stage.w;
    const h = stage.h;
    if (!w) return;
    L = endingLayout(w, h, { buttonH: button.offsetHeight || 72 });
    placeClock(nowView, L.nowX, L.clockY, L.d);
    placeClock(endView, L.endX, L.clockY, L.d);
    for (const [e, x] of [[nowLabel, L.nowX], [endLabel, L.endX]]) {
      e.style.fontSize = `${L.font * 0.9}px`;
      place(e, x - w * 0.2, L.labelTop, w * 0.4);
    }
    msg.dataset.baseSize = `${L.font}px`;
    place(msg, w * 0.05, L.msgTop, w * 0.9);
    fitWords(msg);
    const ed = L.m * 0.3;
    placeClock(eightView, w / 2, h * 0.38, ed);
    if (station) {
      const pw = L.m * 0.035;
      place(pillar, 0, 0, w, h);
      const post = pillar.firstChild;
      const base = pillar.lastChild;
      place(post, w / 2 - pw / 2, h * 0.38, pw, h * 0.92 - h * 0.38);
      place(base, w / 2 - L.m * 0.08, h * 0.92 - L.m * 0.015, L.m * 0.16, L.m * 0.03);
      base.style.borderRadius = `${L.m * 0.01}px`;
    }
    render();
  }

  function render() {
    if (!L) return;
    const w = stage.w;
    el.style.background = backdropOf(play);
    const sa = sceneOpacityOf(play);
    // 見送り・おやすみの絵が出たら、時計の「いま」「おしまい」は消す。
    const labels = sa < 0.5;
    nowLabel.style.visibility = labels ? 'visible' : 'hidden';
    endLabel.style.visibility = labels ? 'visible' : 'hidden';
    const color = night ? '#FFFFFF' : textColor;
    nowLabel.style.color = color;
    endLabel.style.color = color;
    msg.style.color = color;
    if (play.message !== lastMsg) {
      lastMsg = play.message;
      setKidText(msg, play.message);
    }

    const pals = palIllustsOf(play);
    for (const [e, i, x] of [[kinako, 0, 0.38], [komugi, 1, 0.62]]) {
      e.style.display = pals ? '' : 'none';
      if (!pals) continue;
      const src = illust(pals[i]);
      if (!e.src.endsWith(src)) e.src = src;
      stand(e, w * (x + palWalkOf(play)), L.foot, L.ph);
    }

    const file = sceneFileOf(play);
    scene.style.display = file && sa > 0 ? '' : 'none';
    scene.style.opacity = String(sa);
    if (file && !sceneImg.src.endsWith(illust(file))) sceneImg.src = illust(file);

    dark.style.opacity = String(darkAlphaOf(play));
    const eight = showEightClockOf(play);
    eightView.svg.style.display = eight ? '' : 'none';
    pillar.style.display = eight && station ? '' : 'none';
  }

  const loop = new Loop((dt) => {
    play.update(dt);
    if (play.phase === EndingPhase.waiting) setClocks();
    say.update();
    se.update();
    if (play.phase !== lastPhase) {
      lastPhase = play.phase;
      button.style.display = play.phase === EndingPhase.waiting ? '' : 'none';
      // C7z は8秒かけて、自分で終えたときは3秒かけて BGM を下げて止める（急に切らない）。
      if (play.phase === EndingPhase.sleepy) app.sound.fadeBgm(8000);
      if (play.phase === EndingPhase.closing) app.sound.fadeBgm(3000);
    }
    render();
    if (play.phase === EndingPhase.closed && !notified) {
      // すぐには移らない：おやすみ（いってきます）の場面と声を見せてから、ゆっくり薄くして移る。
      closedT += dt;
      quietT = app.sound.speaking ? 0 : quietT + dt;
      if (fadeT < 0 && handoffReady(closedT, quietT)) {
        fadeT = 0;
        el.style.transition = `opacity ${handoffHold.fadeSeconds}s ease`;
        el.style.opacity = '0';
      }
      if (fadeT >= 0) {
        fadeT += dt;
        if (fadeT >= handoffHold.fadeSeconds) {
          notified = true;
          onDone?.(handoffReasonOf(play));
        }
      }
    }
  });

  setClocks();

  return {
    el,
    play,
    onShow() {
      if (night) app.sound.bgm('yoru');
      loop.start();
      stage.relayout();
      // ボタンの高さが決まってから もう一度並べる。
      requestAnimationFrame(() => layout());
    },
    onHide() { loop.stop(); stage.dispose(); },
    // 子どもの画面なので、ブラウザの「戻る」では抜けない。
    onBack() {},
  };
}

export function devScreen(app) {
  return endingScreen(app, { chapter: 1, onDone: () => {} });
}
