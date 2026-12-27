import { DUEL as D } from './config.js';
import { flight, beatSeconds } from './physics.js';

// 競演。交互に火を吹き、夜空を広く埋めた方の勝ち。画面の描画には関わらない。
const S = D.sky;
export const NX = Math.round(2 * S.x / S.cell);
export const NY = Math.round((S.y1 - S.y0) / S.cell);
const FAN = [-1.1, -.55, 0, .55, 1.1];
const p = {}, P0 = { x: 0, y: 0, z: 0 }, V0 = { x: 0, y: 0, z: 0 };

// 夜空のます目。同じ所に重ねて吹いても増えない
export class Sky {
  constructor() { this.cells = [new Uint8Array(NX * NY), new Uint8Array(NX * NY)]; this.n = [0, 0]; }
  // 火の通り道を塗り、新しく埋まった数を返す。keep=false なら、数えるだけ
  paint(who, samples, spread, keep = true) {
    const c = this.cells[who], fresh = new Set();
    for (const s of samples) for (const f of FAN) {
      const a = f * spread, co = Math.cos(a), si = Math.sin(a);
      P0.x = s[0]; P0.y = s[1]; V0.x = (s[2] * co - s[3] * si) * .94; V0.y = (s[2] * si + s[3] * co) * .94;
      for (let t = .1; t < 1.75; t += .06) {
        flight(P0, V0, t, p, s[5]);
        const i = Math.floor((p.x + S.x) / S.cell), j = Math.floor((p.y - S.y0) / S.cell);
        if (i < 0 || j < 0 || i >= NX || j >= NY) continue;
        const k = j * NX + i; if (!c[k]) fresh.add(k);
      }
    }
    if (keep) { for (const k of fresh) c[k] = 1; this.n[who] += fresh.size; }
    return fresh.size;
  }
  percent(who) { return Math.round(100 * this.n[who] / (NX * NY)); }
}

export class Duel {
  // level: 相手の強さ 1..5
  constructor(level) {
    this.level = level; this.sky = new Sky(); this.t = 0; this.turn = -1; this.fired = true;
    this.amp = 1; this.prev = 0; this.beat = beatSeconds();
    this.lead = D.leadBeats * this.beat; this.len = D.turnBeats * this.beat;
  }
  // 先に相手、次に自分。0=自分、1=相手、-1=まだ始まっていない
  get who() { return this.turn < 0 || this.over ? -1 : 1 - this.turn % 2; }
  get over() { return this.turn >= D.rounds * 2; }
  get left() { return Math.max(0, 1 - (this.t - this.lead - this.turn * this.len) / this.len); }
  can(who) { return this.who === who && !this.fired; }

  // 番が替わったら true
  step(dt) {
    this.t += dt;
    const n = Math.floor((this.t - this.lead) / this.len);
    if (n <= this.turn) return false;
    this.turn = n; this.fired = false;
    if (this.who === 1) {
      // 相手が狙いを定めて吹くか、勢いまかせに吹くか。強いほど狙う
      this.smart = Math.random() < .25 * (this.level - 1);
      this.when = (.12 + .8 * Math.random()) * this.len;
      this.best = 0;
      this.amp = .78 + .4 * Math.random();        // 毎回、振りの大きさが違う
    }
    return true;
  }
  // 相手が首を引っぱる先。太鼓に合わせて振る
  pull() { return Math.sin(Math.PI * this.t / this.beat) * (.67 + .085 * (this.level - 1)) * this.amp; }

  // 相手は今、火を吹くか。look(): 今吹いたときに新しく埋まる広さ
  decide(neck, look) {
    if (!this.can(1)) return false;
    const e = this.t - this.lead - this.turn * this.len, push = Math.max(0, neck.headVel * Math.sin(neck.head));
    const peak = push < this.prev && this.prev > .8; this.prev = push;
    if (e < this.beat * .4) return false;
    if (!this.smart) return e > this.when;
    if (!peak) return e > this.len * .93;
    // 左右の振りを見比べ、広く埋まる方で吹く
    const g = look(); this.prev = 0;
    if (g >= this.best && this.best > 0) return true;
    this.best = Math.max(this.best, g * .92);
    return e > this.len * .68;
  }
  result() { const [a, b] = [this.sky.percent(0), this.sky.percent(1)]; return { me: a, foe: b, win: Math.sign(a - b) }; }
}
