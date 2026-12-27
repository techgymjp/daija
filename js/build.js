import * as THREE from '../vendor/three.module.min.js';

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
  const g = new THREE.ShapeGeometry(s, 5), back = g.clone();
  const I = back.index.array; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]];
  const N = back.attributes.normal; for (let i = 0; i < N.count; i++) N.setZ(i, -1);
  back.translate(0, 0, -0.012);
  const p = new Paint().add(g, 0xffffff).add(back, 0xffffff), out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3));
  return out;
}

export function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 2;
  return t;
}
