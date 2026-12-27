# Google Play のストア素材（20言語）

登録は techgymjp/play-publisher の Actions で行う。置き場所と形は、そちらの README のとおり。

| もの | 場所 |
| --- | --- |
| 掲載文の元（1言語1ファイル） | `listings/src/<言語コード>.txt` |
| 登録用の掲載文、リリースノート | `listings/listings.json`、`release-notes.json`（`node scripts/store/listings.mjs` で作る） |
| 画面、フィーチャーグラフィック、アイコン | `play/` |

画像の撮り直し：`python3 -m http.server 8123` を動かし、`node scripts/store/play.cjs run|learn|duel|menu 元画像のフォルダ` を4つ実行してから、`node scripts/store/compose.cjs 元画像のフォルダ`

## Play Console「アプリのコンテンツ」の回答の目安

- **プライバシー ポリシー**: https://techgym.jp/privacy-policy/
- **広告**: 「はい、広告を含みます」
- **アプリのアクセス権**: 「制限なし（ログイン不要）」
- **広告 ID**: 使用する（「広告またはマーケティング」と「アナリティクス」）
- **ターゲット ユーザー**: 13 歳以上（13 歳未満を含めると広告に制限がかかる）
- **データ セーフティ**: アプリ自体は個人情報を集めない。Google AdMob が広告 ID とアプリの操作を、広告とアナリティクスの目的で収集・共有する。通信は暗号化されている。※ AdMob の公式ガイドで最終確認する
- **コンテンツのレーティング**: 暴力・流血なし。火は幻想的な表現で、人や建物が燃える場面はない
