// H0「はじめに」を出すか（lib/parent/intro_screen.dart の needsIntro を移したもの）。DOM を使わない。

/** H0「はじめに」を見たか（R#5。2回目からは出ない）。 */
export const introSeenKey = 'intro_seen';

/** 初めて開いたとき H0 を出すか。 */
export function needsIntro(store) {
  return !store.flag(introSeenKey, false);
}

/** H0 を終えた（「とばす」でも「はじめる」でも）。 */
export function markIntroSeen(store) {
  store.setFlag(introSeenKey, true);
}

/** H0 の3枚（題・本文）。絵は画面の側で描く。 */
export const introPages = Object.freeze([
  Object.freeze({ title: '時間を決めて渡す', body: '遊ぶ分数を決めると、おしまいの時刻に★の印がつきます。' }),
  Object.freeze({ title: '子どもが自分でおしまい', body: '長い針が★まで来ると、キャラクターが「おしまい」を伝えます。叱らずに終われます。' }),
  Object.freeze({ title: 'おうちの時計でミッション', body: '遊んだあとに、おうちの時計で試すミッションを1つ選んで、お子さんに伝えます。' }),
]);
