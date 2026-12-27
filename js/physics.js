import { TUNE as T } from './config.js';

export const beatSeconds = () => 60 / T.drumBpm;

// 首：太鼓2打で1往復する重い振り子。指は「位置」ではなく「引っぱる先」を動かすだけ。
// 頭：首の先にばねでつながり、さらに遅れてしなる。
export class Neck {
  constructor() { this.reset(); }

  reset() {
    this.angle = 0; this.vel = 0;
    this.head = 0; this.headVel = 0;
    this.pull = 0; this.accel = 0; this.lunge = 0;
  }

  // target: 指の位置 -1..1。触れていなければ null
  step(dt, target) {
    const w = Math.PI / beatSeconds() * T.neckTempo;
    const held = target !== null;
    this.pull += ((held ? target : 0) - this.pull) * Math.min(1, dt / T.fingerSmooth);

    let a = w * w * (this.pull * T.reach - this.angle);
    a -= 2 * (held ? T.damping : T.restDamping) * w * this.vel;
    a -= T.airDrag * Math.abs(this.vel) * this.vel;
    const over = Math.abs(this.angle) - T.maxAngle;
    if (over > 0) a -= Math.sign(this.angle) * over * T.stopStiffness + this.vel * 4;
    this.accel = a;
    this.vel += a * dt;
    this.angle += this.vel * dt;

    const k = T.headLag;
    this.headVel += (k * k * (this.angle - this.head) + 2 * T.headDamping * k * (this.vel - this.headVel)) * dt;
    this.head += this.headVel * dt;

    // 頭が、口の向いている方へ突き出している速さ。真ん中を過ぎ、振り切れる手前で最大になる
    const forward = Math.max(0, this.headVel * Math.sin(this.head));
    this.lunge = Math.max(forward, this.lunge * Math.exp(-dt / T.lungeMemory));
  }

  // 火の勢い。判定はせず、首の動きだけから決まる
  firePower() {
    return T.fireBase + T.fireSwing * Math.abs(this.headVel) + T.fireLunge * this.lunge;
  }

  // 火の向き（単位ベクトル）
  fireDir(out) {
    const s = Math.sin(this.head), side = Math.min(1, Math.abs(s));
    const up = T.upCenter + (T.upSide - T.upCenter) * side;
    out.x = s * Math.cos(up);
    out.y = Math.sin(up);
    out.z = Math.max(0, Math.cos(this.head)) * Math.cos(up) * 0.4;
    const n = Math.hypot(out.x, out.y, out.z);
    out.x /= n; out.y /= n; out.z /= n;
    return out;
  }
}

// 火花の位置。GPU 側（fire.js）と同じ式
export function flight(p, v, t, out) {
  const k = T.fireDrag, e = (1 - Math.exp(-k * t)) / k;
  out.x = p.x + v.x * e;
  out.y = p.y + v.y * e - T.fireGravity / k * (t - e);
  out.z = p.z + v.z * e;
  return out;
}
