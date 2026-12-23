// P1 保護者ホームに出す数字と文をまとめる（lib/parent/parent_summary.dart と
// parent_home.dart の画面に頼らない所を移したもの）。DOM を使わない。
//
// ヒントの使用回数は Web 版では ProgressStore の中（store.hintCountOf）。

import { dayKey } from '../progress/progress_store.js';
import { endCutKey, endBreakKey } from './settings_keys.js';

/** あそびの名前（記録のキー）と、保護者向けの呼び名。 */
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

/** 章の呼び名（P1 の進み具合）。 */
export const chapterNames = Object.freeze({
  1: '第1章 みじかい はりの おしごと（〜時）',
  2: '第2章 ながい はりは ひとまわり（〜時半）',
  3: '第3章 5ふんずつ すすもう（5分きざみ）',
  4: '第4章 いちにちは 24じかん（あさ・よる）',
  5: '第5章 あさの したく（5ふんの ながさ）',
});

/** #148：章ごとの学びと、家での声かけ（P1 の「いま れんしゅう中」）。 */
export const chapterTalks = Object.freeze({
  1: '第1章：ちょうど（みじかい はりの すうじで「なんじ」）。家では「みじかい はりが 7だね。7じだね」と声をかけて',
  2: '第2章：はん（みじかい はりは すうじと すうじの あいだ）。家では「ながい はりが 6だね」と声をかけて',
  3: '第3章：5ふんずつ（ながい はりは すうじ 1つで 5ふん）。家では「ながい はりが 2だから 10ぷんだね」と声をかけて',
  4: '第4章：あさと よる（みじかい はりは 1にちに 2かい まわる）。家では「あさの 7じだね」「よるの 7じだね」と声をかけて',
  5: '第5章：5ふんの ながさ（したくを とけいで すすめる）。家では「ながい はりが すうじ 1つ すすむまでに きがえようね」と声をかけて',
});

/** 全部の章を終えたあとの1行。 */
export const allChaptersDoneTalk =
  '第1章から第5章まで おわりました。家では「いま なんじ？」と、いっしょに とけいを 見てみてください。';

/**
 * P1 に出す1行。current はいま練習している章（Web 版は全部の章が遊べる）。
 * まだ何も遊んでいなければ「これから」、第5章まで終えたら allChaptersDoneTalk。
 */
export function chapterTalkLine(store, current) {
  const count = Object.keys(chapterTalks).length;
  if (store.unlockedChapter > count) return allChaptersDoneTalk;
  const notStarted = store.unlockedChapter === 1 && store.lastDone == null && store.byActivity.size === 0;
  const talk = chapterTalks[current] ?? chapterTalks[1];
  return notStarted ? `これから ${talk}` : talk;
}

/** 章の状態。 */
export const ChapterState = Object.freeze({ locked: 'locked', open: 'open', done: 'done' });

/** 章の状態の呼び名（P1 の進み具合）。 */
export const chapterStateLabels = Object.freeze({ done: 'できた', open: 'あそんでいる', locked: 'まだ' });

/** 音の切りかえの名前（lib/parent/settings_keys.dart の SoundKind.label）。鍵は js/sound/sound.js の SoundKind。 */
export const soundLabels = Object.freeze({
  sound_voice: 'こえ（案内・ほめことば）',
  sound_se: 'こうかおん',
  sound_bgm: 'おんがく（BGM）',
});

/**
 * できる ずかん のカード（lib/zukan/zukan.dart の id と文だけ。R#34 の「できるように なったこと」で使う）。
 * ずかんを Web に移したら、そちらの一覧に置きかえる。
 */
