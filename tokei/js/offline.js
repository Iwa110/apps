// オフラインで遊べるようにする（sw.js の登録と、保存の進みぐあい）。
// 確認ページ（声をまとめた写し、<meta name="tokei-voice-pack">）と、http の開発用サーバー以外の安全でない所では登録しない。

/** 保存の進みぐあい。ready は画面・絵が保存済み、done/total は声と BGM。 */
export const offlineState = { supported: false, ready: false, done: 0, total: 0 };

const listeners = new Set();
/** 進みぐあいが変わったら fn を呼ぶ。やめる関数を返す。 */
export function onOfflineChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function changed() { for (const fn of listeners) fn(offlineState); }

/** 全部保存できたか（「オフラインで遊べます」）。 */
export function offlineReady() {
  return offlineState.ready && offlineState.total > 0 && offlineState.done >= offlineState.total;
}

/** 保護者の画面に出す1行。 */
export function offlineLine() {
  if (!offlineState.supported) return null;
  if (offlineReady()) return 'オフラインで遊べます（通信がなくても遊べます）';
  if (!offlineState.ready) return 'オフラインで遊ぶための保存をしています';
  return `オフラインで遊ぶための保存をしています（声 ${offlineState.done} / ${offlineState.total}）`;
}

export async function setupOffline() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  if (document.querySelector('meta[name="tokei-voice-pack"]')) return;
  offlineState.supported = true;
  navigator.serviceWorker.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || d.type !== 'tokei-offline') return;
    offlineState.done = d.done;
    offlineState.total = d.total;
    changed();
  });
  try {
    await navigator.serviceWorker.register('sw.js');
    const reg = await navigator.serviceWorker.ready;
    offlineState.ready = true;
    changed();
    // 声と BGM を続けて保存する（もう保存してあれば すぐ終わる）。
    reg.active?.postMessage('tokei-offline-fill');
  } catch {
    offlineState.supported = false;
    changed();
  }
}
