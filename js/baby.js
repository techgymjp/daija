import * as THREE from '../vendor/three.module.min.js';
import { isTouch } from './config.js';
import { Paint, horn, canvasTexture, aged } from './build.js';

// 「かませ」の赤ちゃんの頭（生後10か月くらい）。
// 広いおでこ、頭の真ん中より下にある目、低くて丸い鼻、ふっくらした頬。表情ごとに、顔の形も絵も変える。
const N = isTouch ? 512 : 1024;
const bell = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));
const ramp = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const SKIN = 0xf0c4a6;
// 目、鼻、口の位置（頭の中心が0、端が±1）
const EYE = { x: .345, y: -.1 }, NOSE = -.36, MOUTH = -.58;

function shape(mood) {
  const cry = mood === 'cry', smile = mood === 'smile', U = isTouch ? 56 : 76, V = isTouch ? 46 : 62, pos = [], uv = [], idx = [];
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const t = i / U * 2 - 1, a = Math.PI * (.4 * t + .6 * t * t * t), b = j / V * Math.PI;
    const u = Math.sin(a) * Math.sin(b), v = Math.cos(b); let z = Math.cos(a) * Math.sin(b);
    const f = ramp(0, .4, z), g = (cx, cy, sx, sy) => bell(Math.abs(u), v, cx, cy, sx, sy), c = (cy, sx, sy) => bell(u, v, 0, cy, sx, sy);
    // 頭は上が広く、頬でふくらみ、小さなあごへすぼむ
    let x = u * (.93 + .035 * bell(0, v, 0, .3, 1, .4) + (cry || smile ? .055 : .04) * bell(0, v, 0, -.4, 1, .22) - .2 * ramp(-.62, -1, v));
    const y = v * (v > 0 ? 1.04 : cry ? 1.03 : .99); z *= z > 0 ? .92 : 1.02;
    let d = .05 * c(.34, .55, .34) + .1 * c(-.72, .5, .28);                                       // おでこの丸み、口もと
    d += .035 * c(-.2, .11, .12) + .09 * c(NOSE + .015, .12, .1) + .03 * g(.115, NOSE - .02, .065, .06);     // 低い鼻すじ、丸い鼻先、小鼻
    d += -.05 * g(.33, EYE.y + .01, .2, .13) + .035 * g(.345, EYE.y, .14, .085) + .022 * g(.33, .1, .24, .08);    // 目のくぼみと、まぶたの丸み
    d += (cry || smile ? .12 : .085) * g(cry || smile ? .47 : .49, cry || smile ? -.36 : -.44, .23, .2);        // 頬
    d += .075 * c(-.84, .2, .12) - .035 * c(-.715, .2, .045);                                       // あごと、下唇の下のくぼみ
    if (cry) d += -.17 * c(MOUTH - .04, .17, .13) + .035 * c(MOUTH + .13, .2, .045) + .04 * c(MOUTH - .21, .18, .045) - .035 * g(.27, -.44, .05, .13);
    else if (smile) d += -.08 * c(MOUTH - .02, .17, .06) + .03 * c(MOUTH + .07, .2, .04) + .035 * c(MOUTH - .12, .17, .045) - .03 * g(.285, -.46, .05, .1);
    else d += .034 * c(MOUTH + .035, .13, .045) + .034 * c(MOUTH - .05, .12, .05) - .016 * c(MOUTH, .16, .014) - .022 * g(.23, MOUTH, .06, .06) - .012 * c(MOUTH + .11, .03, .04);
    pos.push(x, y, z + d * f); uv.push(z < 0 ? .5 + Math.sign(u || 1) * .49 : .5 + u * .5, .5 + v * .5);
    if (i < U && j < V) { const k = j * (U + 1) + i, m = k + U + 1; idx.push(k, m, k + 1, k + 1, m, m + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function paint(g, mood, k) {
  const sc = N / 512, X = (x) => 256 + x * 256, Y = (y) => 256 - y * 256, cry = mood === 'cry', smile = mood === 'smile', wide = mood === 'blank';
  g.setTransform(sc, 0, 0, sc, 0, 0); g.lineCap = g.lineJoin = 'round'; g.globalAlpha = 1;
  g.fillStyle = '#f0c4a6'; g.fillRect(0, 0, 512, 512);
  const grad = (x, y, r0, r1, ...cs) => { const G = g.createRadialGradient(x, y, r0, x, y, r1); cs.forEach((c, i) => G.addColorStop(i / (cs.length - 1), c)); return G; };
  const soft = (x, y, rx, ry, rgb, a) => { g.save(); g.translate(X(x), Y(y)); g.scale(rx * 256, ry * 256); g.fillStyle = grad(0, 0, 0, 1, `rgba(${rgb},${a})`, `rgba(${rgb},${a * .45})`, `rgba(${rgb},0)`); g.fillRect(-1, -1, 2, 2); g.restore(); };
  // 境目をぼかして塗る。path(e): e だけ外へ広げた形
  const blur = (path, rgb, a, e, n = 5) => { for (let i = n; i >= 0; i--) { path(e * i / n); g.fillStyle = `rgba(${rgb},${i ? a / n * 1.3 : a})`; g.fill(); } };
  let sd = 29; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) { g.fillStyle = rnd() < .5 ? `rgba(222,120,92,${rnd() * .035})` : `rgba(255,236,216,${rnd() * .05})`; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, 8 + rnd() * 22, 0, 7); g.fill(); }

  // 血色。頬、鼻先、あご、まぶた
  for (const s of [-1, 1]) {
    soft(s * .5, smile || cry ? -.36 : -.42, .34, .28, '238,104,88', cry ? .62 : smile ? .5 : .42); soft(s * EYE.x, EYE.y + .1, .24, .1, '214,110,88', cry ? .5 : .16);
    soft(s * 1, -.1, .3, 1, '176,96,70', .28); soft(s * .14, -.14, .07, .16, '196,112,84', .16); soft(s * .17, NOSE - .03, .07, .08, '196,104,80', .16);
  }
  soft(0, NOSE, .15, .11, '236,112,92', cry ? .6 : .3); soft(0, -.86, .22, .12, '236,120,98', .24); soft(0, -1, .8, .22, '176,92,68', .34); soft(0, .38, .5, .3, '255,238,220', .3); soft(0, -.2, .05, .14, '255,240,226', .22);
  soft(0, NOSE - .085, .13, .035, '186,92,72', .2); if (cry) { soft(0, .1, .3, .12, '226,86,72', .32); for (const s of [-1, 1]) soft(s * EYE.x, EYE.y, .27, .16, '224,84,72', .4); }

  // まゆ。産毛のように淡い
  for (const s of [-1, 1]) {
    const by = (t) => (cry ? .115 + .03 * Math.sin(t * 3) + .035 * (1 - t) - .03 * t : .135 + .05 * Math.sin(t * 2.7) - .035 * t + (smile ? .02 : wide ? .035 : 0));
    for (let i = 0; i < 6; i++) { const t = i / 5; soft(s * (.19 + t * .32), by(t), .085, .035, '112,70,50', .2 * (1 - .4 * t)); }
    for (let i = 0; i < 70; i++) { const t = rnd(), x = .17 + t * .35, y = by(t) + (rnd() - .5) * .035; g.strokeStyle = `rgba(92,56,40,${.12 + rnd() * .2})`; g.lineWidth = .9 + rnd() * .7; g.beginPath(); g.moveTo(X(s * x), Y(y)); g.lineTo(X(s * (x + .035)), Y(y + .022 - t * .03)); g.stroke(); }
    if (cry) { g.strokeStyle = 'rgba(190,88,70,.2)'; g.lineWidth = 6; g.beginPath(); g.moveTo(X(s * .06), Y(.13)); g.quadraticCurveTo(X(s * .045), Y(.07), X(s * .075), Y(.01)); g.stroke(); }
  }

  // 目
  const blink = mood === 'wonder' && k % 3.4 < .13, w = 46;
  for (const s of [-1, 1]) {
    g.save(); g.translate(X(s * EYE.x), Y(EYE.y)); g.scale(s, 1);                      // どちらの目も、右が目じり
    const up = wide ? 34 : smile ? 17 : 28, dn = wide ? 21 : smile ? 3 : 17;
    const top = (e = 0) => { g.moveTo(-w - e, 5); g.bezierCurveTo(-w * .62, -up * 1.18 - e, w * .42, -up * 1.42 - e, w + e, 0); };
    if (cry || blink) {
      const c = cry ? 5 : 13;
      g.strokeStyle = 'rgba(176,84,66,.32)'; g.lineWidth = 7; g.beginPath(); g.moveTo(-w * .95, 0); g.quadraticCurveTo(0, c + 5, w * .95, -1); g.stroke();
      g.fillStyle = '#3c211a'; g.beginPath(); g.moveTo(-w * .92, 1); g.quadraticCurveTo(0, c + 1, w * .96, -2); g.quadraticCurveTo(0, c + (cry ? 6 : 7), -w * .92, 1); g.fill();
      if (cry) { g.strokeStyle = 'rgba(196,92,74,.24)'; g.lineWidth = 4; for (const q of [-13, -21]) { g.beginPath(); g.moveTo(-w * .8, q + 3); g.quadraticCurveTo(0, q + 9, w * .86, q - 1); g.stroke(); } g.beginPath(); g.moveTo(-w * .7, 13); g.quadraticCurveTo(0, 21, w * .8, 12); g.stroke(); }
    } else {
      const lid = () => { g.beginPath(); top(); g.bezierCurveTo(w * .6, dn * 1.25, -w * .5, dn * 1.35, -w, 5); };
      g.save(); lid(); g.fillStyle = grad(0, 0, 10, w, '#fbf6f1', '#f1e5de', '#d3b0a4'); g.fill(); g.clip();
      // 黒目がちの、大きなひとみ
      const r = 27, ix = -2, iy = smile ? -5 : -4; g.fillStyle = grad(ix, iy + 5, 3, r, '#7a4a2c', '#4a2817', '#1f0e09'); g.beginPath(); g.arc(ix, iy, r, 0, 7); g.fill();
      g.fillStyle = grad(ix, iy + r * .7, 0, r * .8, 'rgba(170,108,62,.6)', 'rgba(170,108,62,0)'); g.beginPath(); g.arc(ix, iy, r * .95, 0, 7); g.fill();
      g.fillStyle = '#0b0504'; g.beginPath(); g.arc(ix, iy, r * .52, 0, 7); g.fill();
      const sh = g.createLinearGradient(0, -up * 1.1, 0, -up * .1); sh.addColorStop(0, 'rgba(46,20,14,.62)'); sh.addColorStop(1, 'rgba(46,20,14,0)'); g.fillStyle = sh; g.fillRect(-w, -up * 1.3, w * 2, up * 1.3);
      g.fillStyle = 'rgba(255,250,240,.96)'; g.beginPath(); g.ellipse(ix + s * r * .3, iy - r * .36, r * .25, r * .3, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,240,224,.5)'; g.beginPath(); g.arc(ix - s * r * .36, iy + r * .46, r * .15, 0, 7); g.fill();
      g.fillStyle = 'rgba(226,138,124,.75)'; g.beginPath(); g.ellipse(-w + 4, 4, 5, 4, 0, 0, 7); g.fill(); g.restore();
      // 上のまつげの線は、目じりへ向かって太く
      g.fillStyle = '#2e1812'; g.beginPath(); top(); g.bezierCurveTo(w * .45, -up * 1.42 - 4.6, -w * .6, -up * 1.18 - 3, -w, 5); g.fill();
      g.strokeStyle = 'rgba(70,40,30,.3)'; g.lineWidth = 1; for (let i = 0; i < 11; i++) { const t = .3 + i * .066, m = 1 - t, x = -w * m ** 3 - 3 * w * .62 * m * m * t + 3 * w * .42 * m * t * t + w * t ** 3, y = 5 * m ** 3 - 3 * up * 1.18 * m * m * t - 3 * up * 1.42 * m * t * t; g.beginPath(); g.moveTo(x, y - 2); g.quadraticCurveTo(x + 3, y - 6, x + 4 + t * 4, y - 9); g.stroke(); }
      g.strokeStyle = 'rgba(178,88,68,.42)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-w * .86, -5); g.bezierCurveTo(-w * .55, -up * 1.18 - 9, w * .42, -up * 1.42 - 9, w * 1.04, -7); g.stroke();
      g.strokeStyle = 'rgba(196,112,92,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-w * .85, 9); g.bezierCurveTo(-w * .45, dn * 1.35 + 2, w * .55, dn * 1.25 + 2, w * .94, 4); g.stroke();
      g.strokeStyle = `rgba(190,96,76,${smile ? .4 : .2})`; g.lineWidth = 3; g.beginPath(); g.moveTo(-w * .7, dn + 12); g.quadraticCurveTo(0, dn + 20, w * .75, dn + 9); g.stroke();
    }
    g.restore();
  }

  // 小さな鼻の穴
  for (const s of [-1, 1]) { g.save(); g.translate(X(s * .072), Y(NOSE - .06)); g.rotate(s * .35); g.fillStyle = 'rgba(120,48,38,.3)'; g.beginPath(); g.ellipse(0, 0, 9.5, 5, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(84,32,26,.62)'; g.beginPath(); g.ellipse(0, .6, 6.4, 2.8, 0, 0, 7); g.fill(); g.restore(); }
  soft(0, NOSE + .03, .055, .05, '255,248,238', .5);

  // 口
  const mx = 256, my = Y(MOUTH), LIP = '226,138,122';
  if (cry) {
    // 四角くひらいた、泣いている口。歯ぐきと舌が見える
    const o = 34 + 6 * Math.sin(k * 24), m = (e = 0) => { const W = 52 + e; g.beginPath(); g.moveTo(mx - W, my - 6); g.bezierCurveTo(mx - W * .72, my - 27 - e, mx - 12, my - 25 - e, mx, my - 20 - e); g.bezierCurveTo(mx + 12, my - 25 - e, mx + W * .72, my - 27 - e, mx + W, my - 6); g.bezierCurveTo(mx + W * .98, my + o * .8 + e, mx + W * .5, my + o * 1.25 + e, mx, my + o * 1.25 + e); g.bezierCurveTo(mx - W * .5, my + o * 1.25 + e, mx - W * .98, my + o * .8 + e, mx - W, my - 6); };
    blur((e) => m(9 + e), LIP, .75, 6); m(); g.fillStyle = grad(mx, my + 6, 4, 60, '#4a1216', '#7c2226', '#a63c3a'); g.fill(); g.save(); g.clip();
    g.fillStyle = '#ea9a90'; g.beginPath(); g.ellipse(mx, my - 24, 40, 11, 0, 0, 7); g.fill(); g.fillStyle = grad(mx, my + o * .8, 4, 40, '#f09a8e', '#d9716a'); g.beginPath(); g.ellipse(mx, my + o * 1.02, 33, o * .55, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(170,64,60,.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(mx, my + o * .62); g.lineTo(mx, my + o * 1.2); g.stroke(); g.restore();
    for (const s of [-1, 1]) { soft(s * .27, -.46, .06, .15, '196,80,64', .5); const e = X(s * (EYE.x + .02)); for (let i = 0; i < 2; i++) { const q = (k * .7 + i / 2 + (s > 0 ? .2 : 0)) % 1, y = Y(EYE.y - .06 - q * .55), x = e + s * (10 + q * 14); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 6; g.beginPath(); g.moveTo(e, Y(EYE.y - .05)); g.quadraticCurveTo(e + s * 9, y - 20, x, y); g.stroke(); g.fillStyle = 'rgba(236,246,252,.55)'; g.beginPath(); g.ellipse(x, y, 5, 8, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(x - 1.4, y - 2, 1.6, 2.6, 0, 0, 7); g.fill(); } }
  } else if (smile) {
    // 口をあけた笑顔。下の前歯が2本
    const m = (e = 0) => { const W = 54 + e; g.beginPath(); g.moveTo(mx - W, my - 13 - e * .3); g.bezierCurveTo(mx - W * .5, my - 5 - e, mx - 14, my - 8 - e, mx, my - 5 - e); g.bezierCurveTo(mx + 14, my - 8 - e, mx + W * .5, my - 5 - e, mx + W, my - 13 - e * .3); g.bezierCurveTo(mx + W * .72, my + 34 + e, mx - W * .72, my + 34 + e, mx - W, my - 13 - e * .3); };
    blur((e) => m(6 + e), LIP, .72, 6); m(); g.fillStyle = grad(mx, my + 4, 4, 52, '#5a171a', '#8a2b2c', '#b04a44'); g.fill(); g.save(); g.clip();
    g.fillStyle = '#e8968c'; g.beginPath(); g.ellipse(mx, my - 9, 40, 8, 0, 0, 7); g.fill(); g.fillStyle = grad(mx, my + 14, 3, 30, '#f09a8e', '#d9716a'); g.beginPath(); g.ellipse(mx, my + 20, 27, 10, 0, 0, 7); g.fill(); g.fillStyle = '#fffaf0'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(mx + s * 5.4, my + 19, 4.9, 5.4, 0, 0, 7); g.fill(); } g.restore();
    for (const s of [-1, 1]) { soft(s * .235, MOUTH + .06, .05, .05, '190,84,68', .5); soft(s * .28, -.45, .06, .13, '204,92,74', .32); }
  } else {
    // うすく開いた、つやのある唇
    const o = wide ? 9 : 2.6, W = wide ? 27 : 38, m = (e = 0) => { const Q = W + e; g.beginPath(); g.moveTo(mx - Q, my); g.bezierCurveTo(mx - Q * .6, my - 7 - o - e, mx - 11, my - 13 - o - e, mx, my - 9 - o - e); g.bezierCurveTo(mx + 11, my - 13 - o - e, mx + Q * .6, my - 7 - o - e, mx + Q, my); g.bezierCurveTo(mx + Q * .6, my + 17 + o + e, mx - Q * .6, my + 17 + o + e, mx - Q, my); };
    blur(m, LIP, wide ? .42 : .6, 8); g.fillStyle = grad(mx, my, 2, W * .8, '#6a2022', '#a3483f'); g.beginPath(); g.moveTo(mx - W * .86, my); g.bezierCurveTo(mx - W * .4, my - o * 1.1 - 2, mx - 6, my - o, mx, my - o + 2); g.bezierCurveTo(mx + 6, my - o, mx + W * .4, my - o * 1.1 - 2, mx + W * .86, my); g.bezierCurveTo(mx + W * .4, my + o * 1.5, mx - W * .4, my + o * 1.5, mx - W * .86, my); g.fill();
    soft(0, MOUTH - .055 - o / 256, .075, .022, '255,232,222', .62); for (const s of [-1, 1]) soft(s * (W / 256 + .025), MOUTH, .045, .045, '196,96,78', .34);
  }

  // やわらかい髪。生えぎわへ向けて細く、まばらに
  const line = (x) => .47 - x * x * .3 + .025 * Math.sin(x * 11);
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) soft(s * (i / 8), line(i / 8) + .2, .2, .2, '62,38,28', .5);
  for (let i = 0; i < 900; i++) {
    const x = rnd() * 1.96 - .98, q = rnd(), y = line(x) + .02 + q * .36 - (rnd() ** 5) * .05, l = .08 + rnd() * .12, v = rnd() * 22 | 0;
    g.strokeStyle = `rgba(${48 + v},${29 + v * .7 | 0},${21 + v * .5 | 0},${.12 + Math.min(.5, q)})`; g.lineWidth = .7 + rnd() * 1.4; g.beginPath(); g.moveTo(X(x), Y(y)); g.quadraticCurveTo(X(x * .99 + .015), Y(y + l * .6), X(x * .95 + .03), Y(y + l)); g.stroke();
  }
}

const shapes = {}, HAIR = 0x3a241b;
const skin = () => new THREE.MeshStandardMaterial({ roughness: .6, emissive: 0x7a2c1c, emissiveIntensity: .1 });
// 半径 r の頭。原点は頭の中心
export function babyHead(r) {
  const G = new THREE.Group(); let ctx; const tex = canvasTexture(N, N, (g) => { ctx = g; paint(g, 'wonder', 1); });
  const m = skin(); m.map = tex; const F = new THREE.Mesh(undefined, m); F.scale.setScalar(r); G.add(F);
  const form = (md) => { const k = md === 'cry' || md === 'smile' ? md : 'calm'; F.geometry = shapes[k] = shapes[k] || shape(k); };
  form('wonder'); form('smile'); form('cry'); form('wonder');                          // 途中で引っかからないよう、先に作る
  const q = new Paint(), h = new Paint(), c = new Paint(), ball = new THREE.SphereGeometry(1, 16, 12);
  for (const s of [-1, 1]) {
    // 耳たぶと、ふちの巻き
    q.add(ball, SKIN, { p: [s * r * .95, -r * .14, -r * .06], s: [r * .085, r * .2, r * .13], r: [.12, -s * .5, 0] });
    q.add(horn([[s * .97, .02, .05], [s * 1.04, .09, -.05], [s * 1.07, .02, -.17], [s * 1.05, -.14, -.19], [s * 1.0, -.28, -.1], [s * .96, -.33, .0]].map((p) => p.map((v) => v * r)), r * .034, r * .04, 14, 7), SKIN); q.add(ball, 0xd98e76, { p: [s * r * 1.022, -r * .13, -r * .055], s: [r * .022, r * .085, r * .05], r: [.12, -s * .5, 0] });
  }
  // 頭の丸みに沿う、うすい髪。前髪は細い束をおでこへ流す
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 34, 20, 0, Math.PI * 2, 0, Math.PI * .53), new THREE.MeshStandardMaterial({ roughness: .68, map: canvasTexture(512, 64, (g) => {
    g.fillStyle = '#38231a'; g.fillRect(0, 0, 512, 64); let n = 7; const rn = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++) { const v = rn() * 34 | 0, x = rn() * 512; g.strokeStyle = `rgba(${40 + v},${24 + v * .7 | 0},${17 + v * .5 | 0},.6)`; g.lineWidth = .6 + rn() * 1.2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + rn() * 5 - 2.5, 64); g.stroke(); }
  }) }));
  cap.position.set(0, r * .03, -r * .045); cap.scale.set(r * .995, r * 1.045, r * 1.05); cap.rotation.x = -.5;
  let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, on = (x, y, k = 1.02) => { const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); return [x * .965 * k * r, y * 1.04 * k * r, (z * .92 + .045) * k * r]; };
  for (let i = 0; i < 46; i++) {
    const x = (i / 45 * 2 - 1) * .8 + (rnd() - .5) * .04, e = .47 - x * x * .3 - rnd() * .13, dx = .05 + rnd() * .05, t = Math.min(.97, Math.sqrt(1 - x * x) * .98);
    h.add(horn([on(x * .72, t * .93, 1.01), on(x * .9, (t * .9 + e) / 2 + .05, 1.035), on(x + dx * .5, e + .06, 1.03), on(x + dx, e, 1.012)], r * .034, r * .005, 9, 5), [0x3a241b, 0x442b20, 0x33201a][i % 3]);
  }
  // 耳のまわりと、えりあしの短い毛
  const at = (a, y, k) => { const q = Math.sqrt(Math.max(.02, 1 - y * y)), z = Math.cos(a) * q; return [Math.sin(a) * q * .965 * k * r, y * k * r, (z > 0 ? z * .93 : z * 1.03) * k * r]; };
  for (let i = 0; i < 130; i++) {
    const s = i % 2 ? 1 : -1, a = .6 + (i / 130) * 2.35, e = .44 * Math.cos(a) - .02, l = .01 + rnd() ** 2 * .2;
    h.add(horn([at(s * a, e + .2, 1.04), at(s * (a + .03), e + .07, 1.035), at(s * (a + .03 + rnd() * .1), e - l, 1.008)], r * .03, r * .004, 6, 4), [0x3a241b, 0x442b20, 0x33201a][i % 3]);
  }
  // 頭の丸みに沿わせた鉢巻き
  const pts = []; for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, y = .37 + .12 * Math.cos(a), q = Math.sqrt(1 - y * y), z = Math.cos(a) * q; pts.push(new THREE.Vector3(Math.sin(a) * q * r * 1.005, y * 1.03 * r, (z > 0 ? z * .985 : z * 1.06) * r)); }
  const band = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 90, r * .062, 8, true);
  c.add(band, 0xf3eee2);
  { const K = [r * .37, r * .49, r * .86]; c.add(ball, 0xf3eee2, { p: K, s: [r * .075, r * .07, r * .06] }); for (const s of [-1, 1]) c.add(horn([K, [K[0] + s * r * .13, K[1] + r * .1, K[2] - (s > 0 ? r * .1 : -r * .02)], [K[0] + s * r * .2, K[1] + r * (s > 0 ? .02 : .05), K[2] - (s > 0 ? r * .2 : 0)]], r * .05, r * .025, 7, 7), 0xf3eee2); }
  const sk = skin(); sk.vertexColors = true;
  const cl = aged(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), { scale: 2.6, amt: .3, bump: .0012 }), hm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62 });
  G.add(q.mesh(sk), cap, h.mesh(hm), c.mesh(cl));
  G.paint = (md, k) => { form(md); paint(ctx, md, k); tex.needsUpdate = true; };
  return G;
}
