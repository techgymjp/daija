import * as THREE from '../vendor/three.module.min.js';
import { isTouch } from './config.js';

// 色を塗った部品を1つの形にまとめる。描画の回数を減らすため
export class Paint {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.c = new THREE.Color(); }
  add(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], m = null } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m || new THREE.Matrix4().compose(
      new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
      new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s]))));
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    this.c.set(color);
    for (let i = 0; i < P.length; i += 3) {
      this.pos.push(P[i], P[i + 1], P[i + 2]);
      this.nor.push(N[i], N[i + 1], N[i + 2]);
      this.col.push(this.c.r, this.c.g, this.c.b);
    }
    return this;
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return new THREE.Mesh(g, material);
  }
}

// 断面をつないだ立体。sections: { z, w:横幅, t:上の高さ, b:下の深さ, y:中心の高さ }
export function loft(sections, radial = 18, pow = 0.8) {
  const pos = [], uv = [], idx = [];
  const sp = (v) => Math.sign(v) * Math.pow(Math.abs(v), pow);
  sections.forEach((s, j) => {
    for (let i = 0; i <= radial; i++) {
      const a = i / radial * Math.PI * 2 - Math.PI / 2, y = Math.sin(a);
      pos.push(s.w * sp(Math.cos(a)), (s.y || 0) + sp(y) * (y > 0 ? s.t : s.b), s.z);
      uv.push(i / radial, s.z);
    }
    if (j) for (let i = 0; i < radial; i++) {
      const a = (j - 1) * (radial + 1) + i, b = a + radial + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// 先の細い曲がった管（角、ひげ、たてがみ）
export function horn(points, r0, r1, seg = 8, radial = 5) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const P = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c);
    const r = r0 + (r1 - r0) * i / seg;
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(P, k).sub(c).multiplyScalar(r).add(c);
      P.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

// 炎の形をした薄い紙のひれ。根元が原点、+y へ伸びる
export function fin(w, h, bend = 0.4) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.quadraticCurveTo(-w * 0.55, h * 0.55, bend * w, h);
  s.quadraticCurveTo(w * 0.15, h * 0.55, w / 2, 0);
  const g = new THREE.ShapeGeometry(s, 5); g.deleteAttribute('uv');
  return g;                                   // 裏も見えるので、材質は DoubleSide にする
}

export function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = isTouch ? 2 : 4;
  return t;
}

// 手仕事の質感のもと。赤=和紙の繊維、緑=大きなむらと汚れ、青=木目
let DET = null;
function detail() {
  if (DET) return DET;
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), I = g.createImageData(n, n), D = I.data;
  let sd = 97; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  // 端がつながる、なめらかなむら
  const noise = (kx, ky) => {
    const v = Array.from({ length: kx * ky }, rnd), e = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const u = x / n * kx, w = y / n * ky, a = Math.floor(u), b = Math.floor(w), p = e(u - a), q = e(w - b), V = (i, j) => v[(j % ky) * kx + i % kx];
      return (V(a, b) * (1 - p) + V(a + 1, b) * p) * (1 - q) + (V(a, b + 1) * (1 - p) + V(a + 1, b + 1) * p) * q;
    };
  };
  const n1 = noise(5, 5), n2 = noise(13, 13), n3 = noise(41, 41), w1 = noise(3, 38), w2 = noise(6, 110), f = new Float32Array(n * n);
  for (let k = 0; k < 900; k++) {            // 繊維を1本ずつ置く
    let x = rnd() * n, y = rnd() * n, a = rnd() * 7; const l = 10 + rnd() * 34, h = (rnd() - .42) * .55;
    for (let t = 0; t < l; t++) { f[((y | 0) & 255) * n + ((x | 0) & 255)] += h; x += Math.cos(a) + n; y += Math.sin(a) + n; x %= n; y %= n; a += (rnd() - .5) * .3; }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = y * n + x;
    D[k * 4] = 255 * Math.max(0, Math.min(1, .5 + f[k] * .5 + (n3(x, y) - .5) * .5 + (rnd() - .5) * .12));
    D[k * 4 + 1] = 255 * (n1(x, y) * .6 + n2(x, y) * .4);
    D[k * 4 + 2] = 255 * (w1(x, y) * .45 + w2(x, y) * .45 + rnd() * .1);
    D[k * 4 + 3] = 255;
  }
  g.putImageData(I, 0, 0);
  DET = new THREE.CanvasTexture(c); DET.wrapS = DET.wrapT = THREE.RepeatWrapping; 
  return DET;
}

