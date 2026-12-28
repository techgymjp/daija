import * as THREE from '../vendor/three.module.min.js';
import { isTouch } from './config.js';
import { beatSeconds } from './physics.js';
import { canvasTexture } from './build.js';

// 沿道の観客。近くの人は手足と顔のある姿、遠くの人は簡単な姿で描く。
// 動き（拍子に乗る、見上げる、手を振り上げる、写真を撮る）は GPU で計算する。
const HI = !isTouch;
const CLOTH = 1, SKIN = 2, HAIR = 3, SUB = 4, GLOW = 5;     // 色の決め方。0はそのままの色

class Body {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.i = []; }
  // joint: [腕の左右 ±1, 肘から先か, 頭か口か]
  add(geo, color, role = 0, joint = [0, 0, 0], pos = [0, 0, 0], scale = 1, rot = [0, 0, 0]) {
    const s = Array.isArray(scale) ? scale : [scale, scale, scale];
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s));
    const g = geo.clone().applyMatrix4(m), P = g.attributes.position, N = g.attributes.normal, c = new THREE.Color(color), b = this.p.length / 3;
    for (let k = 0; k < P.count; k++) {
      this.p.push(P.getX(k), P.getY(k), P.getZ(k)); this.n.push(N.getX(k), N.getY(k), N.getZ(k)); this.c.push(c.r, c.g, c.b);
      this.a.push(joint[0], joint[1], joint[2], role);
    }
    for (const k of g.index.array) this.i.push(b + k);
    return this;
  }
  geometry(max) {
    const g = new THREE.InstancedBufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('aColor', F(this.c, 3)); g.setAttribute('aJoint', F(this.a, 4)); g.setIndex(this.i);
    for (const [k, n] of [['iPos', 4], ['iLook', 4], ['iCloth', 3], ['iSub', 3], ['iSkin', 3], ['iHair', 3]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage));
    g.instanceCount = 0; return g;
  }
}
const cy = (a, b, h, s) => new THREE.CylinderGeometry(a, b, h, HI ? s : Math.max(3, Math.ceil(s * .6)), 1, true);
const sp = (r, a, b, t = Math.PI) => new THREE.SphereGeometry(r, HI || a > 7 ? a : Math.max(3, a - 1), HI ? b : Math.max(2, b - 1), 0, Math.PI * 2, 0, t);
const box = new THREE.BoxGeometry(1, 1, 1);
const H = HI ? [12, 9] : [8, 5];

