import * as THREE from '../vendor/three.module.min.js';
import { isTouch } from './config.js';
import { Paint, canvasTexture } from './build.js';

// 最後の「かませ」に出る人たち。赤ちゃんは、ずっと親が抱いている。けがや血は決して描かない。
const FS = isTouch ? .5 : 1;      // 顔の絵の細かさ
const SKIN = '#f0bd96';

function face(g, mood, k) {
  g.setTransform(FS, 0, 0, FS, 0, 0);
  g.fillStyle = SKIN; g.fillRect(0, 0, 1024, 512);
  g.save(); g.translate(256, 262);
  g.lineCap = 'round'; g.lineWidth = 9; g.strokeStyle = g.fillStyle = '#2a1714';
  const cheek = (c) => { g.fillStyle = c; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 76, 34, 25, 18, 0, 0, 7); g.fill(); } g.fillStyle = '#2a1714'; };
  const arc = (x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  if (mood === 'cry') {
    cheek('#ef7a62');
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(s * 70, -24); g.lineTo(s * 34, -6); g.lineTo(s * 70, 10); g.stroke();
      g.beginPath(); g.moveTo(s * 72, -58); g.lineTo(s * 34, -44); g.stroke();
      // 涙
      g.fillStyle = '#9fdcff';
      for (let i = 0; i < 3; i++) { const q = (k * 1.6 + i / 3) % 1; g.beginPath(); g.ellipse(s * (76 + q * 34), 8 + q * 88, 10, 15, -s * .3, 0, 7); g.fill(); }
      g.fillStyle = '#2a1714';
    }
    const o = 34 + 14 * Math.sin(k * 26);
    g.fillStyle = '#7a1c20'; g.beginPath(); g.ellipse(0, 58, 44, o, 0, 0, 7); g.fill();
    g.fillStyle = '#f08a86'; g.beginPath(); g.ellipse(0, 58 + o * .5, 27, o * .42, 0, 0, 7); g.fill();
  } else if (mood === 'smile') {
    cheek('#f59a80');
    for (const s of [-1, 1]) arc(s * 50, 4, 20, Math.PI * 1.1, Math.PI * 1.9);
    g.fillStyle = '#8a2a2a'; g.beginPath(); g.arc(0, 36, 30, 0, Math.PI); g.fill();
  } else {
    cheek('#f5a88c');
    const big = mood === 'blank';
    for (const s of [-1, 1]) {
      if (big) { g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 48, -4, 27, 0, 7); g.fill(); g.fillStyle = '#2a1714'; }
      const shut = !big && (k % 2.6) < .12;
      g.beginPath(); g.ellipse(s * 48, -2, big ? 9 : 14, shut ? 2 : big ? 9 : 18, 0, 0, 7); g.fill();
      if (!shut && !big) { g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 48 + 5, -9, 5, 0, 7); g.fill(); g.fillStyle = '#2a1714'; }
    }
    if (big) { g.beginPath(); g.ellipse(0, 50, 9, 11, 0, 0, 7); g.fill(); } else arc(0, 38, 13, .2, Math.PI - .2);
  }
  g.restore();
}

const M = () => new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a1a12 });
const ball = new THREE.SphereGeometry(1, 16, 12), cyl = new THREE.CylinderGeometry(1, 1, 1, 10);

function headOf(r, mood) {
  let ctx; const tex = canvasTexture(1024 * FS, 512 * FS, (g) => { ctx = g; face(g, mood, 1); });
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .22 }));
  m.paint = (md, k) => { face(ctx, md, k); tex.needsUpdate = true; };
  return m;
}
// 肩から手先までの腕
const arm = (p, from, to, cloth) => {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), d = b.clone().sub(a), l = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), mid = a.clone().lerp(b, .42);
  p.add(cyl, cloth, { m: new THREE.Matrix4().compose(mid, q, new THREE.Vector3(.15, l * .84, .15)) });
  p.add(ball, SKIN, { p: to, s: .13 });
};
function adult(cloth, trim, hairUp, arms) {
  const g = new THREE.Group(), p = new Paint();
  p.add(new THREE.CylinderGeometry(.34, .5, 1.75, 12), cloth, { p: [0, .88, 0] });
  p.add(new THREE.CylinderGeometry(.385, .4, .3, 12), trim, { p: [0, 1.12, 0] });
  p.add(ball, cloth, { p: [0, 1.72, 0], s: [.42, .2, .3] });
  for (const s of [-1, 1]) p.add(cyl, trim, { p: [s * .1, 1.6, .3], r: [-.2, 0, s * .35], s: [.045, .5, .03] });
  p.add(ball, 0x1c1214, { p: [0, 2.27, -.06], s: [.4, .4, .37] });
  if (hairUp) p.add(ball, 0x1c1214, { p: [0, 2.72, -.12], s: [.19, .17, .19] });
  else p.add(new THREE.TorusGeometry(.375, .05, 6, 18), 0xf6f0e0, { p: [0, 2.36, 0], r: [Math.PI / 2 - .1, 0, 0] });
  for (const [f, t] of arms) arm(p, f, t, cloth);
  g.add(p.mesh(M()));
  const h = headOf(.36, 'smile'); h.position.set(0, 2.2, .05); g.add(h);
  return g;
}

