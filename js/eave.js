// 軒先。もらった大蛇の部位を、わが家の軒に吊るす。3Dは使わず、軽い2枚目の画面で描く。
export const PARTS = 5, HOOKS = 10, ROW = 5;          // 部位：うろこ、牙、ひげ、角、目玉
export const TOTAL = 4 * PARTS;
const PAL = [
  { a: '#16356f', b: '#2f69b4', c: '#8fc0e2', d: '#f4e4bd', cord: '#d8412a' },
  { a: '#6a1016', b: '#c02a20', c: '#f58a5c', d: '#ffe2ae', cord: '#2f7f92' },
  { a: '#7f8da6', b: '#d3dce8', c: '#ffffff', d: '#f6e6be', cord: '#4d8fb8' },
  { a: '#8e580c', b: '#dc9c20', c: '#ffe27c', d: '#fff6d0', cord: '#2a9a78' },
];

// ── 持ち物 ──
export class Shelf {
  constructor(store) {
    this.store = store;
    const read = (k) => { try { const v = JSON.parse(store.get(k)); return Array.isArray(v) ? v : []; } catch { return []; } };
    const ok = (i) => Number.isInteger(i) && i >= 0 && i < TOTAL;
    this.own = [...new Set(read('parts').filter(ok))];
    const s = read('eave'), seen = new Set();
    this.slots = Array.from({ length: HOOKS }, (_, i) => (this.own.includes(s[i]) && !seen.has(s[i]) ? (seen.add(s[i]), s[i]) : null));
  }
  save() { this.store.set('parts', JSON.stringify(this.own)); this.store.set('eave', JSON.stringify(this.slots)); }
  // 使った大蛇の、まだ持っていない部位を順に1つ。その大蛇がそろっていれば、ほかの大蛇から
  give(kind) {
    for (let k = 0; k < 4; k++) for (let p = 0; p < PARTS; p++) {
      const id = ((kind + k) % 4) * PARTS + p;
      if (!this.own.includes(id)) { this.own.push(id); this.hang(id); this.save(); return id; }
    }
    return null;
  }
  // 空いている所に吊るす。いっぱいなら吊るさない
  hang(id) {
    const order = [2, 1, 3, 0, 4, 7, 6, 8, 5, 9], at = order.find((i) => this.slots[i] === null);
    if (at === undefined) return -1;
    this.slots[at] = id; return at;
  }
  toggle(id) {
    if (!this.own.includes(id)) return null;
    const at = this.slots.indexOf(id); let r;
    if (at >= 0) { this.slots[at] = null; r = -1; } else r = this.hang(id);
    this.save(); return r;
  }
  move(from, to) { [this.slots[from], this.slots[to]] = [this.slots[to], this.slots[from]]; this.save(); }
}

