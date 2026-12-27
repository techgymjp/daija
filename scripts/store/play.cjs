// Google Play 用のスクリーンショットの元画像（文字のない余白つき）を、20言語まとめて撮る。先に python3 -m http.server 8123 を動かしておく
// 使い方: node scripts/store/play.cjs 場面 保存先 [言語,言語]   （場面 run=巡行から結果まで、learn=練習、duel=競演、menu=大蛇選びと軒先）
// 1回遊び、見せ場で画面を止めて、文字だけを言語ごとに差し替えながら撮る。次に compose.cjs で見出しを付ける
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [, , part, OUT] = process.argv;
(async () => {
  const { LANGS } = await import(path.join(__dirname, '../../js/i18n.js')), langs = process.argv[4] ? process.argv[4].split(',') : Object.keys(LANGS);
  langs.forEach((l) => fs.mkdirSync(path.join(OUT, l), { recursive: true }));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 360, height: 530 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, locale: 'en' })).newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.addInitScript((learn) => {
    localStorage.setItem('daija.taught', learn ? '0' : '10'); localStorage.setItem('daija.goal', '0'); localStorage.setItem('daija.duelLevel', '3'); localStorage.setItem('daija.lang', 'en');
    const raf = requestAnimationFrame.bind(window); let kept = null;
    window.requestAnimationFrame = (f) => (window.HOLD ? (kept = f, 0) : raf(f));
    window.GO = () => { window.HOLD = false; if (kept) raf(kept); kept = null; };
    // 結果の絵の題名だけは後から言語ごとに書く
    const ft = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t, x, y) {
      if (this.canvas.id === 'picture' && t !== '#techgym') { const c = document.createElement('canvas'); c.width = this.canvas.width; c.height = this.canvas.height; c.getContext('2d').drawImage(this.canvas, 0, 0); window.BARE = { c, x, y, font: this.font, fill: this.fillStyle, align: this.textAlign }; }
      return ft.apply(this, arguments);
    };
  }, part === 'learn');
  await p.goto(`http://localhost:8123/?debug=1&playSeconds=${part === 'run' ? 22 : 75}`); await p.waitForSelector('#title:not([hidden])', { timeout: 60000 });
  await p.evaluate(() => { const s = __daija.stage; s.adapt = () => {}; });
  await p.evaluate(async () => { window.L = (await import('./js/i18n.js')).LANGS; });
  const until = (f, a) => p.waitForFunction(f, a, { timeout: 90000, polling: 25 });
  // 画面を止めて、全言語を撮る
  const shoot = async (n, flat) => {
    if (!flat) await p.evaluate(() => { window.HOLD = true; const s = __daija.stage; s.renderer.setPixelRatio(3); s.renderer.setSize(innerWidth, innerHeight, false); s.fire.u.uScale.value *= 2; s.render(); });
    await p.evaluate(() => { window.TX = ['say', 'coach', 'giftName', 'goal', 'verdict'].map((id) => [id, document.getElementById(id).textContent]); });
    for (const l of langs) {
      await p.evaluate((l) => {
        const en = window.L.en, s = window.L[l], $ = (x) => document.getElementById(x), sel = $('lang'); sel.value = l; sel.onchange({ target: sel });
        for (const [id, t] of window.TX) {
          if (!t) continue; let k = Object.keys(en).find((x) => en[x] === t), v = k && s[k];
          if (!v && id === 'giftName') { const i = en.k.findIndex((x) => t.includes(x)), j = en.parts.findIndex((x) => t.includes(x)); v = t.replace(en.k[i], s.k[i]).replace(en.parts[j], s.parts[j]); }
          if (!v) { const m = t.match(/\d+/); if (m) for (const x of ['goal', 'left']) if (t.includes(en[x].replace('{n}', m[0]))) v = t.replace(en.cleared, s.cleared).replace(en[x].replace('{n}', m[0]), s[x].replace('{n}', m[0])); }
          if (v) $(id).textContent = v; else console.log('訳せない', id, t);
        }
        const B = window.BARE;
        if (B && document.body.dataset.screen === 'result') { const c = $('picture'), g = c.getContext('2d'); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(B.c, 0, 0); g.textAlign = B.align; g.fillStyle = B.fill; g.direction = s.rtl ? 'rtl' : 'ltr'; g.font = B.font; g.fillText(s.title, B.x, B.y); g.direction = 'ltr'; g.font = '26px system-ui, sans-serif'; g.fillStyle = 'rgba(246,227,184,.6)'; g.fillText('#techgym', B.x, B.y + 44); g.restore(); }
      }, l);
      await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(flat ? 200 : 60);
      await p.screenshot({ path: path.join(OUT, l, `${n}.png`) });
    }
    await p.evaluate((t) => { const s = document.getElementById('lang'); s.value = 'en'; s.onchange({ target: s }); for (const [id, x] of window.TX) document.getElementById(id).textContent = x; if (!t) { __daija.stage.resize(); GO(); } }, !!flat);
    console.log(n);
  };
  p.on('console', (m) => { if (m.text().includes('訳せない')) console.log(m.text()); });
  const swing = () => p.evaluate(() => setInterval(() => { const n = __daija.state().now; dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: innerWidth / 2 + Math.sin(n * Math.PI * 76 / 60) * innerWidth * .4 })); }, 10));
  const fire = async () => { await p.mouse.move(180, 400); await p.mouse.down(); await until(() => { const n = __daija.neck, a = __daija.state().act; return (a !== 'run' && a !== 'duel') || n.headVel * Math.sin(n.head) > 2.2 && Math.abs(n.head) > .55; }); await p.mouse.up(); };
  if (part === 'run') {
    await p.click('#start'); await p.click('#go'); await until(() => __daija.state().runTime > 0); await swing();
    let last = 0, a = 0, c = 0;
    while (await p.evaluate(() => __daija.state().act === 'run')) {
      await until((t) => __daija.state().now > t || __daija.state().act !== 'run', last + .9); await fire(); last = (await p.evaluate(() => __daija.state())).now;
      const s = await p.evaluate(() => __daija.state());
      if (!a && s.heat === 5) { a = 1; await until((t) => __daija.state().now > t + .4, last); await shoot('1-fire'); }
      else if (a && !c && s.lit > 21) { c = 1; await until((t) => __daija.state().now > t + .35, last); await shoot('3-lanterns'); }
      last = (await p.evaluate(() => __daija.state())).now;
    }
    await until(() => __daija.state().act === 'bite' && __daija.state().hold > 2.3); await p.mouse.down(); await until(() => __daija.state().close > .42); await p.mouse.up();
    await until(() => __daija.state().close >= 1); await p.waitForTimeout(1200); await shoot('5-bite');
    await p.waitForSelector('#result:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(6000); await shoot('6-picture', true);
  } else if (part === 'learn') {
    await p.click('#start'); await p.click('#go'); await until(() => __daija.state().runTime > 0); await swing(); await p.mouse.move(180, 400); await p.mouse.down();
    await until((t) => document.getElementById('coach').textContent === t && __daija.state().now > 1, await p.evaluate(() => L.en.coach)); await until(() => { const n = __daija.neck; return document.getElementById('say').textContent === L.en.letgo && Math.abs(n.head) > .4; }); await shoot('2-learn');
  } else if (part === 'duel') {
    await p.click('#duelBtn'); await p.click('#duelMe button:nth-child(1)'); await p.click('#duelFoe button:nth-child(2)'); await p.click('#duelGo'); await swing();
    for (let i = 0; i < 3; i++) { await until(() => __daija.state().can); await fire(); await p.waitForTimeout(300); }
    await until(() => __daija.state().who === 1); await until(() => __daija.stage.fire.on(1)); await p.waitForTimeout(500); await shoot('4-duel');
  } else {
    await p.click('#start'); await p.click('#kinds button:nth-child(4)'); await p.click('#roads button:nth-child(2)'); await p.waitForTimeout(2500); await shoot('7-choose');
  }
  await b.close();
})().catch((e) => { console.log(part, e.message.split('\n')[0]); process.exit(1); });
