// 章を1本の流れで遊ぶ画面（lib/chapter/chapter_screen.dart を移したもの）。
// 物語 -> あそび①②③ -> C5 できたカード。各場面は今ある画面をそのまま使い、
// 終わりの画面が出たら左下に「つぎへ」を重ねる（「もう いちど」はそのまま残す）。
// おしまいの時刻が来たら：場面の途中なら C7b（onTimeUp）、区切りなら H2 金色のカード（W3）。
// C5 は のこりが5分以上なら「もっと あそぶ」と「きょうは おしまい」の2択。ずかん は W5 で足す。

import { ChapterFlow } from '../chapter/chapter_flow.js';
import { storyOf, chapterPreviewOf } from '../play/story_play.js';
import { takeNewZukan, zukanNewSentence } from '../zukan/zukan.js';
import { renderZukanCards } from './zukan_screen.js';
import { ClockView } from '../clock/clock_view.js';
import { storyScreen } from './story_screen.js';
import { wakeSleepScreen } from './wake_sleep_screen.js';
import { cardMatchScreen } from './card_match_screen.js';
import { findExactScreen } from './find_exact_screen.js';
import { whichTimeScreen } from './which_time_screen.js';
import { handWalkScreen } from './hand_walk_screen.js';
import { shortWhereScreen } from './short_where_screen.js';
import { halfSortScreen } from './half_sort_screen.js';
import { fiveStairsScreen } from './five_stairs_screen.js';
import { trainTimeScreen } from './train_time_screen.js';
import { snackTimeScreen } from './snack_time_screen.js';
import { ehonScreen } from './ehon_screen.js';
import { dayNightScreen } from './day_night_screen.js';
import { houseScheduleScreen } from './house_schedule_screen.js';
import { shitakuOrderScreen } from './shitaku_order_screen.js';
import { fiveMinutesScreen } from './five_minutes_screen.js';
import { leaveTimeScreen } from './leave_time_screen.js';
import { illust } from '../ui/stage.js';
import { kidText } from '../ui/kid_text.js';
import { stampSvg } from '../ui/stamp.js';
import { appNow } from '../clock/app_now.js';
import { session } from '../ending/ending_play.js';
import { endCutKey, endBreakKey } from '../parent/settings_keys.js';
import { teaserSceneOf } from './teaser_screen.js';

/** C5 の2択の文（声も同じ文）。 */
export const moreLabel = 'もっと あそぶ';
export const doneTodayLabel = 'きょうは おしまい';
/** H2 金色のできたカードの文。 */
export const goldMessage = 'きょうは ここまで できた！\nつづきは また こんど';
/**
 * C5 で「もっと あそぶ」を出すのは、おしまいの時刻の前ならいつでも（ユーザーの希望 2026-12-22：
 * 時間の前に章が終わったら、次の章やミニゲームに続けて遊べるように。Flutter 版は のこり5分以上だった）。
 */
export const moreMinutes = 0;

/** おしまいの時刻の前か（のこりが moreMinutes 分より多いか）。 */
export function hasTimeForMore(now, s = session.current) {
  return s.endAtFor(now).getTime() - now.getTime() > moreMinutes * 60 * 1000;
}

export const chapterTitles = Object.freeze({
  1: 'みじかい はりの おしごと',
  2: 'ながい はりは ひとまわり60ぷん',
  3: '5ふんずつ すすもう',
  4: 'いちにちは 24じかん',
  5: 'あさの したく',
});

/** いま作ってある章（あそびの画面がそろった章）。 */
export const builtChapters = new Set([1, 2, 3, 4, 5]);

function stepScreen(app, flow, onShelf, goNext = null) {
  const c = flow.chapter;
  switch (flow.step) {
    case 'story':
      return storyScreen(app, {
        scenes: storyOf(c),
        startIndex: flow.resumeScene,
        minuteMarks: ClockView.minuteMarksFor(c),
        dayNight: ClockView.dayNightFor(c),
        onShelf,
        onScene: (i) => flow.savePosition(i),
      });
    case 'review': return whichTimeScreen(app, { onShelf, reviewOf: c - 1 });
    default: break;
  }
  const plays = {
    2: { play1: handWalkScreen, play2: shortWhereScreen, play3: halfSortScreen },
    3: { play1: fiveStairsScreen, play2: trainTimeScreen, play3: snackTimeScreen },
    // 第4章のえほんは、できたら「つぎへ」を待たずに進む（lib の EhonScreen(onFinished: _next)）。
    4: { play1: (a, o) => ehonScreen(a, { ...o, onFinished: () => goNext?.() }), play2: dayNightScreen, play3: houseScheduleScreen },
    5: { play1: shitakuOrderScreen, play2: fiveMinutesScreen, play3: leaveTimeScreen },
  }[c] ?? { play1: wakeSleepScreen, play2: cardMatchScreen, play3: findExactScreen };
  const make = plays[flow.step];
  return make ? make(app, { onShelf }) : null;
}

