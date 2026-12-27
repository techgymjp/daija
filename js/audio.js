import { beatSeconds } from './physics.js';

// 音はすべてここで波形から計算して作る。録音や実在の囃子の旋律は使っていない。
const SR = 22050;
const TAU = Math.PI * 2;
const buf = (s) => new Float32Array(Math.ceil(s * SR));
const noise = () => Math.random() * 2 - 1;

function norm(a, peak = 0.9) {
  let m = 0; for (const v of a) m = Math.max(m, Math.abs(v));
  if (m) for (let i = 0; i < a.length; i++) a[i] *= peak / m;
  const f = Math.min(200, a.length >> 2);
  for (let i = 0; i < f; i++) a[a.length - 1 - i] *= i / f;
  return a;
}
function band(input, f, q) {
  const w = TAU * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
  const o = new Float32Array(input.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) { const x = input[i], y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y; }
  return o;
}
function drum(len, f0, f1, hard) {
  const o = buf(len); let p = 0, p2 = 0, lp = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, f = f1 + (f0 - f1) * Math.exp(-t * 26);
    p += TAU * f / SR; p2 += TAU * f * 1.62 / SR;
    lp += (noise() - lp) * .35;
    // 小さなスピーカーでも聞こえるよう、倍音を足す
    o[i] = Math.tanh((Math.sin(p) * Math.exp(-t * 4.6) + .5 * Math.sin(p2) * Math.exp(-t * 9) + .3 * Math.sin(p * 2) * Math.exp(-t * 8)) * 1.9)
      + lp * Math.exp(-t * 70) * hard;
  }
  return norm(o);
}
const SOUNDS = {
  don: () => drum(1.0, 150, 72, .9),
  big: () => drum(1.8, 135, 56, 1.2),
  ka: () => { const o = buf(.14); for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = (Math.sin(TAU * 980 * t) + .7 * Math.sin(TAU * 1530 * t) + noise() * .5) * Math.exp(-t * 60); } return norm(o, .7); },
  bell: () => { const o = buf(.7); for (let i = 0; i < o.length; i++) { const t = i / SR; let v = 0; for (const [f, a, d] of [[1870, 1, 9], [2810, .7, 12], [4130, .5, 16], [5290, .35, 22]]) v += Math.sin(TAU * f * t) * a * Math.exp(-t * d); o[i] = v; } return norm(o, .6); },
  fire: () => {
    const o = buf(1.9); let a = 0, b = 0, c = 0, crack = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / SR, n = noise(), env = Math.min(1, t / .05) * Math.exp(-Math.max(0, t - .35) * 2.6);
      a += (n - a) * (.05 + .3 * Math.exp(-t * 3)); b += (a - b) * .25; c += (n - c) * .02;
      if (Math.random() < .004 * env) crack = 1;
      crack *= .93;
      o[i] = (b * 1.6 + c * 3.2 * (1 + .4 * Math.sin(TAU * 23 * t)) + n * crack * .5) * env;
    }
    return norm(o);
  },
  cheer: () => {
    // 大勢の「おぉー」。声の高さをばらした波を、母音の響きに通す
    const o = buf(2.1), mix = new Float32Array(o.length);
    for (let v = 0; v < 24; v++) {
      const f0 = (v % 2 ? 150 : 260) * (.8 + Math.random() * .5), at = Math.random() * .22, up = .1 + Math.random() * .25; let p = Math.random();
      for (let i = 0; i < o.length; i++) {
        const t = i / SR - at; if (t < 0) continue;
        p += f0 * (1 + up * Math.sin(Math.min(1, t / 1.3) * Math.PI)) * (1 + .012 * Math.sin(t * 34 + v)) / SR; p -= Math.floor(p);
        mix[i] += (p * 2 - 1) * Math.min(1, t / .16) * Math.exp(-Math.max(0, t - .45) * 2.4);
      }
    }
    for (let i = 0; i < mix.length; i++) mix[i] += noise() * 2.2 * Math.abs(mix[i]) * .25;
    const a = band(mix, 560, 5), b = band(mix, 940, 6), c = band(mix, 2500, 5);
    for (let i = 0; i < o.length; i++) o[i] = a[i] + b[i] * .7 + c[i] * .16;
    return norm(o, .8);
  },
  creak: () => {
    const o = buf(.8), s = buf(.8); let p = 0;
    for (let i = 0; i < s.length; i++) { const t = i / SR; p += (38 + 26 * Math.sin(t * 5)) * (1 + .1 * noise()) / SR; if (p > 1) { p -= 1; s[i] = .6 + Math.random() * .4; } }
    const a = band(s, 520, 14), b = band(s, 890, 16);
    for (let i = 0; i < o.length; i++) { const t = i / o.length; o[i] = (a[i] + b[i] * .7) * Math.sin(Math.PI * t); }
    return norm(o, .7);
  },
  wind: () => {
    const n = SR * 2, f = SR >> 2, r = new Float32Array(n + f); let a = 0, b = 0;
    for (let i = 0; i < r.length; i++) { a += (noise() - a) * .09; b += (a - b) * .09; r[i] = b; }
    const o = r.slice(0, n); for (let i = 0; i < f; i++) o[i] = r[i] * (i / f) + r[n + i] * (1 - i / f);
    let m = 0; for (const v of o) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) o[i] *= .8 / m;
    return o;
  },
};

