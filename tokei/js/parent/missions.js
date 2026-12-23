// 子どもへのミッション（lib/parent/missions.dart を移したもの）。

import { ehonTimeLabel } from '../play/ehon_play.js';

export const MissionWeight = Object.freeze({
  light: Object.freeze({ name: 'light', label: 'かるい' }),
  normal: Object.freeze({ name: 'normal', label: 'ふつう' }),
  heavy: Object.freeze({ name: 'heavy', label: 'しっかり' }),
});

export class Mission {
  constructor(weight, text, ask, { praise = '' } = {}) {
    this.weight = weight;
    /** 子どもに伝える文（ひらがな、分かち書き）。 */
    this.text = text;
    /** 保護者への声かけの例。 */
    this.ask = ask;
    /** できたときの ほめことば（C0）。 */
    this.praise = praise;
    Object.freeze(this);
  }
}

export const shitakuHyoUrl = 'https://harusakulab.com/shitaku-hyo.pdf';

export const missionsByChapter = Object.freeze({
  1: [
    new Mission(MissionWeight.light, 'いま おうちの とけいは なんじ？ みにいこう',
      '時計の前で「みじかい はりは どの すうじ？」と聞いてみてください。',
      { praise: 'おうちの とけいを みに いけたね！' }),
    new Mission(MissionWeight.normal, 'つぎの ○じ ちょうどに なったら、おしえてね',
      '○には次の「ちょうど」の時刻を入れて伝えてください。途中で「いま なんじ？」と聞くのも おすすめです。',
      { praise: 'ちょうどの じかんを おしえて くれたね！' }),
    new Mission(MissionWeight.heavy, 'あした おきたら、とけいを みて なんじか いってみよう',
      '朝、時計の前で「なんじ だった？」と聞いてみてください。読めなくても、見に行けたことをほめてください。',
      { praise: 'おきて とけいを みに いけたね！' }),
  ],
  2: [
    new Mission(MissionWeight.light, 'おうちの とけいの みじかい はりは、どの すうじの ちかく？',
      '「どの すうじと どの すうじの あいだ？」と聞いてみてください。',
      { praise: 'みじかい はりの すうじを みられたね！' }),
    new Mission(MissionWeight.normal, 'ながい はりが 6に きたら、おしえてね',
      '6に来たら「なんじはん かな？」と続けて聞いてみてください。',
      { praise: 'ながい はりが 6に きたら おしえて くれたね！' }),
    new Mission(MissionWeight.heavy, 'おふろの じかんに、みじかい はりが どこに あるか みてみよう',
      'お風呂の前に「みじかい はりは どこ？」と聞いてみてください。',
      { praise: 'おふろの じかんに とけいを みられたね！' }),
  ],
  3: [
    new Mission(MissionWeight.light, 'いまの じかんを、5ふんずつ かぞえて よんでみよう',
      'ながい はりの数字を指でたどりながら「5、10、15…」といっしょに数えてみてください。',
      { praise: '5ふんずつ かぞえて よめたね！' }),
    new Mission(MissionWeight.normal, 'ばんごはんの じかんを とけいで よんでみよう',
      'ごはんの前に「いま なんじ なんぷん？」と聞いてみてください。',
      { praise: 'ばんごはんの じかんを よめたね！' }),
    new Mission(MissionWeight.heavy, 'あした でかける じかんを とけいで たしかめよう',
      '出かける時刻を先に伝え、「あと どれくらい？」と時計を見て聞いてみてください。',
      { praise: 'でかける じかんを たしかめられたね！' }),
  ],
  4: [
    new Mission(MissionWeight.light, 'いまは あさ？ よる？',
      '時計と窓の外を見ながら「おひさま？ おつきさま？」と聞いてみてください。',
      { praise: 'あさか よるか わかったね！' }),
    new Mission(MissionWeight.normal, 'ねる じかんを とけいで たしかめよう',
      '寝る前に時計の前で「よるの なんじ？」と聞いてみてください。',
      { praise: 'ねる じかんを たしかめられたね！' }),
    new Mission(MissionWeight.heavy, 'あしたの おきる じかんと ねる じかんを、いっしょに きめよう',
      '「あさの 7じに おきるなら、みじかい はりは どこ？」と時計を指しながら決めてください。',
      { praise: 'おきる じかんと ねる じかんを きめられたね！' }),
  ],
  5: [
    new Mission(MissionWeight.light, 'あした、とけいを みてから きがえよう',
      '着替える前に「いま なんじ？」と時計を一緒に見てください。',
      { praise: 'とけいを みてから きがえられたね！' }),
    new Mission(MissionWeight.normal, 'したく ひょうを つかって あさの したく',
      `「したく ひょう」（${shitakuHyoUrl}）を印刷し、したくの時刻をお子さんと時計の針でかきこんでください。できたら まるを つけます。`,
      { praise: 'したく ひょうで したくが できたね！' }),
    new Mission(MissionWeight.heavy, 'でかける じかんまでに、ぜんぶ じぶんで できるかな',
      '出かける時刻を先に伝え、したくの合間に「あと なんぷん？」と時計を見て聞いてみてください。',
      { praise: 'でかける じかんまでに じぶんで できたね！' }),
  ],
});

export const ehonMissionPraise = 'えほんと おなじ じかんに できたね！';

/** C15 えほんのミッション（えほんが なければ null）。 */
export function ehonMission(book) {
  if (book == null || book.pages.length === 0) return null;
  const p = book.pages[0];
  const part = p.morning ? 'あさ' : 'よる';
  return new Mission(
    MissionWeight.normal,
    `えほんの ${part}の ${ehonTimeLabel(p.hour, p.minute)}の「${p.scene.label}」、ほんとうに できたかな`,
    `えほんでは「${p.scene.label}」を${p.label}にしました。その時刻に時計の前で「えほんと おなじ？」と聞いてみてください。`,
    { praise: ehonMissionPraise },
  );
}

export function missionsFor(chapter) { return missionsByChapter[chapter] ?? missionsByChapter[1]; }

/** ミッションの文から、ほめことばを探す（C0）。 */
export function missionPraiseFor(text) {
  if (text == null) return null;
  if (text.startsWith('えほんの ')) return ehonMissionPraise;
  for (const list of Object.values(missionsByChapter)) {
    for (const m of list) if (m.text === text && m.praise) return m.praise;
  }
  return null;
}

/** いま遊んでいる章（開いている中で いちばん後の章。Web 版は全部の章が遊べる）。 */
export function currentPlayChapter(store) {
  return Math.min(Math.max(store.unlockedChapter, 1), 5);
}
