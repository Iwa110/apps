// 画面の文字から、流す声の id の並びを決める（lib/sound/voice_text.dart を移したもの）。
//
// 1. 文全体が台本の文と同じなら、その id（voiceIdByText）。
// 2. 決まった形の文は部品に分ける。
// 3. それでもなければ、行ごとに 1・2 をためす。
// わからない文は声にしない（空の並び）。

import { voiceIdByText } from './voice_table.js';

const norm = (text) => text.replace(/\s+/gu, '');

/** 画面の文が台本と少しちがうもの（声は台本の文で流す）。 */
const alias = {
  'みじかいはりがさしているすうじをみてね': 'hint.hour',
  'ながいはりが12にいるとけいをさがそう': 'hint.exact',
  'ちょうどのとけいをぜんぶさがそう（ながいはりが12）': 'ch1.exact.q',
  // 第3章おやつの問い。専用の声（ずんだもん）を作るまでは「いまは なんじ？」の声で流す。
  'このとけいはなんじ？': 'common.now_btn',
};

const tableId = (n) => (Object.prototype.hasOwnProperty.call(voiceIdByText, n) ? voiceIdByText[n] : null);

const wakeRetry = /^もういちど。みじかいはりを(\d+)にあわせてね$/u;
const cardOk = /^できた！(\d+)じ！$/u;
const exactFound = /^(\d+)じちょうど！あと(\d)つ$/u;
const between = /^(.+)と(.+)のあいだだね$/u;
const dane = /^(.+?)だね。?(.*)$/u;
const setTo = /^(.+)にしてね$/u;
const repairTo = /^(.+)になおして$/u;
const beforeNext = /^みじかいはりはまだ(\d+)のてまえだよ。?$/u;
const yesTime = /^そう！(.+)$/u;
const timeLabel = /^(\d+)じ(?:(はん)|(\d+)[ふぷ]ん)?$/u;

/** 「3じ」「3じはん」「3じ 10ぷん」を 12時からの分にする。読めなければ null。 */
export function dialOfLabel(label) {
  const m = timeLabel.exec(norm(label));
  if (!m) return null;
  const h = parseInt(m[1], 10);
  if (h < 1 || h > 12) return null;
  const min = m[2] != null ? 30 : parseInt(m[3] ?? '0', 10);
  if (min < 0 || min >= 60) return null;
  return (h % 12) * 60 + min;
}

function hhmm(dial) {
  const h = Math.trunc(dial / 60) % 12;
  const m = dial % 60;
  return String(h === 0 ? 12 : h).padStart(2, '0') + String(m).padStart(2, '0');
}

/** 時刻の読みの id（time.HHMM、5分きざみ）。5分きざみでなければ null。 */
export function timeVoiceId(dial) {
  return dial % 5 === 0 ? `time.${hhmm(dial)}` : null;
}

/** C11 の「○と ○の あいだだね」の id。刻みは 60・30・5 分。 */
export function betweenVoiceId(from, to) {
  const d = (to - from) % (12 * 60);
  const step = d < 0 ? d + 12 * 60 : d;
  const kind = { 60: 'hour', 30: 'half', 5: 'five' }[step] ?? null;
  if (kind == null || from % step !== 0) return null;
  return `between.${kind}.${hhmm(from)}`;
}

/** text を流す声の id の並び。空行でつないだときは文ごとに決めて並べる。 */
export function voiceIdsFor(text) {
  if (text.includes('\n\n')) {
    return text.split('\n\n').flatMap((part) => voiceIdsFor(part));
  }
  const whole = one(norm(text));
  if (whole != null) return whole;
  const ids = [];
  for (const line of text.split('\n')) {
    const n = norm(line);
    if (!n) continue;
    ids.push(...(one(n) ?? []));
  }
  return ids;
}

const compact = (list) => list.filter((x) => x != null);

function hourVoice(hour) {
  const dial = dialOfLabel(`${hour}じ`);
  return dial == null ? null : timeVoiceId(dial);
}

