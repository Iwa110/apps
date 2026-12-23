// P1 保護者ホーム（lib/parent/parent_home.dart を移したもの。P4 学びの記録もこの画面の中）。
//
// 上から：きょうの1行と この7日の点（A#111）／できるように なったこと（R#34）／声かけのヒント／
// 音／章ごとの進み具合・いま れんしゅう中・くわしい記録（正答率とヒントの回数）／各画面への入口。
// 開いたら BGM を止める（子どもの画面に戻ると、その画面が流し直す）。
//
// Web 版で変えた所：購入（くらしの時間）の入口と、試遊版だけの検証の記録はない。
// 音の注記の「消音スイッチを ロックする」の文は、その設定を Web に残すか決まるまで出さない。
// onHandOff・onMissions を渡したときだけ、手渡し画面とミッションへの入口も出す（Dart の P1 にはない）。

import { offlineLine, offlineReady, onOfflineChange } from '../offline.js';
import { appNow } from '../clock/app_now.js';
import { currentPlayChapter } from '../parent/missions.js';
import { SoundKind } from '../sound/sound.js';
import {
  ParentSummary, chapterNames, chapterStateLabels, activityNames, chapterTalkLine, soundLabels,
  todayLine, weekDots, homeTimesNote,
} from '../parent/parent_summary.js';
import { parentPage, note, head, divider, switchRow } from '../parent/parent_ui.js';
import { ensureParentCss, make, valueRow, linkRow, parentIcons } from '../parent/parent_parts.js';

/** P1 の音の注記（Web 版。Dart の3つめの文は出さない）。 */
export const volumeNote =
  '音量は端末の音量ボタンで変えられます。消音スイッチ（マナーモード）が入っていると声も鳴りません。';

/**
 * P1。onClose は「閉じる」とブラウザの「戻る」。ほかは入口を押したとき。
 * now は確認用（省くと appNow）。
 */
