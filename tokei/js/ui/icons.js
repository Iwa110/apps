// ボタンの絵（SVG）。Material のアイコンに似せた単純な形。

const svg = (path, size, color) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path fill="${color}" d="${path}"/></svg>`;

export const icons = {
  home: (size = 24, color = 'currentColor') => svg('M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z', size, color),
  bulb: (size = 34, color = '#8A5A00') =>
    svg('M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1zm3-19C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7z', size, color),
  speaker: (size = 32, color = '#FFFFFF') =>
    svg('M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z', size, color),
};
