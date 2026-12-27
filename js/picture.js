import { flight } from './physics.js';

// 火の跡だけを重ねた1枚の絵。長時間露光の写真のように、光の線を足していく。
export const PW = 1080, PH = 1180;

// 通りの奥ほど小さく、中央へ寄せる。進んできた道のりが、光のトンネルになる
const VX = 0, VY = 7.2;
const depth = (d) => 1 / (1 + Math.max(0, d) * .022);

function strokes(blasts, end) {
  const out = [], a = {};
  const per = Math.max(8, Math.min(30, Math.round(620 / Math.max(1, blasts.length))));
  for (const b of blasts) {
    if (!b.samples.length) continue;
    const f = depth(end - b.scroll);
    for (let i = 0; i < per; i++) {
      const [x, y, vx, vy, , F] = b.samples[Math.min(b.samples.length - 1, Math.floor(i / per * b.samples.length))];
      const r = (Math.random() + Math.random() - 1) * b.spread * 1.7, g = .78 + Math.random() * .3;
      const c = Math.cos(r) * g, s = Math.sin(r) * g, v = { x: vx * c - vy * s, y: vx * s + vy * c, z: 0 };
      const life = 2.3 * (.6 + Math.min(.4, Math.hypot(vx, vy) / 45)) * (.85 + Math.random() * .3);
      const pts = [];
      for (let k = 0; k <= 30; k++) { flight({ x, y, z: 0 }, v, life * k / 30, a, F); pts.push([VX + (a.x - VX) * f, VY + (a.y - VY) * f]); }
      pts.f = f; pts.who = b.who; out.push(pts);
    }
  }
  return out;
}

export function makePicture(canvas, blasts, lamps, end, caption, instant, onDone) {
  canvas.width = PW; canvas.height = PH;
  const g = canvas.getContext('2d'), S = strokes(blasts, end);
  const sky = g.createLinearGradient(0, 0, 0, PH);
  sky.addColorStop(0, '#04050d'); sky.addColorStop(.7, '#0a0a1c'); sky.addColorStop(1, '#1a0d12');
  g.fillStyle = sky; g.fillRect(0, 0, PW, PH);
  for (let i = 0; i < 170; i++) { g.fillStyle = `rgba(230,225,255,${.08 + Math.random() ** 3 * .5})`; const r = .8 + Math.random() * 1.2; g.fillRect(Math.random() * PW, Math.random() * PH * .9, r, r); }

  // 描いた範囲がきれいに収まるように合わせる
  let x0 = -2.4, x1 = 2.4, y0 = 6.5, y1 = 11;
  for (const s of S) for (const [x, y] of s.slice(0, 23)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = Math.min((PW - 110) / (x1 - x0), (PH - 300) / (y1 - y0));
  const ox = PW / 2 - (x0 + x1) / 2 * k, oy = 80 + (PH - 300) / 2 + (y0 + y1) / 2 * k;

  const drawCaption = () => {
    g.globalCompositeOperation = 'source-over';
    g.textAlign = 'center'; g.direction = caption.rtl ? 'rtl' : 'ltr';
    let size = 46; const font = () => `${size}px ${caption.font}`;
    g.font = font(); while (g.measureText(caption.title).width > PW - 140 && size > 20) { size -= 2; g.font = font(); }
    g.fillStyle = '#f6e3b8'; g.fillText(caption.title, PW / 2, PH - 78);
    g.direction = 'ltr'; g.font = '26px system-ui, sans-serif'; g.fillStyle = 'rgba(246,227,184,.6)'; g.fillText('#techgym', PW / 2, PH - 34);
  };
  const one = (p) => {
    g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
    const X = (q) => ox + q[0] * k, Y = (q) => oy - q[1] * k;
    // 弧の途中で色が変わるよう、3つに分けて塗る
    const N = p.length - 1, tint = Math.random() * .12;
    const path = new Path2D(); p.forEach((q, i) => i ? path.lineTo(X(q), Y(q)) : path.moveTo(X(q), Y(q)));
    const gr = g.createRadialGradient(X(p[0]), Y(p[0]), 0, X(p[0]), Y(p[0]), Math.max(40, Math.max(...p.map((q) => Math.hypot(q[0] - p[0][0], q[1] - p[0][1]))) * k));
    if (p.who) { gr.addColorStop(0, 'rgba(150,225,255,0)'); gr.addColorStop(.12, 'rgba(170,232,255,.55)'); gr.addColorStop(.45, 'rgba(60,165,255,.6)'); gr.addColorStop(.78 - tint, 'rgba(30,86,235,.6)'); gr.addColorStop(1, 'rgba(30,20,130,0)'); }
    else { gr.addColorStop(0, 'rgba(255,205,120,0)'); gr.addColorStop(.12, 'rgba(255,214,140,.55)'); gr.addColorStop(.45, 'rgba(255,150,50,.6)');
    gr.addColorStop(.78 - tint, 'rgba(226,60,24,.55)'); gr.addColorStop(1, 'rgba(120,16,30,0)'); }
    g.strokeStyle = gr;
    g.globalAlpha = .07 * soft; g.lineWidth = 16 * p.f; g.stroke(path);
    g.globalAlpha = .2 * soft; g.lineWidth = 5 * p.f; g.stroke(path);
    g.globalAlpha = .95 * soft; g.lineWidth = 1.7; g.stroke(path);
    // 先端にこぼれる火の粉
    for (let i = 0; i < 5; i++) {
      const q = p[Math.min(N, Math.floor(N * (.55 + Math.random() * .4)))], d = Math.random() * 16;
      g.globalAlpha = .25 + Math.random() * .5; g.fillStyle = p.who ? '#7cc8ff' : '#ffb347';
      g.beginPath(); g.arc(X(q) + (Math.random() - .5) * 18, Y(q) + d, .8 + Math.random() * 1.3, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  };
  // ともした提灯の灯り
  const glow = (l) => {
    const f = depth(end - l.z), x = ox + (VX + (l.x - VX) * f) * k, y = oy - (VY + (l.y - VY) * f) * k, r = 1.5 * f * k;
    g.globalCompositeOperation = 'lighter';
    const h = g.createRadialGradient(x, y, 0, x, y, r);
    h.addColorStop(0, 'rgba(255,120,50,.6)'); h.addColorStop(.3, 'rgba(230,60,20,.28)'); h.addColorStop(1, 'rgba(120,10,0,0)');
    g.fillStyle = h; g.fillRect(x - r, y - r, r * 2, r * 2);
    const c = g.createRadialGradient(x, y, 0, x, y, r * .34);
    c.addColorStop(0, '#ffe2a0'); c.addColorStop(.45, '#ff8a3a'); c.addColorStop(1, '#d8341c');
    g.globalCompositeOperation = 'source-over'; g.fillStyle = c;
    g.beginPath(); g.ellipse(x, y, r * .2, r * .26, 0, 0, 7); g.fill();
  };
  const soft = Math.min(1, 7.5 / Math.sqrt(Math.max(1, S.length)));   // 重なりすぎて白く飛ぶのを防ぐ
  let i = 0, dead = false;
  const total = instant ? 1 : 110;
  const step = () => {
    if (dead) return;
    const n = Math.ceil(S.length / total);
    for (let j = 0; j < n && i < S.length; j++) one(S[i++]);
    if (i < S.length) requestAnimationFrame(step); else { lamps.filter((l) => l.lit).forEach(glow); drawCaption(); onDone(); }
  };
  step();
  return () => { dead = true; };
}
