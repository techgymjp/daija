import * as THREE from '../vendor/three.module.min.js';
import { TUNE as T, QUALITY as Q } from './config.js';
import { flight } from './physics.js';

// 火花・炎・煙・光の跡。どれも「生まれた瞬間の値」だけを書き込み、動きは GPU で計算する。
// 毎フレーム CPU で粒を動かさないので、スマホでも軽い。

const FLIGHT = /* glsl */`
  vec3 flight(vec3 p, vec3 v, float t){
    float e = (1.0 - exp(-DRAG * t)) / DRAG;
    return p + v * e - vec3(0.0, GRAV / DRAG * (t - e), 0.0);
  }
  // aTime.z は「横向きの力」と乱数をまとめて入れてある
  float side(float z, float t){ return (floor(mod(z, 1000.0)) - 80.0) / 4.0 / DRAG * (t - (1.0 - exp(-DRAG * t)) / DRAG); }`;

class Ring {
  constructor(count, stride, vertsPer, layout) {
    this.count = count; this.stride = stride; this.vertsPer = vertsPer;
    this.data = new Float32Array(count * vertsPer * stride);
    this.buffer = new THREE.InterleavedBuffer(this.data, stride).setUsage(THREE.DynamicDrawUsage);
    this.geo = new THREE.BufferGeometry();
    for (const [name, size, off] of layout) {
      this.geo.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buffer, size, off));
    }
    this.next = 0;
    this.clear();
  }
  clear() {
    this.data.fill(1e6);
    this.next = 0;
    this.buffer.clearUpdateRanges();
    this.buffer.needsUpdate = true;
  }
  // 1個ぶんの書き込み先の先頭を返す
  alloc() {
    const n = this.vertsPer * this.stride, at = this.next * n;
    this.next = (this.next + 1) % this.count;
    this.buffer.addUpdateRange(at, n);
    this.buffer.needsUpdate = true;
    return at;
  }
}

// 競演の相手の火は青い
const TINT = /* glsl */`vec3 tint(vec3 c, float w){ return mix(c, vec3(c.b, mix(c.g, c.r, .4), max(c.r, c.b)), w); }`;

const SEG = Q.seg;           // 光の跡1本の分割数
export const TRAIL_LIFE = 2.3;
const P_LAYOUT = [['position', 3, 0], ['aVel', 3, 3], ['aTime', 3, 6]]; // aTime: 生まれた時刻, 寿命, 乱数

