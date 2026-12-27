// ストア用のスクリーンショット（1080×1920）を撮る。先に python3 -m http.server 8123 を動かしておく
// 使い方: node scripts/store/shots.cjs ja|en 0|1   （0=巡行から結果まで、1=競演）
const { chromium } = require('playwright'), path = require('path');
const [, , lang = 'ja', part = '0'] = process.argv, OUT = path.join(__dirname, '../../docs/store/');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, locale: lang })).newPage();
  await p.addInitScript(() => {
    localStorage.setItem('daija.taught', '10'); localStorage.setItem('daija.goal', '0'); localStorage.setItem('daija.duelLevel', '3');
    const raf = requestAnimationFrame.bind(window); let kept = null;
    window.requestAnimationFrame = (f) => (window.HOLD ? (kept = f, 0) : raf(f));
    window.GO = () => { window.HOLD = false; if (kept) raf(kept); kept = null; };
  });
  await p.goto(`http://localhost:8123/?debug=1&playSeconds=${part === '0' ? 22 : 75}`); await p.waitForSelector('#title:not([hidden])', { timeout: 50000 });
  await p.evaluate(() => { const s = __daija.stage; s.adapt = () => {}; });
  const shot = async (n) => {
    await p.evaluate(() => { window.HOLD = true; const s = __daija.stage, w = innerWidth, h = innerHeight; s.renderer.setPixelRatio(3); s.renderer.setSize(w, h, false); s.fire.u.uScale.value *= 2; s.render(); });
    await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}${lang}-${n}.jpg`, type: 'jpeg', quality: 92 });
    await p.evaluate(() => { const s = __daija.stage; s.resize(); GO(); });
  };
  const until = (f, a) => p.waitForFunction(f, a, { timeout: 90000, polling: 25 });
  const swing = () => p.evaluate(() => setInterval(() => { const n = __daija.state().now; dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: innerWidth / 2 + Math.sin(n * Math.PI * 76 / 60) * innerWidth * .4 })); }, 10));
  const fire = async () => { await p.mouse.move(180, 480); await p.mouse.down(); await until(() => { const n = __daija.neck, a = __daija.state().act; return (a !== 'run' && a !== 'duel') || n.headVel * Math.sin(n.head) > 2.2 && Math.abs(n.head) > .55; }); await p.mouse.up(); };
  if (part === '0') {
    await p.click('#start'); await p.click('#go'); await until(() => __daija.state().runTime > 0); await swing();
    let last = 0, a = 0, c = 0;
    while (await p.evaluate(() => __daija.state().act === 'run')) {
      await until((t) => __daija.state().now > t || __daija.state().act !== 'run', last + .9); await fire(); last = (await p.evaluate(() => __daija.state())).now;
      const s = await p.evaluate(() => __daija.state());
      if (!a && s.heat === 5) { a = 1; await until((t) => __daija.state().now > t + .4, last); await shot('1-fire'); }
      else if (a && !c && s.lit > 21) { c = 1; await until((t) => __daija.state().now > t + .35, last); await shot('2-lanterns'); }
      last = (await p.evaluate(() => __daija.state())).now;
    }
    await until(() => __daija.state().act === 'bite' && __daija.state().hold > 2.3); await p.mouse.down(); await until(() => __daija.state().close > .42); await p.mouse.up();
    await until(() => __daija.state().close >= 1); await p.waitForTimeout(1200); await shot('3-bite');
    await p.waitForSelector('#result:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(6000); await p.screenshot({ path: `${OUT}${lang}-5-picture.jpg`, type: 'jpeg', quality: 92 });
  } else {
    await p.click('#duelBtn'); await p.click('#duelMe button:nth-child(1)'); await p.click('#duelFoe button:nth-child(2)'); await p.click('#duelGo'); await swing();
    for (let i = 0; i < 3; i++) { await until(() => __daija.state().can); await fire(); await p.waitForTimeout(300); }
    await until(() => __daija.state().who === 1); await until(() => __daija.stage.fire.on(1)); await p.waitForTimeout(500); await shot('4-duel');
  }
  await b.close();
})().catch((e) => { console.log(e.message); process.exit(1); });
