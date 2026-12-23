// C12 できる ずかん の14枚と、開く条件・キラキラの条件（lib/zukan/zukan.dart を移したもの。DOM なし）。
//
// 企画（達成感と「また遊びたい」の作り方）：できることをカードにする。
// 正答（ヒントありも含む）の積み重ねで1枚ずつ開く（連続正解は条件にしない）。
// ヒントなしの正答が規定数たまると、そのカードがキラキラになる。点数・順位は出さない。
// 数えるのは ProgressStore の byActivityKind（あそび×読み方の種類）。
// Web 版は全部無料なので、有料（第4・5章）のカードも区別しない。開くのは遊んだときだけ。

export const zukanDefaultOpenAt = 5;
export const zukanDefaultSparkleAt = 12;

/**
 * できる ずかん の1枚。
 * number：1〜14（一覧のならび）。id：記録の鍵。title：カードの文（読み上げる）。
 * chapter：どの章で開くカードか（10枚目は 0＝章によらない）。
 * sources：数える元 [あそび, 読み方の種類（null ならすべて）] の並び。
 * openAt：開くのに必要な正答数（ヒントありも含む）。sparkleAt：キラキラに必要な、ヒントなしの正答数。
 */
function card(number, id, title, chapter, sources, { openAt = zukanDefaultOpenAt, sparkleAt = zukanDefaultSparkleAt } = {}) {
  return Object.freeze({ number, id, title, chapter, sources: Object.freeze(sources), openAt, sparkleAt });
}

export const zukanCards = Object.freeze([
  card(1, 'read_hour', 'なんじ ちょうどが よめる', 1, [['find_exact', 'hour'], ['which_time', 'hour']]),
  // v1.2：声・絵・こわれた時計に合わせる〜じちょうども数える。
  card(2, 'set_hour', 'なんじ ちょうどに はりを あわせられる', 1,
    [['wake_sleep', null], ['voice_clock', 'hour'], ['picture_clock', 'hour'], ['clock_repair', 'hour']]),
  // v1.2：デジタル まね（デジタル表示を見てアナログに合わせる）も数える。
  card(3, 'digital', 'デジタルと アナログを むすべる', 1, [['card_match', null], ['which_time', null], ['digital_copy', null]]),
  card(4, 'round60', 'ながい はりは 60ぷんで ひとまわり', 2, [['hand_walk', null]], { openAt: 3, sparkleAt: 8 }),
  card(5, 'read_half', 'なんじはんが よめる', 2, [['half_sort', 'half'], ['which_time', 'half']]),
  card(6, 'half_short', 'はんの みじかい はりは すうじの あいだ', 2, [['short_where', 'half']]),
  card(7, 'count5', '5ふんずつ かぞえられる', 3, [['five_stairs', null]]),
  card(8, 'read_five', '5ふんきざみが よめる', 3, [['snack_time', 'five'], ['which_time', 'five']]),
  // v1.2：5分きざみは第3章の答えだけ（kind が five）。
  card(9, 'set_five', '5ふんきざみに あわせられる', 3,
    [['train_time', null], ['voice_clock', 'five'], ['digital_copy', 'five'], ['clock_repair', 'five']]),
  // A#102：時計のない家（見本の時計）でも開くので「おうちの」を外す。
  card(10, 'now', 'とけいを みて いまの じかんを あわせられる', 0, [['now_time', null]], { openAt: 3, sparkleAt: 6 }),
  card(11, 'day_night', 'あさと よるの おなじ じかんが わかる', 4, [['day_night', null]]),
  // P8 の時刻は3つなので、開く・キラキラの数を少なめにする。
  card(12, 'home_time', 'おうちの じかんに はりを あわせられる', 4, [['house_schedule', null]], { openAt: 3, sparkleAt: 6 }),
  card(13, 'shitaku_order', 'したくを じかんの じゅんに ならべられる', 5, [['shitaku_order', null]]),
  card(14, 'five_long', '5ふんの ながさが わかる', 5, [['five_minutes', null], ['leave_time', null]]),
]);

