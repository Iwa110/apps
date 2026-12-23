// 章の物語（lib/asobi/story_play.dart を移したもの）。タップで次の場面へ。場面のあいだは幕で切りかえる。
// 台本の文は Dart から写した（声の表と同じ文。変えるときは台本 docs/voice-script.md と両方）。

/** 物語の1場面。sky: day/morning/night、who: none/kinako/komugi、glow: none/short/long。 */
export function scene(text, o = {}) {
  const s = {
    text,
    hour: o.hour,
    minute: o.minute ?? 0,
    sky: o.sky ?? 'day',
    turnSeconds: o.turnSeconds ?? 0,
    who: o.who ?? 'none',
    prop: o.prop ?? 'none',
    turnMinutes: o.turnMinutes ?? 60,
    glow: o.glow ?? 'none',
    darkRoom: o.darkRoom ?? false,
  };
  /** 場面が出てから shown 秒たったときの、12時からの分。 */
  s.minutesAt = (shown) => {
    const base = (s.hour % 12) * 60 + s.minute;
    if (s.turnSeconds <= 0) return base;
    const t = Math.min(Math.max(shown / s.turnSeconds, 0), 1);
    const eased = t * t * (3 - 2 * t);
    return base + s.turnMinutes * eased;
  };
  return Object.freeze(s);
}

export const chapter1Story = Object.freeze([
  scene('ここは とけいひろば。\nまんなかの とけいだいに、きなこと こむぎが すんでいるよ', { hour: 10 }),
  scene('きなこは のんびりや。\nピンクの みじかい はりと なかよし', { hour: 10, who: 'kinako', glow: 'short' }),
  scene('こむぎは せっかち。\nあおい ながい はりと なかよし', { hour: 10, who: 'komugi', glow: 'long' }),
  scene('みじかい はりの おしごとは、\nいま なんじかを おしえること', { hour: 3, glow: 'short' }),
  scene('みじかい はりが 7を さしたら あさの 7じ。\nきなこと こむぎが おきる じかん', { hour: 7, sky: 'morning' }),
  scene('みじかい はりが 8を さしたら よるの 8じ。\nふたりが ねる じかん', { hour: 8, sky: 'night', darkRoom: true }),
  scene('ながい はりが 12に いるときは、\n「〜じ ちょうど」だよ', { hour: 12 }),
  scene('まどの むこうの とけいがかりさん、\nいっしょに れんしゅうしよう！', { hour: 7, sky: 'morning' }),
]);

export const chapter2Story = Object.freeze([
  scene('きょうは ながい はりの おはなし。\nせっかちの こむぎと なかよしの はりだよ', { hour: 10 }),
  scene('ながい はりは いそがしい。\nぐるっと ひとまわりで 60ぷん', { hour: 3, turnSeconds: 4 }),
  scene('こむぎが ひとまわり するあいだに、\nきなこの みじかい はりは やっと 1つ すすむよ', { hour: 3, turnSeconds: 4 }),
  scene('ながい はりが はんぶん まわると 30ぷん。\nこれを 「はん」と いうよ', { hour: 3, minute: 30 }),
  scene('みじかい はりは 3と 4の まんなか。\nだから 3じはん', { hour: 3, minute: 30 }),
  scene('3じはんは おやつの じかん。\nケーキも はんぶんこ', { hour: 3, minute: 30, prop: 'cakeHalf' }),
  scene('よるの 8じはん、\nおふろから あがったら ねる じゅんび', { hour: 8, minute: 30, sky: 'night' }),
  scene('とけいがかりさん、\nながい はりと いっしょに あそぼう！', { hour: 4 }),
]);

export const chapter3Story = Object.freeze([
  scene('きょうは こむぎの ひみつの おはなし。\nながい はりの かぞえかただよ', { hour: 10, who: 'komugi' }),
  scene('ながい はりが 1を さしたら 5ふん。\n2を さしたら 10ぷん', { hour: 3, minute: 5 }),
  scene('3で 15ふん、4で 20ぷん。\nすうじを 5ずつ かぞえるよ', { hour: 3, minute: 20 }),
  scene('とけいの まわりに、ちいさな すうじと\nこまかい めもりが でてきたね', { hour: 3, minute: 20 }),
  scene('あさの でんしゃは 8じ 25ふん。\nきなこ、のりおくれないでね', { hour: 8, minute: 25, sky: 'morning', who: 'kinako' }),
  scene('3じ 15ふんは おやつの じかん。\nクッキーを いただきます', { hour: 3, minute: 15, prop: 'cookies' }),
  scene('とけいがかりさん、\n5ふんずつ かぞえて あそぼう！', { hour: 4 }),
]);

export const chapter3Preview = Object.freeze([
  scene('きなこと こむぎの おはなしは まだ つづくよ。\nつぎは 「くらしの じかん」', { hour: 7, who: 'kinako' }),
  scene('あさ おきてから よる ねるまで、\nいちにちの とけいを いっしょに みようね', { hour: 8, sky: 'night', who: 'komugi' }),
]);

