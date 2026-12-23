// れんしゅうの とけい の小さな絵（lib/illust/practice_clock.dart を移したもの）。
// ひろばの札・ずかんのカードなどに使う。針は顔なしの矢印（短い針はピンク、長い針は青）。
// 小さいので数字は書かず、目もりだけ。chara.js の座標（半径190）で描いて viewBox で縮める。

/** chara.js の clockArrow（根もとが中心の下16、先が -len）の形。 */
function arrowPath(len, w, tip) {
  const h = w / 2;
  return `M${-h} 16 L${-h} ${-len + tip} L${-h - 7} ${-len + tip} L0 ${-len} L${h + 7} ${-len + tip} L${h} ${-len + tip} L${h} 16 Z`;
}

/**
 * れんしゅうの とけい の SVG（文字列）。
 * @param {number} hour
 * @param {number} minute
 * @param {{size?: number, dim?: boolean, className?: string}} o dim は眠っている本など、うすく出す。
 */
export function practiceClockSvg(hour, minute = 0, { size = 64, dim = false, className = 'practice-clock' } = {}) {
  let ticks = '';
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const dx = Math.sin(a);
    const dy = -Math.cos(a);
    const r0 = i % 3 === 0 ? 140 : 156;
    const f = (v) => v.toFixed(2);
    ticks += `<line x1="${f(dx * r0)}" y1="${f(dy * r0)}" x2="${f(dx * 172)}" y2="${f(dy * 172)}"/>`;
  }
  const mDeg = minute * 6;
  const hDeg = (hour % 12) * 30 + minute * 0.5;
  return `<svg class="${className}" viewBox="-196 -196 392 392" width="${size}" height="${size}" aria-hidden="true"${dim ? ' opacity="0.45"' : ''}>
<circle r="190" fill="#FFFAF0"/><circle r="190" fill="none" stroke="#E0A84A" stroke-width="16"/>
<g stroke="#D8C3A0" stroke-width="14" stroke-linecap="round">${ticks}</g>
<path d="${arrowPath(108, 30, 26)}" transform="rotate(${hDeg})" fill="#F08AA6" stroke="#C8507A" stroke-width="3" stroke-linejoin="round"/>
<path d="${arrowPath(166, 18, 22)}" transform="rotate(${mDeg})" fill="#3F7FD0" stroke="#2A5A9E" stroke-width="3" stroke-linejoin="round"/>
<circle r="18" fill="#E0A84A"/></svg>`;
}