export class Sound {
  constructor() { this.on = true; this.b = {}; this.playing = false; }

  // 遊び始める前に、すべての音を用意しておく
  async load(progress) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.out = c.createGain();
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
    this.out.connect(comp).connect(c.destination);
    this.setOn(this.on);
    const names = Object.keys(SOUNDS);
    for (let i = 0; i < names.length; i++) {
      const data = SOUNDS[names[i]](), b = c.createBuffer(1, data.length, SR);
      b.copyToChannel(data, 0); this.b[names[i]] = b;
      progress((i + 1) / names.length);
      await new Promise((r) => setTimeout(r));
    }
    this.windGain = c.createGain(); this.windGain.gain.value = 0;
    const w = c.createBufferSource(); w.buffer = this.b.wind; w.loop = true; w.connect(this.windGain).connect(this.out); w.start();
  }
  // ブラウザの決まりで、最初に触れたときに音を開く
  unlock() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }
  suspend() { this.ctx?.suspend().catch(() => {}); }
  setOn(v) { this.on = v; if (this.out) this.out.gain.value = v ? .9 : 0; }

  play(name, vol = 1, rate = 1, delay = 0, pan = 0) {
    if (!this.b[name]) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = this.b[name]; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g);
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(this.out); } else g.connect(this.out);
    s.start(Math.max(c.currentTime, delay)); return s;
  }
  startDrum(delay = 0) { this.beat = 0; if (this.ctx) { this.t0 = this.ctx.currentTime + delay; this.playing = true; } }
  stopDrum() { this.playing = false; }

  tick(headSpeed) {
    if (!this.ctx) return;
    this.windGain?.gain.setTargetAtTime(Math.min(.55, headSpeed * headSpeed * .016), this.ctx.currentTime, .05);
    if (!this.playing) return;
    const B = beatSeconds(), now = this.ctx.currentTime;
    while (this.t0 + this.beat * B < now + .15) {
      const t = this.t0 + this.beat * B, n = this.beat++;
      if (t < now - .05) continue;
      this.play('don', .85, n % 2 ? 1.06 : 1, t, n % 2 ? .25 : -.25);
      if (n % 4 === 3) { this.play('ka', .28, 1, t + B * .5); this.play('ka', .22, 1.05, t + B * .75); } else if (n % 2) this.play('ka', .2, 1, t + B * .5);
      if (n % 4 === 0) this.play('bell', .16, 1, t);
    }
  }
  blast(power, pan) {
    const k = Math.min(1, Math.max(0, (power - 5) / 12));
    this.play('fire', .45 + .5 * k, 1.15 - .3 * k, 0, pan);
    // 半拍おいて歓声。大きさは火の勢いで連続して変わる
    if (this.ctx && k > .03) this.play('cheer', .6 * k * k + .06 * k, .96 + Math.random() * .1, this.ctx.currentTime + beatSeconds() * .5);
  }
}