export const chapter4Story = Object.freeze([
  scene('きょうは きなこの はりの ひみつ。\nみじかい はりは いちにちに なんかい まわるかな？', { hour: 10, who: 'kinako' }),
  scene('あさの 7じ。\nきなこと こむぎが おきる じかん', { hour: 7, sky: 'morning', prop: 'sceneWake' }),
  scene('あそんで、ごはんを たべて……\nみじかい はりが ぐるっと ひとまわり', { hour: 7, turnSeconds: 5, turnMinutes: 720 }),
  scene('よるの 7じ。\nとけいは あさの 7じと おなじ かお！', { hour: 19, sky: 'night', who: 'komugi', prop: 'sceneBath' }),
  scene('ねている あいだに、\nみじかい はりは もう ひとまわり', { hour: 19, sky: 'night', prop: 'sceneSleep', turnSeconds: 5, turnMinutes: 720 }),
  scene('みじかい はりは いちにちに 2かい まわる。\nだから いちにちは 24じかん', { hour: 7, sky: 'morning' }),
  scene('おひさまの 7じは あさ。\nおつきさまの 7じは よる', { hour: 19, sky: 'night' }),
  scene('とけいがかりさん、\nいちにちの とけいで あそぼう！', { hour: 8, sky: 'morning' }),
]);

export const chapter5Story = Object.freeze([
  scene('きょうは あさの したくの おはなし。\nとけいを みながら じゅんびしよう', { hour: 10, who: 'komugi' }),
  scene('あさの 7じ。\nきなこと こむぎが おきたよ', { hour: 7, sky: 'morning', prop: 'sceneWake' }),
  scene('きがえて、かおを あらって……\nながい はりが すすんでいくよ', { hour: 7, sky: 'morning', turnSeconds: 4, turnMinutes: 20 }),
  scene('7じ 20ぷんは あさごはん。\nいただきます！', { hour: 7, minute: 20, sky: 'morning', who: 'kinako', prop: 'sceneBreakfast' }),
  scene('はみがきは 5ふん。\nながい はりが すうじ 1つぶん すすむよ', { hour: 7, minute: 45, sky: 'morning', turnSeconds: 3, turnMinutes: 5 }),
  scene('ながい はりが 12に きたら 8じ。\nいってきます！', { hour: 8, sky: 'morning', prop: 'sceneLeave' }),
  scene('とけいがかりさん、\nあさの したくで あそぼう！', { hour: 7, sky: 'morning' }),
]);

export const chapter5Preview = Object.freeze([
  scene('これで くらしの じかんは おしまい。\nとけいがかりさん、ありがとう！', { hour: 8, sky: 'morning', who: 'kinako' }),
  scene('つぎは とけいの ほかの ふしぎも\nいっしょに みつけにいこうね。またね！', { hour: 20, sky: 'night', who: 'komugi' }),
]);

/** 章の物語（章の番号から）。 */
export function storyOf(chapter) {
  return { 2: chapter2Story, 3: chapter3Story, 4: chapter4Story, 5: chapter5Story }[chapter] ?? chapter1Story;
}

/** 章の終わりの予告（C5 の「おしまい」のあと）。第3章・第5章だけ。 */
export function chapterPreviewOf(chapter) {
  return { 3: chapter3Preview, 5: chapter5Preview }[chapter] ?? null;
}

export const StoryPhase = Object.freeze({ showing: 'showing', switching: 'switching', finished: 'finished' });

export class StoryPlay {
  static switchSeconds = 0.6;
  /** 場面が出てすぐのタップは数えない（連打で読み飛ばさないように）。 */
  static readSeconds = 0.5;
  static finishedText = 'おはなし おしまい！\nつぎは あそびだよ';

  constructor({ scenes = chapter1Story, startIndex = 0 } = {}) {
    this.scenes = scenes;
    this._index = startIndex >= 0 && startIndex < scenes.length ? startIndex : 0;
    this._phase = StoryPhase.showing;
    this._timer = 0;
    this._shown = 0;
  }

  get index() { return this._index; }
  get current() { return this.scenes[this._index]; }
  get phase() { return this._phase; }
  get shown() { return this._shown; }
  get canTap() { return this._phase === StoryPhase.showing && this._shown >= StoryPlay.readSeconds; }
  get showNext() { return this.canTap; }
  get message() { return this._phase === StoryPhase.finished ? StoryPlay.finishedText : this.current.text; }

  get curtain() {
    if (this._phase !== StoryPhase.switching) return 0;
    const t = this._timer / StoryPlay.switchSeconds;
    return t < 0.5 ? t * 2 : (1 - t) * 2;
  }

  /** 画面をタップしたときに呼ぶ。進んだら true。 */
  tap() {
    if (!this.canTap) return false;
    this._phase = StoryPhase.switching;
    this._timer = 0;
    return true;
  }

  update(dt) {
    switch (this._phase) {
      case StoryPhase.showing:
        this._shown += dt;
        return;
      case StoryPhase.finished:
        return;
      default: {
        const before = this._timer;
        this._timer += dt;
        const half = StoryPlay.switchSeconds / 2;
        if (before < half && this._timer >= half) {
          if (this._index + 1 >= this.scenes.length) {
            this._phase = StoryPhase.finished;
            return;
          }
          this._index++;
        }
        if (this._timer >= StoryPlay.switchSeconds) {
          this._phase = StoryPhase.showing;
          this._timer = 0;
          this._shown = 0;
        }
      }
    }
  }

  /** おしまいのあとに「もう いちど」。最初の場面から。 */
  restart() {
    if (this._phase !== StoryPhase.finished) return;
    this._index = 0;
    this._phase = StoryPhase.showing;
    this._timer = 0;
    this._shown = 0;
  }
}
