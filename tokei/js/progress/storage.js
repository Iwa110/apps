// 端末保存（localStorage）。鍵は必ず 'tokei:' で始める（同じ iwa110.github.io のアプリと
// 保存場所を共有するため）。読み書きは try/catch で囲み、保存できなくても遊べる。

import { ProgressStore } from './progress_store.js';

export const PROGRESS_KEY = 'tokei:progress';

function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** localStorage に保存する ProgressStore。変わるたびに全体を書く。 */
export class LocalProgressStore extends ProgressStore {
  static load(backend = storage()) {
    let json = null;
    try {
      const raw = backend?.getItem(PROGRESS_KEY);
      json = raw ? JSON.parse(raw) : null;
    } catch {
      json = null; // 壊れていたら初めから。次の記録で上書きする。
    }
    const store = ProgressStore.fromJson(json, new LocalProgressStore());
    store._backend = backend;
    return store;
  }

  onChanged() {
    try {
      this._backend?.setItem(PROGRESS_KEY, JSON.stringify(this.toJson()));
    } catch {
      // 保存できなくても、画面の進み具合はそのまま。
    }
  }

  /** P5：記録を書き出す文字（JSON）。 */
  exportText() { return JSON.stringify(this.toJson()); }

  /** P5：書き出した文字から読み込む。読めなければ false で、何も変えない。 */
  importText(text) {
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      return false;
    }
    if (json == null || typeof json !== 'object' || json.v !== 1) return false;
    const fresh = ProgressStore.fromJson(json);
    Object.assign(this, fresh, { _backend: this._backend });
    this.onChanged();
    return true;
  }
}
