// 手触りの調整はすべてこのファイルで行う。
// URL に ?headLag=5&damping=0.08 のように付けると、一時的に上書きして試せる。

export const GAME_URL = 'https://techgymjp.github.io/daija/';

export const TUNE = {
  // ── 時間と太鼓 ──
  playSeconds: 75,      // 1回の長さ（秒）
  partLow: 0.4,         // そのうち、低く近い提灯の割合
  partHigh: 0.4,        // 高い提灯、遠い提灯の割合。残りは広場
  drumBpm: 76,          // 太鼓の速さ。1打ごとに左右の折り返しが来る

  // ── 通りと提灯 ──
  cartSpeed: 1.6,       // 山車の進む速さ
  lampReach: 0.42,      // 提灯に火が届いたとみなす広さ
  lampAhead: 3.6,       // 山車のどれだけ手前から、火が届くか
  lampBehind: 2.6,      // 通り過ぎたあと、どこまで届くか

  // ── 首の重さと遅れ ──
  neckTempo: 1.0,       // 首が自然に揺れる速さ。1で太鼓とぴったり。小さいほど重く、ゆっくり
  reach: 0.42,          // 指を端まで動かしたときに引っぱる角度（ラジアン）
  fingerSmooth: 0.05,   // 指の動きをならす時間（秒）
  damping: 0.1,         // 揺れの収まりやすさ。小さいほど、拍子に合わせたとき大きく育つ
  restDamping: 0.2,     // 触れていないときの収まりやすさ
  airDrag: 0.13,        // 速く振るほど増える抵抗。揺れの上限を決める
  maxAngle: 1.35,       // 曳き手が綱で止める角度（ラジアン）
  stopStiffness: 90,    // 綱で止める強さ
  headLag: 9,           // 頭が首に追いつく速さ。小さいほど、頭がしなって遅れる
  headDamping: 0.55,    // 頭のしなりの収まりやすさ

  // ── 火 ──
  fireBase: 6.5,        // 首が止まっているときの火の勢い
  fireSwing: 0.45,      // 首の速さが勢いに足す量
  fireLunge: 4.2,       // 口の向きへ首が突き出す勢いが足す量（遠くへ飛ぶ主な理由）
  lungeMemory: 0.22,    // 突き出した勢いが残る時間（秒）
  fireInherit: 0.5,     // 首の横の動きが、火にうつる割合
  fireSeconds: 0.6,     // 火を吹く長さ（秒）
  fireSpread: 0.1,      // 火の幅（ラジアン）
  fireDrag: 1.05,       // 火の減速
  fireGravity: 3.2,     // 火が垂れる強さ
  upCenter: 1.32,       // 正面を向いたときの火の仰角（ラジアン）
  upSide: 1.08,         // 横を向いたときの火の仰角。人のいる高さへは決して向けない
  curl: 0,              // 火が内側へ巻く強さ
  twin: 0,              // 続けて出る2つめの火までの時間（秒）。0なら1つだけ
  neckLength: 4.5,      // 首の長さ
  breathSeconds: 1.5,   // 続けて吹いたとき、息が戻るまでの時間（秒）
};

// ── 大蛇の種類。上の値から変える所だけを書く ──
export const KINDS = [
  { id: 'blue', tune: { headLag: 11, fireSpread: 0.09, lampReach: 0.46 } },
  { id: 'red', tune: { reach: 0.24, damping: 0.055, airDrag: 0.1, headLag: 7.5, fireBase: 6, fireLunge: 4.7, fireSeconds: 0.72, fireSpread: 0.13, lampReach: 0.4 } },
  { id: 'white', tune: { headLag: 6.2, headDamping: 0.4, neckLength: 5.3, fireSpread: 0.055, fireLunge: 4.6, curl: 6, lampReach: 0.34 } },
  { id: 'gold', tune: { fireSeconds: 0.42, twin: 0.32, fireLunge: 4.4, headLag: 10, fireSpread: 0.12, lampReach: 0.6 } },
];
// ── 通りの種類。slope: 坂の傾き、wind: 横風の強さ ──
export const STREETS = [
  { id: 'shop' },
  { id: 'river' },
  { id: 'hill', slope: 0.07 },
  { id: 'wind', wind: 3 },
  { id: 'mine' },
];
// ── かませ ──
export const KAMASE = {
  seconds: 11,          // 触れないまま待つ長さ
  push: 0.95,           // 押さえている間、口が閉じる勢い
  brake: 1.15,          // 離したあとの減り方
  reopen: 0.12,         // 離したあと、少しずつ開く力
  best: 0.36,           // いちばん元気に泣く、触れる速さ
  tooFast: 0.92,        // これより速いと、曳き手が口を支えて止める
};

// ── 1回ごとの目標（ともす提灯の数）。達成すると次へ進む。全部で38個 ──
export const GOALS = [20, 25, 29, 32, 34, 36, 37, 38];

