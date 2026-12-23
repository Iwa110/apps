// 指のお手本（lib/asobi/finger_demo.dart）。はじめの問題で、短い針の上を指が2回なぞる。
// 声「はりを ゆびで まわしてね」は、前の声が終わってから。

export const fingerDemoLine = 'はりを ゆびで まわしてね';

const finger = '<svg viewBox="0 0 24 24" width="64" height="64" aria-hidden="true"><path fill="rgba(58,58,58,0.8)" d="M9 11.24V7.5a2.5 2.5 0 0 1 5 0v3.74c1.21-.81 2-2.18 2-3.74C16 5.01 13.99 3 11.5 3S7 5.01 7 7.5c0 1.56.79 2.93 2 3.74zm9.84 4.63-4.54-2.26c-.17-.07-.35-.11-.54-.11H13v-6c0-.83-.67-1.5-1.5-1.5S10 6.67 10 7.5v10.74l-3.43-.72c-.08-.01-.15-.03-.24-.03-.31 0-.59.13-.79.33l-.79.8 4.94 4.94c.27.27.65.44 1.06.44h6.79c.75 0 1.33-.55 1.44-1.28l.75-5.27c.01-.07.02-.14.02-.2 0-.62-.38-1.16-.91-1.38z"/></svg>';

export class FingerDemo {
  static once = 1.8;
  static sweep = Math.PI / 6;

  constructor(app, parent, { say = true } = {}) {
    this.el = document.createElement('div');
    this.el.className = 'finger-demo';
    this.el.innerHTML = finger;
    parent.appendChild(this.el);
    this._t = 0;
    this._start = null;
    this._done = false;
    this._center = [0, 0];
    this._r = 0;
    if (say) {
      let waited = 0;
      this._voice = setInterval(() => {
        waited += 300;
        if (waited < 900) return;
        if (app.sound.speaking && waited < 8000) return;
        clearInterval(this._voice);
        if (!this._disposed) app.sound.say(fingerDemoLine);
      }, 300);
    }
  }

  layout(cx, cy, r) {
    this._center = [cx, cy];
    this._r = r;
  }

  update(dt, handAngle) {
    if (this._done) return;
    if (this._start == null) this._start = handAngle;
    this._t += dt;
    const lap = this._t / FingerDemo.once;
    if (lap >= 2) { this.stop(); return; }
    const v = lap % 1;
    const t = Math.min(Math.max((v - 0.2) / 0.8, 0), 1);
    const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    const a = this._start + FingerDemo.sweep * eased;
    const x = this._center[0] + Math.sin(a) * this._r * 0.5;
    const y = this._center[1] - Math.cos(a) * this._r * 0.5;
    this.el.style.left = `${x - 64 * 0.35}px`;
    this.el.style.top = `${y - 64 * 0.1}px`;
    this.el.style.opacity = String(v < 0.1 ? v * 10 : 1);
  }

  /** 指の動きを終える（声はそのまま）。 */
  stop() {
    this._done = true;
    this.el.remove();
  }

  /** 画面を離れたとき。声も出さない。 */
  dispose() {
    this._disposed = true;
    clearInterval(this._voice);
    this.stop();
  }
}