export const zukanCardTitles = Object.freeze([
  ['read_hour', 'なんじ ちょうどが よめる'],
  ['set_hour', 'なんじ ちょうどに はりを あわせられる'],
  ['digital', 'デジタルと アナログを むすべる'],
  ['round60', 'ながい はりは 60ぷんで ひとまわり'],
  ['read_half', 'なんじはんが よめる'],
  ['half_short', 'はんの みじかい はりは すうじの あいだ'],
  ['count5', '5ふんずつ かぞえられる'],
  ['read_five', '5ふんきざみが よめる'],
  ['set_five', '5ふんきざみに あわせられる'],
  ['now', 'とけいを みて いまの じかんを あわせられる'],
  ['day_night', 'あさと よるの おなじ じかんが わかる'],
  ['home_time', 'おうちの じかんに はりを あわせられる'],
  ['shitaku_order', 'したくを じかんの じゅんに ならべられる'],
  ['five_long', '5ふんの ながさが わかる'],
].map(([id, title]) => Object.freeze({ id, title })));

/** 苦手な時刻の1行。key は '3:30' の形。 */
export class WeakTime {
  constructor(key, tally) {
    this.key = key;
    this.tally = tally;
    Object.freeze(this);
  }
  get tries() { return this.tally.correct + this.tally.wrong; }
  get wrongRate() { return this.tries === 0 ? 0 : this.tally.wrong / this.tries; }
}

export class ParentSummary {
  /** 苦手に数えるのに必要な回答数（1回のまちがいだけで苦手にしない）。 */
  static minTriesForWeak = 2;
  /** 苦手として出す数。 */
  static weakCount = 3;
  /** ヒントが多いとみなす回数（1つのあそびで）。 */
  static manyHints = 10;

  /** 前回、あそびの途中で時間が来て終えたとき（C7b）の声かけ例。 */
  static cutHint =
    '前回は途中で時間が来て、つづきを見ながら終わりました。時計を見て自分で終われたことをほめ、「つぎは どうなるかな？」と次を楽しみにする声をかけてみてください。';

  /** 前回、区切りまで遊んでから時間が来て終えたとき（H2 金色のカード）の声かけ例。 */
  static breakHint =
    '前回は区切りまで遊んでから時間が来て、金色のカードで終わりました。「きょうは どこまで できた？」と聞いて、お子さんに話してもらってください。';

  /** @param store ProgressStore（ヒントの回数も持つ） */
  constructor(store) {
    this.store = store;
  }

  chapterState(chapter) {
    const u = this.store.unlockedChapter;
    if (chapter < u) return ChapterState.done;
    if (chapter === u) return ChapterState.open;
    return ChapterState.locked;
  }

  get totalCorrect() { let n = 0; for (const t of this.store.byActivity.values()) n += t.correct; return n; }
  get totalWrong() { let n = 0; for (const t of this.store.byActivity.values()) n += t.wrong; return n; }

  /** 全体の正答率（0〜100）。答えがなければ null。 */
  get correctPercent() { return ParentSummary.percent(this.totalCorrect, this.totalWrong); }

  static percent(correct, wrong) {
    const n = correct + wrong;
    return n === 0 ? null : Math.round(correct * 100 / n);
  }

  /** まちがいの割合が高い時刻（まちがいが1回以上、回答 minTriesForWeak 回以上）。多い順に weakCount 個。 */
  get weakTimes() {
    const list = [];
    for (const [k, v] of this.store.byTime) {
      if (v.wrong > 0 && v.correct + v.wrong >= ParentSummary.minTriesForWeak) list.push(new WeakTime(k, v));
    }
    // Dart の List.sort は安定でないが、同じ割合・同じ回数なら記録の順のままにする。
    list.sort((a, b) => (b.wrongRate - a.wrongRate) || (b.tally.wrong - a.tally.wrong));
    return list.slice(0, ParentSummary.weakCount);
  }

  hintCountOf(activity) { return this.store.hintCountOf(activity); }

  get totalHints() { return Object.keys(activityNames).reduce((s, a) => s + this.hintCountOf(a), 0); }

