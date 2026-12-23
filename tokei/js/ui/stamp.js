// できたスタンプ（金の丸に白い星。lib/illust/stamp.dart）。

export function starPath(cx, cy, r, turn = 0) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = turn + i * Math.PI / 5 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    d += `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)} `;
  }
  return `${d}Z`;
}

/** スタンプの SVG の文字。size は直径（px）。 */
export function stampSvg(size = 48, faded = false) {
  const a = faded ? 0.45 : 1;
  return `<svg class="stamp" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
    <circle cx="50" cy="50" r="50" fill="#FFD34D" fill-opacity="${a}"/>
    <circle cx="50" cy="50" r="48" fill="none" stroke="#E0A84A" stroke-opacity="${a}" stroke-width="4"/>
    <path d="${starPath(50, 50, 31)}" fill="#FFFFFF" fill-opacity="${faded ? 0.8 : 1}"/></svg>`;
}
