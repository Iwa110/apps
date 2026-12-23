// アプリの土台：記録・音・画面の切りかえ。
//
// 画面は { el, onShow?, onHide?, onBack? } の形。app.show(screen) で入れかえる。
// ブラウザの「戻る」では画面を抜けず、いまの画面の onBack を呼ぶ（章の途中は「たなに もどる？」）。

import { LocalProgressStore } from './progress/storage.js';
import { Sound, WebAudioOutput } from './sound/sound.js';

export class App {
  constructor(root) {
    this.root = root;
    this.store = LocalProgressStore.load();
    this.output = new WebAudioOutput();
    this.sound = new Sound({ store: this.store, output: this.output });
    this.current = null;
    this._wire();
  }

  _wire() {
    // iPhone は最初に画面を押すまで音が出ない。押すたびに確かめる（軽い）。
    const unlock = () => this.output.unlock();
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
    // 裏に回ったら止め、戻ったら続ける。
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.sound.stopVoice();
        this.output.suspend();
      } else {
        this.output.resume();
      }
    });
    // ブラウザの「戻る」：1つ足しておき、押されたら足し直して画面に任せる。
    try {
      history.replaceState({ tokei: 'base' }, '');
      history.pushState({ tokei: 'guard' }, '');
      window.addEventListener('popstate', () => {
        try { history.pushState({ tokei: 'guard' }, ''); } catch { /* */ }
        this.current?.onBack?.();
      });
    } catch {
      // 履歴を使えない枠の中では、家のボタンだけで戻る。
    }
  }

  /** 画面を入れかえる。 */
  show(screen) {
    const old = this.current;
    old?.onHide?.();
    this.sound.stopVoice();
    this.current = screen;
    this.root.replaceChildren(screen.el);
    screen.onShow?.();
  }
}
