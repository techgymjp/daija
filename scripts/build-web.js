// Web 版と同じファイルを www/ にまとめ、Android アプリに同梱する。アプリ用は --app を付ける
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..'), out = path.join(root, 'www');
const app = process.argv.includes('--app');
fs.rmSync(out, { recursive: true, force: true });
for (const item of ['index.html', 'manifest.webmanifest', 'css', 'js', 'vendor', 'assets']) fs.cpSync(path.join(root, item), path.join(out, item), { recursive: true });
fs.rmSync(path.join(out, 'assets', 'app'), { recursive: true, force: true });      // アイコンの元画像は同梱しない

// Google Play 用のビルドでだけ、本番の広告を使う
const mode = process.env.ADMOB_MODE === 'production' ? 'production' : 'test';
fs.writeFileSync(path.join(out, 'js', 'ads-config.js'), `// ビルド時に生成\nexport const AD_MODE = '${mode}';\n`);
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json')));
const label = process.env.VERSION_CODE ? `v${process.env.VERSION_NAME || version} (build ${process.env.VERSION_CODE})` : 'dev';
fs.writeFileSync(path.join(out, 'js', 'build-info.js'), `// ビルド時に生成\nexport const APP_VERSION = '${label}';\n`);

// 調整や撮影のための仕組みは Web 版だけに置き、アプリのファイルからは取り除く（行末に @web-only を付けた行）
if (app) for (const f of ['js/main.js', 'js/config.js', 'index.html']) {
  const p = path.join(out, f), lines = fs.readFileSync(p, 'utf8').split('\n'), kept = lines.filter((l) => !l.includes('@web-only'));
  if (kept.length === lines.length) throw new Error(`@web-only が ${f} に見つかりません`);
  fs.writeFileSync(p, kept.join('\n'));
}
if (mode === 'production') {
  // ID がそろっていないまま公開しないよう知らせる
  if (fs.readFileSync(path.join(root, 'android/app/src/main/res/values/strings.xml'), 'utf8').includes('3940256099942544')) console.log('::warning::AdMob のアプリ ID がテスト用のままです（values/strings.xml）');
  if (/production: \{[^}]*''/.test(fs.readFileSync(path.join(root, 'js/ads.js'), 'utf8'))) console.log('::warning::本番の広告ユニット ID が空です。空の種類の広告は出ません（js/ads.js）');
}
console.log(`www/ を作りました（${app ? 'アプリ' : 'Web'}、広告: ${mode}、${label}）`);
