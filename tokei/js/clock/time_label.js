// 時刻の読み方の文字（lib/asobi/now_time_play.dart の dialLabel）。声の組み立ても、この文字を使う。

/** 12時からの分 dial を「3じ」「3じはん」「3じ 10ぷん」にする。 */
export function dialLabel(dial) {
  const h = Math.trunc(dial / 60) % 12;
  const m = dial % 60;
  const hour = `${h === 0 ? 12 : h}じ`;
  if (m === 0) return hour;
  if (m === 30) return `${hour}はん`;
  return `${hour} ${m}${m % 10 === 0 ? 'ぷん' : 'ふん'}`;
}