function head(B, y, k, { hair = 'short', band = 0, cap = 0 } = {}, j = 1) {
  const J = [0, 0, j], r = .115 * k;
  B.add(sp(r, ...H), '#fff', SKIN, J, [0, y, 0], [.92, 1.14, .98]);
  if (HI) B.add(sp(r * .17, 5, 3), '#fff', SKIN, J, [0, y - r * .1, r * .98]);
  for (const s of [-1, 1]) {
    B.add(sp(r * .13, 5, 3), '#1a1110', 0, J, [s * r * .36, y + r * .1, r * .87], [1, 1.25, .5]);
    if (HI) B.add(sp(r * .2, 4, 3), '#fff', SKIN, J, [s * r * .92, y, 0], [.6, 1, .8]);
  }
  B.add(sp(r * .22, 6, 3), '#5a2420', 0, [0, 0, j === 1 ? 2 : 0], [0, y - r * .5, r * .82], [1.25, .3, .4]);
  // 髪。前は額まで、後ろは首すじまで
  B.add(sp(r * 1.09, H[0], H[1] - 2, Math.PI * .56), '#fff', HAIR, J, [0, y + r * .1, -r * .06], [.95, 1.12, 1], [-.42, 0, 0]);
  if (hair === 'bob') B.add(sp(r * 1.12, H[0], H[1] - 2, Math.PI * .8), '#fff', HAIR, J, [0, y - r * .12, -r * .32], [.98, 1.18, .82], [-.5, 0, 0]);
  if (hair === 'bun') { B.add(sp(r * .5, 7, 5), '#fff', HAIR, J, [0, y + r * .95, -r * .72]); B.add(sp(r * .2, 5, 3), '#ff5a48', 0, J, [r * .5, y + r * .95, -r * .45]); }
  if (hair === 'long') B.add(cy(r * .8, r * .62, r * 2.6, 7), '#fff', HAIR, J, [0, y - r * 1.1, -r * .52], [1, 1, .55]);
  if (band) B.add(new THREE.TorusGeometry(r * 1.03, r * .13, HI ? 4 : 3, H[0]), '#f4efe0', 0, J, [0, y + r * .42, -r * .02], [.95, 1, 1], [Math.PI / 2 - .12, 0, 0]);
  if (cap) { B.add(sp(r * 1.15, H[0], 4, Math.PI * .5), '#fff', SUB, J, [0, y + r * .3, -r * .02]); B.add(sp(r * .7, 7, 3, Math.PI * .5), '#fff', SUB, J, [0, y + r * .32, r * .95], [1, .16, .9]); }
}
function arms(B, wide, sleeve, role) {
  for (const s of [-1, 1]) {
    const x = s * wide;
    B.add(cy(.056, .048, .3, 6), '#fff', role, [s, 0, 0], [x, 1.17, 0]);
    if (sleeve === 'wide') B.add(cy(.062, .105, .22, 6), '#fff', role, [s, 1, 0], [x, .93, -.01], [.75, 1, 1.15]);
    B.add(cy(.042, .031, .28, 5), '#fff', sleeve === 'long' ? role : SKIN, [s, 1, 0], [x, .89, 0]);
    B.add(sp(.046, 5, 4), '#fff', SKIN, [s, 1, 0], [x, .73, 0], [.8, 1.2, .95]);
  }
}
function feet(B, dark, spread = .09) { for (const s of [-1, 1]) B.add(box, dark, 0, [0, -1 - (s > 0), 0], [s * spread, .035, .045], [.095, .07, .24]); }
function trunk(B, role) {
  B.add(cy(.195, .165, .56, 9), '#fff', role, undefined, [0, 1.03, 0], [1, 1, .62]);
  B.add(sp(.2, 9, 5), '#fff', role, undefined, [0, 1.305, 0], [1.05, .42, .62]);
  B.add(cy(.05, .055, .12, 6), '#fff', SKIN, undefined, [0, 1.41, 0]);
}
function legs(B, role, bare) {
  for (const s of [-1, 1]) {
    const j = [0, -1 - (s > 0), 0];          // 歩く足
    if (bare) { B.add(cy(.088, .085, .34, 6), '#fff', role, j, [s * .092, .62, 0]); B.add(cy(.055, .042, .46, 5), '#fff', SKIN, j, [s * .092, .27, 0]); }
    else B.add(cy(.088, .062, .78, 6), '#fff', role, j, [s * .092, .42, 0]);
  }
}
const phone = (B) => { const j = [1, 1, 0]; B.add(box, '#10131c', 0, j, [.15, .655, 0], [.16, .014, .085]); B.add(box, '#ffb87a', GLOW, j, [.15, .665, 0], [.145, .006, .072]); B.add(box, '#fff4dc', GLOW, j, [.20, .645, .022], [.016, .006, .016]); };