/**
 * @param {object} o chapter・onShelf（章を抜けて本棚へ。「もっと あそぶ」も）・onFinished（C5・H2 のあと C7 へ）
 *   ・onTimeUp(scene)（場面の途中で時間が来た。C7b に見せる場面）
 */
export function chapterScreen(app, { chapter = 1, onShelf, onFinished, onTimeUp = null, flow = null }) {
  const f = flow ?? ChapterFlow.resume({ chapter, store: app.store });
  const el = document.createElement('div');
  el.className = 'chapter-screen';
  let child = null;
  let timer = 0;
  let shown = false;
  let gold = false;
  let goldStamps = 0;
  let ended = false;
  /** C5 のあとの予告（第3章）を見せているか。見終わったら afterPreview を呼ぶ。 */
  let previewing = false;
  let afterPreview = null;
  let nextUpFor = null;
  let nextUpTimer = 0;

  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'btn-next chapter-next';
  next.innerHTML = '<span class="arrow" aria-hidden="true">→</span>';
  next.appendChild(kidText('つぎへ', { tag: 'span' }));
  next.addEventListener('click', () => goNext());

  function mount() {
    child?.onHide?.();
    el.replaceChildren();
    if (gold) {
      child = goldCard(app, f.chapter, goldStamps, () => onFinished?.());
    } else if (previewing) {
      child = storyScreen(app, {
        scenes: chapterPreviewOf(f.chapter),
        minuteMarks: true,
        dayNight: ClockView.dayNightFor(f.chapter),
        onShelf,
      });
    } else if (f.isDone) {
      const more = hasTimeForMore(appNow()) ? () => finish(() => onShelf?.()) : null;
      child = doneCard(app, f, () => finish(() => onFinished?.()), more);
    } else {
      child = stepScreen(app, f, onShelf, () => goNext());
    }
    el.appendChild(child.el);
    el.appendChild(next);
    next.style.display = 'none';
    child.onShow?.();
  }

  function goNext() {
    app.sound.se('tap');
    if (previewing) { previewing = false; afterPreview?.(); return; }
    f.next();
    mount();
  }

  /** C5 のあと：第3章は2匹の予告を見せてから then（たな か C7）。 */
  function finish(then) {
    if (chapterPreviewOf(f.chapter) && !previewing) {
      previewing = true;
      afterPreview = then;
      mount();
      return;
    }
    then();
  }

  /** 区切り（場面を終えて「つぎへ」を待っている）で時間が来た。 */
  function endAtBreak() {
    app.store.setFlag(endBreakKey, true);
    app.store.setFlag(endCutKey, false);
    if (f.step === 'play3') { goNext(); return; }
    ended = true;
    goldStamps = f.playNumber ?? 0;
    f.next();
    gold = true;
    mount();
  }

  /** 場面の途中で時間が来た：C7b へ（続きの位置は保存してある）。 */
  function cutOff() {
    ended = true;
    app.store.setFlag(endCutKey, true);
    app.store.setFlag(endBreakKey, false);
    const scene = teaserSceneOf(f.chapter, f.step, f.step === 'story' ? (child?.play?.index ?? 0) : 0);
    if (onTimeUp) onTimeUp(scene); else onFinished?.();
  }

  function watch() {
    if (!ended && !gold && !f.isDone && session.current.isOverAt(appNow())) {
      if (child?.finished) endAtBreak(); else cutOff();
      return;
    }
    const finished = !gold && (previewing || !f.isDone) && !!child?.finished;
    next.style.display = finished ? '' : 'none';
    // G4「このあと」：場面を終えて少ししてから一言（H1 で選んだときだけ）。
    const nextUp = session.current.next;
    if (finished && !previewing && !f.isDone && nextUp && nextUpFor !== child) {
      nextUpFor = child;
      const owner = child;
      clearTimeout(nextUpTimer);
      nextUpTimer = setTimeout(() => {
        if (child !== owner || !shown) return;
        const banner = nextUpBanner(nextUp);
        el.appendChild(banner);
        app.sound.say(nextUpMessageOf(nextUp));
      }, nextUpDelayMs);
    }
  }

  return {
    el,
    flow: f,
    get step() { return f.step; },
    get child() { return child; },
    onShow() {
      f.savePosition(f.resumeScene);
      app.store.recordDay(appNow(), { chapter: f.chapter });
      // 前回の終わり方の記録は、章を始めたら消す（P1 の声かけ例は前回の分だけ）。
      app.store.setFlag(endCutKey, false);
      app.store.setFlag(endBreakKey, false);
      app.sound.bgm('hiroba');
      mount();
      timer = setInterval(watch, 250);
      shown = true;
    },
    onHide() {
      clearInterval(timer);
      clearTimeout(nextUpTimer);
      child?.onHide?.();
      shown = false;
    },
    onBack() { child?.onBack?.(); },
    get shown() { return shown; },
  };
}

