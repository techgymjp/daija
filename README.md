# 火を吹く大蛇

重い大蛇の首を振り、指を離して火を吹く、通りの提灯をともしていく3Dゲーム（「競演」まで）。

- 公開先：https://techgymjp.github.io/daija/
- ビルド不要。`main` のルートをそのまま GitHub Pages で公開する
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