function one(n) {
  const id = tableId(n) ?? alias[n] ?? null;
  if (id != null) return [id];
  const four = chapter4(n);
  if (four != null) return four;
  const five = chapter5(n);
  if (five != null) return five;
  let m = wakeRetry.exec(n);
  if (m) return ['ch1.wake.retry_a', `common.num.${m[1]}`, 'ch1.wake.retry_b'];
  m = cardOk.exec(n);
  if (m) return compact(['ch1.card.ok', hourVoice(m[1])]);
  m = exactFound.exec(n);
  if (m) return compact([hourVoice(m[1]), 'praise.exact_found', `ch1.exact.left${m[2]}`]);
  m = between.exec(n);
  if (m) {
    const a = dialOfLabel(m[1]);
    const b = dialOfLabel(m[2]);
    const bid = a == null || b == null ? null : betweenVoiceId(a, b);
    if (bid != null) return [bid];
  }
  m = dane.exec(n);
  if (m) {
    const head = minuteOrTime(m[1]);
    const rest = m[2] === '' ? [] : one(m[2]);
    if (head != null && rest != null) return [head, 'common.dane', ...rest];
  }
  m = setTo.exec(n);
  if (m) {
    const t = timeId(m[1]);
    if (t != null) return [t, 'ch3.stairs.q_b'];
  }
  m = repairTo.exec(n);
  if (m) {
    const t = timeId(m[1]);
    if (t != null) return [t, 'repair.q_b'];
  }
  m = beforeNext.exec(n);
  if (m) return ['ch3.snack.before_a', `common.num.${m[1]}`, 'ch3.snack.before_b'];
  m = yesTime.exec(n);
  if (m) {
    const t = timeId(m[1]);
    if (t != null) return ['ch3.snack.ok_a', t];
  }
  const t = timeId(n);
  return t == null ? null : [t];
}

/** 第4章の場面の名前 -> id の名前。 */
export const ch4SceneIds = Object.freeze({
  'おきる': 'wake',
  'あさごはん': 'breakfast',
  'でかける': 'leave',
  'おひるごはん': 'lunch',
  'おやつ': 'snack',
  'ばんごはん': 'dinner',
  'おふろ': 'bath',
  'ねる': 'sleep',
});

const parts = { 'あさ': 'morning', 'ひる': 'noon', 'よる': 'night' };
const scenePattern = Object.keys(ch4SceneIds).join('|');

const partTime = /^(あさ|ひる|よる)の(.+)$/u;
const dnAsk = /^(あさ|よる)の(\d+じ)はどっち？$/u;
const dnOk = /^そう！(.+)！$/u;
const dnWrong = /^そっちは(.+)だね$/u;
const houseAsk = new RegExp(`^(${scenePattern})は(.+)。とけいをあわせてね$`, 'u');
const houseOk = new RegExp(`^(${scenePattern})のじかん！$`, 'u');
const houseMore = /^もうすこし！(.+)だよ$/u;
const houseHint12 = /^ながいはりを12に、みじかいはりを(\d+)にあわせてね$/u;
const houseHintMin = /^ながいはりを(\d+)のところへ$/u;
const nextUp = new RegExp(`^このあとは(${scenePattern})だよ$`, 'u');
const ehonWhen = new RegExp(`^(${scenePattern})はなんじ？$`, 'u');
const ehonHint = new RegExp(`^みじかいはりをうごかして、(${scenePattern})のじかんにしよう$`, 'u');

function partTimeIds(n) {
  const m = partTime.exec(n);
  if (!m) return null;
  const t = timeId(m[2]);
  return t == null ? null : [`ch4.part.${parts[m[1]]}`, t];
}

