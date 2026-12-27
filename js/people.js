import * as THREE from '../vendor/three.module.min.js';
import { isTouch } from './config.js';
import { Paint, loft, horn, canvasTexture, aged } from './build.js';

// 最後の「かませ」に出る人たち。赤ちゃんは、ずっと親が抱いている。けがや血は決して描かない。
// 体は実際の人の比率で作り、大きさだけを S 倍にして見やすくする。
const S = 1.42, N = isTouch ? 512 : 768;
const bell = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));
const ramp = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// 顔の形。前だけ細かい網目にし、まゆ、目のくぼみ、鼻、唇、あごを彫り出す。絵は正面から写す
function headShape(baby) {
  const U = isTouch ? 44 : 60, V = isTouch ? 36 : 48, pos = [], uv = [], idx = [];
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const t = i / U * 2 - 1, a = Math.PI * (.42 * t + .58 * t * t * t), b = j / V * Math.PI;
    let x = Math.sin(a) * Math.sin(b), y = Math.cos(b), z = Math.cos(a) * Math.sin(b);
    const u = x, v = y, f = ramp(0, .45, z), g = (cx, cy, sx, sy) => bell(Math.abs(u), v, cx, cy, sx, sy);
    let d = 0;
    if (baby) {
      x *= .97 + .1 * bell(0, v, 0, -.3, 1, .3); y *= .98; z *= .96;
      d = .17 * bell(u, v, 0, -.2, .1, .09) + .05 * bell(u, v, 0, -.08, .09, .14) - .035 * g(.32, -.02, .17, .1) + .03 * g(.3, .16, .2, .1) + .08 * g(.42, -.34, .22, .2) + .05 * bell(u, v, 0, -.46, .17, .07) - .03 * bell(u, v, 0, -.6, .2, .05) + .07 * bell(u, v, 0, -.78, .18, .12);
    } else {
      x *= (.8 - .2 * ramp(-.15, -1, v)) * (1 + .03 * bell(0, v, 0, -.05, 1, .2)); y *= 1.1; z *= .95;
      d = .2 * bell(u, v, 0, -.17, .1, .08) + .13 * bell(u, v, 0, -.03, .075, .17) + .05 * g(.13, -.2, .06, .05) - .05 * g(.33, .07, .17, .1) + .045 * g(.3, .24, .24, .07) + .05 * g(.44, -.14, .18, .16) - .03 * g(.3, -.36, .12, .16) + .035 * bell(u, v, 0, -.45, .24, .1) - .03 * bell(u, v, 0, -.58, .2, .05) + .1 * bell(u, v, 0, -.8, .2, .14);
    }
    pos.push(x, y, z + d * f); uv.push(.5 + u * .5, .5 + v * .5);
    if (z < 0) uv[uv.length - 2] = .5 + (u >= 0 ? .5 : -.5) * .985;       // 後ろは、ふちの肌の色
    if (i < U && j < V) { const k = j * (U + 1) + i, m = k + U + 1; idx.push(k, m, k + 1, k + 1, m, m + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// 顔の絵。who: baby / mother / man。mood: wonder / cry / smile / blank
function face(g, who, mood, k) {
  const baby = who === 'baby', sc = N / 512, R = (x, y, r0, r1, c0, c1) => { const G = g.createRadialGradient(x, y, r0, x, y, r1); G.addColorStop(0, c0); G.addColorStop(1, c1); return G; };
  const X = (x) => 256 + x * 256, Y = (y) => 256 - y * 256, cry = mood === 'cry', smile = mood === 'smile';
  g.setTransform(sc, 0, 0, sc, 0, 0); g.lineCap = g.lineJoin = 'round';
  g.fillStyle = who === 'man' ? '#c58d66' : who === 'mother' ? '#e2b190' : '#ebbd9c'; g.fillRect(0, 0, 512, 512);
  const soft = (x, y, rx, ry, rgb, a) => { g.save(); g.translate(X(x), Y(y)); g.scale(rx * 256, ry * 256); g.fillStyle = R(0, 0, 0, 1, `rgba(${rgb},${a})`, `rgba(${rgb},0)`); g.fillRect(-1, -1, 2, 2); g.restore(); };
  let sd = 13; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { g.fillStyle = rnd() < .5 ? `rgba(150,70,40,${rnd() * .05})` : `rgba(255,225,200,${rnd() * .06})`; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, 3 + rnd() * 13, 0, 7); g.fill(); }
  const ey = baby ? -.02 : .07, my = baby ? -.47 : -.455;
  // 血色と陰
  for (const s of [-1, 1]) { soft(s * .42, baby ? -.28 : -.17, .3, .24, cry ? '214,60,44' : '222,92,72', cry ? .5 : baby ? .34 : who === 'mother' ? .26 : .16); soft(s * .33, ey + .02, .25, .16, '120,58,40', baby ? .1 : .13); soft(s * .17, baby ? -.24 : -.22, .09, .08, '120,50,34', .3); soft(s * .95, -.2, .3, .9, '110,54,36', .35); }
  soft(0, baby ? -.18 : -.16, .13, .1, '232,110,86', cry ? .5 : .24); soft(0, my - .13, .2, .06, '110,48,34', .3); soft(0, -.98, .7, .28, '100,48,32', .4); soft(0, .12, .08, .28, '255,236,214', .22); soft(0, .42, .4, .2, '255,232,208', .2);
  if (cry) for (const s of [-1, 1]) soft(s * .3, ey, .26, .2, '208,60,48', .34);
  // まゆ
  for (const s of [-1, 1]) for (let i = 0; i < (baby ? 26 : 60); i++) {
    const t = i / (baby ? 26 : 60), x = .15 + t * (baby ? .3 : .36), y = (baby ? .17 : .245) + Math.sin(t * 2.6) * .045 - t * .03 + (cry ? .05 - t * .1 : smile ? .02 : 0) + (rnd() - .5) * .03;
    g.strokeStyle = `rgba(${baby ? '96,60,44' : '38,24,20'},${baby ? .35 : .6})`; g.lineWidth = baby ? 2 : who === 'man' ? 3.6 : 2.4; g.beginPath(); g.moveTo(X(s * x), Y(y)); g.lineTo(X(s * (x + .05)), Y(y + .02 - t * .035)); g.stroke();
  }
  // 目
  for (const s of [-1, 1]) {
    const cx = X(s * .325), cy = Y(ey), w = baby ? 47 : 45, blink = mood === 'wonder' && k % 2.9 < .13;
    const open = cry || smile || blink ? 0 : mood === 'blank' ? 29 : baby ? 25 : 16;
    const lid = (up, dn) => { g.beginPath(); g.moveTo(cx - w, cy + 3); g.bezierCurveTo(cx - w * .5, cy - up * 1.3, cx + w * .5, cy - up * 1.3, cx + w, cy + 2); g.bezierCurveTo(cx + w * .5, cy + dn, cx - w * .5, cy + dn, cx - w, cy + 3); };
    if (open) {
      g.save(); lid(open, open * .85); g.fillStyle = R(cx, cy, 8, w, '#f3e9e0', '#b99c90'); g.fill(); g.clip();
      const r = baby ? 24 : 18, ix = cx + (mood === 'blank' ? 0 : -s * 1.5), iy = cy - 1; g.fillStyle = R(ix, iy, 2, r, '#5a3420', '#1a0c08'); g.beginPath(); g.arc(ix, iy, r, 0, 7); g.fill();
      g.fillStyle = '#060304'; g.beginPath(); g.arc(ix, iy, r * .48, 0, 7); g.fill();
      g.fillStyle = 'rgba(40,16,12,.45)'; g.fillRect(cx - w, cy - open * 1.4, w * 2, open * .62);
      g.fillStyle = 'rgba(255,244,226,.95)'; g.beginPath(); g.arc(ix + r * .36, iy - r * .38, r * .24, 0, 7); g.arc(ix - r * .4, iy + r * .4, r * .11, 0, 7); g.fill(); g.restore();
      g.strokeStyle = '#1d100d'; g.lineWidth = baby ? 3.4 : who === 'mother' ? 4 : 3; g.beginPath(); g.moveTo(cx - w, cy + 3); g.bezierCurveTo(cx - w * .5, cy - open * 1.3, cx + w * .5, cy - open * 1.3, cx + w, cy + 2); g.stroke();
      g.strokeStyle = 'rgba(110,52,38,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - w * .9, cy - open * .5 - 4); g.bezierCurveTo(cx - w * .4, cy - open * 1.3 - 9, cx + w * .4, cy - open * 1.3 - 9, cx + w * .95, cy - open * .4 - 4); g.stroke();
      g.strokeStyle = 'rgba(120,56,42,.4)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx - w * .7, cy + open * .7 + 4); g.quadraticCurveTo(cx, cy + open + 6, cx + w * .7, cy + open * .7 + 3); g.stroke();
    } else {
      // 閉じた目。泣くときは強くつぶり、笑うときは弓なり
      const c = cry ? 7 : smile ? -17 : 5; g.strokeStyle = '#24120e'; g.lineWidth = cry ? 6 : 5.6; g.beginPath(); g.moveTo(cx - w * .92, cy + 2); g.quadraticCurveTo(cx, cy + c * 1.5, cx + w * .92, cy + (cry ? -3 : 2)); g.stroke();
      g.strokeStyle = 'rgba(120,48,36,.5)'; g.lineWidth = 2.2;
      if (cry) for (const q of [-1, 0, 1]) { g.beginPath(); g.moveTo(cx + s * w * 1.0, cy + q * 3); g.lineTo(cx + s * (w + 15), cy + q * 11 - 3); g.stroke(); g.beginPath(); g.moveTo(cx - w * .7, cy - 13 + q * 2); g.quadraticCurveTo(cx, cy - 8 + q * 5, cx + w * .7, cy - 15 + q * 2); g.stroke(); }
      else { g.beginPath(); g.moveTo(cx - w * .7, cy + 11); g.quadraticCurveTo(cx, cy + 5, cx + w * .7, cy + 11); g.stroke(); if (smile && !baby) for (const q of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * (w + 3), cy + q * 2); g.lineTo(cx + s * (w + 13), cy + q * 7); g.stroke(); } }
    }
  }
  // 鼻の穴と、鼻の光
  for (const s of [-1, 1]) { g.fillStyle = 'rgba(66,22,16,.72)'; g.beginPath(); g.ellipse(X(s * .058), Y(baby ? -.268 : -.245), baby ? 5 : 6, 3, s * .5, 0, 7); g.fill(); }
  soft(-.01, baby ? -.18 : -.14, .035, .03, '255,246,232', .55);
  // 口
  const mx = 256, my2 = Y(my), lip = who === 'mother' ? '#b1483f' : baby ? '#c9665a' : '#a4604e';
  if (cry) {
    const o = 32 + 9 * Math.sin(k * 26), w = 47;
    const shape = (e) => { g.beginPath(); g.moveTo(mx - w - e, my2 - 3); g.bezierCurveTo(mx - w * .7, my2 - o * .82 - e, mx + w * .7, my2 - o * .82 - e, mx + w + e, my2 - 3); g.bezierCurveTo(mx + w * .95, my2 + o * 1.45 + e, mx - w * .95, my2 + o * 1.45 + e, mx - w - e, my2 - 3); };
    shape(7); g.fillStyle = lip; g.fill(); shape(0); g.fillStyle = R(mx, my2 + 4, 4, 52, '#2a0508', '#6a1a1c'); g.fill(); g.save(); g.clip();
    g.fillStyle = '#d88a82'; g.beginPath(); g.ellipse(mx, my2 - o * .74, w * .82, 9, 0, 0, 7); g.fill(); g.fillStyle = R(mx, my2 + o * .8, 4, 36, '#e88478', '#b8504c'); g.beginPath(); g.ellipse(mx, my2 + o * .95, w * .62, o * .5, 0, 0, 7); g.fill(); g.restore();
    for (const s of [-1, 1]) { g.strokeStyle = 'rgba(140,56,42,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(s * .17), Y(baby ? -.25 : -.2)); g.quadraticCurveTo(X(s * .34), Y(my + .14), X(s * .31), Y(my - .12)); g.stroke(); }
    // 頬をつたう涙
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const q = (k * .9 + i / 3) % 1, x = X(s * (.36 + q * .1)), y = Y(ey - .06 - q * .5); g.fillStyle = 'rgba(214,236,250,.5)'; g.beginPath(); g.ellipse(x, y, 5, 12, -s * .2, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(x - 1.4, y + 4, 2, 0, 7); g.fill(); }
  } else if (smile) {
    const w = baby ? 42 : 60; g.beginPath(); g.moveTo(mx - w, my2 - 8); g.quadraticCurveTo(mx, my2 + 4, mx + w, my2 - 8); g.quadraticCurveTo(mx, my2 + (baby ? 46 : 38), mx - w, my2 - 8); g.fillStyle = '#4c1214'; g.fill(); g.save(); g.clip();
    g.fillStyle = baby ? '#d98c84' : '#f1e8dc'; g.beginPath(); g.ellipse(mx, my2 - 3, w * .84, baby ? 6 : 12, 0, 0, 7); g.fill(); g.fillStyle = '#cc6a62'; g.beginPath(); g.ellipse(mx, my2 + 22, w * .5, 9, 0, 0, 7); g.fill(); g.restore();
    g.strokeStyle = lip; g.lineWidth = 5; g.beginPath(); g.moveTo(mx - w, my2 - 8); g.quadraticCurveTo(mx, my2 + 1, mx + w, my2 - 8); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(mx - w + 4, my2 - 3); g.quadraticCurveTo(mx, my2 + (baby ? 48 : 41), mx + w - 4, my2 - 3); g.stroke();
    for (const s of [-1, 1]) { g.strokeStyle = `rgba(130,58,42,${baby ? .22 : .42})`; g.lineWidth = 3; g.beginPath(); g.moveTo(X(s * .17), Y(-.2)); g.quadraticCurveTo(X(s * .31), Y(-.3), X(s * .29), Y(my + .01)); g.stroke(); }
  } else {
    const o = mood === 'blank' ? 9 : 2.5, w = baby ? 23 : 32; g.fillStyle = lip; g.beginPath(); g.moveTo(mx - w, my2); g.quadraticCurveTo(mx - w * .4, my2 - 11 - o, mx, my2 - 6 - o); g.quadraticCurveTo(mx + w * .4, my2 - 11 - o, mx + w, my2); g.quadraticCurveTo(mx, my2 + 17 + o, mx - w, my2); g.fill();
    g.fillStyle = '#4a1416'; g.beginPath(); g.ellipse(mx, my2 + 1, w * .8, o, 0, 0, 7); g.fill(); soft(0, my - .04, .06, .02, '255,220,205', .5);
  }
  // 生えぎわ。細い毛を重ねて、肌との境をなじませる
  const line = (x) => (baby ? .62 : .56) - x * x * (baby ? .5 : .62) + (who === 'mother' ? .04 : 0);
  for (let i = 0; i < (baby ? 420 : 760); i++) {
    const x = rnd() * 1.96 - .98, y = line(x) + rnd() * .34 - (rnd() ** 4) * .05, l = .1 + rnd() * .14, a = baby ? .28 : .75;
    g.strokeStyle = `rgba(${22 + rnd() * 22 | 0},${14 + rnd() * 12 | 0},${11 + rnd() * 10 | 0},${a})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(X(x), Y(y)); g.quadraticCurveTo(X(x * 1.02), Y(y + l * .6), X(x * (who === 'mother' ? .86 : 1.05)), Y(y + l)); g.stroke();
  }
}

const cloth = (o = {}) => aged(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide, ...o }), { scale: 2.6, amt: .3, bump: .0016 });
const skinM = (map = null) => new THREE.MeshStandardMaterial({ map, roughness: .52, emissive: 0x5a1c10, emissiveIntensity: .1 });
const HAIR = 0x17100e, SKIN = { mother: 0xe2b190, man: 0xc58d66, baby: 0xebbd9c };
const shapes = {};

function headOf(r, who, mood) {
  let ctx; const tex = canvasTexture(N, N, (g) => { ctx = g; face(g, who, mood, 1); });
  const baby = who === 'baby', m = new THREE.Mesh(shapes[baby] = shapes[baby] || headShape(baby), skinM(tex)); m.scale.setScalar(r);
  m.paint = (md, k) => { face(ctx, who, md, k); tex.needsUpdate = true; };
  return m;
}
const tube = (p, pts, a, b, col, seg = 10, rad = 10) => p.add(horn(pts, a, b, seg, rad), col);
const ball = new THREE.SphereGeometry(1, 18, 14);
// 指のある手。at: 手首、dir: 指の向き、palm: 手のひらの向き
function hand(p, at, dir, palm, col, k = 1) {
  const d = new THREE.Vector3(...dir).normalize(), n = new THREE.Vector3(...palm).normalize(), s = new THREE.Vector3().crossVectors(d, n).normalize(), A = new THREE.Vector3(...at);
  const P = (a, b, c) => A.clone().addScaledVector(d, a * k).addScaledVector(s, b * k).addScaledVector(n, c * k).toArray();
  p.add(ball, col, { m: new THREE.Matrix4().makeBasis(s, d, n).multiply(new THREE.Matrix4().makeScale(.043 * k, .055 * k, .02 * k)).setPosition(...P(.05, 0, 0)) });
  for (let i = 0; i < 4; i++) { const b = (i - 1.5) * .021, l = [.062, .075, .07, .055][i]; tube(p, [P(.08, b, 0), P(.085 + l * .5, b * 1.1, .008), P(.08 + l * .85, b * 1.1, .03), P(.08 + l * .9, b * 1.1, .05)], .0112 * k, .009 * k, col, 6, 6); }
  tube(p, [P(.02, -.03, 0), P(.055, -.06, .012), P(.085, -.062, .034)], .0135 * k, .01 * k, col, 5, 6);
}
// 体の断面（下から上）。loft は z へ伸びるので、立てて使う
const upright = (sec, rad = 22) => loft(sec.map(([y, w, f, b, dz = 0]) => ({ z: y, w, t: b, b: f, y: -dz })), rad, .92).rotateX(-Math.PI / 2);

function adult(who) {
  const G = new THREE.Group(), body = new THREE.Group(); body.scale.setScalar(S); G.add(body);
  const p = new Paint(), q = new Paint(), h = new Paint(), man = who === 'man', col = SKIN[who], main = man ? 0x1d3a7c : 0xffffff;
  let pat = null;
  if (man) {
    // 腹掛けと股引に、藍の法被。白い鉢巻き
    for (const s of [-1, 1]) { tube(p, [[s * .1, .84, 0], [s * .11, .46, .01], [s * .115, .1, -.01]], .092, .052, 0xe6dfcf, 12, 12); p.add(ball, 0xf0ebe0, { p: [s * .118, .045, .05], s: [.05, .045, .13] }); }
    p.add(upright([[.66, .235, .16, .15], [.8, .225, .15, .145], [.98, .2, .13, .13], [1.15, .215, .14, .135], [1.32, .225, .125, .13], [1.41, .15, .09, .1], [1.45, .07, .06, .07]]), main);
    p.add(upright([[.655, .24, .165, .155], [.7, .238, .163, .153]]), 0xeae2cd); p.add(upright([[.95, .21, .14, .138], [1.02, .21, .14, .138]]), 0xe9dfc8);
    for (const s of [-1, 1]) tube(p, [[s * .06, 1.44, .055], [s * .085, 1.3, .14], [s * .05, 1.05, .145], [s * .055, .72, .16]], .024, .026, 0xeae2cd, 14, 6);
  } else {
    // 朝顔の浴衣に帯
    pat = canvasTexture(512, 512, (g) => {
      let sd = 17; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; g.fillStyle = '#23385f'; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 34; i++) { const x = rnd() * 512, y = rnd() * 512, r = 17 + rnd() * 17, c = ['#e9e4dc', '#d99ab0', '#9fb6d8'][rnd() * 3 | 0]; for (const [dx, dy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) { g.fillStyle = '#4f7a62'; g.beginPath(); g.ellipse(x + dx + r, y + dy + r * .6, r * .8, r * .4, .6, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); for (let a = 0; a <= 40; a++) { const t = a / 40 * Math.PI * 2, R = r * (1 - .1 * Math.abs(Math.sin(t * 2.5))); g.lineTo(x + dx + Math.cos(t) * R, y + dy + Math.sin(t) * R); } g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x + dx, y + dy, r * .26, 0, 7); g.fill(); } }
    }, true); pat.repeat.set(2, 1.4);
    p.add(upright([[.92, .172, .135, .15], [1.12, .172, .14, .145]]), 0xb23a2c); p.add(upright([[1.0, .176, .144, .152], [1.03, .176, .144, .152]]), 0xe8cf90); p.add(new THREE.BoxGeometry(.26, .22, .09), 0xb23a2c, { p: [0, 1.04, -.17] });
    for (const s of [-1, 1]) { tube(p, [[s * .065, 1.43, .03], [s * .05, 1.32, .125], [-s * .035, 1.17, .15]], .021, .021, 0xf1ece0, 10, 6); p.add(ball, 0xf0ebe0, { p: [s * .075, .03, .08], s: [.045, .035, .12] }); }
  }
  p.add(upright([[1.38, .058, .055, .06, .0], [1.5, .052, .05, .06, .015], [1.56, .055, .05, .06, .02]]), col);
  // 耳
  for (const s of [-1, 1]) p.add(ball, col, { p: [s * .099, 1.585, .0], s: [.014, .032, .021], r: [0, s * -.4, 0] });
  // 髪
  const cap = new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * .57);
  h.add(cap, HAIR, { p: [0, 1.612, -.012], s: [.108, .127, .121], r: [-.5, 0, 0] });
  if (man) { const b = new THREE.TorusGeometry(.104, .0115, 8, 30); p.add(b, 0xf2eddf, { p: [0, 1.645, .004], r: [Math.PI / 2 - .16, 0, 0], s: [1, 1.13, 1.5] }); for (const s of [-1, 1]) tube(p, [[.03 * s, 1.665, .118], [.055 * s, 1.69, .13], [.075 * s, 1.68, .125]], .011, .008, 0xf2eddf, 5, 6); }
  else {
    h.add(ball, HAIR, { p: [0, 1.73, -.075], s: [.055, .05, .055] }); h.add(ball, HAIR, { p: [0, 1.6, -.075], s: [.085, .095, .06] });
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) tube(h, [[s * .02, 1.735, .06], [s * (.07 + i * .004), 1.71 - i * .006, .078 - i * .006], [s * .103, 1.63 - i * .01, .045 - i * .014]], .011, .004, HAIR, 7, 5);
    tube(p, [[-.075, 1.76, -.06], [.08, 1.71, -.08]], .004, .004, 0xd8a23c, 2, 5); p.add(ball, 0xd84a3a, { p: [.085, 1.71, -.08], s: .013 });
  }
  const yuk = pat && new THREE.Mesh(upright([[.05, .165, .14, .13], [.3, .17, .14, .135], [.62, .185, .145, .15], [.85, .185, .14, .155], [.98, .17, .13, .14], [1.16, .19, .14, .135], [1.31, .2, .12, .13], [1.4, .14, .085, .1], [1.44, .065, .055, .065]], 26), aged(new THREE.MeshStandardMaterial({ map: pat, roughness: .85, side: THREE.DoubleSide }), { scale: 2.6, amt: .25, bump: .0016 }));
  if (yuk) body.add(yuk);
  // 腕：肩、ひじ、手首。広いそでが下へ垂れる
  const sleeve = [];
  const limb = (sh, el, wr, dir, palm) => {
    const L = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); tube(q, [el, L(el, wr, .5), wr], .04, .026, col, 8, 10); hand(q, wr, dir, palm, col);
    const e2 = L(el, wr, man ? .12 : .4); sleeve.push(horn([sh, L(sh, el, .55), el, e2], .078, man ? .092 : .1, 12, 12));
    if (!man) sleeve.push(horn([L(el, wr, .1), L(el, wr, .22).map((v, i) => v - (i === 1 ? .16 : 0)), L(el, wr, .3).map((v, i) => v - (i === 1 ? .3 : 0))], .085, .06, 8, 10));
  };
  if (man) { limb([-.2, 1.34, 0], [-.33, 1.12, .1], [-.3, 1.22, .29], [.5, .5, .3], [0, 0, -1]); limb([.2, 1.34, 0], [.27, 1.08, .12], [-.12, 1.02, .33], [-.8, .25, .1], [0, 0, -1]); }
  else { limb([.19, 1.33, .02], [.36, 1.12, .12], [.455, .97, .28], [-.1, .35, .9], [-1, 0, 0]); limb([-.19, 1.33, .02], [-.1, 1.08, .2], [.16, .97, .43], [.85, .1, -.1], [.1, 0, -1]); }
  for (const g of sleeve) if (man) p.add(g, main); else body.add(new THREE.Mesh(g, yuk.material));
  body.add(p.mesh(cloth()), q.mesh(skinM()), h.mesh(aged(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38 }), { scale: 4, amt: .6, bump: .01, wood: .7 })));
  body.children.forEach((c) => { if (c.material.vertexColors === false && !c.material.map) c.material.vertexColors = true; });
  const H = headOf(.123, who, 'smile'); H.position.set(0, 1.585, .012); body.add(H); G.head = H;
  return G;
}

export class People {
  constructor(scene) {
    const G = this.root = new THREE.Group(); G.visible = false; scene.add(G);
    // 赤ちゃん。原点は頭の中心
    const B = this.baby = new THREE.Group(), p = new Paint(), k = new Paint(), h = new Paint(), blue = 0x2c5aa6; G.add(B);
    p.add(upright([[-.72, .15, .12, .12], [-.62, .17, .15, .14], [-.45, .155, .14, .12], [-.3, .15, .11, .11], [-.21, .1, .07, .08], [-.17, .05, .04, .05]]), blue);
    p.add(upright([[-.5, .162, .15, .128], [-.46, .16, .148, .126]]), 0xf0e6cc);
    for (const s of [-1, 1]) { tube(p, [[s * .055, -.18, .03], [s * .06, -.3, .115], [-s * .02, -.46, .15]], .02, .02, 0xd8402a, 8, 6); tube(k, [[s * .08, -.66, .02], [s * .13, -.76, .1], [s * .12, -.9, .08]], .062, .042, SKIN.baby, 10, 10); k.add(ball, SKIN.baby, { p: [s * .125, -.945, .115], s: [.036, .032, .062] }); k.add(ball, SKIN.baby, { p: [s * .205, -.035, -.01], s: [.022, .046, .034], r: [0, -s * .4, 0] }); for (let i = 0; i < 5; i++) k.add(ball, SKIN.baby, { p: [s * (.1 + i * .0125), -.945, .172 - Math.abs(i - 1) * .004], s: .0085 }); }
    h.add(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * .5), 0x2a1a14, { p: [0, .035, -.022], s: [.203, .185, .2], r: [-.42, 0, 0] });
    for (let i = 0; i < 9; i++) tube(h, [[(i - 4) * .012, .2, -.02], [(i - 4) * .02, .235, .01], [(i - 4) * .026, .25 - (i % 3) * .012, .045]], .008, .002, 0x2a1a14, 5, 4);
    p.add(new THREE.TorusGeometry(.2, .019, 8, 34), 0xf4efe2, { p: [0, .088, .002], r: [Math.PI / 2 - .13, 0, 0], s: [1, 1, 1.5] }); for (const s of [-1, 1]) tube(p, [[.09, .125, .175], [.09 + s * .035, .16, .185], [.09 + s * .05, .135, .18]], .015, .01, 0xf4efe2, 5, 6);
    B.add(p.mesh(cloth()), k.mesh(skinM()), h.mesh(aged(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), { scale: 4, amt: .5, bump: .008, wood: .7 })));
    B.children[1].material.vertexColors = true;
    this.face = headOf(.2, 'baby', 'wonder'); B.add(this.face);
    this.arms = [-1, 1].map((s) => {
      const a = new THREE.Group(), q = new Paint(), w = new Paint(); a.position.set(s * .12, -.27, .03);
      tube(q, [[0, 0, 0], [s * .08, -.01, .03], [s * .15, 0, .05]], .058, .062, blue, 8, 10); tube(w, [[s * .13, 0, .045], [s * .2, .015, .06], [s * .245, .035, .075]], .036, .026, SKIN.baby, 6, 9); hand(w, [s * .24, .035, .073], [s * .8, .5, .2], [0, 0, 1], SKIN.baby, .62);
      const sk = skinM(); sk.vertexColors = true; a.add(q.mesh(cloth()), w.mesh(sk)); B.add(a); return a;
    });
    this.parent = adult('mother');       // 両手で赤ちゃんの脇を支える
    this.helper = adult('man');          // 竹の棒を持って見守る曳き手
    this.pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .045, 2.3, 12), aged(new THREE.MeshStandardMaterial({ color: 0xa9ae5a, roughness: .35 }), { scale: 1.4, amt: .5, bump: .008 }));
    for (const y of [-.95, -.55, -.12, .33, .8]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.044, .006, 6, 16), this.pole.material); r.position.y = y; r.rotation.x = Math.PI / 2; this.pole.add(r); }
    const st = new Paint(), box = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 9; i++) st.add(box, [0x8a5c36, 0x7a4e2c, 0x94663c][i % 3], { p: [-2.4 + i * .6, .69, 0], s: [.585, .07, 1.7] });
    for (let i = 0; i < 5; i++) st.add(box, [0x6a4224, 0x744a2a][i % 2], { p: [0, .07 + i * .135, .8], s: [5.3, .125, .06] }); st.add(box, 0x7e1810, { p: [0, .735, .0], s: [5.1, .02, 1.3] });
    this.stand = st.mesh(aged(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), { scale: 1, amt: .4, bump: .008, wood: 1 }));
    G.add(this.parent, this.helper, this.pole, this.stand);
    G.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    this.last = '';
  }

  // at: 赤ちゃんの頭が来る所。t: 場面が始まってからの秒。touched: 触れた結果。since: 触れてからの秒
  update(at, t, touched, since) {
    // 触れたあとは、首が戻っても赤ちゃんは親の腕に残る
    if (!touched) (this.at = this.at || new THREE.Vector3()).copy(at);
    at = this.at || at;
    const G = this.root, B = this.baby, ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    const come = ease((t - .5) / 1.3), hop = come < 1 ? Math.abs(Math.sin(come * 12)) * .06 : 0;
    const cry = touched && !touched.fast && !touched.none, back = touched ? ease((since - (cry ? 2.1 : 1.3)) / .7) : 0;
    const base = .745, reach = .62, px = at.x - reach - (1 - come) * 4 - back * .1, by = 2.46;
    this.stand.position.set(at.x, 0, at.z);
    this.parent.position.set(px, base + hop, at.z - .3);
    this.parent.rotation.y = .3 - back * .12; this.parent.head.rotation.set(.1, .3 + back * .2, 0);
    this.helper.position.set(at.x + 1.0 + (1 - come) * 4, base + hop, at.z - .2); this.helper.rotation.y = -.3; this.helper.head.rotation.set(.08, -.22, 0);
    // 泣いた後は、すぐ親の腕に戻る
    const shake = cry && !back ? Math.sin(since * 38) * .009 * Math.min(1, touched.luck / 3) : 0;
    B.position.set(px + reach - back * .16 + shake, by + hop + (cry && !back ? .014 * Math.abs(Math.sin(since * 9)) : 0) - back * .04, at.z + .16 + back * .1);
    B.rotation.set(0, -back * .25, back * .14);
    const wave = cry && !back ? .8 + .4 * Math.sin(since * 17) : touched ? -.2 : -.4 + .1 * Math.sin(t * 2.2);
    this.arms[0].rotation.z = -wave; this.arms[1].rotation.z = wave;
    // 速すぎたとき：棒が口を支える
    const prop = touched?.fast ? ease(since / .08) * (1 - back) : 0;
    this.pole.position.set(at.x + .58 + (1 - come) * 4 - prop * .1, 1.95 + .3 * prop + hop, at.z + .2 - prop * .2); this.pole.rotation.z = .07 * (1 - prop);
    const mood = !touched ? 'wonder' : back > .5 ? 'smile' : touched.fast ? 'blank' : cry ? 'cry' : 'wonder';
    const key = mood + (mood === 'cry' ? Math.floor(since * 12) : mood === 'wonder' ? Math.floor(t * 8) : '');
    if (key !== this.last && G.visible) { this.last = key; this.face.paint(mood, mood === 'cry' ? since : t); }
  }
}
