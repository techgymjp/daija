// 手触りの調整はすべてこのファイルで行う。
// URL に ?headLag=5&damping=0.08 のように付けると、一時的に上書きして試せる。

export const GAME_URL = 'https://techgymjp.github.io/daija/';

export const TUNE = {
  // ── 時間と太鼓 ──
  playSeconds: 30,      // 1回の長さ（秒）
  drumBpm: 76,          // 太鼓の速さ。1打ごとに左右の折り返しが来る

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
  breathSeconds: 0.9,   // 続けて吹いたとき、息が戻るまでの時間（秒）
};

if (typeof location !== 'undefined') {
  for (const [k, v] of new URLSearchParams(location.search)) {
    if (k in TUNE && v !== '' && Number.isFinite(+v)) TUNE[k] = +v;
  }
}

export const isTouch = typeof matchMedia !== 'undefined' &&
  !matchMedia('(hover: hover) and (pointer: fine)').matches;

// 端末ごとの重さ。スマホは描く量を減らす
export const QUALITY = isTouch
  ? { dpr: 1.5, minDpr: 0.9, aa: false, sparks: 460, flames: 210, smoke: 14, filaments: 480,
      perBlast: 16, sparkRate: 230, flameRate: 110, stars: 140 }
  : { dpr: 2, minDpr: 1, aa: true, sparks: 1600, flames: 520, smoke: 36, filaments: 900,
      perBlast: 28, sparkRate: 520, flameRate: 170, stars: 420 };
