// P5 設定（lib/parent/settings_screen.dart を移したもの。保護者の画面）。
// 音（Flutter 版は P1 にあった3つの切りかえ）、デジタル表示、保護者ゲートの形、おうちの とけい、
// あそびごとの難易度、進み具合の復元、記録の書き出しと読み込み（Web 版で足したもの）。
// Web 版にないもの：購入・復元の行。「消音スイッチを ロックする」の行は、iPhone の Safari で
// 効くかを確かめてから残すか決める（docs/web-design.md）。それまでは出さない。

import { Difficulty } from '../progress/difficulty.js';
import { ProgressStore, dayKey } from '../progress/progress_store.js';
import { SoundKind } from '../sound/sound.js';
import {
  showDigitalKey, gateKanjiKey, trialShortWhereKey, homeClockSetKey, homeClockDigitalKey, homeClockNoneKey,
} from '../parent/settings_keys.js';
import {
  parentPage, h, note, head, divider, switchRow, segmented, button, confirmDialog, toast, copyText,
} from '../parent/parent_ui.js';

/** 音の切りかえ（lib/parent/settings_keys.dart の SoundKind の label）。 */
export const soundRows = Object.freeze([
  { kind: SoundKind.voice, label: 'こえ（案内・ほめことば）' },
  { kind: SoundKind.se, label: 'こうかおん' },
  { kind: SoundKind.bgm, label: 'おんがく（BGM）' },
]);

/** 難易度を選べるあそび（第1章の3つ・第2章あそび②・第3章の3つ・第4章あそび②③・第5章の3つ・ひろば）。 */
export const difficultyActivities = Object.freeze([
  'wake_sleep', 'card_match', 'find_exact', 'short_where', 'five_stairs', 'train_time', 'snack_time',
  'day_night', 'house_schedule', 'shitaku_order', 'five_minutes', 'leave_time', 'which_time',
  'voice_clock', 'clock_repair', 'picture_clock', 'digital_copy',
]);

/** あそびの呼び名（lib/parent/parent_summary.dart の activityNames）。 */
export const activityNames = Object.freeze({
  wake_sleep: 'おきる・ねる（第1章 あそび1）',
  card_match: 'カードあわせ（第1章 あそび2）',
  find_exact: 'ちょうど さがし（第1章 あそび3）',
  short_where: 'みじかい はりは どこ？（第2章 あそび2）',
  half_sort: '〜じと 〜じはんの しわけ（第2章 あそび3）',
  five_stairs: '5とびの かいだん（第3章 あそび1）',
  train_time: 'でんしゃの じかん（第3章 あそび2）',
  snack_time: 'おやつの じかん（第3章 あそび3）',
  ehon: 'じぶんの 1にち えほん（第4章 あそび1）',
  day_night: 'あさの7じ・よるの7じ（第4章 あそび2）',
  house_schedule: 'うちの じかんわり（第4章 あそび3）',
  shitaku_order: 'したくの じゅんばん（第5章 あそび1）',
  five_minutes: '5ふんって どれくらい？（第5章 あそび2）',
  leave_time: 'でかける じかんに まにあう？（第5章 あそび3）',
  now_time: 'いまは なんじ？',
  which_time: 'どの じこく？（とけいひろば）',
  voice_clock: 'こえで とけい（とけいひろば）',
  clock_repair: 'とけいなおし やさん（とけいひろば）',
  picture_clock: 'えで とけい（とけいひろば）',
  digital_copy: 'デジタル まね（とけいひろば）',
});

/** 章の呼び名（lib/parent/parent_summary.dart の chapterNames）。 */
export const chapterNames = Object.freeze({
  1: '第1章 みじかい はりの おしごと（〜時）',
  2: '第2章 ながい はりは ひとまわり（〜時半）',
  3: '第3章 5ふんずつ すすもう（5分きざみ）',
  4: '第4章 いちにちは 24じかん（あさ・よる）',
  5: '第5章 あさの したく（5ふんの ながさ）',
});
const chapterCount = Object.keys(chapterNames).length;