  /** 声かけのヒント（進み具合に合わせた短い文、1〜2つ）。 */
  get coachingHints() {
    const out = [];
    // 前回の終わり方（v1.1）に合わせた声かけ例を先に出す。
    if (this.store.flag(endCutKey, false)) {
      out.push(ParentSummary.cutHint);
    } else if (this.store.flag(endBreakKey, false)) {
      out.push(ParentSummary.breakHint);
    }
    const weak = this.weakTimes;
    if (weak.length) {
      const [h, m] = weak[0].key.split(':');
      const read = m === '00' ? `${h}時` : m === '30' ? `${h}時半` : `${h}時${parseInt(m, 10)}分`;
      // R#34：「苦手」でなく「れんしゅう中」と言う。
      out.push(`いま ${read}を れんしゅう中です。おうちの時計が${read}のとき「みじかい はりは どこかな？」と、いっしょに指さしてみてください。`);
    }
    if (Object.keys(activityNames).some((a) => this.hintCountOf(a) >= ParentSummary.manyHints)) {
      out.push('ヒントをよく使っています。答えを言う代わりに「ながい はりは どこ？」と針を指さすだけにしてみてください。');
    }
    if (this.chapterState(1) === ChapterState.done && out.length < 2) {
      out.push('第1章ができました。「つぎの ○時 ちょうどに なったら おしえてね」と頼むと、時計を見るきっかけになります。');
    }
    if (out.length === 0) {
      out.push('はじめは、いっしょに画面を見ながら「みじかい はりは どこかな？」と声をかけてみてください。');
    }
    return out.slice(0, 2);
  }

  /** R#34：できるように なったこと（終えた章の名前と、開いた ずかんのカード）。 */
  get grown() {
    const opened = this.store.zukanOpened;
    const chapters = Object.entries(chapterNames)
      .filter(([c]) => this.chapterState(Number(c)) === ChapterState.done)
      .map(([, name]) => name);
    const cards = zukanCardTitles.filter((c) => opened.has(c.id));
    return { chapters, cards };
  }

  /** 「いま れんしゅう中」の苦手の行（なければ「いまのところ ありません」）。 */
  get weakText() {
    const weak = this.weakTimes;
    if (!weak.length) return 'いまのところ ありません';
    return weak.map((w) => `${w.key}（${w.tries}回のうち ${w.tally.wrong}回 まよった）`).join('\n');
  }

  /** くわしい記録の正答率の行。 */
  get percentText() {
    const p = this.correctPercent;
    return p == null ? 'まだ記録がありません' : `${p}%（正解 ${this.totalCorrect}・まちがい ${this.totalWrong}）`;
  }
}

/** 遊んだ日か（分か章の記録がある）。 */
const played = (r) => r != null && (r.minutes > 0 || r.chapter != null);

/** A#111：「きょう：12分・第2章・自分で おしまい ◎」。 */
export function todayLine(store, now) {
  const today = store.days.get(dayKey(now));
  if (!played(today)) return 'きょう：まだ あそんでいません';
  return [
    `きょう：${today.minutes}分`,
    ...(today.chapter != null ? [`第${today.chapter}章`] : []),
    today.selfEnd ? '自分で おしまい ◎' : 'おしまいは おうちの人と',
  ].join('・');
}

/** この7日の点の色（自分で おしまい＝緑、遊んだ＝うすい灰色、遊ばない＝null でわくだけ）。 */
export const dayDotColors = Object.freeze({ selfEnd: '#5FB088', played: '#E4E0D8' });

/** A#111：この7日（古い順）。{ key, color }。 */
export function weekDots(store, now) {
  const days = store.days;
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const r = days.get(dayKey(d));
    const color = r != null && r.selfEnd ? dayDotColors.selfEnd : played(r) ? dayDotColors.played : null;
    out.push({ key: dayKey(d), color });
  }
  return out;
}

/** #91：うちの じかん が未登録のときだけの一言（登録してあれば null）。 */
export function homeTimesNote(store) {
  return store.homeTimes.length === 0 ? '登録すると、お子さんの家の時間で遊べます' : null;
}
