import * as THREE from '../vendor/three.module.min.js';
import { QUALITY as Q } from './config.js';
import { Paint, canvasTexture } from './build.js';
import { Serpent } from './serpent.js';
import { Fire } from './fire.js';

const FOV = 40;

export class Stage {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.aa, alpha: false, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = THREE.NoToneMapping;
    this.dpr = Math.min(devicePixelRatio || 1, Q.dpr);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05060f);
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 120);
    this.view = 0;          // 0=題名の近い画面、1=遊ぶときの引いた画面
    this.push = 0;
    this.glow = { value: 0 };

    this.scene.add(new THREE.HemisphereLight(0x7f94d8, 0x5a3420, 1.15));
    const key = new THREE.DirectionalLight(0xffd9a8, 1.7); key.position.set(3, 5, 9); this.scene.add(key);
    const moon = new THREE.DirectionalLight(0x6f8cff, 1.3); moon.position.set(-6, 7, -5); this.scene.add(moon);
    this.fireLight = new THREE.PointLight(0xff8a3a, 0, 26, 1.6); this.scene.add(this.fireLight);

    this.buildSky(); this.buildTown();
    this.serpent = new Serpent(); this.scene.add(this.serpent.root);
    this.fire = new Fire(this.scene);
    this.resize();
  }

  buildSky() {
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthWrite: false, depthTest: false, uniforms: { uGlow: this.glow },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: /* glsl */`
        varying vec2 v; uniform float uGlow;
        void main(){
          vec3 c = mix(vec3(.085,.070,.150), vec3(.018,.022,.062), smoothstep(.1,.75,v.y));
          c += vec3(.17,.07,.03) * smoothstep(.42,.12,v.y) * .6;
          float d = distance(v, vec2(.5,.34));
          c += vec3(.22,.085,.03) * uGlow * smoothstep(.55,.0,d);
          float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233))) * 43758.5453);
          gl_FragColor = vec4(c + (n - .5) / 200.0, 1.0);
        }`,
    }));
    sky.frustumCulled = false; sky.renderOrder = -10; this.scene.add(sky);

    const pos = [], col = [];
    for (let i = 0; i < Q.stars; i++) {
      pos.push((Math.random() - .5) * 90, 6 + Math.random() * 50, -45);
      const b = .12 + Math.random() ** 3 * .6; col.push(b, b * .95, b * .9);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: .17, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })));
  }

  buildTown() {
    // 広場の石畳
    const stone = canvasTexture(256, 256, (g, w) => {
      g.fillStyle = '#16151f'; g.fillRect(0, 0, w, w);
      for (let r = 0; r < 8; r++) for (let i = -1; i < 5; i++) {
        const l = 30 + Math.random() * 16 | 0;
        g.fillStyle = `rgb(${l + 6},${l},${l + 8})`;
        g.fillRect(i * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28);
      }
    }, true);
    stone.repeat.set(22, 22);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(48, 40), new THREE.MeshLambertMaterial({ map: stone }));
    ground.rotation.x = -Math.PI / 2; this.scene.add(ground);
    // 山車の足もとの影と、にじむ明かり
    const pool = canvasTexture(128, 128, (g) => {
      const a = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      a.addColorStop(0, 'rgba(0,0,0,.95)'); a.addColorStop(.4, 'rgba(6,3,4,.75)'); a.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = a; g.fillRect(0, 0, 128, 128);
    });
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(9, 10), new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = .02; this.scene.add(sh);

    // 遠くの町並み。火は決して届かない距離に置く
    const p = new Paint(), win = new Paint(), box = new THREE.BoxGeometry(1, 1, 1), quad = new THREE.PlaneGeometry(1, 1);
    const roof = new THREE.CylinderGeometry(.01, .78, 1, 4, 1); roof.rotateY(Math.PI / 4);
    let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let row = 0; row < 2; row++) for (let i = 0; i < 24; i++) {
      const a = (i / 23 - .5) * 2.5 + rnd() * .03, R = 25 + row * 6;
      const x = Math.sin(a) * R, z = -Math.cos(a) * R + 4, w = 2.2 + rnd() * 1.3, h = 1.8 + rnd() * 1.6 + row * 1.6;
      const c = row ? 0x0d0e1c : 0x14121f;
      p.add(box, c, { p: [x, h / 2, z], r: [0, -a, 0], s: [w, h, 2.4] });
      p.add(roof, row ? 0x090a16 : 0x0d0c18, { p: [x, h + .5, z], r: [0, -a, 0], s: [w * 1.05, 1.0, 2.6] });
      if (!row) for (let k = 0; k < 2; k++) if (rnd() < .6) {
        const o = (k - .5) * w * .45, f = 1.24;
        win.add(quad, rnd() < .5 ? 0x9a5a20 : 0x6d3a18, { p: [x + Math.cos(a) * o + -Math.sin(a) * -0 - Math.sin(a) * f, h * .5, z + Math.sin(a) * o + Math.cos(a) * f], r: [0, -a, 0], s: [w * .15, h * .2, 1] });
      }
    }
    // 山の稜線
    for (let i = 0; i < 11; i++) p.add(new THREE.ConeGeometry(1, 1, 5), 0x080a18, { p: [(i - 5) * 9 + rnd() * 4, 2, -40], s: [9 + rnd() * 5, 7 + rnd() * 6, 2] });
    this.scene.add(p.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })));
    this.scene.add(win.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })));
  }

  resize() {
    const w = this.w = innerWidth, h = this.h = innerHeight;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // 重ければ、描く細かさを自動で下げる
  adapt(ms) {
    this.ema = this.ema ? this.ema * .95 + ms * .05 : ms;
    this.frames = (this.frames || 0) + 1;
    if (this.frames > 50 && this.ema > 21 && this.dpr > Q.minDpr) {
      this.dpr = Math.max(Q.minDpr, this.dpr - .25); this.frames = 0; this.ema = 16;
      this.resize();
    }
  }

  place(dt, headX, fire) {
    const e = 1 - Math.exp(-dt * 2.6), tan = Math.tan(FOV * Math.PI / 360), asp = this.w / this.h;
    this.view += (this.viewTarget - this.view) * e;
    this.push += (fire - this.push) * (1 - Math.exp(-dt * 3));
    // 題名：頭を大きく。遊ぶとき：夜空を広く
    const near = Math.max(6.4 / asp, 11.5) / 2 / tan;
    const far = Math.max(11.8 / asp, 19) / 2 / tan;
    const v = this.view * this.view * (3 - 2 * this.view), d = near + (far - near) * v + this.push * .8 * v;
    const halfFar = d * tan;
    const yNear = asp < 1 ? 7.0 : 4.9, yFar = halfFar * .86 - .8;
    const ty = yNear + (yFar - yNear) * v;
    const c = this.camera;
    c.position.set(headX * .12, 3.4 + v * .6, d);
    c.lookAt(headX * .05, ty, 0);
    this.fire.u.uScale.value = this.h * this.dpr / (2 * tan);
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