// 観客の種類。w: 出てくる割合、pose: 腕の動き、s: 背の高さ
const KINDS = [
  { w: 3, pose: 0, s: [.94, 1.08], build(B) { legs(B, SUB); feet(B, '#2a2422'); trunk(B, CLOTH); arms(B, .235, 'short', CLOTH); head(B, 1.555, 1); } },
  { w: 2.4, pose: 0, s: [.88, .98], build(B) { legs(B, SUB); feet(B, '#cfc6b8'); trunk(B, CLOTH); arms(B, .23, 'short', CLOTH); head(B, 1.555, 1, { hair: 'long' }); } },
  // 浴衣とうちわ
  { w: 2.8, pose: 3, s: [.87, .98], build(B) {
    B.add(cy(.168, .205, .94, 10), '#fff', CLOTH, undefined, [0, .53, 0], [1, 1, .78]); feet(B, '#5a3a24', .07); trunk(B, CLOTH);
    B.add(cy(.186, .186, .19, 10), '#fff', SUB, undefined, [0, 1.0, 0], [1, 1, .68]); B.add(box, '#fff', SUB, undefined, [0, 1.03, -.15], [.24, .17, .1]);
    for (const s of [-1, 1]) B.add(box, '#f6f0e2', 0, undefined, [s * .045, 1.27, .115], [.022, .2, .012], [-.22, 0, s * .42]);
    arms(B, .235, 'wide', CLOTH); head(B, 1.555, 1, { hair: 'bun' });
    B.add(cy(.008, .008, .16, 4), '#b89a5c', 0, [1, 1, 0], [.235, .66, 0]); B.add(new THREE.CylinderGeometry(.13, .13, .008, HI ? 12 : 8), '#f3ead2', 0, [1, 1, 0], [.235, .49, 0], [1, 1, 1], [Math.PI / 2, 0, 0]); B.add(new THREE.CylinderGeometry(.055, .055, .012, HI ? 10 : 5), '#2f6f8f', 0, [1, 1, 0], [.235, .43, 0], [1.6, 1, .8], [Math.PI / 2, 0, 0]);
  } },
  // 法被と鉢巻き。手をたたく
  { w: 2.4, pose: 2, s: [.96, 1.08], build(B) {
    legs(B, SUB, true); feet(B, '#efe8d8'); trunk(B, CLOTH); B.add(cy(.175, .215, .34, 9), '#fff', CLOTH, undefined, [0, .78, 0], [1, 1, .68]);
    B.add(cy(.217, .22, .05, 9), '#f3ead2', 0, undefined, [0, .635, 0], [1, 1, .69]);
    for (const s of [-1, 1]) B.add(box, '#f3ead2', 0, undefined, [s * .05, 1.0, .128], [.036, .72, .02], [.03, 0, s * .06]);
    arms(B, .24, 'wide', CLOTH); head(B, 1.555, 1, { band: 1 });
  } },
  // 写真を撮る人
  { w: 2.6, pose: 1, s: [.9, 1.06], build(B) { legs(B, SUB); feet(B, '#2a2422'); trunk(B, CLOTH); arms(B, .23, 'long', CLOTH); head(B, 1.555, 1, { hair: 'bob' }); phone(B); } },
  // 肩車の親子
  { w: 1.1, pose: 4, s: [.98, 1.06], build(B) {
    legs(B, SUB); feet(B, '#2a2422'); trunk(B, CLOTH); arms(B, .235, 'short', CLOTH); head(B, 1.555, 1);
    B.add(sp(.13, 8, 5), '#fff', SUB, undefined, [0, 1.78, -.09], [1, 1.35, .8]);
    for (const s of [-1, 1]) {
      B.add(cy(.05, .04, .36, 5), '#fff', SKIN, undefined, [s * .125, 1.5, .1], 1, [.12, 0, 0]); B.add(box, '#e8e0d0', 0, undefined, [s * .125, 1.31, .15], [.06, .06, .12]);
      B.add(cy(.03, .036, .3, 5), '#fff', SKIN, undefined, [s * .2, 2.0, -.05], 1, [0, 0, -s * .5]); B.add(sp(.036, 5, 3), '#fff', SKIN, undefined, [s * .275, 2.15, -.05]);
    }
    head(B, 2.03, .92, { band: 1 }, 0);
  } },
  // 子ども
  { w: 2, pose: 0, s: [.6, .74], build(B) { legs(B, SUB, true); feet(B, '#e05a3a'); trunk(B, CLOTH); arms(B, .235, 'wide', CLOTH); head(B, 1.6, 1.42, { hair: 'bob' }); } },
  { w: 1.3, pose: 0, s: [.9, 1.02], build(B) { legs(B, SUB); feet(B, '#2a2422'); trunk(B, CLOTH); arms(B, .235, 'long', CLOTH); head(B, 1.555, 1, { cap: 1 }); } },
];
const FAR = { build(B) { B.add(cy(.17, .19, 1.32, 5), '#fff', CLOTH, undefined, [0, .68, 0], [1, 1, .7]); B.add(sp(.2, 6, 3), '#fff', CLOTH, undefined, [0, 1.3, 0], [1.1, .5, .7]); B.add(sp(.118, 6, 4), '#fff', SKIN, undefined, [0, 1.55, .01], [.95, 1.15, 1]); B.add(sp(.126, 6, 3, Math.PI * .55), '#fff', HAIR, undefined, [0, 1.57, -.015], [1, 1.1, 1], [-.4, 0, 0]); } };

