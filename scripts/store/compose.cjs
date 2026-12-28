// play.cjs で撮った画面に、その言語の見出しを付けて 1080×1920 にする。フィーチャーグラフィックも作る
// 使い方: node scripts/store/compose.cjs 元画像のフォルダ [言語コード,… または all] [作り直す番号。例 5]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '../..'), RAW = process.argv[2], N = ['1-fire', '2-learn', '3-lanterns', '4-duel', '5-bite', '6-picture', '7-choose'];
const CODE = { 'ja-JP': 'ja', 'en-US': 'en', 'es-ES': 'es', 'pt-BR': 'pt', 'de-DE': 'de', 'fr-FR': 'fr', 'it-IT': 'it', 'ko-KR': 'ko', 'zh-TW': 'zh-Hant', id: 'id', 'ru-RU': 'ru', vi: 'vi', 'tr-TR': 'tr', th: 'th', ar: 'ar', 'hi-IN': 'hi', 'bn-BD': 'bn', ur: 'ur', sw: 'sw', 'ta-IN': 'ta' };
const b64 = (f) => fs.readFileSync(f).toString('base64');
(async () => {
  const { LANGS } = await import(path.join(R, 'js/i18n.js')), b = await chromium.launch(), todo = Object.keys(CODE).filter((g) => !process.argv[3] || process.argv[3] === 'all' || process.argv[3].split(',').includes(g));
  const fonts = `@font-face{font-family:TJ;src:url(data:font/woff2;base64,${b64(R + '/assets/title-ja.woff2')})}@font-face{font-family:TE;font-weight:900;src:url(data:font/woff2;base64,${b64(R + '/assets/title-eu.woff2')})}`;
  const bg = b64(R + '/docs/store/feature-bg.png');
  const fit = (p, sel, w, h) => p.evaluate(([sel, w, h]) => { const e = document.querySelector(sel); let s = parseFloat(getComputedStyle(e).fontSize); while ((e.scrollWidth > w || e.scrollHeight > h) && s > 20) e.style.fontSize = (s -= 2) + 'px'; return s; }, [sel, w, h]);
  await Promise.all([0, 1, 2, 3].map(async () => {
    const p = await (await b.newContext({ viewport: { width: 1080, height: 1920 } })).newPage();
    for (let g; (g = todo.shift());) {
      const l = CODE[g], s = LANGS[l], dir = s.rtl ? 'rtl' : 'ltr', out = path.join(R, 'docs/store/play', g); fs.mkdirSync(out + '/screenshots', { recursive: true });
      const caps = fs.readFileSync(path.join(R, 'docs/store/listings/src', g + '.txt'), 'utf8').split('\n')[2].split('|'), title = ['ja'].includes(l) ? 'TJ' : 'TE', sizes = [];
      const body = `system-ui,"Noto Sans","Noto Sans CJK ${{ ko: 'KR', 'zh-Hant': 'TC' }[l] || 'JP'}","Noto Sans Arabic","Noto Sans Devanagari","Noto Sans Bengali","Noto Sans Tamil","Noto Sans Thai",sans-serif`;
      await p.setViewportSize({ width: 1080, height: 1920 });
      for (let i = 0; i < 7; i++) {
        if (process.argv[4] && !process.argv[4].includes(i + 1)) continue;
        await p.setContent(`<html lang="${l}" dir="${dir}"><style>*{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;background:#05060f;overflow:hidden;position:relative}
img{position:absolute;left:0;top:330px;width:1080px;height:1590px}header{position:absolute;inset:0 0 auto;height:330px;background:linear-gradient(#8f1712,#c22a16);border-bottom:8px solid #ffc94a;display:grid;place-items:center;z-index:1}
h1{width:960px;max-height:250px;text-align:center;font:800 78px/1.32 ${body};color:#fff3d2;text-shadow:0 4px 0 #5a0c08;text-wrap:balance;word-break:${l === 'ja' ? 'auto-phrase' : l === 'ko' ? 'keep-all' : 'normal'}}</style><img src="data:image/png;base64,${b64(path.join(RAW, l, N[i] + '.png'))}"><header><h1>${caps[i]}</h1></header>`);
        await p.evaluate(() => Promise.all([document.fonts.ready, document.querySelector('img').decode()])); sizes.push(await fit(p, 'h1', 960, 250));
        await p.screenshot({ path: `${out}/screenshots/${N[i]}.jpg`, type: 'jpeg', quality: 84 });
      }
      if (process.argv[4]) { console.log(g, sizes.join(' ')); continue; }
      await p.setViewportSize({ width: 1024, height: 500 });
      await p.setContent(`<html lang="${l}" dir="${dir}"><style>${fonts}*{margin:0}body{width:1024px;height:500px;background:url(data:image/png;base64,${bg})}h1{position:absolute;left:52px;top:60px;width:430px;height:380px;display:flex;align-items:center;font:${l === 'ja' ? 400 : 900} ${l === 'ja' ? 92 : 68}px/${['ar', 'ur', 'hi', 'bn', 'ta', 'th'].includes(l) ? 1.45 : 1.2} ${title},${body.replace('system-ui,', l === 'ja' ? '' : '')};color:#fbeecb;text-shadow:0 0 26px #ff6a1a,0 3px 10px #000}h1 span{text-wrap:balance;width:430px;word-break:${l === 'ko' ? 'keep-all' : 'normal'}}</style><h1><span>${s.stack && l === 'ja' ? s.stack.join('<br>') : s.title}</span></h1>`);
      await p.evaluate(() => document.fonts.ready); await p.evaluate(() => { const h = document.querySelector('h1'), e = h.firstChild; let z = parseFloat(getComputedStyle(h).fontSize); while ((e.scrollWidth > 430 || e.offsetHeight > 380) && z > 24) h.style.fontSize = (z -= 2) + 'px'; });
      await p.screenshot({ path: out + '/feature-graphic.png' }); console.log(g, sizes.join(' '));
    }
  }));
  fs.copyFileSync(R + '/docs/store/icon-512.png', R + '/docs/store/play/icon-512.png'); await b.close();
})().catch((e) => { console.log(e.message); process.exit(1); });
