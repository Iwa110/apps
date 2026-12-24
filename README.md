# アプリおきば

GitHub Pages で公開している小さなWebアプリ置き場です。

公開URL: https://iwa110.github.io/apps/

## アプリ

- [かずのうちゅう](https://iwa110.github.io/apps/kazu-no-uchuu/) — 大きな数を体感する子ども向けアプリ(PWA)。フォントのライセンスは [kazu-no-uchuu/FONT-LICENSE.txt](kazu-no-uchuu/FONT-LICENSE.txt)
- [けいさんてつどう](https://iwa110.github.io/apps/keisan-tetsudo/) — 駅を進みながら、暗算のできる範囲を広げる(PWA)。フォントのライセンスは [keisan-tetsudo/FONT-LICENSE-m-plus-rounded-1c.txt](keisan-tetsudo/FONT-LICENSE-m-plus-rounded-1c.txt)
- [47のちず](https://iwa110.github.io/apps/chizu-47/) — パズルとカードで都道府県を覚える(PWA)。フォントのライセンスは [chizu-47/FONT-LICENSE-m-plus-rounded-1c.txt](chizu-47/FONT-LICENSE-m-plus-rounded-1c.txt)、写真の撮影者と利用条件はアプリ内の「おとなの方へ」に記載
- [かたちのくに](https://iwa110.github.io/apps/katachi/) — かたちあわせ・つみきかぞえ・つみきづくりで図形と空間をあそぶ(4〜6歳)
- [とけい](https://iwa110.github.io/apps/tokei/) — とけいの読み方に、遊びながら親しむ(4〜6歳)。声・音楽・効果音は [tokei/README.md](tokei/README.md) のとおり、アプリの中で鳴らすためだけに置いているので取り出して使わないでください
- [いろのたしざん](https://iwa110.github.io/apps/iro-tashizan/) — 絵の具をまぜて色を見つける、色の足し算あそび(4〜6歳)。フォントのライセンスは [iro-tashizan/FONT-LICENSE-zen-maru-gothic.txt](iro-tashizan/FONT-LICENSE-zen-maru-gothic.txt)

## ホーム画面への追加(iPhone / iPad)

Safari でアプリのURLを開き、共有ボタンから「ホーム画面に追加」を選びます。追加後、電波がある状態でアイコンから一度開くと、以後はオフラインでも使えます。

## アプリの追加と更新

アプリごとに英小文字のフォルダを1つ作り、`index.html` と `README.md` の一覧に足して `main` に push すると公開されます。同じURL配下のアプリは保存領域を共有するため、保存データのキーは `<フォルダ名>:` で始めます(かずのうちゅうの `kazu-v1` は例外としてそのまま)。
