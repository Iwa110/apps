import { App } from './app.js';
import { setupOffline } from './offline.js';
import { appNow } from './clock/app_now.js';
import { session } from './ending/ending_play.js';
import { currentPlayChapter } from './parent/missions.js';
import { startScreen } from './screens/start_screen.js';
import { chapterSelectScreen } from './screens/chapter_select_screen.js';
import { chapterScreen } from './screens/chapter_screen.js';
import { withChildFrame } from './screens/child_frame.js';
import { teaserScreen } from './screens/teaser_screen.js';
import { endingScreen } from './screens/ending_screen.js';
import { handoffScreen } from './screens/handoff_screen.js';
import { dayEndScreen, firstScreenKind } from './screens/day_end_screen.js';
import { introScreen } from './screens/intro_screen.js';
import { handoffSetupScreen } from './screens/handoff_setup_screen.js';
import { rewardScreen } from './screens/reward_screen.js';
import { parentGateScreen } from './screens/parent_gate_screen.js';
import { parentHomeScreen } from './screens/parent_home_screen.js';
import { missionSelectScreen } from './screens/mission_select_screen.js';
import { settingsScreen } from './screens/settings_screen.js';
import { aboutScreen } from './screens/about_screen.js';
import { creditsScreen } from './screens/credits_screen.js';
import { homeTimesScreen } from './screens/home_times_screen.js';
import { plazaScreen } from './screens/plaza_screen.js';
import { zukanScreen, todayZukanCards } from './screens/zukan_screen.js';
import { whichTimeScreen } from './screens/which_time_screen.js';
import { nowTimeScreen } from './screens/now_time_screen.js';
import { clockRepairScreen } from './screens/clock_repair_screen.js';
import { voiceClockScreen } from './screens/voice_clock_screen.js';
import { pictureClockScreen } from './screens/picture_clock_screen.js';
import { digitalCopyScreen } from './screens/digital_copy_screen.js';
import { plazaWalkScreen } from './screens/plaza_walk_screen.js';
import { ehonViewScreen } from './screens/ehon_view_screen.js';

/** C8 の札の id -> ミニゲームの画面。 */
const miniScreens = {
  which_time: whichTimeScreen,
  now_time: nowTimeScreen,
  clock_repair: clockRepairScreen,
  voice_clock: voiceClockScreen,
  picture_clock: pictureClockScreen,
  digital_copy: digitalCopyScreen,
  plaza_walk: plazaWalkScreen,
};

const app = new App(document.getElementById('app'));
setupOffline();
globalThis.tokeiApp = app; // 画面の確認（Playwright）用

// A#60：アプリが裏に回っているあいだは、おしまいの時刻を先へずらす（合わせて10分まで）。
document.addEventListener('visibilitychange', () => {
  if (document.hidden) session.current.hide(appNow());
  else session.current.show(appNow());
});

