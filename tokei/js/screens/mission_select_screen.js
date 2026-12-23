// P2 ミッションを選ぶ（lib/parent/mission_select_screen.dart を移したもの）。
// C6 -> P0 -> P2 -> C16 きょうは おしまい。
// その日の章のミッションを重さ3段階から選び、子どもに口で伝える。選ぶと次の H1 で「できた／まだ」を聞く。
// 上に「きょう ひらいた ずかん」を出す。
// Web 版は全部無料なので、第3章のあとの「第4・5章 くらしの時間があります」の札（R#42）はない。
// できる ずかん のカードの絵は W5 で移す。それまでは todayZukan で絵を渡されたときだけ並べる。

import { appNow } from '../clock/app_now.js';
import { missionsFor, currentPlayChapter, ehonMission } from '../parent/missions.js';
import { parentPage, h, note, head, divider, button } from '../parent/parent_ui.js';

/** P2 の「ことばで ほめて」に添える例（試遊1 #8）。できたことを そのまま ことばにする。 */
export function praiseExampleFor(chapter) {
  switch (chapter) {
    case 1: return '「7じが よめたね」「みじかい はりを よく みてたね」';
    case 2: return '「3じはんが わかったね」「ながい はりが ひとまわりしたね」';
    case 3: return '「5ふんずつ かぞえられたね」「ながい はりを よく みてたね」';
    case 4: return '「あさと よるが わかったね」「じぶんの 1にちを つくれたね」';
    default: return '「じかんを みて うごけたね」「とけいを みて おしえてくれたね」';
  }
}

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/**
 * P2 のミッションの章（試遊1 #14）。きょう C5 まで終えた章があれば、さいごに終えた章。
 * なければ（途中で時間が来た日など）いま遊べる章。
 */
export function missionChapter(store, now) {
  const done = store.lastDone;
  if (done != null && sameDay(done.at, now)) return done.chapter;
  return currentPlayChapter(store);
}

/** きょう えほん（C15）を作ったか。作った回は P2 にえほんに合わせた例を出す。 */
export function ehonMadeToday(store, now) {
  const made = store.ehon?.made;
  return made != null && sameDay(made, now);
}

/** えほんを作った回（第4章で、きょう作った）は、えほんに合わせたミッション。なければ null。 */
export function ehonMissionFor(store, chapter, now) {
  return chapter === 4 && ehonMadeToday(store, now) ? ehonMission(store.ehon) : null;
}

/** きょう開いた できる ずかん の id（開いた順ではなく記録の順）。 */
export function zukanOpenedIdsOn(store, day) {
  return [...store.zukanOpened].filter(([, at]) => sameDay(at, day)).map(([id]) => id);
}

/** P2 の上の説明。 */
export const missionLead = (chapter) =>
  `第${chapter}章に合わせたミッションです。選んだら、お子さんに口で伝えてください。`
  + '次にアプリを開いたとき「できた／まだ」をお聞きします。';

/**
 * @param {object} app
 * @param {object} o
 *   chapter：ミッションの章（省略すると missionChapter）。
 *   onDone：終えたとき（「終わる」か「きょうは選ばずに終わる」）。先に store.setDayEndedAt(いま) を書く。
 *   allowSkip：C7z（眠くなって終わった）のあとは選ばなくてよい。
 *   onBack：ブラウザの「戻る」で選ぶ前に抜けるとき（省略すると何もしない）。
 *   todayZukan：(store, now) => 要素の配列。きょう ひらいた ずかん のカードの絵（W5 で渡す）。
 *   now：いまの時刻（テスト用）。
 */
export function missionSelectScreen(app, { chapter = null, onDone, allowSkip = false, onBack = null, todayZukan = null, now = appNow } = {}) {
  const store = app.store;
  const c = chapter ?? missionChapter(store, now());
  const ehon = ehonMissionFor(store, c, now());
  const page = parentPage('mission-select', null, { maxWidth: 600 });
  const { el, body } = page;
  let chosen = null;

  function finish() {
    // R#1：P2 のあとは「きょうは おしまい」（C16）。
    store.setDayEndedAt(now());
    onDone?.();
  }

  function choose(m) {
    store.setPendingMission(m.text);
    chosen = m;
    render();
    window.scrollTo(0, 0);
  }

  function zukanPart() {
    const out = [head('きょう ひらいた ずかん')];
    const cards = todayZukan ? todayZukan(store, now()) : [];
    if (cards.length === 0) {
      const none = note('きょうは ありません。');
      none.dataset.key = 'p2-zukan-none';
      out.push(none);
    } else {
      const wrap = h('div', 'p2-zukan');
      wrap.dataset.key = 'p2-zukan';
      wrap.append(...cards);
      out.push(wrap);
    }
    const praise = note(`できるように なったことを、ことばで ほめてあげてください。\n例：${praiseExampleFor(c)}`);
    praise.dataset.key = 'p2-praise';
    praise.classList.add('pre');
    out.push(praise, divider());
    return out;
  }

  function tile(key, label, m, noteText, color) {
    const b = h('button', 'p2-mission');
    b.type = 'button';
    b.dataset.key = key;
    b.style.background = color;
    const top = h('span', 'p2-mission-top');
    top.append(h('span', 'p2-weight', label), h('span', 'p2-text', `「${m.text}」`));
    b.append(top, h('span', 'parent-note', noteText));
    b.addEventListener('click', () => choose(m));
    return b;
  }

  function choices() {
    const out = [...zukanPart()];
    out.push(h('h1', 'p2-title', 'きょうのミッションを選んでください'));
    out.push(note(missionLead(c)));
    const list = h('div', 'p2-list');
    for (const m of missionsFor(c)) {
      list.appendChild(tile(`mission-${m.weight.name}`, m.weight.label, m, `問いかけ例：${m.ask}`, '#FFFFFF'));
    }
    if (ehon) {
      list.appendChild(tile('mission-ehon', 'えほん', ehon, `きょう作った えほんに合わせた例です。${ehon.ask}`, '#FFF7E0'));
    }
    out.push(list);
    if (allowSkip) out.push(button('きょうは選ばずに終わる', finish, { kind: 'text', id: 'mission-skip' }));
    return out;
  }

  function told(m) {
    const fin = button('終わる', finish, { kind: 'filled big', id: 'mission-finish' });
    return [
      h('h1', 'p2-told-head', 'お子さんに伝えてください'),
      h('p', 'p2-told-text', `「${m.text}」`),
      h('p', 'p2-told-ask', `問いかけ例：${m.ask}`),
      fin,
    ];
  }

  function render() {
    body.replaceChildren(...(chosen ? told(chosen) : choices()));
  }
  render();

  return {
    el,
    get chapter() { return c; },
    get chosen() { return chosen; },
    onShow() { window.scrollTo(0, 0); },
    onHide() {},
    onBack() {
      // 選んだあとは選び直せるよう一覧に戻る（選んだミッションは「終わる」まで残る）。
      if (chosen) {
        chosen = null;
        render();
        return;
      }
      onBack?.();
    },
  };
}

/** 開発用：?screen=mission_select_screen */
export function devScreen(app) {
  return missionSelectScreen(app, { onDone: () => {}, allowSkip: true });
}
