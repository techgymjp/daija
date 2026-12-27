import { HEAT as H, RUN } from './config.js';

// 沿道の盛り上がり。首の勢いが乗ったところで離すと1つ増え、5つごとに大きな火になる
export class Heat {
  constructor() { this.n = 0; this.best = 0; }
  // 離した瞬間の勢いから決める。返す値: up=増えた、big=大きな火、down=途切れた
  release(lunge) {
    const need = H.good[RUN.kind], had = this.n;
    if (lunge >= need) { this.n++; this.best = Math.max(this.best, this.n); return { up: true, big: this.n % H.every === 0 }; }
    if (lunge < need * H.weak) { this.n = 0; return { down: had > 0 }; }
    return {};                      // 惜しいときは、増えも減りもしない
  }
  get boost() { return 1 + H.boost * Math.min(this.n, 10); }
  get level() { return Math.min(1, this.n / 10); }
}