const YUKATA = ['#2b4a86', '#e9e4d8', '#8c2f4e', '#33506a', '#dfa9b4', '#54407c', '#f0efe6', '#27665f'], HAPPI = ['#1f3f8a', '#b8261c', '#1b1e30', '#23614f'];
const WEAR = ['#e8e4da', '#26303e', '#7d9bb4', '#b34a3a', '#d9b25a', '#50684e', '#3a3a40', '#c7cdd2', '#8a5a78', '#e6dcc4', '#44648a'], PANTS = ['#262b38', '#3c4658', '#5c5244', '#1d1d22', '#7a705e', '#41506e'];
const OBI = ['#d8a83c', '#b9322a', '#e9e2cc', '#2f3f72', '#6fa08c'], SKINS = ['#f1c7a4', '#eab98f', '#dda77c', '#f4d0b2', '#c98f66', '#e4b088', '#8e5c3e'], HAIRS = ['#15100f', '#1c1412', '#120e10', '#2e1d14', '#46301f', '#8e8a86', '#d4d0ca'];

const VERT = /* glsl */`
  attribute vec3 aColor, iCloth, iSub, iSkin, iHair; attribute vec4 aJoint, iPos, iLook;
  uniform float uScroll, uTime, uBeat, uCheer, uGlow, uLit, uWalk; uniform vec3 uFire, uFireCol;
  varying vec3 vC, vL, vP; varying float vRole, vPat, vHaze;
  void turnX(inout vec3 p, inout vec3 n, float y, float a){ float c = cos(a), s = sin(a); p.y -= y; p.yz = vec2(p.y * c + p.z * s, -p.y * s + p.z * c); p.y += y; n.yz = vec2(n.y * c + n.z * s, -n.y * s + n.z * c); }
  void main(){
    vec3 p = position, n = normal; float ph = iLook.x, pose = iLook.y, k = iLook.z;
    vP = p; vPat = iLook.w; vRole = aJoint.w;
    // 盛り上がりは、人によって少し遅れて伝わる
    float ch = smoothstep(.12 + ph * .35, .5 + ph * .45, uCheer), osc = sin(uBeat + ph * 1.6), fast = sin(uTime * (7. + ph * 3.) + ph * 40.);
    if (aJoint.x != 0.) {
      float side = aJoint.x, sh, el, inw = 0., out_ = .06;
      if (pose < .5) { float up = ch * step(.3, fract(ph * 7.3)); sh = mix(.08 + .07 * osc, 2.75 + .22 * fast, up); el = mix(.3, .25, up); out_ = mix(.06, .3, up); }
      else if (pose < 1.5) { sh = 1.5 + .05 * osc; el = .75; inw = .19; }
      else if (pose < 2.5) { float c = .5 + .5 * sin(uBeat * 2. + ph * .8); sh = mix(1.0, 2.1, ch); el = 1.0; inw = .26 - .12 * c * c; }
      else if (pose < 3.5) { if (side > 0.) { sh = mix(.75, 2.5, ch); el = mix(1.6 + .28 * sin(uTime * 5. + ph * 30.), .3 + .4 * fast, ch); inw = mix(.1, 0., ch); } else { sh = mix(.3, 1.3, ch * .7); el = 1.1; inw = .16; } }
      else if (pose < 4.5) { sh = 1.15; el = 1.75; inw = .13; }
      else { sh = side > 0. ? -.5 : .55; el = side > 0. ? .25 : 1.05; inw = side > 0. ? .03 : .16; sh += .1 * osc; }     // 肩ごしに綱を引く
      float reach = max(0., 1.03 - p.y);
      if (aJoint.y > .5) turnX(p, n, 1.03, el);
      p.x -= side * inw * min(1., reach / .28);
      turnX(p, n, 1.31, sh);
      float o = (p.y - 1.31) * 0. + length(p.yz - vec2(1.31, 0.)); p.x += side * o * out_;
    }
    if (aJoint.y < -.5) {      // 歩み。左右の足を交互に出す
      float st = sin(uBeat + ph * 1.2 + (aJoint.y < -1.5 ? 3.1416 : 0.)); turnX(p, n, .82, st * .42 * uWalk); p.y += max(0., cos(uBeat + ph * 1.2 + (aJoint.y < -1.5 ? 3.1416 : 0.))) * .07 * uWalk;
    }
    if (pose > 4.5 && p.y > .8) { p.z += (p.y - .8) * .26; }
    if (aJoint.z > .5) {
      if (aJoint.z > 1.5) { p.y += p.x * p.x * 14.; p.y = mix(p.y, (p.y - (iLook.z < .8 ? 1.518 : 1.4975)) * 4.4 + (iLook.z < .8 ? 1.50 : 1.49), ch); }   // 歓声で口が開く
      turnX(p, n, 1.44, -.16 - .2 * ch - .12 * uGlow);     // 火を見上げる
    }
    float lean = osc * .025 * (1. + ch); p.x += lean * p.y;
    p.y += abs(sin(uBeat * .5 + ph * 3.)) * .03 + ch * max(0., fast) * .1 * step(.45, fract(ph * 5.1));
    p *= k;
    float c = cos(iPos.w), s = sin(iPos.w);
    p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); n = normalize(vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c));
    p += vec3(iPos.x, iPos.y, iPos.z - uScroll);
    vC = vRole < .5 || vRole > 4.5 ? aColor : vRole < 1.5 ? iCloth : vRole < 2.5 ? iSkin : vRole < 3.5 ? iHair : iSub;
    // 夜の青い光、店先の灯り、頭上の提灯、そして火
    vHaze = 1. - exp(-max(0., -p.z - 6.) * .017); vec3 d = uFire - p; float q = length(d); float out2 = sign(iPos.x);
    vL = vec3(.13, .135, .21) * (.75 + .35 * n.y) + vec3(.10, .11, .16) * max(0., n.z)
      + vec3(.62, .34, .14) * max(0., n.x * out2 * .9 + .2) * .8
      + vec3(.85, .36, .13) * (.1 + uLit * .42) * max(0., n.y * .6 + .45)
      + uFireCol * uGlow * max(0., dot(n, d / q) * .8 + .25) * 46. / (14. + q * q * .5);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
const FRAG = /* glsl */`
  varying vec3 vC, vL, vP; varying float vRole, vPat, vHaze;
  void main(){
    vec3 c = vC;
    if (vRole > .5 && vRole < 1.5 && vPat > .5) {      // 布の柄：縞、水玉、横縞
      float m = vPat < 1.5 ? step(.55, fract(vP.x * 17. + .3)) : vPat < 2.5 ? step(length(fract(vec2(vP.x, vP.y) * 11.) - .5), .24) : step(.6, fract(vP.y * 13.));
      c = mix(c, dot(c, vec3(.333)) > .4 ? c * vec3(.42, .5, .72) : c + .33, m * .75);
    }
    // 布のしわ、足もとの陰
    float fold = vRole > .5 && vRole < 1.5 || vRole > 3.5 && vRole < 4.5 ? .86 + .2 * sin(vP.x * 46. + sin(vP.y * 13.) * 2.2) * sin(vP.y * 9. + vP.x * 21.) : 1.;
    c *= vL * fold * (.62 + .38 * smoothstep(0., .9, vP.y));
    gl_FragColor = vec4(mix(vRole > 4.5 ? vC * .9 : c, vec3(.0065, .0044, .012) * 1.6, vHaze), 1.);
    #include <colorspace_fragment>
  }`;

export class Crowd {
  constructor() {
    this.group = new THREE.Group();
    this.u = { uScroll: { value: 0 }, uTime: { value: 0 }, uBeat: { value: 0 }, uCheer: { value: 0 }, uGlow: { value: 0 }, uLit: { value: 0 }, uWalk: { value: 0 }, uFire: { value: new THREE.Vector3(0, 7, 1) }, uFireCol: { value: new THREE.Color(1, .5, .18) } };
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG });
    this.meshes = [...KINDS, FAR].map((k, i) => {
      const B = new Body(); k.build(B); const m = new THREE.Mesh(B.geometry(i === KINDS.length ? 420 : 90), mat); m.frustumCulled = false; this.group.add(m); return m;
    });
    // 並び。前の列は間をあけ、後ろの列はその隙間から見る
    let sd = 4242; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, pick = (a) => new THREE.Color(a[Math.floor(rnd() * a.length)]);
    const total = KINDS.reduce((a, k) => a + k.w, 0); this.span = 108; this.people = [];
    for (const side of [-1, 1]) for (const row of [0, 1]) for (let z = rnd(); z < this.span; z += .62 + rnd() * .42) {
      if (rnd() < (row ? .12 : .1)) continue;                       // ところどころ、すき間
      let r = rnd() * total, i = 0; while ((r -= KINDS[i].w) > 0) i++;
      if (row && i === 6) i = 0; if (!row && i === 5) i = 6;        // 子どもは前、肩車は後ろ
      const K = KINDS[i], yu = i === 2, ha = i === 3;
      this.people.push({
        i, z, x: side * (row ? 6.55 + rnd() * .25 : 5.78 + rnd() * .3), side,
        look: [rnd(), K.pose, K.s[0] + rnd() * (K.s[1] - K.s[0]), yu ? 1 + Math.floor(rnd() * 3) : ha ? 0 : rnd() < .25 ? 3 : 0],
        cloth: pick(yu ? YUKATA : ha ? HAPPI : WEAR), sub: pick(yu ? OBI : ha ? ['#ece6d6', '#20222c'] : PANTS), skin: pick(SKINS), hair: pick(i === 6 ? HAIRS.slice(0, 4) : HAIRS), turn: (rnd() - .5) * .5,
      });
    }
    this.excite = 0; this.goal = 0; this.base = 0;      // base: 盛り上がりが続いている間の、ふだんの沸き方
    this.key = ''; this.V = new THREE.Vector3();
  }
  // 火が大きいほど沸く
  cheer(v, delay = .35) { this.goal = Math.max(this.goal, Math.min(1, v)); this.wait = Math.max(this.wait || 0, delay); }

  // 近い人から詰め直す。画面の外の人は描かない
  fill(scroll, cam, tan, near, far) {
    const n = this.meshes.map(() => 0), S = this.span, back = 26;
    for (const h of this.people) {
      const z = ((h.z - scroll) % S + S) % S - S + back;
      if (z < far || z > cam.z - 1 || Math.abs(h.x - cam.x) - 1.2 > (cam.z - z) * tan * cam.aspect) continue;
      const m = z > near ? h.i : KINDS.length, g = this.meshes[m].geometry, k = n[m]; if (k >= g.attributes.iPos.count) continue;
      n[m]++; const A = g.attributes, lookZ = Math.max(-9, Math.min(9, -z));
      A.iPos.setXYZW(k, h.x, 0, z + scroll, Math.atan2(-h.x, lookZ) + h.turn); A.iLook.setXYZW(k, ...h.look);
      A.iCloth.setXYZ(k, h.cloth.r, h.cloth.g, h.cloth.b); A.iSub.setXYZ(k, h.sub.r, h.sub.g, h.sub.b); A.iSkin.setXYZ(k, h.skin.r, h.skin.g, h.skin.b); A.iHair.setXYZ(k, h.hair.r, h.hair.g, h.hair.b);
    }
    this.meshes.forEach((m, i) => { const g = m.geometry; g.instanceCount = n[i]; m.visible = n[i] > 0; if (n[i]) for (const a of ['iPos', 'iLook', 'iCloth', 'iSub', 'iSkin', 'iHair']) { const A = g.attributes[a]; A.clearUpdateRanges(); A.addUpdateRange(0, n[i] * A.itemSize); A.needsUpdate = true; } });
    this.count = n; this.tris = this.meshes.reduce((a, m, i) => a + n[i] * m.geometry.index.count / 3, 0);
  }

  update(dt, now, scroll, camera, tan, near, far) {
    const u = this.u; u.uScroll.value = scroll; u.uTime.value = now; u.uBeat.value = now * Math.PI / beatSeconds();
    if (this.wait > 0) this.wait -= dt;
    else { this.excite += (Math.max(this.goal, this.base) - this.excite) * (1 - Math.exp(-dt * 7)); this.goal *= Math.exp(-dt * .75); }
    u.uCheer.value = this.excite;
    const c = camera.position, key = [Math.floor(scroll / 1.2), Math.round(c.z * 1.5), Math.round(c.x * 2), Math.round(camera.aspect * 20), near].join();
    if (key !== this.key) { this.key = key; this.V.copy(c); this.V.aspect = camera.aspect; this.fill(scroll, this.V, tan, near, far); }
  }
}

// 山車を綱で曳く人たち。2列で、太鼓1打に3歩、小走りで進む（足の運びは cartSpeed に合わせてある）。かませと競演のときは道をあける
export class Pullers {
  constructor(u) {
    this.group = new THREE.Group(); this.show = true; this.part = 0; this.walk = 0; this.step = 0;
    this.u = { ...u, uScroll: { value: 0 }, uWalk: { value: 0 }, uBeat: { value: 0 } };
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG }), B = new Body();
    legs(B, SUB, true); feet(B, '#e9e2d2'); trunk(B, CLOTH); B.add(cy(.175, .215, .34, 9), '#fff', CLOTH, undefined, [0, .78, 0], [1, 1, .68]);
    B.add(cy(.217, .22, .05, 9), '#f3ead2', 0, undefined, [0, .635, 0], [1, 1, .69]); B.add(cy(.182, .182, .07, 9), '#f3ead2', 0, undefined, [0, .97, 0], [1, 1, .7]);
    for (const s of [-1, 1]) B.add(box, '#f3ead2', 0, undefined, [s * .05, 1.0, .128], [.036, .72, .02], [.03, 0, s * .06]);
    arms(B, .24, 'wide', CLOTH); head(B, 1.555, 1, { band: 1 });
    let sd = 909; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, pick = (a) => new THREE.Color(a[Math.floor(rnd() * a.length)]);
    this.men = []; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) this.men.push({ s, x: s * (1.62 + (i % 2) * .5 + rnd() * .08), z: 5.0 + i * .92 + rnd() * .25, look: [rnd(), 5, .96 + rnd() * .1, 0], cloth: new THREE.Color(rnd() < .8 ? '#1f3f8a' : '#b8261c'), sub: pick(['#ece6d6', '#20222c']), skin: pick(SKINS), hair: pick(HAIRS.slice(0, 5)) });
    const g = this.geo = B.geometry(this.men.length); g.instanceCount = this.men.length; const A = g.attributes;
    this.men.forEach((m, k) => { A.iLook.setXYZW(k, ...m.look); A.iCloth.setXYZ(k, m.cloth.r, m.cloth.g, m.cloth.b); A.iSub.setXYZ(k, m.sub.r, m.sub.g, m.sub.b); A.iSkin.setXYZ(k, m.skin.r, m.skin.g, m.skin.b); A.iHair.setXYZ(k, m.hair.r, m.hair.g, m.hair.b); });
    this.body = new THREE.Mesh(g, mat); this.body.frustumCulled = false; this.group.add(this.body);
    // 太い綱。山車の梁から曳き手の肩へ
    this.ropes = [-1, 1].map((s) => {
      const c = new THREE.CatmullRomCurve3([[1.35, .74, 3.4], [1.62, 1.05, 4.6], [1.86, 1.18, 6], [1.86, 1.12, 7.6], [1.88, 1.16, 9.2], [1.9, 1.0, 10.2], [1.95, .45, 10.8]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)));
      const t = canvasTexture(64, 32, (q) => { q.fillStyle = '#d9c9a0'; q.fillRect(0, 0, 64, 32); q.strokeStyle = '#5e4c2e'; q.lineWidth = 5; for (let i = -1; i < 3; i++) { q.beginPath(); q.moveTo(i * 32, 32); q.lineTo(i * 32 + 32, 0); q.stroke(); } }, true); t.repeat.set(34, 1);
      const m = new THREE.Mesh(new THREE.TubeGeometry(c, 40, .05, 7), new THREE.MeshLambertMaterial({ map: t })); this.group.add(m); return m;
    });
    this.place();
  }
  place() {
    const A = this.geo.attributes.iPos, e = this.part * this.part * (3 - 2 * this.part);
    this.men.forEach((m, k) => A.setXYZW(k, m.x + m.s * e * (3.2 + (k % 3) * .3), 0, m.z - e * 3.5, -m.s * e * .9)); A.needsUpdate = true;
  }
  update(dt, now, moving, away) {
    this.group.visible = this.show; if (!this.show) return;
    this.walk += ((moving ? 1 : 0) - this.walk) * (1 - Math.exp(-dt * 4)); this.step += dt * Math.PI / beatSeconds() * 3 * Math.max(.25, this.walk);
    this.u.uWalk.value = this.walk; this.u.uBeat.value = this.step;
    const p = this.part; this.part += Math.sign(away - this.part) * Math.min(Math.abs(away - this.part), dt / 1.1);
    if (p !== this.part) this.place(); for (const r of this.ropes) r.visible = this.part < .05;
  }
}
