// P7 このアプリについて（lib/parent/about_screen.dart を移したもの。保護者の画面）。
// 作り手、学びの考え方（効果が実証済みとは書かない）、安心のための設計、プライバシー、開発記、クレジット。
// 住所は押すと新しいタブ（お問い合わせはメールのアプリ）で開く。コピーもできる。
// Web 版で変えた所：課金・ストア・端末のバックアップ・アプリの削除の文を、Web 版のこと（記録は
// このブラウザの中だけ、設定から書き出せる）に書きかえた。ストア・レビューの住所はない。

import { parentPage, h, head, button, copyText, toast, externalLink } from '../parent/parent_ui.js';

/** 開発記（note）の住所。外部リンクは保護者画面（ゲートの奥）にだけ置く。 */
export const devlogUrl = 'https://note.com/harusakulab';
/** プライバシーポリシーの住所。 */
export const privacyPolicyUrl = 'https://harusakulab.com/privacy.html';
/** 不具合・感想の受け口。 */
export const contactEmail = 'hello@harusakulab.com';

/**
 * 作り手の個人の一文。公開版で出さないときは '' にする（docs/web-design.md「公開の前に」）。
 * '' のときは「作った人」の見出しの下に残りの一文だけ出る。
 */
export const makerPersonalNote = 'ハルサクラボ（個人開発）が作りました。';

/** 画面の節（見出しと「・」の行）。画面に頼らないので、テストでも読む。 */
export function aboutSections(personal = makerPersonalNote) {
  return [
    ['作った人', [
      ...(personal ? [personal] : []),
      '"教える"より"問いかける"声かけを大事にしています。',
    ]],
    ['学びの考え方', [
      '小学1年で学ぶ「時刻の読み方」に、遊びながら親しめるようにしています（先取りのドリルにはしません）。',
      '長い針を回すと短い針もいっしょに動くので、「3時半」の短い針が3と4のあいだにあることを目で確かめられます。',
      'まちがえると少しやさしくなり、正しい位置を見せます。ヒントは何回使っても減点しません。',
      '点数や順位はつけず、できたことを言葉でほめます。',
      '最後は「とけいがかり ミッション」で、おうちの時計を見るきっかけにします。',
      'これらは設計の考え方です。このアプリで時計が読めるようになることを保証するものではありません。',
    ]],
    ['安心のための設計', [
      '広告・課金の誘い・ランキング・くじ・毎日のログインボーナスはありません。',
      '遊ぶ時間は、渡すときに保護者が決めます。時間になると、お子さんが自分で「おしまい」にします。',
      '時間を過ぎても、ブザーや怖い音は鳴らしません。ゆっくり暗くなり、おうちの方に渡すよう案内します。',
      '外部のサイトへの案内は、この保護者の画面にだけあります。',
    ]],
    ['プライバシー', [
      'ログインはなく、記録（進み具合・設定）はこのブラウザの中に保存します。開発者には届きません。',
      '開発者や第三者にデータを送ることはありません。',
      'ブラウザのサイトのデータを消すと、記録も消えます。設定の「記録の書き出しと読み込み」でファイルに残せます。',
    ]],
  ];
}

/** 外の住所（見出し・住所・開く先・ボタンの字）。 */
export const aboutLinks = Object.freeze([
  { id: 'privacy', title: 'プライバシーポリシー（全文）', text: privacyPolicyUrl, href: privacyPolicyUrl,
    openLabel: 'ブラウザで開く', copyLabel: '住所をコピー' },
  { id: 'devlog', title: '開発記（note）', text: devlogUrl, href: devlogUrl,
    openLabel: 'ブラウザで開く', copyLabel: '住所をコピー' },
  { id: 'mail', title: 'お問い合わせ（不具合・ご感想）', text: contactEmail, href: `mailto:${contactEmail}`,
    openLabel: 'メールを書く', copyLabel: 'メールアドレスをコピー' },
]);

/**
 * @param {object} o onClose（閉じる）・onCredits（クレジットへ）
 */
export function aboutScreen(app, { onClose, onCredits } = {}) {
  const { el, body } = parentPage('about', 'このアプリについて', { onClose: () => onClose?.() });
  for (const [title, lines] of aboutSections()) {
    const sec = h('section', 'about-section');
    sec.appendChild(head(title));
    for (const l of lines) sec.appendChild(h('p', 'about-line', `・${l}`));
    body.appendChild(sec);
  }
  for (const l of aboutLinks) {
    const sec = h('section', 'about-url');
    sec.dataset.key = `about-${l.id}`;
    sec.appendChild(head(l.title));
    sec.appendChild(h('p', 'about-addr selectable', l.text));
    const row = h('div', 'parent-actions');
    row.appendChild(externalLink(l.href, l.openLabel, { id: `about-open-${l.id}` }));
    row.appendChild(button(l.copyLabel, async () => {
      toast(await copyText(l.text) ? 'コピーしました' : 'コピーできませんでした。住所を選んで写してください', 3000);
    }, { kind: 'text', id: `about-copy-${l.id}` }));
    sec.appendChild(row);
    body.appendChild(sec);
  }
  const credits = h('button', 'about-credits');
  credits.type = 'button';
  credits.dataset.key = 'about-credits';
  credits.append(h('span', '', 'クレジット（声・音楽・効果音）'), h('span', 'about-chev', '›'));
  credits.querySelector('.about-chev').setAttribute('aria-hidden', 'true');
  credits.addEventListener('click', () => onCredits?.());
  body.appendChild(credits);

  return {
    el,
    onShow() { window.scrollTo(0, 0); },
    onHide() {},
    onBack() { onClose?.(); },
  };
}

/** 開発用：?screen=about_screen */
export function devScreen(app) {
  return aboutScreen(app, { onClose: () => {}, onCredits: () => {} });
}
