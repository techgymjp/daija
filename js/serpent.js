import * as THREE from '../vendor/three.module.min.js';
import { tuneOf, RUN } from './config.js';
import { Paint, loft, horn, fin, canvasTexture } from './build.js';

// 架空の「青の大蛇」。木の台に、竹の骨と和紙で作った頭と胴が乗っている。
const C = {
  indigo: 0x24509a, deep: 0x12295c, pale: 0x9cc4e0, washi: 0xf6e8c8, straw: 0xe2c88c,
  red: 0xd8341c, dark: 0x7a120c, gold: 0xf2b93a, ivory: 0xfff4d8, black: 0x120c10,
  wood: 0x8a5a34, woodD: 0x5a361e,
};
const CART = { ...C };
// 大蛇ごとの色。scale: 鱗の [地, 根もと, 中, 縁, 先, 線]。どれも架空の組み合わせ
const LOOKS = [
  { scale: ['#17346f', '#16356f', '#2f69b4', '#8fc0e2', '#f4e4bd', '#0c1c44'], c: {} },
  { scale: ['#5a0f12', '#6a1016', '#c02a20', '#f58a5c', '#ffe2ae', '#300608'], c: { indigo: 0xa8241c, red: 0x1f5f78, dark: 0x4a0a10, straw: 0xd8a860 }, horn: 1.35 },
  { scale: ['#7d8598', '#97a2ba', '#dde5ee', '#ffffff', '#f6e6be', '#56627e'], c: { indigo: 0xd4dbe6, gold: 0x6fa6c8, straw: 0xf4f0e4 }, horn: .85 },
  { scale: ['#7a4c0a', '#8e580c', '#dc9c20', '#ffe27c', '#fff6d0', '#4a2c04'], c: { indigo: 0xd09020, gold: 0x2a9a78 }, horn: 1 },
];
const RINGS = 18, RADIAL = 14;
let SC = LOOKS[0].scale;