// ── 部位の絵。吊るす紐の先を原点に、幅100・高さ約120 ──
export function drawPart(g, id, lit = 1) {
  const c = PAL[Math.floor(id / PARTS)], kind = Math.floor(id / PARTS), part = id % PARTS;
  g.save(); g.lineCap = g.lineJoin = 'round';
  // 飾り紐と結び目
  const knot = () => {
    g.strokeStyle = c.cord; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 24); g.stroke();
    g.lineWidth = 4.5; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 9, 18, 9, 5.5, s * .35, 0, 7); g.stroke(); g.beginPath(); g.moveTo(0, 20); g.lineTo(s * 9, 36); g.stroke(); }
  };
  if (part === 0) {
    const p = new Path2D('M0 22 C34 26 46 50 40 78 C35 100 16 114 0 122 C-16 114 -35 100 -40 78 C-46 50 -34 26 0 22Z');
    const r = g.createRadialGradient(0, 30, 6, 0, 40, 86); r.addColorStop(0, c.a); r.addColorStop(.55, c.b); r.addColorStop(.86, c.c); r.addColorStop(1, c.d);
    g.fillStyle = r; g.fill(p); g.save(); g.clip(p); g.strokeStyle = c.a; g.globalAlpha = .55; g.lineWidth = 2.5;
    for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 3, 24); g.quadraticCurveTo(i * 15, 66, i * 13, 124); g.stroke(); }
    g.restore(); g.strokeStyle = '#f2c14e'; g.lineWidth = 3.5; g.stroke(p); knot();
  } else if (part === 1) {
    const p = new Path2D('M-19 42 C-21 74 -12 106 13 124 C10 98 22 74 19 42Z'), r = g.createLinearGradient(-20, 0, 22, 0);
    r.addColorStop(0, '#c9b487'); r.addColorStop(.45, '#fff8e2'); r.addColorStop(1, '#d9c79c'); g.fillStyle = r; g.fill(p);
    g.strokeStyle = '#8b7448'; g.lineWidth = 2; g.stroke(p);
    g.fillStyle = c.b; g.beginPath(); g.roundRect(-25, 26, 50, 22, 8); g.fill(); g.strokeStyle = c.c; g.lineWidth = 3; g.beginPath(); g.moveTo(-20, 41); g.lineTo(20, 41); g.stroke();
    g.strokeStyle = '#f2c14e'; g.beginPath(); g.roundRect(-25, 26, 50, 22, 8); g.stroke(); knot();
  } else if (part === 2) {
    for (const [w, col] of [[9, c.a], [5.5, c.b], [2, c.c]]) {
      g.strokeStyle = col; g.lineWidth = w;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 2, 36); g.bezierCurveTo(s * 46, 48, s * 2, 82, s * 28, 98); g.bezierCurveTo(s * 48, 110, s * 40, 128, s * 26, 119); g.stroke(); }
    }
    g.strokeStyle = '#e8cf90'; g.lineWidth = 2.4; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 1.6, 40); g.quadraticCurveTo(i * 4, 70, i * 5, 98 - Math.abs(i) * 5); g.stroke(); }
    g.fillStyle = c.cord; g.beginPath(); g.roundRect(-11, 30, 22, 14, 5); g.fill(); knot();
  } else if (part === 3) {
    const base = kind === 2 ? '#f7f2e4' : '#efe2c0';
    const horn = (w, col) => {
      g.strokeStyle = col;
      for (const [q, k] of [['M0 116 C-26 92 -22 64 2 34', 1], ['M-17 86 C-36 78 -40 64 -36 48', .66], ['M-13 66 C6 62 24 58 30 42', .66]]) { g.lineWidth = w * k; g.stroke(new Path2D(q)); }
    };
    horn(21, '#7d6638'); horn(16.5, base); g.translate(-2.5, 0); horn(4, '#ffffffb0'); g.translate(2.5, 0);
    g.fillStyle = c.b; g.beginPath(); g.ellipse(0, 114, 17, 11, .5, 0, 7); g.fill(); g.strokeStyle = '#f2c14e'; g.lineWidth = 3; g.stroke(); knot();
  } else {
    const y = 74, disc = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(0, y, r, 0, 7); g.fill(); };
    g.fillStyle = c.b; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.beginPath(); g.moveTo(Math.cos(a - .2) * 38, y + Math.sin(a - .2) * 38); g.lineTo(Math.cos(a) * 50, y + Math.sin(a) * 50); g.lineTo(Math.cos(a + .2) * 38, y + Math.sin(a + .2) * 38); g.fill(); }
    disc(41, c.a); disc(37, c.cord);
    const r = g.createRadialGradient(-8, y - 9, 3, 0, y, 31); r.addColorStop(0, '#fff3b0'); r.addColorStop(.6, '#ffc23c'); r.addColorStop(1, '#d87812'); disc(30, r);
    g.fillStyle = '#160a08'; g.beginPath(); g.ellipse(0, y, 7.5, 23, 0, 0, 7); g.fill();
    g.fillStyle = '#ffffffd0'; g.beginPath(); g.ellipse(-11, y - 13, 6, 8, .5, 0, 7); g.fill(); knot();
  }
  g.restore();
}