// 画面のつながり（lib/main.dart と各画面の Navigator を移したもの）。
// 起動 -> H0（はじめて）／C16（おしまいのあと30分）／H1 手渡し -> C1a -> (C0) -> C1 -> C2 -> 章
//   -> C5（もっと あそぶ -> C2 ／ きょうは おしまい -> C7）
// 章の途中で時間 -> C7b -> C7、区切りで時間 -> H2 -> C7。章の外で時間 -> C7。
// C7 -> C6 -> P0 -> P2 ミッション -> C16。C16 -> P0 -> H1。C1・C2 の大人マーク -> P0 -> P1。
const nav = {
  boot() {
    const kind = firstScreenKind(app.store, appNow());
    if (kind === 'intro') nav.intro();
    else if (kind === 'dayEnd') nav.dayEnd();
    else nav.handoffSetup();
  },
  intro() { app.show(introScreen(app, { onDone: () => nav.handoffSetup() })); },
  handoffSetup() {
    app.show(handoffSetupScreen(app, {
      onHandOff: ({ reward } = {}) => (reward ? nav.reward() : nav.start()),
    }));
  },
  reward() { app.show(rewardScreen(app, { onDone: () => nav.start() })); },
  start() {
    app.show(withChildFrame(app, startScreen(app, { onOpen: () => nav.select() }), {
      onAdult: () => nav.adult(() => nav.start()),
    }));
  },
  select() {
    app.show(withChildFrame(app, chapterSelectScreen(app, {
      onBack: () => nav.start(),
      onOpen: (c) => nav.chapter(c),
      onPlaza: () => nav.plaza(),
      onZukan: () => nav.zukan(),
      onNow: () => nav.mini('now_time', () => nav.select()),
      onEhon: () => nav.ehonView(),
    }), {
      onAdult: () => nav.adult(() => nav.select()),
    }));
  },
  /** C8 とけいひろば（大人マークなし・すみの時計あり）。 */
  plaza() {
    app.show(withChildFrame(app, plazaScreen(app, {
      onBack: () => nav.select(),
      onPlay: (id) => nav.mini(id, () => nav.plaza()),
    })));
  },
  /** 本棚の えほん（第4章で作った じぶんの 1にち えほん を見返す）。 */
  ehonView() {
    app.show(withChildFrame(app, ehonViewScreen(app, { onBack: () => nav.select() })));
  },
  /** C12 できる ずかん。 */
  zukan() {
    app.show(withChildFrame(app, zukanScreen(app, { onBack: () => nav.select() })));
  },
  /** ひろばのミニゲーム。家ボタンと「おしまい」で back へ（C8 か、いまは なんじ？ なら C2）。 */
  mini(id, back) {
    const make = miniScreens[id];
    if (!make) return;
    app.show(withChildFrame(app, make(app, { onShelf: back, onDone: back })));
  },
  chapter(c) {
    app.show(chapterScreen(app, {
      chapter: c,
      onShelf: () => nav.select(),
      onFinished: () => nav.ending(c),
      onTimeUp: (scene) => nav.teaser(c, scene),
    }));
  },
  teaser(c, scene) { app.show(teaserScreen(app, { scene, chapter: c, onDone: () => nav.ending(c) })); },
  ending(c = currentPlayChapter(app.store)) {
    app.show(endingScreen(app, { chapter: c, onDone: (reason) => nav.handoff(reason) }));
  },
  handoff(reason) {
    app.show(handoffScreen(app, {
      reason,
      onParent: () => nav.parentGate({ speak: false, onPass: () => nav.missions(reason === 'sleepy'), onClose: () => nav.handoff(reason) }),
    }));
  },
  missions(allowSkip = false) {
    app.show(missionSelectScreen(app, { allowSkip, todayZukan: todayZukanCards, onDone: () => nav.dayEnd() }));
  },
  dayEnd() {
    app.show(dayEndScreen(app, {
      onParent: () => nav.parentGate({ speak: false, onPass: () => nav.handoffSetup(), onClose: () => nav.dayEnd() }),
    }));
  },
  parentGate({ speak = true, onPass, onClose } = {}) {
    app.show(parentGateScreen(app, { speak, onPass, onClose }));
  },
  /** 大人マーク：P0 -> P1。P1 を閉じたら back（来た画面）へ。 */
  adult(back) {
    nav.parentGate({ onPass: () => nav.parentHome(back), onClose: back });
  },
  parentHome(back = () => nav.start()) {
    const again = () => nav.parentHome(back);
    app.show(parentHomeScreen(app, {
      onSettings: () => app.show(settingsScreen(app, { onClose: again })),
      onAbout: () => nav.about(again),
      onHomeTimes: () => app.show(homeTimesScreen(app, { onClose: again })),
      onClose: back,
    }));
  },
  about(back) {
    app.show(aboutScreen(app, {
      onClose: back,
      onCredits: () => app.show(creditsScreen(app, { onClose: () => nav.about(back) })),
    }));
  },
};
app.nav = nav;

// 開発用：?screen=名前 で1つの画面だけを開く（tool/web の確認で使う）。
const dev = {
  w1: () => import('./screens/w1_check.js').then((m) => m.w1CheckScreen(app)),
  story: () => import('./screens/story_screen.js').then((m) => m.storyScreen(app, { onShelf: () => {} })),
  wake_sleep: () => import('./screens/wake_sleep_screen.js').then((m) => m.wakeSleepScreen(app, { onShelf: () => {} })),
  card_match: () => import('./screens/card_match_screen.js').then((m) => m.cardMatchScreen(app, { onShelf: () => {} })),
  find_exact: () => import('./screens/find_exact_screen.js').then((m) => m.findExactScreen(app, { onShelf: () => {} })),
};
// 一覧にない名前は js/screens/<名前>.js の devScreen(app) を開く（英小文字と _ だけ）。
const name = new URLSearchParams(location.search).get('screen');
if (name && dev[name]) {
  dev[name]().then((s) => app.show(s));
} else if (name && /^[a-z0-9_]+$/.test(name)) {
  import(`./screens/${name}.js`).then((m) => app.show(m.devScreen(app)));
} else {
  nav.boot();
}