// ── かませのやり直し（アプリだけ）──
// 広告を最後まで見ると、もう一度かませられる。ご利益が under 以下のときに、1回の巡行で max 回まで出す
export const REDO = { under: 3, max: 3, seconds: 7 };

// ── 初めての人の練習 ──
// speed: 金色の間の動きの速さ、after: 練習のあと、until 回うまく離せるまでの速さ、seconds: ゆっくりにする長さの上限、wait: 練習の間、通りを止めておく時刻（秒）
export const SLOW = { speed: .22, after: .45, until: 10, seconds: 1.6, wait: 1.2 };

// ── 沿道の盛り上がり ──
export const HEAT = {
  good: [1.45, 1.5, 2.2, 1.5],   // 🔥が増える、離した瞬間の勢い [青, 赤, 白, 金]。いちばん乗ったときの約45%
  cue: 0.6,             // 輪が金色に光る割合。見てから離すまでの0.2秒ほどを見込んで、早めに光らせる
  weak: 0.55,           // これに満たない割合なら、途切れる
  every: 5,             // いくつごとに大きな火になるか
  boost: 0.012,         // 1つ続くごとに火が強まる割合（10まで）
  big: { power: 1.18, spread: 2.1, seconds: 1.45, reach: 1.7 },
};

// ── 競演 ──
export const DUEL = {
  rounds: 6,            // それぞれが火を吹く回数
  turnBeats: 4,         // 1回の番の長さ（太鼓の数）
  leadBeats: 3,         // 始まる前に首を温める長さ
  x: 3.3,               // 山車の左右の位置
  z: [1.2, -2.6],       // 山車の前後の位置 [自分, 相手]
  turn: 0.42,           // 互いの方を向く角度
  // 大蛇による有利不利をならすため、競演のときだけ変える値 [青, 赤, 白, 金]
  tune: [{ fireSpread: .1 }, { reach: .23, fireSpread: .1, fireLunge: 4.4 }, { fireSpread: .042, fireLunge: 4.1 }, { fireSpread: .1, fireSeconds: .46, twin: .4, fireLunge: 4.4 }],
  sky: { x: 9, y0: 6.5, y1: 18.5, cell: 0.75 },   // 数える夜空の範囲と、ます目の大きさ
};

const fixed = {}, BASE = { ...TUNE };
if (typeof location !== 'undefined') for (const [k, v] of new URLSearchParams(location.search)) if (k in TUNE && v !== '' && Number.isFinite(+v)) TUNE[k] = fixed[k] = +v;   // @web-only

export const isTouch = typeof matchMedia !== 'undefined' &&
  !matchMedia('(hover: hover) and (pointer: fine)').matches;

// 端末ごとの重さ。スマホは描く量を減らす
// 動きが重いとき、上から順に段を下げる。dpr: 細かさ、rate: 火の粒の量、blocks: 見える町並みの長さ、near: 観客を細かく描く距離
export const LEVELS = [
  { dpr: 1, rate: 1, blocks: 9, smoke: true, near: 17 },
  { dpr: .78, rate: .8, blocks: 9, smoke: true, near: 14 },
  { dpr: .62, rate: .55, blocks: 4, smoke: false, near: 10 },
  { dpr: .5, rate: .4, blocks: 3, smoke: false, near: 7, half: true },   // half: 1秒30コマに落として、一定に保つ
];

export const QUALITY = isTouch
  ? { dpr: 1.5, minDpr: 0.9, aa: false, sparks: 460, flames: 210, smoke: 14, filaments: 560, seg: 18,
      perBlast: 15, sparkRate: 230, flameRate: 110, stars: 140 }
  : { dpr: 2, minDpr: 1, aa: true, sparks: 1600, flames: 520, smoke: 36, filaments: 1100, seg: 26,
      perBlast: 28, sparkRate: 520, flameRate: 170, stars: 420 };

// 選んだ大蛇の値に切り替える。URL で指定した値はいつも優先する

export const RUN = { kind: 0, street: 0, seed: 0, reach: TUNE.reach };
let testing = false;
if (typeof location !== 'undefined') testing = new URLSearchParams(location.search).has('debug');   // @web-only
// seed: 今夜の通りの日付。0 なら、いつもの並び。今夜の通りでは全員の条件をそろえるため、URL の指定は使わない
export function setDuel(kind) { setRun(kind, 0); Object.assign(TUNE, tuneOf(kind), fixed); RUN.reach = TUNE.reach; }
export function setRun(kind, street, seed = 0) {
  Object.assign(TUNE, BASE, KINDS[kind].tune, seed && !testing ? {} : fixed);
  Object.assign(RUN, { kind, street, seed, reach: TUNE.reach });
}

// ほかの大蛇の値（競演の相手用）
export const tuneOf = (kind) => ({ ...BASE, ...KINDS[kind].tune, ...DUEL.tune[kind] });