// ── わが家の軒先 ──
export class Eave {
  constructor(shelf) { this.shelf = shelf; this.push = new Float32Array(HOOKS); this.at = new Float32Array(HOOKS); }
  layout(X, Y, W, H) {
    const s = Math.min(W / 5.5, H * .27) / 100, y0 = Y + H * .235, y1 = Y + H * .595, w = Math.min(W * .94, s * 100 * 6.4), x = X + W / 2;
    return { s, y0, y1, hook: (i) => ({ x: x + ((i % ROW) - 2) * w / 5, y: i < ROW ? y0 : y1 }) };
  }
  hit(L, px, py) {
    for (let i = 0; i < HOOKS; i++) { const h = L.hook(i); if (Math.abs(px - h.x) < 52 * L.s && py > h.y - 8 && py < h.y + 132 * L.s) return i; }
    return -1;
  }
  // full: 塗る全体 [幅, 高さ]。X,Y,W,H: 軒先を収める範囲
  draw(g, full, [X, Y, W, H], t, gentle, drag = null) {
    const [fw, fh] = full, L = this.layout(X, Y, W, H), u = L.s;
    // 板壁
    const wall = g.createLinearGradient(0, Y, 0, Y + H); wall.addColorStop(0, '#120c12'); wall.addColorStop(.3, '#33201a'); wall.addColorStop(1, '#241612');
    g.fillStyle = wall; g.fillRect(0, 0, fw, fh);
    const pw = 58 * u; g.fillStyle = '#0000003a'; for (let x = (X + W / 2) % pw; x < fw; x += pw) g.fillRect(x, 0, Math.max(1, 2.2 * u), fh);
    // 下の障子の灯り
    const wy = Y + H * .9; g.fillStyle = '#e9a24a'; g.fillRect(0, wy, fw, fh - wy);
    g.fillStyle = '#5a3420'; g.fillRect(0, wy - 7 * u, fw, 8 * u); for (let x = (X + W / 2) % (46 * u); x < fw; x += 46 * u) g.fillRect(x - 1.5 * u, wy, 3 * u, fh - wy); for (let y = wy + 38 * u; y < fh; y += 40 * u) g.fillRect(0, y, fw, 3 * u);
    // 屋根瓦
    const ry = Y + H * .15, tw = 40 * u; g.fillStyle = '#1a2038'; g.fillRect(0, 0, fw, ry);
    for (let y = ry - 22 * u, k = 0; y > -40 * u; y -= 26 * u, k++) for (let x = (X + W / 2) % tw - tw + (k % 2) * tw / 2; x < fw + tw; x += tw) { g.strokeStyle = '#38436a'; g.lineWidth = 2.4 * u; g.beginPath(); g.arc(x, y, tw * .5, .1, Math.PI - .1); g.stroke(); }
    for (let x = (X + W / 2) % tw; x < fw + tw; x += tw) { g.fillStyle = '#222a48'; g.beginPath(); g.arc(x, ry, 13 * u, 0, 7); g.fill(); g.strokeStyle = '#4a5684'; g.lineWidth = 2.5 * u; g.stroke(); }
    // 梁と釘
    for (const y of [L.y0, L.y1]) {
      g.fillStyle = '#6b4328'; g.fillRect(0, y - 17 * u, fw, 14 * u); g.fillStyle = '#8d5c38'; g.fillRect(0, y - 17 * u, fw, 3.5 * u); g.fillStyle = '#00000055'; g.fillRect(0, y - 3 * u, fw, 7 * u);
    }
    // 両端の提灯。無地
    const sway = Math.sin(t * 1.1) * (gentle ? .01 : .035);
    for (const s of [-1, 1]) {
      const x = X + W / 2 + s * Math.min(W * .5, 330 * u), y = L.y1 - 52 * u;
      const h = g.createRadialGradient(x, y, 0, x, y, 170 * u); h.addColorStop(0, '#ff8a3a66'); h.addColorStop(1, '#ff8a3a00'); g.fillStyle = h; g.fillRect(x - 170 * u, y - 170 * u, 340 * u, 340 * u);
    }
    for (let i = 0; i < HOOKS; i++) {
      const h = L.hook(i), id = this.shelf.slots[i];
      g.fillStyle = '#c9b384'; g.beginPath(); g.arc(h.x, h.y - 9 * u, 3.6 * u, 0, 7); g.fill();
      if (id === null || (drag && drag.from === i)) continue;
      this.item(g, id, h.x, h.y - 6 * u, u, sway * (1 + (i % 3) * .3) + Math.sin(t * 1.4 + i * 1.9) * (gentle ? .01 : .03) + this.push[i]);
    }
    if (drag) this.item(g, this.shelf.slots[drag.from], drag.x, drag.y - 55 * u, u * 1.12, 0);
    return L;
  }
  item(g, id, x, y, u, a) {
    g.save(); g.translate(x, y); g.rotate(a);
    const h = g.createRadialGradient(0, 72 * u, 0, 0, 72 * u, 74 * u); h.addColorStop(0, '#ffb45a3d'); h.addColorStop(1, '#ffb45a00'); g.fillStyle = h; g.fillRect(-75 * u, -4 * u, 150 * u, 152 * u);
    g.scale(u, u); drawPart(g, id); g.restore();
  }
  // 触れた飾りが揺れる
  nudge(i, v = 2.6) { this.at[i] = v; }
  step(dt) { for (let i = 0; i < HOOKS; i++) { this.at[i] += (-38 * this.push[i] - 1.6 * this.at[i]) * dt; this.push[i] += this.at[i] * dt; } }

  picture(title, font, rtl) {
    const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1180; const g = cv.getContext('2d');
    this.draw(g, [1080, 1180], [30, 0, 1020, 1060], 0, true);
    g.fillStyle = '#0a0a18e6'; g.fillRect(0, 1040, 1080, 140); g.textAlign = 'center'; g.direction = rtl ? 'rtl' : 'ltr';
    let s = 46; do g.font = `${s}px ${font}`; while (g.measureText(title).width > 940 && --s > 20);
    g.fillStyle = '#f6e3b8'; g.fillText(title, 540, 1102); g.direction = 'ltr'; g.font = '26px system-ui, sans-serif'; g.fillStyle = '#f6e3b899'; g.fillText('#techgym', 540, 1146);
    return cv;
  }
}
export function icon(id, size) {
  const c = document.createElement('canvas'), r = Math.min(3, devicePixelRatio || 1); c.width = c.height = size * r; const g = c.getContext('2d');
  g.translate(size * r / 2, size * r * .04); g.scale(size * r / 132, size * r / 132); drawPart(g, id); return c;
}