export class Fire {
  constructor(scene) {
    const defines = { DRAG: T.fireDrag.toFixed(4), GRAV: T.fireGravity.toFixed(4) };
    this.u = { uTime: { value: 0 }, uScale: { value: 500 }, uGain: { value: 1 }, uLit: { value: 0 }, uScroll: { value: 0 }, uSlope: { value: 0 } };
    this.force = 0; this.rate = 1; this.trailMin = 0; this.smokeOn = true;
    const add = (o, order) => { o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };
    const mat = (vertexShader, fragmentShader, blending = THREE.AdditiveBlending) => new THREE.ShaderMaterial({
      defines, uniforms: this.u, vertexShader, fragmentShader, blending,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });

    // 炎のかたまり
    this.flames = new Ring(Q.flames, 9, 1, P_LAYOUT);
    add(new THREE.Points(this.flames.geo, mat(FLIGHT + /* glsl */`
      attribute vec3 aVel, aTime; uniform float uTime, uScale; varying float vA, vS, vW;
      void main(){
        float t = uTime - aTime.x; vA = t / aTime.y; vS = fract(aTime.z); vW = step(500.0, aTime.z);
        if (t < 0.0 || vA > 1.0) { gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 0.; return; }
        vec3 p = flight(position, aVel, t); p.x += side(aTime.z, t);
        p.x += sin(t * 9.0 + vS * 40.0) * 0.12 * t; p.y += t * t * 0.7;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float s = mix(0.7, 2.1, sqrt(vA)) * (0.7 + 0.6 * vS);
        gl_PointSize = min(s * uScale / -mv.z, 180.0);
      }`, /* glsl */`
      ${TINT}
      uniform float uGain; varying float vA, vS, vW;
      void main(){
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d); a *= a;
        vec3 c = mix(vec3(1.0,.86,.55), vec3(1.0,.42,.08), smoothstep(0.0,.4,vA));
        c = mix(c, vec3(.5,.05,.02), smoothstep(.4,1.0,vA));
        gl_FragColor = vec4(tint(c, vW) * a * (1.0 - vA) * 0.5 * uGain, 1.0);
      }`)), 6);

    // 花火の火花（短い線）
    this.sparks = new Ring(Q.sparks, 10, 2, [...P_LAYOUT, ['aEnd', 1, 9]]);
    add(new THREE.LineSegments(this.sparks.geo, mat(FLIGHT + /* glsl */`
      attribute vec3 aVel, aTime; attribute float aEnd; uniform float uTime; varying float vA, vE, vW;
      void main(){
        float t = uTime - aTime.x; vA = t / aTime.y; vE = aEnd; vW = step(500.0, aTime.z);
        if (t < 0.0 || vA > 1.0) { gl_Position = vec4(2.,2.,2.,1.); return; }
        t = max(0.0, t - aEnd * 0.055);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(flight(position, aVel, t) + vec3(side(aTime.z, t), 0., 0.), 1.0);
      }`, /* glsl */`
      ${TINT}
      uniform float uGain; varying float vA, vE, vW;
      void main(){
        vec3 c = mix(vec3(1.0,.93,.7), vec3(1.0,.5,.12), smoothstep(.1,.8,vA));
        gl_FragColor = vec4(tint(c, vW) * (1.0 - vA) * (1.0 - vE * .8) * 1.1 * uGain, 1.0);
      }`)), 7);

    // 煙。火が出ている間だけ内側から光る
    this.smoke = new Ring(Q.smoke, 9, 1, P_LAYOUT);
    add(new THREE.Points(this.smoke.geo, mat(FLIGHT + /* glsl */`
      attribute vec3 aVel, aTime; uniform float uTime, uScale; varying float vA, vS, vW;
      void main(){
        float t = uTime - aTime.x; vA = t / aTime.y; vS = fract(aTime.z); vW = step(500.0, aTime.z);
        if (t < 0.0 || vA > 1.0) { gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 0.; return; }
        vec3 p = position + aVel * (1.0 - exp(-1.2 * t)) + vec3(.25, .35, 0.) * t; p.x += side(aTime.z, t) * .6;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(mix(1.2, 4.2, sqrt(vA)) * uScale / -mv.z, 240.0);
      }`, /* glsl */`
      ${TINT}
      uniform float uLit; varying float vA, vS, vW;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0 + sin(q.x * 14.0 + vS * 20.0) * sin(q.y * 13.0 + vS * 9.0) * 0.14;
        float a = smoothstep(1.0, 0.1, d) * smoothstep(0.0, .12, vA) * (1.0 - vA) * 0.17;
        gl_FragColor = vec4(mix(vec3(.15,.16,.24), tint(vec3(.95,.42,.16), vW), uLit * .75), a);
      }`, THREE.NormalBlending)), 4);

    // 夜空に残る光の跡
    this.trails = new Ring(Q.filaments, 9, (SEG + 1) * 2,
      [['position', 3, 0], ['aSide', 2, 3], ['aAlong', 1, 5], ['aBirth', 1, 6], ['aEdge', 1, 7], ['aSeed', 1, 8]]);
    const idx = [];
    for (let f = 0; f < Q.filaments; f++) {
      for (let s = 0; s < SEG; s++) {
        const a = f * (SEG + 1) * 2 + s * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    this.trails.geo.setIndex(idx);
    add(new THREE.Mesh(this.trails.geo, mat(/* glsl */`
      attribute vec2 aSide; attribute float aAlong, aBirth, aEdge, aSeed;
      uniform float uTime, uScroll, uSlope; varying float vAge, vAlong, vEdge, vSeed;
      void main(){
        vAge = uTime - aBirth; vAlong = aAlong; vEdge = aEdge; vSeed = aSeed;
        if (vAge < -100.0) { gl_Position = vec4(2.,2.,2.,1.); return; }
        float w = (0.075 + 0.12 * exp(-max(vAge, 0.0) * 2.5)) * (1.0 - 0.45 * aAlong);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(aSide * w * aEdge, -uScroll) + vec3(0., uSlope * (position.z - uScroll + 3.), 0.), 1.0);
      }`, /* glsl */`
      ${TINT}
      uniform float uGain; varying float vAge, vAlong, vEdge, vSeed;
      void main(){
        if (vAge < 0.0) discard;   // まだ火が届いていない部分
        float hot = exp(-vAge * 2.2);
        float x = 1.0 - abs(vEdge); float core = x * x;
        vec3 ember = mix(vec3(1.0,.66,.26), vec3(.86,.16,.07), smoothstep(.15,.95,vAlong + (fract(vSeed) - .5) * .3));
        vec3 c = mix(ember, vec3(1.0,.93,.74), hot);
        float ends = smoothstep(0.0, .14, vAlong) * smoothstep(1.0, .72, vAlong);
        float keep = mix(.62, 1.1, hot);
        gl_FragColor = vec4(tint(c, step(1.5, vSeed)) * core * ends * keep * mix(.75, 1.0, uGain), 1.0);
      }`)), 2);

    this.p = {}; this.q = {};
    this.reset();
  }

  reset() {
    this.blasts = []; this.now = [null, null]; this.scroll = 0;
    for (const r of [this.flames, this.sparks, this.smoke, this.trails]) r.clear();
  }

  get burning() { return !!this.now[0]; }
  on(who) { return !!this.now[who]; }

  // who: 0=自分、1=競演の相手。tune: その大蛇の値
  start(time, power, breath, who = 0, tune = T, big = null) {
    const b = this.now[who] = {
      who, spread: tune.fireSpread * (big ? big.spread : 1), reach: big ? big.reach : 1, rich: big ? 1.7 : 1, t0: time, power, scroll: this.scroll, seconds: tune.fireSeconds * (0.55 + 0.45 * breath) * (0.75 + power / 45) * (big ? big.seconds : 1),
      samples: [], trailAcc: 0.5, flameAcc: 0, sparkAcc: 0, smokeAcc: 1, sampleAcc: 1,
    };
    this.blasts.push(b);
  }

  // 火を吹いている間、口の位置と向きから噴き出す。0..1 の強さを返す
  emit(time, dt, mouth, dir, sideVel, force = 0, who = 0) {
    this.force = Math.round(force * 4) / 4;
    const b = this.now[who];
    if (!b) return 0;
    this.spread = b.spread; this.who = who;
    const k = (time - b.t0) / b.seconds;
    if (k >= 1) { this.now[who] = null; return 0; }
    const speed = b.power * (1 - 0.32 * k * k);
    const vx = dir.x * speed + sideVel, vy = dir.y * speed, vz = dir.z * speed;

    b.sampleAcc += dt * 60;
    if (b.sampleAcc >= 1) { b.sampleAcc -= 1; b.samples.push([mouth.x, mouth.y, vx, vy, time, this.force]); }

    b.trailAcc += dt * Q.perBlast * Math.max(this.rate, this.trailMin) * b.rich / b.seconds;
    while (b.trailAcc >= 1) { b.trailAcc -= 1; this.addTrail(time, mouth, vx, vy, vz); }
    b.flameAcc += dt * Q.flameRate * this.rate;
    while (b.flameAcc >= 1) { b.flameAcc -= 1; this.addPoint(this.flames, time, mouth, vx, vy, vz, 1.2, .92, .35 + Math.random() * .55); }
    b.sparkAcc += dt * Q.sparkRate * this.rate * b.rich;
    while (b.sparkAcc >= 1) { b.sparkAcc -= 1; this.addPoint(this.sparks, time, mouth, vx, vy, vz, 1.9, 1, .6 + Math.random() * 1.3); }
    b.smokeAcc += this.smokeOn ? dt * Q.smoke / 5 : 0;
    while (b.smokeAcc >= 1) { b.smokeAcc -= 1; this.addPoint(this.smoke, time, mouth, vx * .3, vy * .3, 0, 3, 1, 3 + Math.random() * 2); }
    return Math.min(1, k * 7) * (1 - k * k);
  }

  // 提灯に火がともった瞬間の、小さな火の粉
  burst(time, at) {
    this.spread = T.fireSpread; this.who = 0;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * 6.283, v = 1.5 + Math.random() * 2.5;
      this.addPoint(this.sparks, time, at, Math.cos(a) * v, Math.sin(a) * v + 1, 0, 1, 1, .4 + Math.random() * .5);
    }
  }

  addPoint(ring, time, m, vx, vy, vz, spread, scale, life) {
    const s = this.spread * spread, sp = Math.hypot(vx, vy, vz);
    const r = () => (Math.random() + Math.random() - 1) * s * sp;
    const g = scale * (0.7 + Math.random() * 0.36), jitter = Math.random() * 0.016;
    let at = ring.alloc();
    const x = vx * g + r(), y = vy * g + r(), z = vz * g + r() * .6, seed = this.who * 1000 + 80 + this.force * 4 + Math.random() * .98;
    for (let v = 0; v < ring.vertsPer; v++, at += ring.stride) {
      ring.data.set([m.x, m.y, m.z, x, y, z, time - jitter, life, seed], at);
      if (ring.stride > 9) ring.data[at + 9] = v;
    }
  }

  addTrail(time, m, vx, vy, vz) {
    const { p, q } = this, sp = Math.hypot(vx, vy), a = (Math.random() + Math.random() - 1) * this.spread * 1.7;
    const g = 0.8 + Math.random() * 0.26, c = Math.cos(a) * g, s = Math.sin(a) * g;
    const v = { x: vx * c - vy * s, y: vx * s + vy * c, z: vz };
    const life = TRAIL_LIFE * (0.6 + Math.min(.4, sp / 45)) * (0.85 + Math.random() * .3), seed = this.who * 2 + Math.random();
    let at = this.trails.alloc();
    for (let i = 0; i <= SEG; i++) {
      const al = i / SEG, t = life * al;
      flight(m, v, t, p, this.force); flight(m, v, t + 0.02, q, this.force);
      let nx = -(q.y - p.y), ny = q.x - p.x; const n = Math.hypot(nx, ny) || 1; nx /= n; ny /= n;
      // 大蛇の顔を線で隠さないよう、跡は大蛇の後ろへ回す
      const z = p.z + (-3 - p.z) * Math.min(1, al * 7);
      for (let e = -1; e <= 1; e += 2, at += 9) {
        this.trails.data.set([p.x, p.y, z + this.scroll, nx, ny, al, time + t, e, seed], at);
      }
    }
  }
}