/** C5 できたカード。 */
/** G4：ほめる声と重ならないよう待つ時間（lib の NextUpBanner.showAfter）。 */
export const nextUpDelayMs = 2500;

/** G4 の一言（lib の NextUpBanner.messageOf）。 */
export function nextUpMessageOf(t) { return `このあとは ${t.scene.label}だよ`; }

function nextUpBanner(t) {
  const b = document.createElement('div');
  b.className = 'next-up';
  const pic = document.createElement('img');
  pic.src = illust(t.scene.illust);
  pic.alt = '';
  b.append(pic, kidText(nextUpMessageOf(t), { tag: 'span' }));
  return b;
}

function doneCard(app, flow, onClose, onMore = null) {
  const c = flow.chapter;
  const opened = flow.openedNext && builtChapters.has(c + 1);
  const el = document.createElement('div');
  el.className = 'done-card';
  const inner = document.createElement('div');
  inner.className = 'done-inner';
  const ring = document.createElement('div');
  ring.className = 'done-ring';
  ring.appendChild(kidText('できた！', { tag: 'span' }));
  inner.appendChild(ring);
  inner.appendChild(kidText(`だい${c}しょう`, { className: 'done-no' }));
  inner.appendChild(kidText(chapterTitles[c] ?? '', { className: 'done-title' }));
  const stamps = document.createElement('div');
  stamps.className = 'done-stamps';
  stamps.innerHTML = stampSvg(56) + stampSvg(56) + stampSvg(56);
  inner.appendChild(stamps);
  if (opened) inner.appendChild(kidText('つぎの おはなしが ひらいたよ', { className: 'done-opened' }));
  // 新しく開いた できる ずかん（C5 に来たときに1回だけ決める）。
  const newZukan = takeNewZukan(app.store, appNow());
  if (newZukan.length > 0) {
    inner.appendChild(renderZukanCards(newZukan, { app, width: 96 }));
    inner.classList.add('has-zukan');
  }
  if (onMore) {
    // 試遊1 #14：緑の「もっと あそぶ」（たなへ）と、紺の「きょうは おしまい」（C7 へ）。同じ大きさ。
    const row = document.createElement('div');
    row.className = 'done-choices';
    row.append(
      choiceButton(app, 'done-more', '▶', moreLabel, onMore),
      choiceButton(app, 'done-today', '☾', doneTodayLabel, onClose),
    );
    inner.appendChild(row);
  } else {
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'done-close';
    close.appendChild(kidText('おしまい', { tag: 'span' }));
    close.addEventListener('click', () => { app.sound.se('tap'); onClose(); });
    inner.appendChild(close);
  }
  el.appendChild(inner);
  const text = ['できた！', `だい${c}しょう ${chapterTitles[c] ?? ''}`, ...(opened ? ['つぎの おはなしが ひらいたよ'] : []),
    ...(newZukan.length > 0 ? [zukanNewSentence] : []),
    ...(onMore ? [moreLabel, doneTodayLabel] : [])].join('\n\n');
  return {
    el,
    finished: false,
    onShow() { app.sound.se('stamp'); app.sound.say(text); },
    onHide() {},
    onBack() { onClose(); },
  };
}

function choiceButton(app, cls, mark, label, onTap) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `done-choice ${cls}`;
  const m = document.createElement('span');
  m.className = 'done-choice-mark';
  m.setAttribute('aria-hidden', 'true');
  m.textContent = mark;
  b.append(m, kidText(label, { tag: 'span', className: 'done-choice-label' }));
  b.addEventListener('click', () => { app.sound.se('tap'); onTap(); });
  return b;
}

/** H2 金色のできたカード（区切りまで遊んでから時間が来た）。スタンプは終えたあそびの数。 */
function goldCard(app, chapter, stamps, onClose) {
  const el = document.createElement('div');
  el.className = 'done-card gold-card';
  const inner = document.createElement('div');
  inner.className = 'done-inner';
  const ring = document.createElement('div');
  ring.className = 'done-ring gold-ring';
  ring.appendChild(kidText('できた！', { tag: 'span' }));
  inner.appendChild(ring);
  inner.appendChild(kidText(`だい${chapter}しょう ${chapterTitles[chapter] ?? ''}`, { className: 'done-no' }));
  inner.appendChild(kidText(goldMessage, { className: 'done-title gold-message' }));
  if (stamps > 0) {
    const row = document.createElement('div');
    row.className = 'done-stamps';
    row.innerHTML = stampSvg(56).repeat(stamps);
    inner.appendChild(row);
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'done-close';
  close.appendChild(kidText('おしまい', { tag: 'span' }));
  close.addEventListener('click', () => { app.sound.se('tap'); onClose(); });
  inner.appendChild(close);
  el.appendChild(inner);
  return {
    el,
    finished: false,
    onShow() { app.sound.se('stamp'); app.sound.say(goldMessage); },
    onHide() {},
    onBack() { onClose(); },
  };
}