/** カードの状態。locked：まだ（一覧では「？」）。open：開いた。sparkle：ヒントなしの正答がたまってキラキラ。 */
export const ZukanState = Object.freeze({ locked: 'locked', open: 'open', sparkle: 'sparkle' });

/** 新しいカードを見せるときの声。 */
export const zukanNewSentence = 'あたらしい ずかんが ひらいたよ';
/** 全部開いたときの文（C12 の上）。 */
export const zukanAllSentence = 'ぜんぶ あつめた！';

export const zukanCardById = (id) => zukanCards.find((c) => c.id === id) ?? null;

/** card の数を store から数える。{ correct, correctNoHint }。 */
export function zukanCountOf(card, store) {
  let correct = 0;
  let noHint = 0;
  for (const [key, t] of store.byActivityKind) {
    const i = key.indexOf(':');
    if (i < 0) continue;
    const activity = key.slice(0, i);
    const kind = key.slice(i + 1);
    if (card.sources.some(([a, k]) => a === activity && (k == null || k === kind))) {
      correct += t.correct;
      noHint += t.correctNoHint;
    }
  }
  return { correct, correctNoHint: noHint };
}

/** card のいまの状態。キラキラは開いていることが前提（ヒントなしも正答なので必ず開いている）。 */
export function zukanStateOf(card, store) {
  const c = zukanCountOf(card, store);
  if (c.correct < card.openAt) return ZukanState.locked;
  if (c.correctNoHint >= card.sparkleAt) return ZukanState.sparkle;
  return ZukanState.open;
}

/** 開いている（キラキラもふくむ）カードの id。 */
export function openZukanIds(store) {
  return new Set(zukanCards.filter((c) => zukanStateOf(c, store) !== ZukanState.locked).map((c) => c.id));
}

/** 14枚とも開いているか（「ぜんぶ あつめた！」）。 */
export function zukanAllOpen(store) {
  return zukanCards.every((c) => zukanStateOf(c, store) !== ZukanState.locked);
}

/** 開いたカードの日時を記録する。いま開いていて記録がないカードを now で記録し、そのカードを返す。 */
export function syncZukan(store, now) {
  const added = [];
  const opened = store.zukanOpened;
  for (const c of zukanCards) {
    if (opened.has(c.id)) continue;
    if (zukanStateOf(c, store) === ZukanState.locked) continue;
    store.markZukanOpened(c.id, now);
    added.push(c);
  }
  return added;
}

/**
 * 区切り（C5・ミニゲームのごほうび画面）で見せる、新しく開いたカード。
 * 返したカードは「見せた」と記録する（次の区切りでは出さない）。遊びの途中では呼ばない。
 */
export function takeNewZukan(store, now) {
  syncZukan(store, now);
  const opened = store.zukanOpened;
  const seen = store.zukanSeen;
  const cards = zukanCards.filter((c) => opened.has(c.id) && !seen.has(c.id));
  store.markZukanSeen(cards.map((c) => c.id));
  return cards;
}

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** day と同じ日に開いたカード（P2「きょう ひらいた ずかん」）。 */
export function zukanOpenedOn(store, day) {
  syncZukan(store, day);
  const opened = store.zukanOpened;
  return zukanCards.filter((c) => opened.has(c.id) && sameDay(opened.get(c.id), day));
}

/** カードの絵の時刻（そのカードの読み方の例。lib/home/zukan_screen.dart の zukanExampleTime）。 */
export function zukanExampleTime(id) {
  return {
    read_hour: [3, 0],
    set_hour: [7, 0],
    digital: [8, 0],
    round60: [4, 0],
    read_half: [3, 30],
    half_short: [8, 30],
    count5: [3, 15],
    read_five: [8, 25],
    set_five: [10, 45],
    day_night: [7, 0],
    home_time: [6, 30],
    shitaku_order: [7, 20],
    five_long: [7, 45],
  }[id] ?? [10, 10];
}
