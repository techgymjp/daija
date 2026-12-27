// docs/store/listings/src/<言語コード>.txt から、listings.json とリリースノートを作り、文字数を確かめる
// 書式: 1行目=アプリ名(30字) 2行目=簡単な説明(80字) 3行目=画像の見出し7つ(|区切り) 4行目=リリースノート --- 以降=詳しい説明(4000字)
import fs from 'node:fs';
const D = new URL('../../docs/store/', import.meta.url), src = new URL('listings/src/', D), out = {}, notes = {}; let bad = 0;
const len = (s) => [...s].length;
for (const f of fs.readdirSync(src).sort()) {
  const [h, ...b] = fs.readFileSync(new URL(f, src), 'utf8').split('\n---\n'), [title, short, caps, note] = h.split('\n'), full = b.join('\n---\n').trim(), l = f.replace('.txt', '');
  const ok = len(title) <= 30 && len(short) <= 80 && caps.split('|').length === 7 && len(note) <= 500 && len(full) >= 3000 && len(full) <= 4000; if (!ok) bad++;
  console.log(ok ? 'ok' : 'NG', l, len(title), len(short), len(full)); out[l] = { title, short, full }; notes[l] = note;
}
fs.writeFileSync(new URL('listings/listings.json', D), JSON.stringify(out, null, 1) + '\n'); fs.writeFileSync(new URL('release-notes.json', D), JSON.stringify(notes, null, 1) + '\n');
console.log(Object.keys(out).length, '言語', bad ? `文字数が合わない: ${bad}` : ''); process.exit(bad ? 1 : 0);
