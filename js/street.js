import { TUNE as T } from './config.js';
import { flight } from './physics.js';

// 通りの進み方、提灯の並び、火が届いたかの計算。画面の描画には関わらない。

// 前半・中盤・広場の区切り（秒）
export const sections = () => {
  const p = T.playSeconds;
  return { mid: p * T.partLow, plaza: p * (T.partLow + T.partHigh), end: p };
};

// 時刻から、進んだ距離。広場に入ると、ゆっくり止まる
export function travelled(t) {
  const { plaza } = sections(), stop = 2.5;
  if (t <= plaza) return Math.max(0, t) * T.cartSpeed;
  const u = Math.min(stop, t - plaza);
  return (plaza + u - u * u / (2 * stop)) * T.cartSpeed;
}

// 1列ずつの並び [横, 高さ]
const LOW = [
  [[0, 8.8]], [[-1.7, 8.7], [1.7, 8.7]], [[-3.3, 8.9]], [[3.3, 8.9], [1.5, 9.4]],
  [[-3.0, 9.6], [0, 9.0], [3.0, 9.6]], [[-4.2, 9.0], [-2.6, 10.0]], [[4.2, 9.0], [2.6, 10.0]], [[-3.4, 10.2], [-1.2, 9.6], [1.2, 9.6], [3.4, 10.2]],
];
const HIGH = [
  [[-3.4, 12.0], [3.4, 12.0]], [[-4.6, 11.2], [-4.2, 13.6]], [[4.6, 11.2], [4.2, 13.6]], [[0, 12.4], [-2, 12.8], [2, 12.8]],
  [[-4.7, 13.0], [4.7, 13.0], [0, 10.6]], [[-4.2, 12.0], [-3.2, 14.6]], [[4.2, 12.0], [3.2, 14.6]],
  [[-4.4, 14.2], [-2.3, 13.2], [0, 12.8], [2.3, 13.2], [4.4, 14.2]],
];

export function makeStreet() {
  const { mid, plaza } = sections(), rows = [], lamps = [];
  const put = (set, from, to) => set.forEach((hang, i) => {
    const z = (from + (to - from) * (i + .5) / set.length) * T.cartSpeed;
    rows.push({ z, hang });
    for (const [x, y] of hang) lamps.push({ x, y, z, row: rows.length - 1, lit: false, at: 0 });
  });
  put(LOW, 2.5, mid); put(HIGH, mid, plaza);
  return { rows, lamps };
}

const p = {};
// カメラから見えている位置で当たりを見る。見た目どおりに届けば、ともる。
// blasts: 吹いた火の記録。cam: {x,y,z}。scroll: 進んだ距離
export function litBy(lamps, blasts, now, scroll, cam, onLit) {
  for (const l of lamps) {
    if (l.lit) continue;
    const z = l.z - scroll;
    if (z > T.lampAhead || z < -T.lampBehind) continue;
    const k = cam.z / (cam.z - z), lx = cam.x + (l.x - cam.x) * k, ly = cam.y + (l.y - cam.y) * k;
    search: for (let b = blasts.length - 1; b >= 0; b--) {
      const B = blasts[b];
      if (now - B.t0 > 3.2) break;
      for (const s of B.samples) {
        const t = now - s[4];
        if (t < 0 || t > 1.9) continue;
        flight({ x: s[0], y: s[1], z: 0 }, { x: s[2] * .94, y: s[3] * .94, z: 0 }, t, p);
        const r = (T.lampReach + t * .08) * k, dx = p.x - lx, dy = p.y - ly;
        if (dx * dx + dy * dy < r * r) { l.lit = true; l.at = now; B.hits = (B.hits || 0) + 1; onLit(l, B); break search; }
      }
    }
  }
}
