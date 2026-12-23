// 画面の時間を進める輪（Flame の update(dt) と同じ形）。
// 毎フレーム fn(dt) を呼ぶ。裏に回ると止まり、戻ると続ける（大きな dt は 0.1 秒に丸める）。

export class Loop {
  constructor(fn) {
    this.fn = fn;
    this._raf = 0;
    this._last = 0;
    this.running = false;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this._last = performance.now();
    const step = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.1, Math.max(0, (now - this._last) / 1000));
      this._last = now;
      try {
        this.fn(dt);
      } catch (e) {
        console.error(e);
      }
      this._raf = requestAnimationFrame(step);
    };
    this._raf = requestAnimationFrame(step);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this._raf);
  }
}

/** 文字が変わったときだけ声を流す（lib/sound/say.dart の SayOnChange）。 */
export class SayOnChange {
  constructor(sound, text) {
    this.sound = sound;
    this.text = text;
    this._last = '';
  }
  update() {
    const t = this.text();
    if (t === this._last) return;
    this._last = t;
    if (t) this.sound.say(t);
  }
}

/** 値が変わったときに選んだ効果音を鳴らす（最初は鳴らさない）。 */
export class SeOnChange {
  constructor(sound, watch, pick) {
    this.sound = sound;
    this.watch = watch;
    this.pick = pick;
    this._started = false;
    this._last = undefined;
  }
  update() {
    const now = this.watch();
    if (!this._started) {
      this._started = true;
      this._last = now;
      return;
    }
    if (now === this._last) return;
    const before = this._last;
    this._last = now;
    const id = this.pick(before, now);
    if (id != null) this.sound.se(id);
  }
}
