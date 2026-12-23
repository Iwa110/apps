// 音を鳴らす1つの口（声・効果音・BGM）。lib/sound/sound.dart を移したもの。
//
// - 声：assets/voice/<id>.mp3（tool/web/convert_voice.sh で m4a から作る）。新しい声が来たら前の声は止める。
// - 効果音：assets/se/<id>.mp3。
// - BGM：assets/bgm/<id>.mp3。くり返し鳴らす。同じ曲がもう鳴っていれば何もしない。
//
// Web Audio で鳴らす。iPhone は画面を押すまで音が出ないので、最初に押した時に unlock() を呼ぶ。
// 裏に回ったら止め（AudioContext を止める）、戻ったら続ける。
// 保護者の設定（flag）で種類ごとに OFF にできる。鳴らせないときは黙って何もしない。

import { voiceIdsFor } from './voice_text.js';

export const SoundKind = Object.freeze({
  voice: { name: 'voice', key: 'sound_voice' },
  se: { name: 'se', key: 'sound_se' },
  bgm: { name: 'bgm', key: 'sound_bgm' },
});

export const voicePath = (id) => `assets/voice/${id}.mp3`;
export const sePath = (id) => `assets/se/${id}.mp3`;
export const bgmPath = (id) => `assets/bgm/${id}.mp3`;
export const packIndexPath = 'assets/voice_pack/index.json';

/** 何も鳴らさない口（テスト・鳴らせない端末用）。 */
export class SilentOutput {
  async play() {}
  async stop() {}
  async setVolume() {}
}

/** Web Audio で鳴らす口。種類ごとに1つの音源。 */
export class WebAudioOutput {
  constructor() {
    this.ctx = null;
    this._buffers = new Map();
    this._playing = new Map(); // kind name -> { src, gain, done }
    this._gains = new Map();
  }

  /** 押した時に呼ぶ（iPhone はここで初めて音が出せる）。 */
  unlock() {
    try {
      if (!this.ctx) {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      // 無音を一瞬鳴らすと、古い Safari でも音が出るようになる。
      const b = this.ctx.createBuffer(1, 1, 22050);
      const s = this.ctx.createBufferSource();
      s.buffer = b;
      s.connect(this.ctx.destination);
      s.start(0);
    } catch {
      // 鳴らせなくても遊びは止めない。
    }
  }

  get ready() { return this.ctx != null; }

  suspend() { try { this.ctx?.suspend(); } catch { /* */ } }
  resume() { try { if (this.ctx?.state === 'suspended') this.ctx.resume(); } catch { /* */ } }

  /**
   * 声のまとめファイル（assets/voice_pack、tool/web/pack_voice.py）があればその目次。なければ null。
   * ファイルの数に上限がある置き場（確認用ページ）では、声を数本のファイルにまとめて置く。
   */
  _packIndex() {
    if (!this._packIndexP) {
      // まとめファイルを使うのは、index.html に <meta name="tokei-voice-pack"> がある時だけ（ふだんは1本ずつ）。
      const on = globalThis.document?.querySelector?.('meta[name="tokei-voice-pack"]');
      this._packIndexP = !on ? Promise.resolve(null) : fetch(packIndexPath)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
    }
    return this._packIndexP;
  }

  /** path の音のデータ。声は、まとめファイルにあればそこから切り出す。 */
  async _data(path) {
    const m = /^assets\/voice\/(.+)\.mp3$/.exec(path);
    const index = m ? await this._packIndex() : null;
    const entry = index?.[m[1]];
    if (entry) {
      const [pack, off, len] = entry;
      this._packs ??= new Map();
      let packP = this._packs.get(pack);
      if (!packP) {
        packP = fetch(`assets/voice_pack/${pack}.bin`).then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.arrayBuffer();
        });
        this._packs.set(pack, packP);
        packP.catch(() => this._packs.delete(pack));
      }
      return (await packP).slice(off, off + len);
    }
    const res = await fetch(path);
    if (!res.ok) throw new Error(String(res.status));
    return res.arrayBuffer();
  }

  async _buffer(path) {
    if (this._buffers.has(path)) return this._buffers.get(path);
    const p = (async () => {
      const data = await this._data(path);
      return await new Promise((ok, ng) => this.ctx.decodeAudioData(data, ok, ng));
    })();
    this._buffers.set(path, p);
    // 使った声をすべて持ち続けないよう、古いものから捨てる。
    if (this._buffers.size > 80) this._buffers.delete(this._buffers.keys().next().value);
    try {
      return await p;
    } catch (e) {
      this._buffers.delete(path);
      throw e;
    }
  }

  _gain(kind) {
    let g = this._gains.get(kind.name);
    if (!g) {
      g = this.ctx.createGain();
      g.connect(this.ctx.destination);
      this._gains.set(kind.name, g);
    }
    return g;
  }

  /** path を kind の口で鳴らす。wait なら鳴り終わる（または止められる）まで待つ。 */
  async play(kind, path, { loop = false, volume = 1, wait = false } = {}) {
    if (!this.ctx) return;
    const buf = await this._buffer(path);
    await this.stop(kind);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    const gain = this._gain(kind);
    gain.gain.value = volume;
    src.connect(gain);
    let finish;
    const done = new Promise((ok) => { finish = ok; });
    src.onended = () => finish();
    this._playing.set(kind.name, { src, done, finish });
    src.start(0);
    if (!wait) return;
    await Promise.race([done, new Promise((ok) => setTimeout(ok, 20000))]);
  }

  async stop(kind) {
    const p = this._playing.get(kind.name);
    if (!p) return;
    this._playing.delete(kind.name);
    try { p.src.stop(); } catch { /* もう止まっている */ }
    p.finish();
  }

  async setVolume(kind, volume) {
    if (!this.ctx) return;
    this._gain(kind).gain.value = volume;
  }
}

