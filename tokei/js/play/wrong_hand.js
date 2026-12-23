// まちがえた針を光らせる・ほめる一言（lib/clock/wrong_hand.dart を移したもの）。
import { ClockHand } from '../clock/clock_model.js';

export const lookShortLine = 'みじかい はりを みてね';
export const lookLongLine = 'ながい はりを みてね';

export const lookAtHandLine = (hand) => (hand === ClockHand.hour ? lookShortLine : lookLongLine);

export const withLookAtHand = (hand, text) => (hand == null ? text : `${lookAtHandLine(hand)}\n\n${text}`);

export function wrongHandOf({ hour, minute, answerHour, answerMinute }) {
  if (hour % 12 !== answerHour % 12) return ClockHand.hour;
  if (minute % 60 !== answerMinute % 60) return ClockHand.minute;
  return null;
}

/** まちがえた針を少しのあいだ光らせる。 */
export class HandFlash {
  static seconds = 1.6;
  constructor() {
    this._hand = null;
    this._left = 0;
    this._missed = null;
  }
  get missed() { return this._missed; }
  reset() { this._missed = null; this._left = 0; }
  get hand() { return this._left > 0 ? this._hand : null; }
  flash(hand) { this._hand = hand; this._missed = hand; this._left = HandFlash.seconds; }
  clear() { this._left = 0; }
  update(dt) { if (this._left > 0) this._left -= dt; }
}

export const praiseShortLine = 'みじかい はり ぴったり！';
export const praiseLongLine = 'ながい はり ぴったり！';
export const praiseBothLine = 'どっちも ぴったり！';
export const praiseLookLine = 'よく みたね！';

export const PraiseFocus = Object.freeze({ short: 'short', long: 'long', both: 'both', look: 'look' });

export const praiseLineOf = (f) => ({
  short: praiseShortLine, long: praiseLongLine, both: praiseBothLine, look: praiseLookLine,
})[f];

export const praiseFocusOf = (base, missed) =>
  (missed === ClockHand.hour ? PraiseFocus.short : missed === ClockHand.minute ? PraiseFocus.long : base);

export const withPraise = (f, text) => `${praiseLineOf(f)}\n\n${text}`;