/** おうちの とけい（lib/asobi/now_time_play.dart の HomeClock）。 */
export const HomeClock = Object.freeze({ analog: 'analog', digital: 'digital', none: 'none' });

/** 選んであれば その とけい、まだなら null。 */
export function homeClockOf(store) {
  if (!store.flag(homeClockSetKey, false)) return null;
  if (store.flag(homeClockNoneKey, false)) return HomeClock.none;
  if (store.flag(homeClockDigitalKey, false)) return HomeClock.digital;
  return HomeClock.analog;
}

export function saveHomeClock(store, clock) {
  store.setFlag(homeClockSetKey, true);
  store.setFlag(homeClockDigitalKey, clock === HomeClock.digital);
  store.setFlag(homeClockNoneKey, clock === HomeClock.none);
}

const clampChapter = (c) => Math.min(Math.max(c, 1), chapterCount);

/** #38：復元の前に見せる文。 */
export function restoreMessage({ chapterBefore, chapter, shopsBefore, shops }) {
  return `第${chapterBefore}章まで → 第${chapter}章まで に戻します。ずかん・えほんは そのままです`
    + (shopsBefore === shops ? '' : `\nとけいひろばのお店：${shopsBefore}軒 → ${shops}軒`);
}

/** 書き出すファイルの名前。例 'tokei-kiroku-2026-12-22.json'。 */
export function exportFileName(at) {
  return `tokei-kiroku-${dayKey(at)}.json`;
}

/**
 * 読み込む文字の中身のあらまし（確かめの窓に出す）。読めなければ null。
 * storage.js の importText と同じく、JSON で v が 1 のものだけ読む。
 */
export function importSummary(text) {
  let json;
  try {
    json = JSON.parse(String(text).trim());
  } catch {
    return null;
  }
  if (json == null || typeof json !== 'object' || Array.isArray(json) || json.v !== 1) return null;
  const s = ProgressStore.fromJson(json);
  return { chapter: clampChapter(s.unlockedChapter), shops: s.shopCount, missionDone: s.missionDoneCount };
}

/** 置きかえる前に見せる文。 */
export function importMessage(current, incoming) {
  return `いまの記録（第${current.chapter}章まで、とけいひろばのお店${current.shops}軒）を、`
    + `読み込む記録（第${incoming.chapter}章まで、お店${incoming.shops}軒）に置きかえます。`
    + 'いまの記録は戻せません。';
}

export const importFailedText = '読み込めませんでした。このアプリで書き出した記録か確かめてください。';

/** 記録を読み込む（store.importText があれば それを使う）。読めれば true。 */
export function importInto(store, text) {
  if (typeof store.importText === 'function') return store.importText(String(text).trim());
  return false;
}

/** 記録を書き出す文字。 */
export function exportOf(store) {
  return typeof store.exportText === 'function' ? store.exportText() : JSON.stringify(store.toJson());
}

/**
 * @param {object} o onClose（閉じる）・devTools（「みじかい はりは どこ？」の検証の切りかえを出すか。
 *   Flutter 版の showDevTools にあたる。ふだんは出さない）・now（ファイル名の日付。テスト用）
 */
