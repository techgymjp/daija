# Google Play ストア掲載情報（下書き）

Play Console の「ストアの掲載情報」に貼り付けて使います。既定の言語を日本語にし、「翻訳を管理」から英語（en-US）を追加してください。
アプリ名は仮題です。

## 画像（このフォルダ）

| 用途 | ファイル | サイズ |
| --- | --- | --- |
| アプリのアイコン | `icon-512.png` | 512 × 512 |
| フィーチャー グラフィック | `feature-graphic-ja.png`、`feature-graphic-en.png` | 1024 × 500 |
| スクリーンショット（日本語） | `ja-1-fire.jpg` 〜 `ja-5-picture.jpg` | 1080 × 1920 |
| スクリーンショット（英語） | `en-1-fire.jpg` 〜 `en-5-picture.jpg` | 1080 × 1920 |

撮り直すとき：`python3 -m http.server 8123` を動かし、`node scripts/store/shots.cjs ja 0`（続けて `ja 1`、`en 0`、`en 1`）

---

## 日本語

**アプリ名**（30 文字以内）

```
火を吹く大蛇 - 夜空に描く火の絵
```

**簡単な説明**（80 文字以内）

```
重い首を振って、指を離せば火を吹く。大蛇の山車で通りの提灯をともし、夜空に火の絵を描く指1本の3Dゲーム。
```

**詳しい説明**

```
重い首を振りきって、夜の街に火を描け。

指で大蛇の首を左右に振り、輪が金色に光った瞬間に離すと、夜空へ火を吹きます。
通りの提灯に火の明かりをともし、沿道を沸かせましょう。
吹いた火の跡は、最後に1枚の「火の絵」になります。

■ 指1本で遊べる
・触れて左右に動かし、離すだけ
・首の重さを感じながら、太鼓に合わせて大きく振る
・うまく離し続けると沿道が沸き、5回ごとに大きな火

■ 毎回の目標
・提灯をいくつともせるか。達成するたびに目標が上がる
・最後は祭りの風習「かませ」。大蛇の口を赤ちゃんにそっと触れさせ、一年の健康を願う

■ 遊び方いろいろ
・動きの違う大蛇4体と、様子の違う通り5本
・毎日変わる「今夜の通り」。世界中の全員が同じ条件で遊ぶ
・大蛇どうしが交互に火を吹き、夜空を広く埋めた方が勝つ「競演」
・遊ぶたびにもらえる大蛇の一部を、軒先に飾る

■ そのほか
・火の絵は、保存も共有もできる
・オフラインでも遊べる（広告と共有には通信が必要）
・20言語に対応
・まぶしさを抑える「光をひかえめに」

福岡県大牟田市に伝わる、大蛇の山車の祭りに着想を得た創作です。登場する大蛇は架空のものです。
遊びのための表現です。火や花火でまねをしないでください。
```

---

## English

**App name** (max 30 characters)

```
Fire-Breathing Giant Serpent
```

**Short description** (max 80 characters)

```
Swing the heavy neck, let go, breathe fire. Light the lanterns of the festival!
```

**Full description**

```
Swing the heavy neck and paint the night with fire.

Drag to swing the giant serpent’s neck, and let go when the ring turns gold: it breathes fire into the night sky.
Light the lanterns along the street and thrill the crowd.
At the end, your trails of fire become one picture.

■ ONE FINGER IS ALL YOU NEED
• Touch, drag left and right, and let go
• Feel the weight of the neck and swing with the drum
• Keep your timing and the crowd roars: every fifth good release is a huge blast

■ A GOAL EVERY TIME
• How many lanterns can you light? Each goal you reach raises the next
• Finish with the gentle bite, a festival custom that wishes a child a healthy year

■ MANY WAYS TO PLAY
• Four serpents that move differently, five streets with their own mood
• Tonight’s street changes daily and is the same for everyone in the world
• Face a rival serpent and fill more of the night sky to win
• Collect serpent parts and hang them under the eaves of your house

■ FEATURES
• Save or share your fire picture
• Plays offline (ads and sharing need a connection)
• 20 languages
• A softer light setting

Inspired by the giant serpent float festival of Omuta, Fukuoka, Japan. The serpents in this game are fictional.
This is a fantasy for play. Do not imitate it with real fire or fireworks.
```

---

## Play Console「アプリのコンテンツ」の回答の目安

- **プライバシー ポリシー**: https://techgym.jp/privacy-policy/
- **広告**: 「はい、広告を含みます」
- **アプリのアクセス権**: 「制限なし（ログイン不要）」
- **広告 ID**: 使用する（「広告またはマーケティング」と「アナリティクス」）
- **ターゲット ユーザー**: 13 歳以上（13 歳未満を含めると広告に制限がかかる）
- **データ セーフティ**: アプリ自体は個人情報を集めない。Google AdMob が広告 ID とアプリの操作を、広告とアナリティクスの目的で収集・共有する。通信は暗号化されている。※ AdMob の公式ガイドで最終確認する
- **コンテンツのレーティング**: 暴力・流血なし。火は幻想的な表現で、人や建物が燃える場面はない
