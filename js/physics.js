import { TUNE as T, KAMASE as K } from './config.js';

export const beatSeconds = () => 60 / T.drumBpm;

// 首：太鼓2打で1往復する重い振り子。指は「位置」ではなく「引っぱる先」を動かすだけ。
// 頭：首の先にばねでつながり、さらに遅れてしなる。
export class Neck {
  // tune: この大蛇の値。相手の大蛇には別の値を渡す
  constructor(tune = T) { this.tune = tune; this.reset(); }

  reset() {
    this.angle = 0; this.vel = 0;
    this.head = 0; this.headVel = 0;
    this.pull = 0; this.accel = 0; this.lunge = 0;
  }

  // target: 指の位置 -1..1。触れていなければ null
  step(dt, target) {
    const w = Math.PI / beatSeconds() * this.tune.neckTempo;
    const held = target !== null;
    this.pull += ((held ? target : 0) - this.pull) * Math.min(1, dt / this.tune.fingerSmooth);

    let a = w * w * (this.pull * this.tune.reach - this.angle);
    a -= 2 * (held ? this.tune.damping : this.tune.restDamping) * w * this.vel;
    a -= this.tune.airDrag * Math.abs(this.vel) * this.vel;
    const over = Math.abs(this.angle) - this.tune.maxAngle;
    if (over > 0) a -= Math.sign(this.angle) * over * this.tune.stopStiffness + this.vel * 4;
    this.accel = a;
    this.vel += a * dt;
    this.angle += this.vel * dt;

    const k = this.tune.headLag;
    this.headVel += (k * k * (this.angle - this.head) + 2 * this.tune.headDamping * k * (this.vel - this.headVel)) * dt;
    this.head += this.headVel * dt;

    // 頭が、口の向いている方へ突き出している速さ。真ん中を過ぎ、振り切れる手前で最大になる
    const forward = Math.max(0, this.headVel * Math.sin(this.head));
    this.lunge = Math.max(forward, this.lunge * Math.exp(-dt / this.tune.lungeMemory));
  }

  // 火の勢い。判定はせず、首の動きだけから決まる
  firePower() {
    return this.tune.fireBase + this.tune.fireSwing * Math.abs(this.headVel) + this.tune.fireLunge * this.lunge;
  }

  // 火の向き（単位ベクトル）
  fireDir(out) {
    const s = Math.sin(this.head), side = Math.min(1, Math.abs(s));
    const up = this.tune.upCenter + (this.tune.upSide - this.tune.upCenter) * side;
    out.x = s * Math.cos(up);
    out.y = Math.sin(up);
    out.z = Math.max(0, Math.cos(this.head)) * Math.cos(up) * 0.4;
    const n = Math.hypot(out.x, out.y, out.z);
    out.x /= n; out.y /= n; out.z /= n;
    return out;
  }
}

// 火花の位置。GPU 側（fire.js）と同じ式
// f: 横向きの力（風と、火の巻き）
export function flight(p, v, t, out, f = 0) {
  const k = T.fireDrag, e = (1 - Math.exp(-k * t)) / k;
  out.x = p.x + v.x * e + f / k * (t - e);
  out.y = p.y + v.y * e - T.fireGravity / k * (t - e);
  out.z = p.z + v.z * e;
  return out;
}

// かませの口。0=開いている、1=赤ちゃんにそっと触れた所。押さえると重い口が動き出し、離しても少し進む
export class Jaw {
  constructor() { this.close = 0; this.vel = 0; this.touched = null; }
  step(dt, held) {
    if (this.touched) return;
    this.vel += (held ? K.push : -K.brake * this.vel - K.reopen) * dt;
    this.close += this.vel * dt;
    if (this.close < 0) { this.close = 0; this.vel = Math.max(0, this.vel); }
    if (this.vel > K.tooFast && this.close > .88) this.touched = { fast: true, luck: 1 };
    else if (this.close >= 1) {
      const l = Math.max(0, 1 - Math.abs(this.vel - K.best) / .6);
      this.close = 1; this.touched = { fast: false, luck: 1 + Math.round(4 * l) };
    }
  }
}
