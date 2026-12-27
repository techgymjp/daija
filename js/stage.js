import * as THREE from '../vendor/three.module.min.js';
import { QUALITY as Q, TUNE as T, isTouch } from './config.js';
import { makeStreet } from './street.js';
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
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 190);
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
      pos.push((Math.random() - .5) * 230, 14 + Math.random() * 125, -140);
      const b = .12 + Math.random() ** 3 * .6; col.push(b, b * .95, b * .9);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: .42, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })));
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
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 190), new THREE.MeshLambertMaterial({ map: stone }));
    ground.rotation.x = -Math.PI / 2; ground.position.z = -60; this.scene.add(ground);
    // 山車の足もとの影と、にじむ明かり
    const pool = canvasTexture(128, 128, (g) => {
      const a = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      a.addColorStop(0, 'rgba(0,0,0,.95)'); a.addColorStop(.4, 'rgba(6,3,4,.75)'); a.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = a; g.fillRect(0, 0, 128, 128);
    });
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(9, 10), new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = .02; this.scene.add(sh);

    stone.repeat.set(1, 1); this.stone = stone;
    const uv = ground.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 48, uv.getY(k) * 60);

    // 山の稜線
    let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const far = new Paint();
    for (let i = 0; i < 13; i++) far.add(new THREE.ConeGeometry(1, 1, 5), 0x080a18, { p: [(i - 6) * 17 + rnd() * 8, 4, -118], s: [18 + rnd() * 9, 13 + rnd() * 12, 2] });
    this.scene.add(far.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })));

    // 通りの両側の町家と、沿道の人。同じ区画をくり返して並べる。火は人の頭のはるか上を通る
    const p = new Paint(), win = new Paint(), box = new THREE.BoxGeometry(1, 1, 1), quad = new THREE.PlaneGeometry(1, 1);
    const roof = new THREE.CylinderGeometry(.01, .72, 1, 4, 1); roof.rotateY(Math.PI / 4);
    const body = new THREE.CylinderGeometry(.13, .27, 1, 6, 1, true), headB = new THREE.SphereGeometry(.17, 6, 4);
    const cloth = [0x2a3350, 0x4a2630, 0x3a3a48, 0x23404a, 0x54402c];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const z = i * 6 + 3, h = 2.7 + rnd() * 1.4, X = s * 9.6;
      p.add(box, 0x2b2130, { p: [X, h / 2, z], s: [4, h, 5.5] });
      p.add(roof, 0x15172a, { p: [X, h + .65, z], s: [5.1, 1.3, 6.3] });
      p.add(box, 0x1d1f36, { p: [s * 7.3, h * .62, z], r: [0, 0, s * -.3], s: [1.1, .1, 5.6] });
      for (let k = 0; k < 3; k++) {
        const c = [0xd07a2c, 0x9a5522, 0x4a2a1c][Math.floor(rnd() * 3)];
        win.add(quad, c, { p: [s * 7.57, h * .3 + .12, z + (k - 1) * 1.7], r: [0, -s * Math.PI / 2, 0], s: [1.25, h * .36, 1] });
        win.add(quad, 0x7a4420, { p: [X + (k - 1) * .9, h * .7, z + 2.77], s: [.6, .5, 1] });
      }
      for (let k = 0; k < 6; k++) {
        const x = s * (6.0 + rnd() * .9), zz = z - 2.6 + k * 1.0 + rnd() * .4, t = 1.0 + rnd() * .5;
        p.add(body, cloth[Math.floor(rnd() * 5)], { p: [x, t / 2, zz], s: [1, t, 1] });
        p.add(headB, 0xc59878, { p: [x, t + .1, zz] });
      }
    }
    const wallM = new THREE.MeshLambertMaterial({ vertexColors: true }), winM = new THREE.MeshBasicMaterial({ vertexColors: true });
    const A = p.mesh(wallM), W = win.mesh(winM);
    this.blocks = Array.from({ length: isTouch ? 5 : 7 }, () => { const g = new THREE.Group(); g.add(new THREE.Mesh(A.geometry, wallM), new THREE.Mesh(W.geometry, winM)); this.scene.add(g); return g; });
    this.buildLamps();
    this.moveStreet(0, 0, 0);
  }

  // 提灯。無地で、紋や文字は入れない
  buildLamps() {
    const { rows, lamps } = this.street = makeStreet(), g = this.rowG = new THREE.Group();
    this.scene.add(g);
    const p = new Paint(), rope = [], pole = new THREE.CylinderGeometry(.09, .13, 1, 6);
    for (const r of rows) {
      const top = Math.max(...r.hang.map((h) => h[1])) + 1.5;
      for (const s of [-1, 1]) p.add(pole, 0x4a5230, { p: [s * 7.1, top / 2, r.z], s: [1, top, 1] });
      const pts = [[-7.1, top], ...r.hang.map(([x, y]) => [x, y + 1.05]).sort((a, b) => a[0] - b[0]), [7.1, top]]
        .map(([x, y]) => new THREE.Vector3(x, y, r.z));
      const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(26);
      for (let i = 1; i < c.length; i++) rope.push(...c[i - 1].toArray(), ...c[i].toArray());
      for (const [x, y] of r.hang) rope.push(x, y + 1.05, r.z, x, y + .6, r.z);
    }
    g.add(p.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })));
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rope, 3));
    g.add(new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x8d7a5c })));

    // 紙の胴（ひごの段つき）と、上下の黒い輪
    const prof = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; prof.push(new THREE.Vector2(.24 + .24 * Math.sin(a) + (i % 2 ? .018 : 0), -Math.cos(a) * .52)); }
    const n = lamps.length, seg = isTouch ? 9 : 14, lg = new THREE.LatheGeometry(prof, seg);
    // 中の灯りが透けて、真ん中ほど明るい
    const lc = []; for (let i = 0; i <= seg; i++) for (let j = 0; j <= 12; j++) { const b = (.42 + .75 * Math.sin(j / 12 * Math.PI) ** 1.5) * (j % 2 ? 1 : .72); lc.push(b, b, b); }
    lg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
    this.lampM = new THREE.InstancedMesh(lg, new THREE.MeshBasicMaterial({ vertexColors: true }), n);
    this.capM = new THREE.InstancedMesh((() => { const c = new Paint(), cy = new THREE.CylinderGeometry(.26, .26, .12, 10); c.add(cy, 0x1a1216, { p: [0, .55, 0] }).add(cy, 0x1a1216, { p: [0, -.55, 0] }); return c.mesh(null).geometry; })(), new THREE.MeshBasicMaterial({ vertexColors: true }), n);
    this.lampM.frustumCulled = this.capM.frustumCulled = false;
    this.scene.add(this.lampM, this.capM);
    // ともった灯りのにじみ
    const h = this.haloG = new THREE.BufferGeometry();
    h.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    h.setAttribute('aLit', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
    this.haloU = { uScale: { value: 500 } };
    const halo = new THREE.Points(h, new THREE.ShaderMaterial({
      uniforms: this.haloU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float aLit; uniform float uScale; varying float v; void main(){ v = aLit; vec4 m = modelViewMatrix * vec4(position,1.); gl_Position = aLit > 0. ? projectionMatrix * m : vec4(2.,2.,2.,1.); gl_PointSize = min(3.6 * uScale / -m.z, 220.); }',
      fragmentShader: 'varying float v; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = max(0., 1. - d); gl_FragColor = vec4(vec3(1.,.42,.14) * a * a * .62 * v, 1.); }',
    }));
    halo.frustumCulled = false; halo.renderOrder = 3; this.scene.add(halo);
  }

  resetStreet() { for (const l of this.street.lamps) { l.lit = false; l.at = 0; } }

  // 進んだ距離に合わせて、通りを奥へ流す。cheer: 終わりに提灯が一斉に揺れる強さ
  moveStreet(scroll, now, cheer) {
    const L = 18, span = L * this.blocks.length;
    this.blocks.forEach((b, i) => { b.position.z = ((i * L - scroll) % span + span) % span - span + 26; });
    this.stone.offset.y = -(scroll * 60 / 190) % 1;
    this.rowG.position.z = -scroll;
    const P = this.haloG.attributes.position, A = this.haloG.attributes.aLit;
    this.street.lamps.forEach((l, i) => {
      const z = l.z - scroll, age = now - l.at;
      const show = Math.max(0, Math.min(1, (15 - z) / 4));
      const near = z < T.lampAhead && z > -T.lampBehind;
      const pop = l.lit ? 1 + .55 * Math.exp(-age * 5) * Math.cos(age * 16) : 1;
      const sw = Math.sin(now * 1.7 + i * 1.3) * .05 + (l.lit ? Math.sin(age * 7) * .4 * Math.exp(-age * 1.6) + Math.sin(now * 6 + i * .7) * .3 * cheer : 0);
      E1.set(0, 0, sw); Q1.setFromEuler(E1); S1.setScalar(Math.max(.001, show * pop * 1.15));
      V1.set(l.x + Math.sin(sw) * .6, l.y, z);
      M1.compose(V1, Q1, S1);
      this.lampM.setMatrixAt(i, M1); this.capM.setMatrixAt(i, M1);
      if (l.lit) C1.setRGB(1.25, .2 + .7 * Math.exp(-age * 2.5), .035 + .4 * Math.exp(-age * 3));
      else if (near) C1.setRGB(.36, .05, .035); else C1.setRGB(.09, .016, .02);       // 届く所に来た提灯は、少し明るい
      this.lampM.setColorAt(i, C1);
      P.setXYZ(i, V1.x, V1.y, V1.z + .3); A.setX(i, l.lit ? 1 + 1.3 * Math.exp(-age * 4) : 0);
    });
    this.lampM.instanceMatrix.needsUpdate = this.capM.instanceMatrix.needsUpdate = this.lampM.instanceColor.needsUpdate = true;
    P.needsUpdate = A.needsUpdate = true;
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
    this.haloU.uScale.value = this.fire.u.uScale.value = this.h * this.dpr / (2 * tan);
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
const V1 = new THREE.Vector3(), S1 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), E1 = new THREE.Euler(), M1 = new THREE.Matrix4(), C1 = new THREE.Color();
