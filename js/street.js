import { TUNE as T, RUN, STREETS } from './config.js';
import { flight } from './physics.js';

// 通りの進み方、提灯の並び、火が届いたかの計算。画面の描画には関わらない。

// 前半・中盤・広場の区切り（秒）
export const sections = () => {
  const p = T.playSeconds;
  return { mid: p * T.partLow, plaza: p * (T.partLow + T.partHigh), end: p };
};

// 時刻から、進んだ距離。広場に入ると、ゆっくり止まる
export function travelled(t) {
  const { mid, plaza } = sections(), stop = 2.5, hill = STREETS[RUN.street].slope ? 1 : 0;
  // 坂道では、上りは遅く、下りは速い
  const up = T.cartSpeed * (1 - .14 * hill), down = T.cartSpeed * (1 + .2 * hill);
  if (t <= mid) return Math.max(0, t) * up;
  if (t <= plaza) return mid * up + (t - mid) * down;
  const u = Math.min(stop, t - plaza);
  return mid * up + (plaza - mid + u - u * u / (2 * stop)) * down;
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

const smooth = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
// 坂の傾き。正なら上り
export function slopeAt(t) {
  const s = STREETS[RUN.street].slope || 0, { mid, plaza } = sections();
  return s * (1 - 2 * smooth(mid - 1.5, mid + 1.5, t) + smooth(plaza - 1, plaza + 1.5, t));
}
// 横風。通りの途中で向きが変わる
export function windAt(t) {
  const w = STREETS[RUN.street].wind || 0, { mid } = sections();
  return (RUN.seed % 2 ? -w : w) * (1 - 2 * smooth(mid - 1, mid + 1, t)) * (.85 + .15 * Math.sin(t * .9));
}
// 通りごとの並べ方
const PLACE = {
  shop: (x, y) => [x, y],
  river: (x, y) => [x * .62 - 1.6, y],
  hill: (x, y) => [-x, y],
  wind: (x, y) => [x * .86, y],
  mine: (x, y, high) => (Math.abs(x) > 4 ? [x, y + (high ? 1.7 : 3.4)] : [x, y]),   // やぐらの高い所
};

export function makeStreet() {
  const place = PLACE[STREETS[RUN.street].id];
  // 今夜の通り：日付から、列の順番・左右・位置を少しずつ変える
  let sd = (RUN.seed * 48271 + 11) % 2147483647; for (let i = 0; i < 5; i++) sd = (sd * 16807) % 2147483647;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const mix = (set) => {
    if (!RUN.seed) return set;
    const a = set.map((r) => { const f = rnd() < .5 ? -1 : 1; return r.map(([x, y]) => [Math.max(-4.7, Math.min(4.7, x * f + (rnd() - .5) * .6)), y + (rnd() - .5) * .6]); });
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const { mid, plaza } = sections(), rows = [], lamps = [];
  const put = (set, from, to) => mix(set).forEach((raw, i) => {
    const z = travelled(from + (to - from) * (i + .5) / set.length), hang = raw.map(([x, y]) => place(x, y, set === HIGH));
    rows.push({ z, hang });
    for (const [x, y] of hang) lamps.push({ x, y, z, row: rows.length - 1, lit: false, at: 0 });
  });
  put(LOW, 2.5, mid); put(HIGH, mid, plaza);
  return { rows, lamps };
}

const p = {}, P0 = { x: 0, y: 0, z: 0 }, V0 = { x: 0, y: 0, z: 0 };
// カメラから見えている位置で当たりを見る。見た目どおりに届けば、ともる。
// blasts: 吹いた火の記録。cam: {x,y,z}。scroll: 進んだ距離
export function litBy(lamps, blasts, now, scroll, cam, onLit, slope = 0) {
  for (const l of lamps) {
    if (l.lit) continue;
    const z = l.z - scroll;
    if (z > T.lampAhead || z < -T.lampBehind) continue;
    const k = cam.z / (cam.z - z), lx = cam.x + (l.x - cam.x) * k, ly = cam.y + (l.y + slope * z - cam.y) * k;
    search: for (let b = blasts.length - 1; b >= 0; b--) {
      const B = blasts[b];
      if (now - B.t0 > 3.2) break;
      for (const s of B.samples) {
        const t = now - s[4];
        if (t < 0 || t > 1.9) continue;
        P0.x = s[0]; P0.y = s[1]; V0.x = s[2] * .94; V0.y = s[3] * .94;
        flight(P0, V0, t, p, s[5]);
        const r = (T.lampReach + t * .08) * k * (B.reach || 1), dx = p.x - lx, dy = p.y - ly;
        if (dx * dx + dy * dy < r * r) { l.lit = true; l.at = now; B.hits = (B.hits || 0) + 1; onLit(l, B); break search; }
      }
    }
  }
}