export class People {
  constructor(scene) {
    const G = this.root = new THREE.Group(); G.visible = false; scene.add(G);
    // 赤ちゃん。原点は頭の中心
    const B = this.baby = new THREE.Group(), p = new Paint(); G.add(B);
    p.add(new THREE.CylinderGeometry(.2, .36, .62, 12), 0x2f62b8, { p: [0, -.66, 0] });
    p.add(ball, 0x2f62b8, { p: [0, -.95, 0], s: [.36, .2, .32] });
    for (const s of [-1, 1]) {
      p.add(cyl, 0xe0452c, { p: [s * .07, -.58, .27], r: [-.22, 0, s * .2], s: [.05, .5, .03] });
      p.add(ball, SKIN, { p: [s * .18, -1.12, .16], s: [.12, .15, .15] });
      p.add(ball, SKIN, { p: [s * .43, -.02, 0], s: [.07, .1, .06] });
    }
    p.add(new THREE.TorusGeometry(.4, .055, 6, 20), 0xf8f2e4, { p: [0, .17, 0], r: [Math.PI / 2 - .12, 0, 0] });
    p.add(ball, 0xf8f2e4, { p: [.3, .2, .3], s: .09 });
    p.add(ball, 0x2a1a18, { p: [0, .2, -.07], s: [.4, .27, .38] });
    for (let i = -1; i <= 1; i++) p.add(new THREE.ConeGeometry(.05, .2, 5), 0x2a1a18, { p: [i * .07, .5, 0], r: [0, 0, -i * .5] });
    B.add(p.mesh(M()));
    this.face = headOf(.43, 'wonder'); B.add(this.face);
    this.arms = [-1, 1].map((s) => {
      const a = new THREE.Group(), q = new Paint(); a.position.set(s * .2, -.48, .06);
      q.add(cyl, 0x2f62b8, { p: [s * .15, 0, .03], r: [0, 0, Math.PI / 2], s: [.1, .3, .1] }).add(ball, SKIN, { p: [s * .34, 0, .05], s: .1 });
      a.add(q.mesh(M())); B.add(a); return a;
    });
    // 親：両手で赤ちゃんの脇を支える
    this.parent = adult(0x2d6a62, 0xe8c070, true, [[[.3, 1.66, .08], [1.0, 1.62, .34]], [[-.28, 1.66, .14], [.72, 1.5, .5]]]);
    // 曳き手：竹の棒を持って見守る
    this.helper = adult(0x9a2a1e, 0xf6e8c8, false, [[[-.3, 1.66, .08], [-.62, 1.5, .4]], [[.3, 1.66, .08], [-.28, 1.25, .46]]]);
    this.pole = new THREE.Mesh(new THREE.CylinderGeometry(.065, .065, 2.1, 8), new THREE.MeshLambertMaterial({ color: 0x9aa648, emissive: 0x20240c }));
    const st = new Paint(); st.add(new THREE.BoxGeometry(5.4, .7, 1.7), 0x7a4e2c, { p: [0, .35, 0] }).add(new THREE.BoxGeometry(5.5, .09, 1.8), 0xc92d17, { p: [0, .72, 0] });
    this.stand = st.mesh(M());
    G.add(this.parent, this.helper, this.pole, this.stand);
    this.last = '';
  }

  // at: 赤ちゃんの頭が来る所。t: 場面が始まってからの秒。touched: 触れた結果。since: 触れてからの秒
  update(at, t, touched, since) {
    // 触れたあとは、首が戻っても赤ちゃんは親の腕に残る
    if (!touched) (this.at = this.at || new THREE.Vector3()).copy(at);
    at = this.at || at;
    const G = this.root, B = this.baby, ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    const come = ease((t - .5) / 1.3), hop = come < 1 ? Math.abs(Math.sin(come * 12)) * .12 : 0;
    const cry = touched && !touched.fast && !touched.none, back = touched ? ease((since - (cry ? 2.1 : 1.3)) / .7) : 0;
    const base = .77, px = at.x - 1.12 - (1 - come) * 5 - back * .25;
    this.stand.position.set(at.x, 0, at.z);
    this.parent.position.set(px, base + hop, at.z - .02);
    this.parent.rotation.y = .32 - back * .3;
    this.helper.position.set(at.x + 1.75 + (1 - come) * 5, base + hop, at.z - .1); this.helper.rotation.y = -.4;
    // 泣いた後は、すぐ親の腕に戻る
    const shake = cry && !back ? Math.sin(since * 38) * .018 * Math.min(1, touched.luck / 3) : 0;
    B.position.set(px + 1.12 - back * .5 + shake, at.y + hop + (cry && !back ? .03 * Math.abs(Math.sin(since * 9)) : 0) - back * .1, at.z + back * .32);
    B.rotation.set(0, -back * .3, back * .16);
    const wave = cry && !back ? .9 + .5 * Math.sin(since * 17) : touched ? -.2 : -.5 + .1 * Math.sin(t * 2.2);
    this.arms[0].rotation.z = -wave; this.arms[1].rotation.z = wave;
    // 速すぎたとき：棒が口を支える
    const prop = touched?.fast ? ease(since / .08) * (1 - back) : 0;
    this.pole.position.set(at.x + 1.35 - prop * .5, 2.35 + (at.y - 2.55) * prop + hop, at.z + .3 - prop * .55); this.pole.rotation.z = -.35 * (1 - prop) - .06;
    const mood = !touched ? 'wonder' : back > .5 ? 'smile' : touched.fast ? 'blank' : cry ? 'cry' : 'wonder';
    const key = mood + (mood === 'cry' ? Math.floor(since * 14) : mood === 'wonder' ? Math.floor(t * 8) : '');
    if (key !== this.last && G.visible) { this.last = key; this.face.paint(mood, mood === 'cry' ? since : t); }
  }
}