function chapter4(n) {
  const next = nextUp.exec(n);
  if (next) return ['g4.next_a', `ch4.scene.${ch4SceneIds[next[1]]}`, 'ch4.house.dayo'];
  let m = dnAsk.exec(n);
  if (m) {
    const pt = partTimeIds(`${m[1]}の${m[2]}`);
    if (pt != null) return [...pt, 'ch4.dn.q_b'];
  }
  m = dnOk.exec(n);
  if (m) {
    const pt = partTimeIds(m[1]);
    if (pt != null) return ['ch3.snack.ok_a', ...pt];
  }
  m = dnWrong.exec(n);
  if (m) {
    const pt = partTimeIds(m[1]);
    if (pt != null) return ['ch4.dn.wrong', ...pt, 'common.dane'];
  }
  m = houseAsk.exec(n);
  if (m) {
    const pt = partTimeIds(m[2]);
    if (pt != null) return [`ch4.scene_wa.${ch4SceneIds[m[1]]}`, ...pt, 'ch4.house.q_b'];
  }
  m = houseOk.exec(n);
  if (m) return [`ch4.scene.${ch4SceneIds[m[1]]}`, 'ch4.house.ok'];
  m = houseMore.exec(n);
  if (m) {
    const pt = partTimeIds(m[1]);
    if (pt != null) return ['ch4.house.more', ...pt, 'ch4.house.dayo'];
  }
  m = houseHint12.exec(n);
  if (m) return ['ch4.house.hint12', `common.num.${m[1]}`, 'ch1.wake.retry_b'];
  m = houseHintMin.exec(n);
  if (m) return ['ch4.house.hint_a', `common.num.${m[1]}`, 'ch4.house.hint_b'];
  m = ehonWhen.exec(n);
  if (m) return [`ch4.scene_wa.${ch4SceneIds[m[1]]}`, 'ch4.ehon.when'];
  m = ehonHint.exec(n);
  if (m) return ['ch4.ehon.hint_a', `ch4.scene.${ch4SceneIds[m[1]]}`, 'ch4.ehon.hint_b'];
  return null;
}

function timeId(n) {
  const dial = dialOfLabel(n);
  return dial == null ? null : timeVoiceId(dial);
}

function minuteOrTime(n) {
  const id = tableId(n);
  if (id != null && id.startsWith('common.min.')) return id;
  return timeId(n);
}

/** 第5章の したくの名前＋「は」 -> id。 */
export const ch5TaskWaIds = Object.freeze({
  'おきる': 'ch4.scene_wa.wake',
  'きがえ': 'ch5.task_wa.change',
  'かおをあらう': 'ch5.task_wa.face',
  'あさごはん': 'ch4.scene_wa.breakfast',
  'はみがき': 'ch5.task_wa.teeth',
  'でかける': 'ch4.scene_wa.leave',
});

const taskPattern = Object.keys(ch5TaskWaIds).join('|');
const orderNext = new RegExp(`^(${taskPattern})は(.+)。つぎはどれ？$`, 'u');
const orderWrong = /^そっちは(.+)。もっとはやいのがあるよ$/u;
const fiveAsk = new RegExp(`^(${taskPattern})は(\\d+[ふぷ]ん)。おわるじかんまでながいはりをすすめよう$`, 'u');
const fiveWatch = /^すうじ(\d)つで(\d+[ふぷ]ん)。(.+)におわるね$/u;
const leaveWoke = /^(.+)におきたよ。?$/u;
const leaveAsk = /^でかけるのは(.+)。まにあう？$/u;
const leaveRecheck = /^もういちどみてみよう。おわりは(.+)、でかけるのは(.+)$/u;

function chapter5(n) {
  let m = orderNext.exec(n);
  if (m) {
    const t = timeId(m[2]);
    if (t != null) return [ch5TaskWaIds[m[1]], t, 'ch5.order.next_b'];
  }
  m = orderWrong.exec(n);
  if (m) {
    const t = timeId(m[1]);
    if (t != null) return ['ch4.dn.wrong', t, 'ch5.order.wrong_b'];
  }
  m = fiveAsk.exec(n);
  if (m) {
    const min = tableId(m[2]);
    if (min != null) return [ch5TaskWaIds[m[1]], min, 'ch5.five.ask_b'];
  }
  m = fiveWatch.exec(n);
  if (m) {
    const min = tableId(m[2]);
    const t = timeId(m[3]);
    if (min != null && t != null) return [`ch5.five.steps.${m[1]}`, min, t, 'ch5.five.end_b'];
  }
  m = leaveWoke.exec(n);
  if (m) {
    const t = timeId(m[1]);
    if (t != null) return [t, 'ch5.leave.woke_b'];
  }
  m = leaveAsk.exec(n);
  if (m) {
    const t = timeId(m[1]);
    if (t != null) return ['ch5.leave.leave_a', t, 'ch5.leave.ask_b'];
  }
  m = leaveRecheck.exec(n);
  if (m) {
    const a = timeId(m[1]);
    const b = timeId(m[2]);
    if (a != null && b != null) return ['ch5.leave.recheck_a', a, 'ch5.leave.leave_a', b];
  }
  return null;
}
