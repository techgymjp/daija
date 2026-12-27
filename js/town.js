import * as THREE from '../vendor/three.module.min.js';
import { canvasTexture, aged } from './build.js';

// 町家の正面と瓦屋根。1枚の絵を4つに分けて使う（店先、障子、格子と板壁、瓦）
let TEX = null;
function paint(kind) {        // kind: 0=色、1=光る所
  return canvasTexture(1024, 256, (g) => {
    let sd = 71; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const f = (c, e, x, y, w, h) => { g.fillStyle = kind ? e : c; g.fillRect(x, y, w, h); };
    const wood = (l) => `rgb(${l * 1.25 | 0},${l * .92 | 0},${l * .72 | 0})`;
    f('#000', '#000', 0, 0, 1024, 256);
    for (let k = 0; k < 3; k++) {
      const X = k * 256;
      // 板壁
      for (let i = 0; i < 16; i++) f(wood(48 + rnd() * 26), '#000', X + i * 16, 0, 15, 256);
      // 2階：細い縦格子の窓
      const lit = [.75, .35, .55][k];
      for (let q = 0; q < 2; q++) {
        const x = X + 22 + q * 112, on = rnd() < lit, G = g.createLinearGradient(0, 24, 0, 84);
        G.addColorStop(0, on ? '#c9853c' : '#1c1a22'); G.addColorStop(1, on ? '#8a4a1c' : '#121018');
        g.fillStyle = kind === 1 && !on ? '#000' : G; g.fillRect(x, 24, 100, 60);
        for (let i = 0; i < 13; i++) f(wood(40), '#000', x + i * 8, 22, 3.4, 64);
        f(wood(62), '#000', x - 5, 18, 110, 6); f(wood(62), '#000', x - 5, 84, 110, 7);
      }
      f(wood(70), '#000', X, 100, 256, 11); f(wood(30), '#000', X, 111, 256, 5);
      if (k === 0) {
        // 開いた店先。棚と品物が明かりに浮かぶ
        const G = g.createRadialGradient(X + 128, 150, 8, X + 128, 180, 130); G.addColorStop(0, '#ffd894'); G.addColorStop(.5, '#d08a40'); G.addColorStop(1, '#6a3414');
        g.fillStyle = G; g.fillRect(X + 14, 118, 228, 118);
        for (let r = 0; r < 3; r++) { for (let i = 0; i < 20; i++) { const h = 9 + rnd() * 15, w = 7 + rnd() * 4, c = ['#7a2c1c', '#d8b070', '#4a5a4a', '#b0662c', '#2c2430'][rnd() * 5 | 0]; f(c, kind === 1 ? '#3a2010' : c, X + 18 + i * 11, 160 + r * 27 - h, w, h); } f('#4a2a16', '#1c0e06', X + 14, 160 + r * 27, 228, 4); }
        for (const x of [14, 124, 236]) f(wood(54), '#000', X + x, 116, 8, 126);
      } else if (k === 1) {
        // 障子戸。桟が影になる
        for (let q = 0; q < 4; q++) {
          const x = X + 12 + q * 59, G = g.createLinearGradient(0, 120, 0, 214); G.addColorStop(0, '#e8b468'); G.addColorStop(.6, '#d9944a'); G.addColorStop(1, '#8a5226');
          g.fillStyle = G; g.fillRect(x, 120, 54, 92); f(wood(58), '#000', x, 212, 54, 28);
          for (let i = 1; i < 4; i++) f(wood(52), '#1a0c04', x + i * 13.5 - 1, 120, 2, 92); for (let i = 1; i < 6; i++) f(wood(52), '#1a0c04', x, 120 + i * 15.4, 54, 2);
          f(wood(48), '#000', x - 3, 118, 5, 124);
        }
      } else {
        const G = g.createLinearGradient(0, 122, 0, 230); G.addColorStop(0, '#a8642c'); G.addColorStop(1, '#4a2410');
        g.fillStyle = G; g.fillRect(X + 16, 122, 136, 110);
        for (let i = 0; i < 20; i++) f(wood(44), '#000', X + 16 + i * 7, 120, 3.6, 114);
        for (const y of [120, 174, 230]) f(wood(56), '#000', X + 12, y, 144, 6);
        f(wood(38), '#000', X + 172, 126, 66, 114); f(wood(58), '#000', X + 168, 122, 74, 5);
      }
      f('#2c2a30', '#000', X, 242, 256, 14);
      // 下ほど汚れている
      if (kind === 0) { const G = g.createLinearGradient(0, 0, 0, 256); G.addColorStop(0, 'rgba(0,0,0,.5)'); G.addColorStop(.2, 'rgba(0,0,0,0)'); G.addColorStop(.8, 'rgba(0,0,0,0)'); G.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = G; g.fillRect(X, 0, 256, 256); }
    }
    // 瓦
    f('#0a0b10', '#000', 768, 0, 256, 256);
    for (let r = 0; r < 12; r++) for (let i = 0; i < 16; i++) {
      const x = 768 + i * 16, y = r * 21.4, l = 44 + rnd() * 24, G = g.createLinearGradient(x, 0, x + 16, 0);
      const c = (v) => (kind === 1 ? '#000' : `rgb(${v * .92 | 0},${v * .97 | 0},${v * 1.12 | 0})`);
      G.addColorStop(0, c(l * .3)); G.addColorStop(.3, c(l * 1.4)); G.addColorStop(.55, c(l)); G.addColorStop(1, c(l * .4));
      g.fillStyle = G; g.fillRect(x, y, 15.4, 19);
    }
  });
}

export class Facades {
  constructor() { this.pos = []; this.uv = []; this.col = []; this.idx = []; }
  // 4つの角（左上、右上、左下、右下）と、絵の列
  quad(a, b, c, d, k, tint = 1, u0 = 0, u1 = 1) {
    const n = this.pos.length / 3; this.pos.push(...a, ...b, ...c, ...d); const U = (u) => (k + .004 + u * .992) / 4;
    this.uv.push(U(u0), .997, U(u1), .997, U(u0), .003, U(u1), .003); for (let i = 0; i < 4; i++) this.col.push(tint, tint, tint);
    this.idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
  }
  // s: 通りの左右、x: 正面の位置、h: 軒の高さ、w: 間口
  house(s, x, h, z, w, k, rnd) {
    const a = z - s * w / 2, b = z + s * w / 2, t = .8 + rnd() * .4;
    this.quad([x, h, a], [x, h, b], [x, 0, a], [x, 0, b], k, t);
    const e = x - s * .55, m = x + s * 1.9, z0 = z - s * (w / 2 + .3), z1 = z + s * (w / 2 + .3);
    this.quad([m, h + 1.45, z0], [m, h + 1.45, z1], [e, h + .02, z0], [e, h + .02, z1], 3, t);                    // 大屋根
    this.quad([x, h * .66, z0], [x, h * .66, z1], [x - s * .75, h * .53, z0], [x - s * .75, h * .53, z1], 3, t);     // ひさし
  }
  mesh() {
    TEX = TEX || [paint(0), paint(1)];
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.pos, 3)); g.setAttribute('uv', F(this.uv, 2)); g.setAttribute('color', F(this.col, 3)); g.setIndex(this.idx); g.computeVertexNormals();
    return new THREE.Mesh(g, aged(new THREE.MeshLambertMaterial({ map: TEX[0], emissiveMap: TEX[1], emissive: 0xffffff, emissiveIntensity: 1.35, vertexColors: true, side: THREE.DoubleSide }), { scale: .3, amt: .6, bump: 0, relief: .06 }));
  }
}