export function parentHomeScreen(app, {
  onHandOff = null, onMissions = null, onSettings, onAbout, onHomeTimes, onClose, now = null,
} = {}) {
  ensureParentCss();
  const store = app.store;
  const page = parentPage('pa-home', '保護者の方へ', { onClose });
  page.el.dataset.screen = 'parent-home';
  const body = page.body;
  let detailOpen = false;
  let stopOffline = null;

  function render() {
    const sum = new ParentSummary(store);
    const t = (now ?? appNow)();
    const parts = [];

    // A#111：いちばん上に「きょう」の1行と この7日の点。
    parts.push(make('p', { class: 'pa-today', dataset: { key: 'p1-today' }, text: todayLine(store, t) }));
    const dots = make('div', { class: 'pa-week', 'aria-hidden': 'true' });
    for (const d of weekDots(store, t)) {
      const dot = make('span', { class: 'pa-day', dataset: { key: `p1-day-${d.key}`, color: d.color ?? 'none' } });
      if (d.color) { dot.style.background = d.color; dot.style.borderColor = 'transparent'; }
      dots.appendChild(dot);
    }
    parts.push(make('div', { class: 'pa-week-row' }, dots, note('この7日（緑＝自分で おしまい）')));
    // Web 版：オフラインで遊べるか（保存が終わると「オフラインで遊べます」）。
    const off = offlineLine();
    if (off) parts.push(make('p', { class: 'pa-offline', dataset: { key: 'p1-offline', ready: offlineReady() ? '1' : '0' }, text: off }));
    parts.push(divider());

    // R#34：先頭は「できるように なったこと」（点数表にしない）。
    parts.push(head('できるように なったこと'));
    const { chapters, cards } = sum.grown;
    if (!chapters.length && !cards.length) {
      parts.push(make('p', { class: 'pa-text16', dataset: { key: 'p1-grown-empty' }, text: 'あそぶと、できるように なったことが ここに ふえていきます' }));
    }
    for (const c of chapters) {
      parts.push(make('div', { class: 'pa-grown' }, make('span', { class: 'pa-grown-icon book', html: parentIcons.book(24) }),
        make('span', { text: `${c} を さいごまで` })));
    }
    for (const c of cards) {
      parts.push(make('div', { class: 'pa-grown', dataset: { key: `p1-grown-${c.id}` } },
        make('span', { class: 'pa-grown-icon star', html: parentIcons.star(24) }), make('span', { text: c.title })));
    }
    parts.push(divider());

    parts.push(head('声かけのヒント'));
    for (const hint of sum.coachingHints) parts.push(make('p', { class: 'pa-hint-line', text: `・${hint}` }));
    parts.push(divider());

    // R#29：音量の案内と、種類ごとの切りかえ。
    parts.push(head('音'));
    parts.push(make('p', { class: 'parent-note pa-volume', dataset: { key: 'p1-volume-note' }, text: volumeNote }));
    for (const k of Object.values(SoundKind)) {
      parts.push(switchRow({
        id: `p1-${k.key}`, title: soundLabels[k.key],
        get: () => store.flag(k.key),
        set: (v) => { store.setFlag(k.key, v); app.sound.applySettings(); },
      }));
    }
    parts.push(divider());

    parts.push(head('章ごとの進み具合'));
    for (const [c, name] of Object.entries(chapterNames)) {
      parts.push(valueRow(name, chapterStateLabels[sum.chapterState(Number(c))]));
    }
    // R#34：苦手は「いま れんしゅう中」と言いかえる。
    parts.push(head('いま れんしゅう中'));
    // #148：いまの章の学びと、家での声かけ。
    parts.push(make('p', { class: 'pa-text16', dataset: { key: 'p1-chapter-talk' }, text: chapterTalkLine(store, currentPlayChapter(store)) }));
    parts.push(make('p', { class: 'pa-text16 pa-pre', dataset: { key: 'p1-weak' }, text: sum.weakText }));
    parts.push(note('同じ時刻で2回以上答えて、まよったことが多いものを3つまで出します。'));

    // R#34：正答率とヒントの回数は「くわしい記録」に畳む。
    const details = make('details', { class: 'pa-details', dataset: { key: 'p1-detail' } });
    details.open = detailOpen;
    details.addEventListener('toggle', () => { detailOpen = details.open; });
    details.append(
      make('summary', { class: 'pa-details-sum' }, make('span', { class: 'parent-head', text: 'くわしい記録' }),
        make('span', { class: 'pa-details-chev', html: parentIcons.expand(24) })),
      head('正答率'),
      make('p', { class: 'pa-text16', dataset: { key: 'p1-percent' }, text: sum.percentText }),
      head('ヒントを使った回数'),
      ...Object.entries(activityNames).map(([a, name]) => valueRow(name, `${sum.hintCountOf(a)}回`)),
      note('ヒントは何回使っても減点しません。多いあそびは、いっしょに見てあげてください。'));
    parts.push(details);
    parts.push(divider());

    // 各画面への入口。
    if (onHandOff) parts.push(linkRow('お子さんに渡す（遊ぶ時間を決める）', onHandOff, { key: 'parent-handoff' }));
    if (onMissions) parts.push(linkRow('ミッションを選ぶ', onMissions, { key: 'parent-missions' }));
    parts.push(linkRow('設定（デジタル表示・難易度・進み具合の復元）', onSettings, { key: 'parent-settings' }));
    // #91：未登録のときだけ、登録するとどうなるかを一言。
    parts.push(linkRow('うちの じかん（家の定番の時刻3つ）', onHomeTimes, {
      key: 'parent-home-times', subtitle: homeTimesNote(store), subKey: 'p1-home-times-note',
    }));
    parts.push(linkRow('このアプリについて（プライバシー・クレジット）', onAbout, { key: 'parent-about' }));

    body.replaceChildren(...parts);
  }

  return {
    el: page.el,
    onShow() {
      // 保護者画面では BGM を止める。
      app.sound.stopBgm();
      render();
      // 保存が進んだら「オフライン」の1行だけ書きかえる。
      stopOffline = onOfflineChange(() => {
        const line = page.el.querySelector('[data-key="p1-offline"]');
        if (!line) return;
        line.textContent = offlineLine() ?? '';
        line.dataset.ready = offlineReady() ? '1' : '0';
      });
    },
    onHide() { stopOffline?.(); },
    onBack() { onClose(); },
    /** 確認用：描き直す。 */
    refresh: render,
  };
}

/** ?screen=parent_home_screen で開く確認用。 */
export function devScreen(app) {
  const noop = () => {};
  return parentHomeScreen(app, {
    onHandOff: noop, onMissions: noop, onSettings: noop, onAbout: noop, onHomeTimes: noop, onClose: noop,
  });
}
