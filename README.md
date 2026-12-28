# 火を吹く大蛇

重い大蛇の首を振り、指を離して火を吹く、通りの提灯をともしていく3Dゲーム（「競演」まで）。

- 公開先：https://techgymjp.github.io/daija/
- Web 版はビルド不要。`main` のルートをそのまま GitHub Pages で公開する
- 手元で動かす：`python3 -m http.server` のあと http://localhost:8000/
- 大蛇4体と通り5本の違い、「かませ」の加減も `js/config.js` にある
- 「今夜の通り」は `js/daily.js`。日本時間の日付だけで決まり、サーバーは使わない。`KINDS`・`STREETS`・`js/street.js` の並びを変えると、その日の通りも変わるので注意
- 「競演」の決まりと相手の動きは `js/duel.js`、強さや釣り合いの値は `js/config.js` の `DUEL`
- 「軒先」（もらった部位を飾る）は `js/eave.js`。記録は端末の中だけに残る
- 観客は `js/crowd.js`、盛り上がり（🔥の連続と大きな火）は `js/heat.js` と `js/config.js` の `HEAT`
- 重い端末で下げる段は `js/config.js` の `LEVELS`
- 手触りの調整は `js/config.js` の1か所。URL に `?headLag=6&neckTempo=0.9` のように付けると一時的に試せる
- 文言（20言語）は `js/i18n.js`。題名を変えたら `assets/title-*.woff2` に入っている文字も確認する
- 素材の出どころは `CREDITS.md`
- 1回ごとの目標（提灯の数）は `js/config.js` の `GOALS`、離す合図が光る早さは `HEAT.cue`
- 初めての人は、3回うまく離すまで練習になる。通りと時間は止まり、金色の間は動きがゆっくりになる（`SLOW`）。慣れたかどうかは `localStorage` の `daija.taught`（うまく離せた回数）。もう一度試すときは、これを消す
- 質感（和紙の繊維、木目、塗りのむら、凹凸）は `js/build.js` の `aged`、町家の絵は `js/town.js`、かませの人物は `js/people.js`（赤ちゃんの頭と表情は `js/baby.js`）、山車を曳く人は `js/crowd.js` の `Pullers`。画像ファイルは使わず、すべてその場で描いている

## Android アプリ

Web 版と同じファイルを Capacitor でアプリに同梱します。アプリ ID は `jp.techgym.daija`（Google Play に一度公開すると変更できません）。

- 動作確認用の APK：https://github.com/techgymjp/daija/releases/tag/android-latest （直接ダウンロード：https://github.com/techgymjp/daija/releases/latest/download/daija.apk ）

<img src="docs/apk-qr.png" alt="ダウンロード画面の QR コード" width="180">

- `main` に push すると `.github/workflows/android.yml` が APK を作り、上のページに載せる。GitHub Secrets に鍵を登録すると、Google Play 用の署名付き `.aab` も Artifact に出る
- 手元の PC：`npm ci` → `npm run android:sync` → `npm run android:open`
- アプリだけの機能は `js/native.js`（共有、画像の保存）と `js/ads.js`（広告）。行末に `@web-only` を付けた行は、アプリには入らない
- ストア用の画像と文章は `docs/store/`、アイコンの元画像は `assets/app/`

### 広告（AdMob。アプリだけ）

| 種類 | 出す場面 |
| --- | --- |
| バナー | 題名、遊び方、一時停止、結果の画面。遊んでいる間は出さない |
| 全画面 | 遊び始めるとき、題名に戻るとき、一時停止から再開するとき、もう一度遊ぶとき |
| リワード | 「かませ」のご利益が3以下のとき、見ると1回やり直せる（1回の巡行で3回まで。`js/config.js` の `REDO`） |

- APK はいつもテスト広告。`.aab` だけが本番の広告になる（`ADMOB_MODE=production`）。**本番の広告を自分で押さない**
- 広告ユニット ID は `js/ads.js` の `production`、AdMob のアプリ ID は `android/app/src/main/res/values/strings.xml`。すべて設定済み（空にした種類の広告は出ない）

## ライセンス

著作権はテックジム株式会社に帰属します。許可なく複製、改変、再配布、公開、販売することはできません（受講生の学習目的を除く）。詳しくは `LICENSE`。同梱の three.js と書体は、それぞれのライセンスに従います。
