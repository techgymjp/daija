import { TUNE } from './config.js';
import { beatSeconds } from './physics.js';
import { SOUNDS, SR } from './synth.js';

// 音はすべてここで波形から計算して作る。録音や実在の囃子の旋律は使っていない。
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
    const names = Object.keys(SOUNDS); let done = 0;
    const take = (name, data) => {
      const b = c.createBuffer(1, data.length, SR);
      b.copyToChannel(data, 0); this.b[name] = b; progress(++done / names.length);
    };
    try {
      await new Promise((ok, ng) => {
        const w = new Worker(new URL('./synth.js', import.meta.url), { type: 'module' });
        const t = setTimeout(() => { w.terminate(); ng(); }, 15000);
        w.onmessage = (e) => { take(e.data.name, e.data.data); if (done === names.length) { clearTimeout(t); w.terminate(); ok(); } };
        w.onerror = () => { clearTimeout(t); w.terminate(); ng(); };
        w.postMessage({ bpm: TUNE.drumBpm, names });
      });
    } catch {
      // Worker が使えない古い端末では、ここで順に作る
      for (const n of names) if (!this.b[n]) { take(n, SOUNDS[n]()); await new Promise((r) => setTimeout(r)); }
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
