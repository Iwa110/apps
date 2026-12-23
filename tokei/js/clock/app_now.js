// アプリの「いまの時刻」（lib/clock/app_now.dart を移したもの）。
// ふだんは端末の時刻そのまま。確認用に appNowOffset（ミリ秒）をずらすと、昼・夜・時間切れを待たずに見られる。

export const appNowState = { offsetMs: 0 };

/** いまの時刻（端末の時刻 + ずれ）。new Date() の代わりに使う。 */
export function appNow() { return new Date(Date.now() + appNowState.offsetMs); }
