// 保護者の画面（P2・P5・P7・クレジット）と C0 の共通の部品。
// 見た目は css/settings.css（画面ごとに1回だけ読む）。
// lib/parent/parent_text.dart の parentNote・ParentWidth にあたる所もここ。

/** css/settings.css を1回だけ読む。 */
export function ensureSettingsCss() {
  if (document.querySelector('link[data-settings-css]')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = 'css/settings.css';
  l.dataset.settingsCss = '';
  document.head.appendChild(l);
}

/** タグ・class・文字から要素を作る。 */
export function h(tag, className = '', text = null) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

/**
 * 保護者の画面の枠。上の帯（題と「閉じる」）と、幅を抑えた中身（body）。
 * onClose がなければ「閉じる」を出さない。
 */
export function parentPage(className, title, { onClose = null, closeLabel = '閉じる', maxWidth = 560, color = null } = {}) {
  ensureSettingsCss();
  const el = h('div', `parent ${className}`.trim());
  if (color) el.style.background = color;
  const bar = h('header', 'parent-bar');
  if (color) bar.style.background = color;
  if (onClose) {
    const close = h('button', 'parent-close');
    close.type = 'button';
    close.innerHTML = '<span aria-hidden="true">‹</span>';
    close.appendChild(h('span', '', closeLabel));
    close.addEventListener('click', () => onClose());
    bar.appendChild(close);
  }
  if (title) bar.appendChild(h('h1', 'parent-title', title));
  el.appendChild(bar);
  const body = h('main', 'parent-body');
  body.style.maxWidth = `${maxWidth}px`;
  el.appendChild(body);
  return { el, body, bar };
}

/** 注記（小さな灰色の字。#45）。 */
export const note = (text) => h('p', 'parent-note', text);

/** 見出し。 */
export const head = (text, size = 18) => {
  const e = h('h2', 'parent-head', text);
  e.style.fontSize = `${size}px`;
  return e;
};

export const divider = () => h('hr', 'parent-divider');

/**
 * 切りかえの行（SwitchListTile）。行のどこを押しても切りかわる。
 * get() でいまの値を読み、set(v) で書く。
 */
export function switchRow({ id, title, subtitle = null, get, set }) {
  const row = h('label', 'parent-switch');
  row.dataset.key = id;
  const text = h('span', 'parent-switch-text');
  text.appendChild(h('span', 'parent-switch-title', title));
  if (subtitle) text.appendChild(h('span', 'parent-note', subtitle));
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('role', 'switch');
  input.id = id;
  input.checked = !!get();
  input.addEventListener('change', () => set(input.checked));
  const knob = h('span', 'parent-switch-knob');
  knob.setAttribute('aria-hidden', 'true');
  row.append(text, input, knob);
  return row;
}

/**
 * いくつかから1つを選ぶ（SegmentedButton）。options は [{ value, label }]。
 * selected が null なら どれも選ばれていない。
 */
export function segmented({ id, options, selected, onSelect, label = '' }) {
  const g = h('div', 'parent-seg');
  g.setAttribute('role', 'radiogroup');
  if (label) g.setAttribute('aria-label', label);
  g.dataset.key = id;
  const btns = [];
  const paint = (v) => {
    for (const b of btns) {
      const on = b.dataset.value === String(v);
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    }
  };
  for (const o of options) {
    const b = h('button', 'parent-seg-btn');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.dataset.value = String(o.value);
    b.innerHTML = '<span class="parent-seg-check" aria-hidden="true">✓</span>';
    b.appendChild(h('span', '', o.label));
    b.addEventListener('click', () => {
      paint(o.value);
      onSelect(o.value);
    });
    btns.push(b);
    g.appendChild(b);
  }
  paint(selected);
  return g;
}

/** ふつうのボタン。kind は 'filled' | 'outlined' | 'text'。 */
export function button(label, onClick, { kind = 'outlined', id = null } = {}) {
  const b = h('button', `parent-btn ${kind}`, label);
  b.type = 'button';
  if (id) b.dataset.key = id;
  b.addEventListener('click', onClick);
  return b;
}

/**
 * 確かめの窓（AlertDialog）。OK なら true。
 * buttons の並びは Flutter 版と同じく [okLabel, cancelLabel]。
 */
export function confirmDialog(message, { okLabel = 'OK', cancelLabel = 'やめる', danger = false } = {}) {
  ensureSettingsCss();
  return new Promise((done) => {
    const back = h('div', 'parent-dialog-back');
    const card = h('div', 'parent-dialog');
    card.setAttribute('role', 'alertdialog');
    card.setAttribute('aria-modal', 'true');
    const msg = h('p', 'parent-dialog-msg', message);
    card.appendChild(msg);
    const row = h('div', 'parent-dialog-row');
    const ok = button(okLabel, () => close(true), { kind: danger ? 'filled danger' : 'text', id: 'dialog-ok' });
    const cancel = button(cancelLabel, () => close(false), { kind: 'text', id: 'dialog-cancel' });
    row.append(ok, cancel);
    card.appendChild(row);
    back.appendChild(card);
    back.addEventListener('click', (e) => { if (e.target === back) close(false); });
    const key = (e) => { if (e.key === 'Escape') close(false); };
    function close(v) {
      document.removeEventListener('keydown', key);
      back.remove();
      done(v);
    }
    document.addEventListener('keydown', key);
    document.body.appendChild(back);
    cancel.focus();
  });
}

/** 下に短く出る知らせ（SnackBar）。 */
export function toast(text, ms = 2500) {
  ensureSettingsCss();
  document.querySelector('.parent-toast')?.remove();
  const t = h('div', 'parent-toast', text);
  t.setAttribute('role', 'status');
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

/** 文字をコピーする。できなければ false（そのときは選べる字から写してもらう）。 */
export async function copyText(text) {
  try {
    if (globalThis.navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 下の古いやり方を試す。
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/** 外の住所へのリンク（新しいタブ）。Dart 版にある住所だけに使う。 */
export function externalLink(href, label, { id = null } = {}) {
  const a = h('a', 'parent-btn text link', label);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  if (id) a.dataset.key = id;
  return a;
}
