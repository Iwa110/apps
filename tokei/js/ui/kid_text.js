// 子どもの画面の文字（lib/text/kid_text.dart を移したもの）。
// 分かち書きの空白（と改行）の位置でだけ折り返す。空白のない言葉が幅を超えるときは、
// その文の文字を小さくして収める。画面のきまりは docs/screen-rules.md。

/** 子どもの文字の要素を作る。text は元の文のまま（声もこれを使う）。 */
export function kidText(text, { tag = 'p', className = '' } = {}) {
  const e = document.createElement(tag);
  e.className = `kid ${className}`.trim();
  setKidText(e, text);
  return e;
}

/** e の中身を子どもの文字にする。 */
export function setKidText(e, text) {
  e.classList.add('kid');
  e.dataset.text = text;
  e.setAttribute('aria-label', text);
  e.replaceChildren();
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    if (i > 0) e.appendChild(document.createElement('br'));
    const words = line.split(/[ 　]+/u).filter((w) => w);
    words.forEach((w, j) => {
      const s = document.createElement('span');
      s.className = 'w';
      s.textContent = w;
      s.setAttribute('aria-hidden', 'true');
      e.appendChild(s);
      if (j < words.length - 1) e.appendChild(document.createTextNode(' '));
    });
  });
  fitWords(e);
}

/** いちばん長い言葉が幅を超えるときだけ、中の文字をまとめて縮める。 */
export function fitWords(e) {
  // 元の大きさ（data-base-size があればそれ、なければ CSS）に戻してから測る。
  e.style.fontSize = e.dataset.baseSize || '';
  requestAnimationFrame(() => {
    const width = e.clientWidth;
    if (!width) return;
    let widest = 0;
    for (const w of e.querySelectorAll('.w')) widest = Math.max(widest, w.getBoundingClientRect().width);
    if (widest > width) {
      const size = parseFloat(getComputedStyle(e).fontSize);
      e.style.fontSize = `${(size * width / widest * 0.99).toFixed(2)}px`;
    }
  });
}
