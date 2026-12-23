// あそび②・③で使う場面の段階（lib/asobi/card_match_play.dart の MatchPhase を移したもの）。

export const MatchPhase = Object.freeze({
  /** 子どもが時計のカードを選んでいる。 */
  asking: 'asking',
  /** 正解。選んだカードを光らせて、ほめる言葉を見せている。 */
  praising: 'praising',
  /** 画面を隠して次の問題へ切りかえている。 */
  switching: 'switching',
  /** 全問おわり。 */
  finished: 'finished',
});
