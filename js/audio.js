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
// 笛・三味線風の弦・鐘の曲。このゲームのために作った旋律で、太鼓32打でひと回りする。
// [始まり, 長さ]は半拍単位、音は五音（レミソラシ）の番号
const TUNE_FUE = [
  [0, 3, 3], [3, 1, 4], [4, 2, 3], [6, 2, 2], [8, 3, 1], [11, 1, 2], [12, 3, 3],
  [16, 3, 5], [19, 1, 4], [20, 1, 3], [21, 1, 4], [22, 2, 3], [24, 3, 2], [27, 1, 1], [28, 3, 0],
  [32, 2, 3], [34, 2, 5], [36, 3, 6], [39, 1, 5], [40, 1, 4], [41, 1, 5], [42, 2, 4], [44, 3, 3],
  [48, 1, 5], [49, 1, 4], [50, 1, 3], [51, 1, 2], [52, 2, 3], [54, 2, 1], [56, 1, 2], [57, 1, 1], [58, 1, 0], [59, 1, 1], [60, 3, 0],
];
const PENTA = [0, 2, 5, 7, 9];
const pitch = (n, base) => base * 2 ** ((PENTA[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
function music() {
  const half = beatSeconds() / 2, N = Math.round(64 * half * SR), o = new Float32Array(N);
  const add = (i, v) => { o[i % N] += v; };            // 余韻は先頭へ回し、つなぎ目をなくす
  for (const [at, len, n] of TUNE_FUE) {
    const s = Math.round(at * half * SR), d = len * half * .94, f = pitch(n, 587.33); let p = 0, br = 0;
    for (let i = 0; i < (d + .12) * SR; i++) {
      const t = i / SR, env = Math.min(1, t / .035) * (t > d ? Math.max(0, 1 - (t - d) / .12) : 1) * (.82 + .18 * Math.exp(-t * 3));
      // 出だしの指打ちと、長い音のゆれ
      const bend = 1 + .1 * Math.exp(-t * 55) + .009 * Math.min(1, Math.max(0, t - .3) * 3) * Math.sin(TAU * 5.4 * t);
      p += TAU * f * bend / SR; br += (noise() - br) * .4;
      add(s + i, (Math.sin(p) + .26 * Math.sin(2 * p) + .09 * Math.sin(3 * p) + br * (.1 + .35 * Math.exp(-t * 40))) * env * .3);
    }
  }
  const low = [0, 3, 5, 3, 1, 3, 5, 3], end = [2, 4, 5, 4, 0, 3, 5, 3];
  for (let k = 0; k < 64; k++) {
    if (k % 8 === 7) continue;
    const f = pitch((k >> 3) % 2 ? end[k % 8] : low[k % 8], 146.83), L = Math.round(SR / f), r = new Float32Array(L);
    for (let i = 0; i < L; i++) r[i] = noise();
    const s = Math.round(k * half * SR), v = k % 2 ? .2 : .32; let q = 0;
    for (let i = 0; i < SR * .7; i++) { const x = r[q], y = r[(q + 1) % L]; r[q] = (x + y) * .4975; q = (q + 1) % L; add(s + i, x * v * (1 - i / (SR * .7))); }
  }
  for (let k = 0; k < 64; k++) {
    const v = [.09, 0, .045, .045][k % 4]; if (!v) continue;
    const s = Math.round(k * half * SR);
    for (let i = 0; i < SR * .3; i++) { const t = i / SR; add(s + i, v * (Math.sin(TAU * 2250 * t) + .6 * Math.sin(TAU * 3410 * t)) * Math.exp(-t * 17)); }
  }
  // 夜の通りの響き
  const e1 = Math.round(.19 * SR), e2 = Math.round(.31 * SR), w = o.slice();
  for (let i = 0; i < N; i++) o[i] = w[i] + .2 * w[(i - e1 + N) % N] + .13 * w[(i - e2 + N) % N];
  let m = 0; for (const v of o) m = Math.max(m, Math.abs(v)); for (let i = 0; i < N; i++) o[i] *= .8 / m;
  return o;
}

const SOUNDS = {
  music,
  don: () => drum(1.0, 150, 72, .9),
  big: () => drum(1.8, 135, 56, 1.2),
  ka: () => { const o = buf(.14); for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = (Math.sin(TAU * 980 * t) + .7 * Math.sin(TAU * 1530 * t) + noise() * .5) * Math.exp(-t * 60); } return norm(o, .7); },
  // 提灯がともる音
  lit: () => { const o = buf(1.3); for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = (Math.sin(TAU * 660 * t) + .45 * Math.sin(TAU * 1322 * t) * Math.exp(-t * 4) + .25 * Math.sin(TAU * 2660 * t) * Math.exp(-t * 11)) * Math.exp(-t * 3.6) * Math.min(1, t * 300); } return norm(o, .6); },
  // 赤ちゃんの泣き声
  cry: () => {
    const o = buf(2.6), src = new Float32Array(o.length); let p = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / SR, n = Math.floor(t / .82), u = (t - n * .82) / .82; if (n > 2) break;
      const env = Math.min(1, u / .09) * Math.max(0, Math.min(1, (.86 - u) / .22));
      const f = (400 + n * 25) * (1 + .34 * Math.sin(Math.min(1, u * 1.5) * Math.PI)) * (1 + .025 * Math.sin(t * 46));
      p += f / SR; p -= Math.floor(p);
      src[i] = ((p < .3 ? 1 - p * 5 : -.21) + noise() * .16) * env;
    }
    const a = band(src, 1050, 3), b = band(src, 1700, 4), c = band(src, 3300, 4);
    for (let i = 0; i < o.length; i++) o[i] = Math.tanh((a[i] + b[i] * .8 + c[i] * .55) * 1.6);
    return norm(o, .7);
  },
  // 赤ちゃんの短い声
  coo: () => { const o = buf(.75); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, n = t < .32 ? 0 : 1, u = n ? (t - .32) / .4 : t / .28, e = u < 1 ? Math.sin(Math.PI * u) : 0; p += TAU * (n ? 620 : 520) * (1 + .22 * u) / SR; o[i] = (Math.sin(p) + .4 * Math.sin(2 * p) + .12 * Math.sin(3 * p)) * e; } return norm(o, .5); },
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
  // 太鼓と同じ時刻から始め、拍をそろえる
  startMusic(vol, delay = 0) {
    if (!this.b.music) return;
    const c = this.ctx, t = c.currentTime + delay;
    if (this.song) { this.song.g.gain.setTargetAtTime(0, c.currentTime, .1); this.song.s.stop(c.currentTime + .5); }
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = this.b.music; s.loop = true; g.gain.value = vol; s.connect(g).connect(this.out); s.start(t);
    this.song = { s, g };
  }
  musicVolume(v) { this.song?.g.gain.setTargetAtTime(v, this.ctx.currentTime, .5); }
  startDrum(delay = 0) { this.beat = 0; this.part = 0; if (this.ctx) { this.t0 = this.ctx.currentTime + delay; this.playing = true; } }
  time(after) { return this.ctx ? this.ctx.currentTime + after : 0; }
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
      // 通りを進むほど、囃子がにぎやかになる。首を振る拍子は変えない
      if (this.part >= 1) { this.play('bell', .1, 1.12, t + B * .5); this.play('don', .3, 1.45, t + B * .5); }
      if (this.part >= 2) { this.play('ka', .24, 1.1, t + B * .25); this.play('ka', .24, 1.1, t + B * .75); if (n % 2 === 0) this.play('big', .5, 1.1, t); }
    }
  }
  // 1回の火で続けてともすほど、音が上がっていく
  lamp(n, pan) {
    const scale = [1, 1.122, 1.335, 1.498, 1.782, 2, 2.245, 2.67];
    this.play('lit', .55, scale[Math.min(n, 8) - 1], 0, pan);
    if (n === 3) this.play('cheer', .5, 1.08);
  }
  blast(power, pan) {
    const k = Math.min(1, Math.max(0, (power - 5) / 12));
    this.play('fire', .45 + .5 * k, 1.15 - .3 * k, 0, pan);
    // 半拍おいて歓声。大きさは火の勢いで連続して変わる
    if (this.ctx && k > .03) this.play('cheer', .6 * k * k + .06 * k, .96 + Math.random() * .1, this.ctx.currentTime + beatSeconds() * .5);
  }
}