// 材質に、手仕事のむら、凹凸、つやの違いを足す。gold: 金色の所だけ金物の照りにする。relief: 絵の明るい所を盛り上げる高さ
export function aged(mat, { scale = .8, amt = .5, bump = .02, wood = 0, gold = 0, relief = 0 } = {}) {
  const N = (x) => (+x).toFixed(4);
  mat.onBeforeCompile = (s) => {
    s.uniforms.uDet = { value: detail() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; uniform sampler2D uDet;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 dT = texture2D(uDet, vec2(dot(vO, vec3(.8, .12, .59)), dot(vO, vec3(-.2, .93, .3))) * ${N(scale)}).rgb;
        float dH = ${wood ? `mix(dT.r, texture2D(uDet, vec2((vO.x + vO.z) * .22, vO.y + vO.x * .19 + vO.z * .07) * ${N(scale)}).b, ${N(wood)})` : 'dT.r'};
        float dG = ${N(gold)} * step(.4, diffuseColor.r) * step(diffuseColor.b, diffuseColor.r * .2) * step(diffuseColor.r * .3, diffuseColor.g);
        float dR = ${relief ? 'dot(diffuseColor.rgb, vec3(.3, .55, .15))' : '0.'};
        diffuseColor.rgb *= 1. + ${N(amt)} * ((dH - .5) * 1.3 + (dT.g - .55) * 1.5);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(mix(roughnessFactor + (dT.g - .5) * .35, .3 + dT.g * .2, dG), .05, 1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .75, dG);')
      .replace('#include <normal_fragment_maps>', !bump && !relief ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>
        { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float de = dot(px, r1);
          float hT = dH * ${N(bump)} + sqrt(dR) * ${N(relief)}; normal = normalize(abs(de) * normal - sign(de) * (dFdx(hT) * r1 + dFdy(hT) * r2)); }`);
  };
  mat.customProgramCacheKey = () => `aged${[scale, amt, bump, wood, gold, relief]}`;
  return mat;
}

// 提灯の紙。ひごの影としわを付け、縁へ向かうほど紙が重なって暗くする。ribs: ひごの細かさ
export function lampPaper(mat, ribs) {
  const N = (x) => (+x).toFixed(3);
  mat.onBeforeCompile = (q) => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec2 vF;').replace('#include <project_vertex>', `#include <project_vertex>
      vO = position; vec3 nn = normal;
      #ifdef USE_INSTANCING
        nn = mat3(instanceMatrix) * nn;
      #endif
      vF = normalize(mat3(modelViewMatrix) * nn).xy;`);
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec2 vF;').replace('#include <color_fragment>', `#include <color_fragment>
      float e = dot(vF, vF);
      float rib = smoothstep(.0, .3, abs(fract(vO.y * ${N(ribs)}) - .5)), wr = sin(vF.x * 23. + sin(vO.y * 31.) * 1.3) * sin(vF.x * 9. + vO.y * 17.);
      diffuseColor.rgb *= (1.1 - .62 * e * e) * (.74 + .26 * rib) * (1. + .07 * wr);
      diffuseColor.rgb += vec3(.4, .27, .08) * diffuseColor.r * diffuseColor.r * max(0., 1. - e * 2.4);`);
  };
  mat.customProgramCacheKey = () => `lamp${ribs}`;
  return mat;
}
