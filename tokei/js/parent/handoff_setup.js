// H1 手渡し画面の進み方（lib/parent/handoff_setup_screen.dart の画面に頼らない所を移したもの）。DOM を使わない。

import { appNow } from '../clock/app_now.js';
import { PlaySession, session } from '../ending/ending_play.js';

/** H1 の色（試遊1 #9：アプリの色にそろえる）。地は生成り、上の帯は黄色、保護者のボタンは紫。 */
export const h1Cream = '#FBF3E4';
export const h1Yellow = '#FFE9B8';
export const h1Purple = '#5B3FA0';

/** H1 の「なんじまで」のプリセット（分）。 */
export const sessionPresets = Object.freeze([10, 15, 20]);
/** 任意の分の範囲と刻み。上限は30分（R#9：1章5〜10分なので、30分あれば第1〜3章を通せる）。 */
export const sessionMinMinutes = 5;
export const sessionMaxMinutes = 30;
export const sessionStepMinutes = 5;

/** H1 を開いたとき1回だけの声（A#56）。 */
export const callParentLine = 'おうちのひとを よんでね';

/** 分を範囲に収める。 */
export function clampMinutes(m) {
  return Math.min(Math.max(m, sessionMinMinutes), sessionMaxMinutes);
}

/** 初めの分（前回の分。範囲の外なら収める）。 */
export function initialMinutes(store) {
  return clampMinutes(store.sessionMinutes);
}

/** おしまいの時刻（now から minutes 分あと）。 */
export function endAtOf(now, minutes) {
  return new Date(now.getTime() + minutes * 60 * 1000);
}

/** 「10:15 まで」。 */
export function endLabel(now, minutes) {
  const end = endAtOf(now, minutes);
  return `${end.getHours()}:${String(end.getMinutes()).padStart(2, '0')} まで`;
}

/** A#55：10分より短いときだけの一言（ないときは null）。 */
export function shortNote(minutes) {
  if (minutes >= 10) return null;
  return `${minutes}分だと 章の とちゅうで おわります。ひろばの ミニゲーム（約2分）が おすすめ`;
}

/** G4「このあと」の札（例「ばんごはん（18:30）」）。 */
export function nextLabel(t) {
  return `${t.scene.label}（${t.hour}:${String(t.minute).padStart(2, '0')}）`;
}

/** 前回のミッションに答えたあとの1行。 */
export function missionAnsweredText(done) {
  return done ? '記録しました。お子さんは、ごほうびの画面から始まります。' : '記録しました。（ごほうびが減ることはありません）';
}

/**
 * 「子どもに渡す」：分を残し、「きょうは おしまい」を解き（R#1）、新しい遊ぶ時間を作る。
 * reward はこのあと C0（ごほうび）から始めるか。
 * @returns {{ session: PlaySession, reward: boolean }}
 */
export function handOff(store, { minutes, next = null, now = appNow() }) {
  const m = clampMinutes(minutes);
  store.setSessionMinutes(m);
  store.setDayEndedAt(null);
  const s = new PlaySession({ startedAt: now, minutes: m, next });
  session.current = s;
  return { session: s, reward: store.showRewardOnStart };
}