export function settingsScreen(app, { onClose, devTools = false, now = () => new Date() } = {}) {
  const store = app.store;
  const { el, body } = parentPage('settings', '設定', { onClose: () => onClose?.() });
  let chapter;
  let shops;
  let restored = false;
  let exported = null; // 書き出した文字（コピーできなかったとき選べるように出す）

  const flagRow = (id, key, fallback, title, subtitle, after = null) => switchRow({
    id, title, subtitle,
    get: () => store.flag(key, fallback),
    set: (v) => { store.setFlag(key, v); after?.(); },
  });

  function soundPart() {
    const out = [head('音')];
    const n = note('音量は端末の音量ボタンで変えられます。消音スイッチ（マナーモード）が入っていると声も鳴りません。');
    n.dataset.key = 'p5-volume-note';
    out.push(n);
    for (const r of soundRows) {
      out.push(flagRow(`p5-${r.kind.key}`, r.kind.key, true, r.label, null, () => app.sound.applySettings()));
    }
    return out;
  }

  function displayPart() {
    const out = [
      flagRow('p5-digital', showDigitalKey, false, '時計の下にデジタル表示を出す',
        'おきる・ねる、いまは なんじ？、おはなしの時計に「7:00」のように出します'),
      flagRow('p5-gate-kanji', gateKanjiKey, false, '保護者の確認を「漢数字を順に押す」にする',
        'OFF のときは かけ算（6〜9の段）です。ON にすると「七・四・九」のような漢数字を見て、数字を順に押します'),
    ];
    // A#102：「いまは なんじ？」で使う おうちの とけい。
    const hc = h('div', 'parent-block');
    hc.append(
      h('div', 'parent-switch-title', 'おうちの とけい（「いまは なんじ？」）'),
      note('お子さまが最初に選びます。ここで変えられます。「ない」のときは、アプリの小さな時計を見本にします'),
      segmented({
        id: 'p5-home-clock',
        label: 'おうちの とけい',
        options: [
          { value: HomeClock.analog, label: '針の時計' },
          { value: HomeClock.digital, label: '数字の時計' },
          { value: HomeClock.none, label: 'ない' },
        ],
        selected: homeClockOf(store),
        onSelect: (v) => saveHomeClock(store, v),
      }),
    );
    out.push(hc);
    // R#32：検証の切りかえは試遊の版だけ。
    if (devTools) {
      out.push(flagRow('p5-trial', trialShortWhereKey, true, '「みじかい はりは どこ？」を検証のしかたで遊ぶ',
        '第2章のあそびで、ヒントを出さず、1問ごとに選んだ場所と押した回数を記録します（保護者の方へ に出ます）'));
    }
    return out;
  }

  function difficultyPart() {
    const out = [head('難易度'), note('ふだんは自動で変わります（まちがえると やさしく、ヒントなしで3回続けて正解すると むずかしく）。')];
    for (const a of difficultyActivities) {
      const b = h('div', 'parent-block');
      b.appendChild(h('div', 'parent-label', activityNames[a] ?? a));
      b.appendChild(segmented({
        id: `p5-diff-${a}`,
        label: activityNames[a] ?? a,
        options: [
          { value: Difficulty.easy, label: 'やさしい' },
          { value: Difficulty.normal, label: 'ふつう' },
          { value: Difficulty.hard, label: 'むずかしい' },
        ],
        selected: store.difficultyOf(a),
        onSelect: (v) => store.setDifficulty(a, v),
      }));
      out.push(b);
    }
    return out;
  }

  function select(id, label, options, value, onChange) {
    const wrap = h('label', 'parent-select-row');
    wrap.appendChild(h('span', '', label));
    const s = document.createElement('select');
    s.className = 'parent-select';
    s.dataset.key = id;
    for (const o of options) {
      const opt = document.createElement('option');
      opt.value = String(o.value);
      opt.textContent = o.label;
      s.appendChild(opt);
    }
    s.value = String(value);
    s.addEventListener('change', () => onChange(Number(s.value)));
    wrap.appendChild(s);
    return wrap;
  }

  function restorePart() {
    const out = [head('進み具合の復元'), note('機種変更などで記録が消えたときに、手で戻せます。正答率などの記録は戻りません。')];
    out.push(select('p5-chapter', '開いている章',
      Object.keys(chapterNames).map((k) => ({ value: Number(k), label: `第${k}章まで` })),
      chapter, (v) => { chapter = v; }));
    const shopOpts = [];
    for (let n = ProgressStore.firstShops; n <= ProgressStore.maxShops; n++) shopOpts.push({ value: n, label: `${n}軒` });
    out.push(select('p5-shops', 'とけいひろばのお店', shopOpts, shops, (v) => { shops = v; }));
    const row = h('div', 'parent-actions');
    row.appendChild(button('この内容で戻す', confirmRestore, { id: 'p5-restore' }));
    out.push(row);
    if (restored) {
      const ok = h('p', 'parent-ok', '戻しました。');
      ok.setAttribute('role', 'status');
      out.push(ok);
    }
    return out;
  }

  /** #38：書きかえる前に、何が変わるかを見せて確かめる。 */
  async function confirmRestore() {
    restored = false;
    const msg = restoreMessage({
      chapterBefore: clampChapter(store.unlockedChapter), chapter, shopsBefore: store.shopCount, shops,
    });
    const ok = await confirmDialog(msg, { okLabel: '戻す', cancelLabel: 'やめる' });
    if (!ok) { render(); return; }
    store.restoreProgress({ chapter, shops });
    restored = true;
    render();
  }

  function download(text) {
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName(now());
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function doImport(text) {
    const incoming = importSummary(text);
    if (!incoming) { toast(importFailedText, 4000); return false; }
    const current = { chapter: clampChapter(store.unlockedChapter), shops: store.shopCount };
    const ok = await confirmDialog(importMessage(current, incoming), { okLabel: '置きかえる', cancelLabel: 'やめる', danger: true });
    if (!ok) return false;
    if (!importInto(store, text)) { toast(importFailedText, 4000); return false; }
    await app.sound.applySettings();
    reset();
    exported = null;
    render();
    toast('読み込みました。');
    return true;
  }

  function backupPart() {
    const out = [head('記録の書き出しと読み込み'),
      note('ブラウザが保存データを片付けると、記録が消えることがあります。書き出したファイルを残しておくと、読み込んで戻せます。記録はこの端末の中だけにあり、どこにも送りません。')];
    const row = h('div', 'parent-actions');
    row.appendChild(button('ファイルに書き出す', () => {
      exported = exportOf(store);
      download(exported);
    }, { id: 'p5-export' }));
    row.appendChild(button('文字をコピー', async () => {
      exported = exportOf(store);
      if (await copyText(exported)) {
        toast('コピーしました');
      } else {
        toast('コピーできませんでした。下の文字を選んで写してください', 4000);
        render();
      }
    }, { id: 'p5-copy' }));
    out.push(row);
    if (exported != null) {
      const ta = document.createElement('textarea');
      ta.className = 'parent-text';
      ta.readOnly = true;
      ta.rows = 3;
      ta.value = exported;
      ta.dataset.key = 'p5-export-text';
      ta.setAttribute('aria-label', '書き出した記録');
      ta.addEventListener('focus', () => ta.select());
      out.push(ta);
    }

    const file = document.createElement('input');
    file.type = 'file';
    file.accept = '.json,.txt,application/json,text/plain';
    file.className = 'parent-file';
    file.dataset.key = 'p5-import-file';
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      file.value = '';
      if (!f) return;
      let text = '';
      try { text = await f.text(); } catch { text = ''; }
      await doImport(text);
    });
    const row2 = h('div', 'parent-actions');
    row2.appendChild(button('ファイルから読み込む', () => file.click(), { id: 'p5-import' }));
    out.push(file, row2);

    const paste = document.createElement('textarea');
    paste.className = 'parent-text';
    paste.rows = 3;
    paste.placeholder = 'コピーした記録の文字をここに貼り付けます';
    paste.dataset.key = 'p5-paste';
    paste.setAttribute('aria-label', '読み込む記録の文字');
    const row3 = h('div', 'parent-actions');
    row3.appendChild(button('貼り付けた文字を読み込む', () => doImport(paste.value), { id: 'p5-paste-import' }));
    out.push(paste, row3);
    return out;
  }

  function reset() {
    chapter = clampChapter(store.unlockedChapter);
    shops = store.shopCount;
    restored = false;
  }

  function render() {
    const y = window.scrollY;
    body.replaceChildren(
      ...soundPart(), divider(),
      ...displayPart(), divider(),
      ...difficultyPart(), divider(),
      ...restorePart(), divider(),
      ...backupPart(),
    );
    window.scrollTo(0, y);
  }
  reset();
  render();

  return {
    el,
    onShow() { window.scrollTo(0, 0); },
    onHide() {},
    onBack() { onClose?.(); },
  };
}

/** 開発用：?screen=settings_screen */
export function devScreen(app) {
  return settingsScreen(app, { onClose: () => {} });
}