function scales(g, w, h, x0, x1) {
  g.save(); g.beginPath(); g.rect(x0, 0, x1 - x0, h); g.clip();
  g.fillStyle = SC[0]; g.fillRect(x0, 0, x1 - x0, h);
  const s = w / 10, rows = 10, dy = h / rows;
  // 上の列ほど手前に重ねる
  for (let r = -1; r <= rows + 1; r++) {
    for (let i = -1; i <= 11; i++) {
      const cx = (i + (((r % 2) + 2) % 2) * 0.5) * s, cy = h - r * dy;
      const gr = g.createRadialGradient(cx, cy - dy * .2, s * .05, cx, cy, s * .62);
      gr.addColorStop(0, SC[1]); gr.addColorStop(.62, SC[2]); gr.addColorStop(.86, SC[3]); gr.addColorStop(1, SC[4]);
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(cx, cy, s * .56, dy * 1.02, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = SC[5]; g.lineWidth = w / 200; g.stroke();
    }
  }
  g.restore();
}
const skinTexture = () => canvasTexture(512, 256, (g, w, h) => {
  scales(g, w, h, 0, w);
  // 腹。竹ひごの筋が透けた和紙
  const a = w * .37, b = w * .63;
  g.fillStyle = '#f3dfb4'; g.fillRect(a, 0, b - a, h);
  for (let i = 0; i < 4; i++) {
    const y = i * h / 4;
    const gr = g.createLinearGradient(0, y, 0, y + h / 4);
    gr.addColorStop(0, '#c9803a'); gr.addColorStop(.18, '#ffeec4'); gr.addColorStop(1, '#e9c98c');
    g.fillStyle = gr; g.fillRect(a, y, b - a, h / 4);
  }
  g.fillStyle = '#d8341c'; g.fillRect(a - 9, 0, 9, h); g.fillRect(b, 0, 9, h);
}, true);
const scaleTexture = () => canvasTexture(256, 256, (g, w, h) => scales(g, w, h, 0, w), true);

export class Serpent {
  constructor(kind = RUN.kind) {
    const look = LOOKS[kind]; SC = look.scale; Object.assign(C, CART, look.c);
    this.hornSize = look.horn || 1; this.neckLength = tuneOf(kind).neckLength;
    this.root = new THREE.Group();
    const skin = skinTexture(), sc = scaleTexture();
    // 和紙の内側に明かりがあるように、うっすら光らせる
    this.skinMat = new THREE.MeshLambertMaterial({ map: skin, emissive: 0xffffff, emissiveMap: skin, emissiveIntensity: 0.2 });
    this.headMat = new THREE.MeshLambertMaterial({ map: sc, emissive: 0xffffff, emissiveMap: sc, emissiveIntensity: 0.22, side: THREE.DoubleSide });
    this.paintMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a2014, emissiveIntensity: 0.8 });
    this.woodMat = new THREE.MeshLambertMaterial({ vertexColors: true });

    this.cart = new THREE.Group(); this.root.add(this.cart);
    this.buildCart();
    this.buildBody();
    this.buildNeck();
    this.buildHead();
    this.mouth = new THREE.Vector3(); this.lips = new THREE.Vector3();
    this.rear = 0; this.open = 0.3; this.tail = 0; this.roll = 0;
    this.pose(0, 0, 0, 0, 0, 0.016, 0);
  }

  buildCart() {
    const p = new Paint(), box = new THREE.BoxGeometry(1, 1, 1);
    const W = 4.0, D = 5.2;
    p.add(box, CART.wood, { p: [0, 1.5, 0], s: [W, .22, D] });
    p.add(box, CART.woodD, { p: [0, 1.32, 0], s: [W - .3, .2, D - .3] });
    p.add(box, CART.red, { p: [0, 1.63, 0], s: [W + .1, .06, D + .1] });
    for (const x of [-1, 1]) {
      p.add(box, CART.woodD, { p: [x * 1.35, .72, 0], s: [.3, .3, D + 1.6] });           // 長い梁
      p.add(new THREE.CylinderGeometry(.17, .17, .1, 10), CART.gold, { p: [x * 1.35, .72, D / 2 + .82], r: [Math.PI / 2, 0, 0] });
      for (const z of [-1, 1]) {
        p.add(new THREE.CylinderGeometry(.72, .72, .3, 20), CART.woodD, { p: [x * 1.85, .72, z * 1.5], r: [0, 0, Math.PI / 2] });
        p.add(new THREE.TorusGeometry(.66, .09, 6, 20), CART.black, { p: [x * 2.0, .72, z * 1.5], r: [0, Math.PI / 2, 0] });
        p.add(new THREE.CylinderGeometry(.2, .2, .4, 10), CART.gold, { p: [x * 1.87, .72, z * 1.5], r: [0, 0, Math.PI / 2] });
      }
    }
    // 手すり
    const post = new THREE.CylinderGeometry(.06, .07, .62, 6), ball = new THREE.SphereGeometry(.11, 8, 6);
    const xs = [-1, -.5, 0, .5, 1], zs = [-1, -.5, 0, .5, 1];
    const put = (x, z) => { p.add(post, CART.red, { p: [x, 1.95, z] }); p.add(ball, CART.gold, { p: [x, 2.3, z] }); };
    for (const a of xs) { put(a * 1.9, D / 2 - .1); put(a * 1.9, -D / 2 + .1); }
    for (const a of zs.slice(1, 4)) { put(-1.9, a * (D / 2 - .1)); put(1.9, a * (D / 2 - .1)); }
    for (const y of [1.82, 2.12]) {
      for (const z of [-1, 1]) p.add(box, CART.wood, { p: [0, y, z * (D / 2 - .1)], s: [3.9, .07, .07] });
      for (const x of [-1, 1]) p.add(box, CART.wood, { p: [x * 1.9, y, 0], s: [.07, .07, D - .2] });
    }
    this.cart.add(p.mesh(this.woodMat));

    // 台を囲む幕。波の模様（紋は入れない）
    const cloth = canvasTexture(512, 128, (g, w, h) => {
      g.fillStyle = '#8e1d14'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f0dcae'; g.fillRect(0, 0, w, 14);
      g.lineWidth = 5; g.strokeStyle = '#e9bd63';
      for (let r = 0; r < 3; r++) for (let i = -1; i < 9; i++) {
        const cx = (i + (r % 2) * .5) * 64 + 32, cy = 74 + r * 32;
        g.fillStyle = '#8e1d14'; g.beginPath(); g.arc(cx, cy, 33, Math.PI, 0); g.fill(); g.stroke();
        g.beginPath(); g.arc(cx, cy, 18, Math.PI, 0); g.stroke();
      }
    });
    const cm = new THREE.MeshLambertMaterial({ map: cloth, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: cloth, emissiveIntensity: .12 });
    for (const [x, z, ry, w] of [[0, D / 2, 0, W], [-W / 2, 0, -Math.PI / 2, D], [W / 2, 0, Math.PI / 2, D]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, .95), cm);
      m.position.set(x, 1.02, z); m.rotation.y = ry; this.cart.add(m);
    }
  }

  buildBody() {
    // 台の上でとぐろを巻く胴
    const pts = [];
    for (let i = 0; i <= 22; i++) {
      const a = i / 22 * Math.PI * 3.1 + Math.PI * .1;
      pts.push(new THREE.Vector3(Math.cos(a) * 1.18, 2.2 + i * .035, Math.sin(a) * 1.45 - .35));
    }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, .56, 10, false);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) + .5, uv.getX(i) * 16);
    this.cart.add(new THREE.Mesh(g, this.skinMat));

    // 尾。首と反対に、遅れて揺れる
    this.tailG = new THREE.Group(); this.tailG.position.set(0, 2.3, -1.9);
    const tg = horn([[0, 0, 0], [0, 1.0, -.9], [.25, 2.5, -1.1], [.1, 3.7, -.6], [-.5, 4.5, -.5]], .52, .06, 18, 9);
    const tuv = tg.attributes.uv;
    for (let i = 0; i < tuv.count; i++) tuv.setXY(i, tuv.getY(i), tuv.getX(i) * 9);
    this.tailG.add(new THREE.Mesh(tg, this.skinMat));
    const p = new Paint();
    for (let i = 0; i < 5; i++) p.add(fin(.5, 1.1), i % 2 ? C.gold : C.red, { p: [-.45, 4.4, -.5], r: [0, 0, .1 + i * .42] });
    this.tailG.add(p.mesh(this.paintMat));
    this.cart.add(this.tailG);
  }

  buildNeck() {
    const n = (RINGS + 1) * (RADIAL + 1);
    const g = this.neckGeo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const uv = [], idx = [];
    for (let j = 0; j <= RINGS; j++) for (let i = 0; i <= RADIAL; i++) {
      uv.push(i / RADIAL, j / RINGS * 4.5);
      if (j < RINGS && i < RADIAL) { const a = j * (RADIAL + 1) + i, b = a + RADIAL + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, this.skinMat); m.frustumCulled = false; this.cart.add(m);

    // 首の両脇と背に並ぶ紙のひれ
    this.fins = [];
    const f = fin(.5, .85, .1);
    const cols = [C.red, C.gold];
    this.finMesh = new THREE.InstancedMesh(f, new THREE.MeshLambertMaterial({ emissive: 0x3a1408, emissiveIntensity: .8 }), 24);
    this.finMesh.frustumCulled = false;
    for (let i = 0; i < 24; i++) {
      this.fins.push({ ring: 2 + Math.floor(i / 3) * 2, side: i % 3 - 1 });
      this.finMesh.setColorAt(i, new THREE.Color(cols[Math.floor(i / 3) % 2]));
    }
    this.cart.add(this.finMesh);
  }

  buildHead() {
    const H = this.headG = new THREE.Group(); H.rotation.order = 'YXZ'; this.cart.add(H);
    // 上あごから頭
    const top = loft([
      { z: -1.15, w: .3, t: .3, b: .25, y: 0 }, { z: -.95, w: .74, t: .62, b: .4 }, { z: -.45, w: 1.06, t: .86, b: .3 },
      { z: .1, w: 1.1, t: .8, b: .16 }, { z: .6, w: .94, t: .55, b: .1 }, { z: 1.1, w: .84, t: .42, b: .08 },
      { z: 1.55, w: .86, t: .48, b: .08 }, { z: 1.86, w: .66, t: .4, b: .06 }, { z: 2.0, w: .1, t: .12, b: .03 },
    ], 22, .78);
    const uvA = top.attributes.uv;
    for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * 1.6, uvA.getY(i) * .75);
    H.add(new THREE.Mesh(top, this.headMat));

    const p = new Paint(), cone = new THREE.ConeGeometry(1, 1, 6), ball = new THREE.SphereGeometry(1, 14, 10);
    // 口の中
    p.add(loft([{ z: -.7, w: .3, t: .02, b: .1 }, { z: -.2, w: .86, t: .02, b: .32 }, { z: .5, w: .86, t: .02, b: .2 },
      { z: 1.2, w: .78, t: .02, b: .17 }, { z: 1.8, w: .6, t: .02, b: .13 }, { z: 1.95, w: .1, t: .01, b: .05 }], 14, .8), C.dark);
    // くちびるの赤い縁
    const lip = (y, w, z0, z1) => {
      const a = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * Math.PI; a.push([Math.cos(t) * w * (1 + .1 * Math.sin(t * 2) ** 2), y, z0 + Math.pow(Math.sin(t), .55) * (z1 - z0)]); }
      return horn(a, .085, .085, 26, 6);
    };
    p.add(lip(-.05, .98, -.25, 1.97), C.red);
    const teeth = (P, y, w, z0, z1, dir) => {
      for (let i = 1; i < 14; i++) {
        const t = i / 14 * Math.PI, big = i === 5 || i === 9;
        const x = Math.cos(t) * w, z = z0 + Math.pow(Math.sin(t), .55) * (z1 - z0), h = big ? .62 : .27;
        P.add(cone, big ? C.gold : C.ivory, { p: [x, y + dir * h / 2, z], r: [dir > 0 ? 0 : Math.PI, 0, 0], s: [big ? .12 : .1, h, big ? .12 : .1] });
      }
    };
    teeth(p, -.06, .86, -.2, 1.82, -1);
    for (const s of [-1, 1]) {
      // 目
      const eye = [s * .66, .74, .42], look = [0, s * .5, 0];
      p.add(ball, C.black, { p: eye, s: [.42, .42, .34], r: look });
      p.add(new THREE.TorusGeometry(.4, .075, 6, 20), C.red, { p: [eye[0] + s * .07, eye[1], eye[2] + .14], r: look });
      // 炎のような眉
      for (let i = 0; i < 4; i++) p.add(fin(.34, .8 - i * .07, .5 * -s), i % 2 ? C.gold : C.red, { p: [s * (.3 + i * .22), 1.1 - i * .08, .42 - i * .08], r: [-.75, s * .35, -s * (.05 + i * .38)] });
      // 鼻
      p.add(ball, C.indigo, { p: [s * .34, .42, 1.62], s: [.27, .2, .27] });
      p.add(ball, C.black, { p: [s * .37, .43, 1.83], s: [.12, .1, .08] });
      p.add(new THREE.TorusGeometry(.14, .035, 5, 12), C.gold, { p: [s * .37, .43, 1.85] });
      // 角
      p.add(horn([[s * .42, .85, -.35], [s * .75, 1.55, -.75], [s * 1.0, 2.1, -1.35], [s * .85, 2.6, -1.5]], .2 * this.hornSize, .03, 12, 7), C.washi);
      p.add(horn([[s * .74, 1.5, -.7], [s * 1.15, 1.8, -.65], [s * 1.4, 2.15, -.8]], .11, .02, 7, 6), C.washi);
      for (const q of [[.5, 1.0, -.44, .2], [.62, 1.27, -.58, .18]]) p.add(new THREE.TorusGeometry(q[3], .04, 5, 12), C.gold, { p: [s * q[0], q[1], q[2]], r: [1.1, 0, 0] });
      // 頬のひれ。竹の骨に紙を張った形
      for (let i = 0; i < 6; i++) p.add(fin(.44, 1.25 - Math.abs(i - 2.5) * .12, .1 * s), i % 2 ? C.gold : C.red, { p: [s * .92, .05, -.45], r: [-.35, s * -.35, -s * (.55 + i * .32)] });
      // わらのひげ
      p.add(horn([[s * .62, .2, 1.72], [s * 1.25, .45, 1.95], [s * 1.75, .15, 1.6], [s * 2.15, .5, 1.1], [s * 2.4, .3, .7]], .065, .015, 16, 5), C.straw);
    }
    // 鼻すじの飾り
    for (let i = 0; i < 4; i++) p.add(ball, i % 2 ? C.red : C.gold, { p: [0, .56 + i * .11, 1.3 - i * .32], s: [.13, .11, .15] });
    // わらのたてがみ
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) {
      const a = (i / 45 - .5) * 3.5, x = Math.sin(a), y = Math.cos(a), l = 1.0 + rnd() * .6;
      p.add(horn([[x * .72, y * .66 + .05, -.72], [x * 1.05, y * 1.0 + .1, -1.15 - rnd() * .2], [x * (1 + l * .45), y * (.8 + l * .3) - .15, -1.5 - l * .35]], .065, .01, 4, 3),
        rnd() < .25 ? C.red : rnd() < .5 ? C.straw : C.washi);
    }
    H.add(p.mesh(this.paintMat));

    // 光る目
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd060 });
    const e = new Paint(), slit = new Paint();
    for (const s of [-1, 1]) {
      e.add(ball, 0xffffff, { p: [s * .7, .74, .52], s: [.33, .33, .3], r: [0, s * .5, 0] });
      slit.add(ball, 0x140604, { p: [s * .77, .73, .74], s: [.085, .2, .1], r: [0, s * .4, 0] });
    }
    H.add(e.mesh(this.eyeMat));
    H.add(slit.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })));

    // 下あご
    const J = this.jaw = new THREE.Group(); J.position.set(0, -.12, -.5); H.add(J);
    const jaw = loft([{ z: -.2, w: .4, t: .05, b: .2 }, { z: .25, w: .92, t: .06, b: .38 }, { z: .9, w: .86, t: .05, b: .34 },
      { z: 1.6, w: .76, t: .05, b: .28 }, { z: 2.1, w: .6, t: .05, b: .22 }, { z: 2.25, w: .1, t: .03, b: .06 }], 18, .8);
    const ju = jaw.attributes.uv; for (let i = 0; i < ju.count; i++) ju.setXY(i, ju.getX(i) * 1.4, ju.getY(i) * .75);
    J.add(new THREE.Mesh(jaw, this.headMat));
    const q = new Paint();
    q.add(loft([{ z: 0, w: .3, t: .02, b: .01 }, { z: .4, w: .84, t: .09, b: .01 }, { z: 1.6, w: .7, t: .09, b: .01 }, { z: 2.1, w: .5, t: .07, b: .01 }, { z: 2.2, w: .1, t: .02, b: .01 }], 12, .9), C.dark);
    q.add(lip(.05, .92, .1, 2.2), C.red);
    teeth(q, .06, .8, .2, 2.05, 1);
    q.add(loft([{ z: .4, w: .3, t: .06, b: .02, y: .14 }, { z: 1.1, w: .34, t: .07, b: .02, y: .24 }, { z: 1.8, w: .27, t: .05, b: .02, y: .24 }, { z: 2.4, w: .16, t: .03, b: .02, y: .36 }, { z: 2.6, w: .02, t: .01, b: .01, y: .42 }], 8, 1), 0xff5a3a);
    for (let i = 0; i < 9; i++) q.add(horn([[(i - 4) * .11, -.24, 1.9], [(i - 4) * .15, -.6, 2.0], [(i - 4) * .17, -1.05 - (i % 3) * .14, 1.75]], .055, .01, 5, 4), i % 3 ? C.straw : C.washi);
    J.add(q.mesh(this.paintMat));
  }

  // 首の動きから、骨組みぜんぶの形を計算する。用意した動きの再生はしない
  pose(angle, head, headVel, accel, held, dt, fire, charge = 0, bow = 0, bite = 0) {
    const ease = (r) => 1 - Math.exp(-dt * r);
    this.rear += ((fire > 0.02 ? 1 : held ? .3 : .12) - this.rear) * ease(fire > .02 ? 22 : 5);
    this.open += ((fire > 0.02 ? .74 : held ? .3 + charge * .3 : .26) - this.open) * ease(fire > .02 ? 26 : 6);
    this.tail += (-head * .5 - this.tail) * ease(3.2);
    this.roll += (-accel * .0024 - this.roll) * ease(10);
    this.cart.rotation.z = this.roll;
    this.tailG.rotation.z = this.tail;

    const P = this.neckGeo.attributes.position.array, N = this.neckGeo.attributes.normal.array;
    let x = 0, y = 2.35, z = -.35, o = 0;
    const ds = this.neckLength / RINGS;
    const m = this._m || (this._m = new THREE.Matrix4()), t3 = V1, B = V2, F = V3;
    this.rings = this.rings || Array.from({ length: RINGS + 1 }, () => new THREE.Matrix4());
    for (let j = 0; j <= RINGS; j++) {
      const s = j / RINGS;
      const a = (angle * s + (head - angle) * s * s) * .8;
      const f = (-.62 + 1.5 * s - this.rear * .55 * s + .1 * Math.sin(s * 6.3)) * (1 - bow) + 2.8 * s * bow;
      t3.set(Math.sin(a), Math.cos(a) * Math.cos(f), Math.sin(f) * Math.cos(a)).normalize();
      const yaw = head * s * .8;
      F.set(Math.sin(yaw), 0, Math.cos(yaw));
      B.crossVectors(t3, F).normalize(); F.crossVectors(B, t3);
      const r = (.7 - .16 * s) * (1 + .1 * Math.sin(Math.PI * s));
      for (let i = 0; i <= RADIAL; i++) {
        // u=0.5 が腹（正面）
        const t = (i / RADIAL - .5) * Math.PI * 2, c = Math.cos(t), n = -Math.sin(t);
        const nx = F.x * c + B.x * n, ny = F.y * c + B.y * n, nz = F.z * c + B.z * n;
        P[o] = x + nx * r; P[o + 1] = y + ny * r; P[o + 2] = z + nz * r;
        N[o] = nx; N[o + 1] = ny; N[o + 2] = nz; o += 3;
      }
      this.rings[j].makeBasis(B, t3, F).setPosition(x, y, z);
      this.rings[j].r = r;
      if (j < RINGS) { x += t3.x * ds; y += t3.y * ds; z += t3.z * ds; }
    }
    this.neckGeo.attributes.position.needsUpdate = this.neckGeo.attributes.normal.needsUpdate = true;

    this.fins.forEach(({ ring, side }, i) => {
      const R = this.rings[ring], a = side * 1.15;
      // 背と両脇から、外・上向きに立てる
      M1.makeRotationY(a); M2.makeTranslation(0, 0, -R.r * .92); M3.makeRotationX(-.95);
      m.copy(R).multiply(M1).multiply(M2).multiply(M3).multiply(M2.makeRotationY(Math.PI / 2 * (side === 0 ? 1 : 0)));
      this.finMesh.setMatrixAt(i, m);
    });
    this.finMesh.instanceMatrix.needsUpdate = true;

    const H = this.headG;
    H.position.set(x, y + .25, z + .25);
    H.rotation.set((.16 - this.rear * .62) * (1 - bow) + bow * .08 * bite, head * .95, -head * .3 - headVel * .02);
    this.jaw.rotation.x = this.open * (1 - bow) + (.98 - .5 * bite) * bow;
    this.root.updateMatrixWorld(true);
    this.lips.set(0, -.6, 2.42).applyMatrix4(H.matrixWorld);     // かませで、赤ちゃんの頭が来る所
    this.mouth.set(0, -.28, 1.35).applyMatrix4(H.matrixWorld);
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } o.dispose?.(); });
  }

  glow(f, gentle) {
    const k = f * (gentle ? .3 : 1);
    this.eyeMat.color.setRGB(1 + k * 1.2, .55 + k * .9, .1 + k * .7);
    this.skinMat.emissiveIntensity = .2 + k * .12;
  }
}
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4();