export class Sound {
  /** BGM のふだんの音量（声が聞きとれるよう小さめ）。 */
  static bgmVolume = 0.2;

  /**
   * @param {{store?: object, output?: object}} o store は flag(key, fallback) を持つもの
   */
  constructor({ store = null, output = null } = {}) {
    this._store = store;
    this._out = output ?? new SilentOutput();
    this._bgm = null;
    this._bgmVol = Sound.bgmVolume;
    this._fade = null;
    this._voiceGen = 0;
    this._speaking = false;
    this.lastSaid = null;
  }

  set store(s) { this._store = s; }
  get output() { return this._out; }

  isOn(kind) { return this._store ? this._store.flag(kind.key, true) : true; }
  get currentBgm() { return this._bgm; }
  /** いま声が鳴っているか（鳴っている間は重ねない）。 */
  get speaking() { return this._speaking; }

  async _safe(fn) {
    try { await fn(); } catch { /* 鳴らせなくても遊びは止めない。 */ }
  }

  voice(id) { return this.voices([id]); }

  /** 声を ids の順に、1つずつ鳴り終わるのを待って流す。前の声は止める。鳴らせない id は飛ばす。 */
  voices(ids) {
    return this._safe(async () => {
      const gen = ++this._voiceGen;
      if (!this.isOn(SoundKind.voice)) return;
      try {
        for (const id of ids) {
          if (gen !== this._voiceGen) return;
          this._speaking = true;
          try {
            await this._out.play(SoundKind.voice, voicePath(id), { wait: true });
          } catch {
            continue; // ファイルがない・読めない声は飛ばす。
          }
          if (gen !== this._voiceGen) return;
        }
      } finally {
        if (gen === this._voiceGen) this._speaking = false;
      }
    });
  }

  /** 画面の文字 text に合う声を流す。合う声がなければ何もしない。 */
  say(text) {
    const ids = voiceIdsFor(text);
    if (ids.length) this.lastSaid = text;
    return this.voices(ids);
  }

  /** いまの案内を もう一度。鳴っている間は始めから流さない。 */
  async replay() {
    const text = this.lastSaid;
    if (text == null || this._speaking) return;
    await this.voices(voiceIdsFor(text));
  }

  stopVoice() {
    return this._safe(async () => {
      this._voiceGen++;
      this._speaking = false;
      await this._out.stop(SoundKind.voice);
    });
  }

  se(id) {
    return this._safe(async () => {
      if (!this.isOn(SoundKind.se)) return;
      await this._out.play(SoundKind.se, sePath(id));
    });
  }

  bgm(id, volume = Sound.bgmVolume) {
    return this._safe(async () => {
      if (!this.isOn(SoundKind.bgm)) return;
      if (this._bgm === id && this._fade == null) return;
      if (this._fade) { clearInterval(this._fade); this._fade = null; }
      this._bgm = id;
      this._bgmVol = volume;
      try {
        await this._out.play(SoundKind.bgm, bgmPath(id), { loop: true, volume });
      } catch (e) {
        if (this._bgm === id) this._bgm = null;
        throw e;
      }
    });
  }

  /** BGM を ms かけて、いまの音量から to まで下げる。0 なら最後に止める。 */
  fadeBgm(ms, to = 0) {
    if (this._bgm == null) return Promise.resolve();
    const from = this._bgmVol;
    if (this._fade) clearInterval(this._fade);
    const steps = 20;
    let i = 0;
    return new Promise((done) => {
      this._fade = setInterval(() => {
        i++;
        const v = from + (to - from) * (i / steps);
        this._bgmVol = v;
        this._safe(() => this._out.setVolume(SoundKind.bgm, v));
        if (i >= steps) {
          clearInterval(this._fade);
          this._fade = null;
          if (to <= 0) {
            this._bgm = null;
            this._safe(() => this._out.stop(SoundKind.bgm));
          }
          done();
        }
      }, Math.max(1, Math.round(ms / steps)));
    });
  }

  stopBgm() {
    return this._safe(async () => {
      if (this._fade) { clearInterval(this._fade); this._fade = null; }
      this._bgm = null;
      await this._out.stop(SoundKind.bgm);
    });
  }

  /** 設定で OFF にしたとき、鳴っているものを止める。 */
  async applySettings() {
    if (!this.isOn(SoundKind.voice)) await this.stopVoice();
    if (!this.isOn(SoundKind.se)) await this._safe(() => this._out.stop(SoundKind.se));
    if (!this.isOn(SoundKind.bgm)) await this.stopBgm();
  }
}
