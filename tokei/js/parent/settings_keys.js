// 保護者の設定の鍵（lib/parent/settings_keys.dart を移したもの。ProgressStore.flag で読む）。
// 音の鍵（sound_voice など）は js/sound/sound.js の SoundKind にある。

/** P5：時計の下にデジタル表示を出すか。初めは出さない。 */
export const showDigitalKey = 'show_digital';
/** P5：第2章あそび②を検証のしかたで遊ぶか。初めは ON。 */
export const trialShortWhereKey = 'trial_short_where';
/** 前回の終わり方（P1 の声かけ例）。途中で C7b なら endCut、区切りで H2 なら endBreak。 */
export const endCutKey = 'end_cut';
export const endBreakKey = 'end_break';
/** P5：保護者ゲートを漢数字にするか。初めは OFF（かけ算）。 */
export const gateKanjiKey = 'gate_kanji';
/** 「おうちの とけい」：アナログ／デジタル／ない。 */
export const homeClockSetKey = 'home_clock_set';
export const homeClockDigitalKey = 'home_clock_digital';
export const homeClockNoneKey = 'home_clock_none';
