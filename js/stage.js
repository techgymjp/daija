import * as THREE from '../vendor/three.module.min.js';
import { QUALITY as Q, TUNE as T, RUN, STREETS, LEVELS, DUEL, isTouch } from './config.js';
import { makeStreet } from './street.js';
import { Paint, canvasTexture, aged, lampPaper } from './build.js';
import { Serpent } from './serpent.js';
import { Fire } from './fire.js';
import { People } from './people.js';
import { Crowd, Pullers } from './crowd.js';
import { Facades } from './town.js';
import { NX, NY } from './duel.js';

const FOV = 40;

export class Stage {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.aa, alpha: false, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    r.shadowMap.enabled = true; r.shadowMap.type = isTouch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.level = 0; this.baseDpr = this.dpr = Math.min(devicePixelRatio || 1, Q.dpr);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05060f);
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 190);
    this.view = 0;          // 0=題名の近い画面、1=遊ぶときの引いた画面
    this.push = 0;
    this.glow = { value: 0 };

    this.scene.fog = new THREE.Fog(0x120e1c, 24, 120);           // 夜気と煙でかすむ
    Serpent.air = this.nightAir();          // 照り返しは、大蛇と山車だけに使う（計算が重いため）
    this.scene.add(new THREE.HemisphereLight(0x7f94d8, 0x6a3c22, 1.15));
    // 頭上の提灯の列を、斜め上からの暖かい光にまとめる。影はこの光だけが落とす
    const key = this.key = new THREE.DirectionalLight(0xffc890, 2.9); key.position.set(4.5, 11, 9); this.scene.add(key, key.target);
    key.target.position.set(0, 3.5, 0); key.castShadow = true; key.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048); key.shadow.bias = -.0012; key.shadow.normalBias = .035; key.shadow.radius = 3;
    const sc = key.shadow.camera; sc.left = -7.5; sc.right = 7.5; sc.top = 8; sc.bottom = -7; sc.near = 1; sc.far = 32;
    const moon = new THREE.DirectionalLight(0x7d98ff, 1.7); moon.position.set(-6, 7, -5); this.scene.add(moon);
    this.fireLight = new THREE.PointLight(0xff8a3a, 0, 26, 1.6); this.scene.add(this.fireLight);

    this.buildSky(); this.buildTown();
    this.serpent = new Serpent(); this.scene.add(this.serpent.root);
    this.fire = new Fire(this.scene);
    this.people = new People(this.scene); this.close = 0; this.closeTarget = 0;
    this.resize();
  }

  // 照り返しのもと。青い夜空と、並んだ灯りをぼかして使う
  nightAir() {
    const sc = new THREE.Scene(), g = new THREE.PMREMGenerator(this.renderer), b = new THREE.SphereGeometry(1, 8, 6);
    sc.background = new THREE.Color(0x0a0f22);
    const put = (c, k, x, y, z, w, h, d) => { const m = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); m.scale.set(w, h, d); sc.add(m); };
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) put(0xff8a3c, 9, s * 7, 1.5 + (i % 2) * 3, i * 4 - 8, .7, .9, .7);
    for (let i = 0; i < 4; i++) put(0xffa050, 12, i * 3 - 4.5, 8, 3, .8, 1, .8);
    put(0x2a1a14, 1, 0, -9, 0, 14, 3, 14);
    const t = g.fromScene(sc, .03).texture; g.dispose(); b.dispose(); return t;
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
    this.scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: .42, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false })));
  }

  buildTown() {
    // 広場の石畳
    const stone = canvasTexture(512, 512, (g, w) => {
      let q = 31; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
      g.fillStyle = '#0b0a10'; g.fillRect(0, 0, w, w);
      for (let r = 0; r < 8; r++) for (let i = 0; i < 4; i++) {
        const l = 40 + rnd() * 26 | 0, x = i * 128 + (r % 2) * 64, k = [rnd(), rnd(), rnd(), rnd()].map((v) => 2 + v * 4);
        for (const X of [x, x - 512]) {
          g.fillStyle = `rgb(${l + 5},${l},${l + 3})`;
          g.beginPath(); g.roundRect(X + k[0], r * 64 + k[1], 128 - k[0] - k[2], 64 - k[1] - k[3], 7); g.fill();
        }
      }
      for (let i = 0; i < 5200; i++) { const v = rnd(), d = 1 + rnd() * 2.4; g.fillStyle = v < .5 ? `rgba(0,0,0,${.1 + rnd() * .22})` : `rgba(255,240,225,${rnd() * .1})`; g.fillRect(rnd() * w, rnd() * w, d, d); }
      g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.2;
      for (let i = 0; i < 9; i++) { let x = rnd() * w, y = rnd() * w; g.beginPath(); g.moveTo(x, y); for (let t = 0; t < 5; t++) g.lineTo(x += (rnd() - .5) * 30, y += (rnd() - .5) * 30); g.stroke(); }
    }, true);
    stone.anisotropy = isTouch ? 3 : 8;
    // 打ち水をした石畳。火と灯りを照り返す
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 190), aged(new THREE.MeshPhongMaterial({ map: stone, specular: 0x6a5138, shininess: 22 }), { scale: .045, amt: .5, bump: 0, relief: .1 }));
    ground.receiveShadow = true;
    ground.rotation.x = -Math.PI / 2; ground.position.z = -60;
    // 山車の足もとの影と、にじむ明かり
    const pool = canvasTexture(128, 128, (g) => {
      const a = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      a.addColorStop(0, 'rgba(0,0,0,.95)'); a.addColorStop(.4, 'rgba(6,3,4,.75)'); a.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = a; g.fillRect(0, 0, 128, 128);
    });
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 7.6), new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, opacity: .8 }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = .02; this.scene.add(sh);
    const sh2 = sh.clone(); sh2.visible = false; this.scene.add(sh2); this.shade = [sh, sh2];

    stone.repeat.set(1, 1); this.stone = stone;
    const uv = ground.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 24, uv.getY(k) * 30);

    // 山の稜線
    let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const far = new Paint();
    for (let i = 0; i < 13; i++) far.add(new THREE.ConeGeometry(1, 1, 5), 0x080a18, { p: [(i - 6) * 17 + rnd() * 8, 4, -118], s: [18 + rnd() * 9, 13 + rnd() * 12, 2] });
    this.scene.add(far.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false })));

    this.tilt = new THREE.Group(); this.scene.add(this.tilt); this.tilt.add(ground);
    this.streetU = { uWind: { value: 0 }, uTime: { value: 0 }, uGlow: this.glow, uFire: { value: new THREE.Vector3() }, uLit: { value: 0 } };
    this.crowd = new Crowd(); this.tilt.add(this.crowd.group);
    this.pullers = new Pullers(this.crowd.u); this.tilt.add(this.pullers.group);
    this.setStreet();
  }

  // 通りを作り直す。前の通りは片づける
  setStreet() {
    if (this.town) { this.town.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); o.dispose?.(); }); this.town.removeFromParent(); this.flat.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); o.dispose?.(); }); this.flat.removeFromParent(); }
    this.town = new THREE.Group(); this.tilt.add(this.town);        // 坂と一緒に傾くもの
    this.flat = new THREE.Group(); this.scene.add(this.flat);
    const id = STREETS[RUN.street].id;
    let sd = 11 + RUN.street * 77; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

    // 両側の町家と、沿道の人。同じ区画をくり返して並べる。火は人の頭のはるか上を通る
    const p = new Paint(), win = new Paint(), fac = new Facades(), box = new THREE.BoxGeometry(1, 1, 1), quad = new THREE.PlaneGeometry(1, 1);
    const roof = new THREE.CylinderGeometry(.01, .72, 1, 4, 1); roof.rotateY(Math.PI / 4);
    const wall = { shop: 0x2b2130, river: 0x24263a, hill: 0x2a2a3c, wind: 0x2c2436, mine: 0x2a231f }[id];
    const beam = (a, b, r, c) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); p.add(box, c, { m: new THREE.Matrix4().compose(A.addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(r, l, r)) }); };
    const flags = { pos: [], col: [], pole: [] };
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const z = i * 6 + 3, water = id === 'river' && s > 0;
      const h = id === 'mine' ? 2.2 : 2.7 + rnd() * 1.4 + (id === 'hill' ? .9 : 0), X = s * 9.6;
      if (water) {
        // 川べりの柵と、向こう岸の家並み
        p.add(box, 0x3a3640, { p: [7.3, .25, z], s: [.5, .5, 6] });
        for (let k = 0; k < 3; k++) p.add(box, 0x7a2a20, { p: [7.3, .9, z - 2 + k * 2], s: [.12, .9, .12] });
        p.add(box, 0x7a2a20, { p: [7.3, 1.3, z], s: [.1, .1, 6] });
        const w = 2.5 + rnd() * 2, hh = 2 + rnd() * 2;
        p.add(box, 0x0e1020, { p: [36, hh / 2, z], s: [w, hh, 5] }); p.add(roof, 0x0a0b18, { p: [36, hh + .5, z], s: [w * 1.2, 1.1, 5.6] });
        for (let k = 0; k < 2; k++) win.add(quad, 0x9a5a24, { p: [36 - w / 2 - .02, hh * .45, z - 1.2 + k * 2.4], r: [0, -Math.PI / 2, 0], s: [.9, .7, 1] });
      } else {
        p.add(box, wall, { p: [X, h / 2, z], s: [4, h, 5.5] });
        p.add(roof, id === 'mine' ? 0x1c1a20 : 0x15172a, { p: [X, h + .65, z], s: [5.1, 1.3, 6.3] });
        p.add(box, 0x1d1f36, { p: [s * 7.3, h * .62, z], r: [0, 0, s * -.3], s: [1.1, .1, 5.6] });
        if (id === 'hill') p.add(box, 0x34343e, { p: [s * 7.45, .35, z], s: [.5, .7, 5.9] });
        fac.house(s, s * 7.58, h, z, 5.5, id === 'mine' ? 2 : Math.floor(rnd() * 3), rnd);
        win.add(quad, 0x7a4420, { p: [X - s * 1.2, h * .7, z + 2.77], s: [.6, .5, 1] });
        if (id === 'shop') for (let k = 0; k < 4; k++) p.add(box, [0x23406e, 0x6e2a24][i % 2], { p: [s * 7.0, h * .52, z - 1.5 + k], s: [.05, .7, .86] });   // のれん
        if (id === 'wind') for (const zz of [z - 1.5, z + 1.5]) {
          // のぼり。風の向きへなびく
          const px = s * 6.95, c = new THREE.Color([0xc23a24, 0xe6d8b4, 0x2f5f9a][Math.floor(rnd() * 3)]);
          p.add(box, 0x6a5a38, { p: [px, 2.6, zz], s: [.09, 5.2, .09] });
          for (let r = 0; r < 5; r++) for (let q = 0; q < 2; q++) {
            const y0 = 5 - r * .62, x0 = q * .5, V = [[x0, y0], [x0 + .5, y0], [x0, y0 - .62], [x0 + .5, y0], [x0 + .5, y0 - .62], [x0, y0 - .62]];
            for (const [a, b] of V) { flags.pos.push(a, b, zz); flags.col.push(c.r, c.g, c.b); flags.pole.push(px); }
          }
        }
      }
    }
    // 炭鉱の町の、古い木のやぐら（架空の形）
    if (id === 'mine') for (const s of [-1, 1]) {
      const z = s > 0 ? 5 : 14, x = s * 8.4, H = 16, c = 0x4a3a30, w = 1.5;
      for (const a of [-1, 1]) for (const b of [-1, 1]) beam([x + a * w, 0, z + b * w], [x + a * .6, H, z + b * .6], .24, c);
      for (let k = 0; k < 5; k++) {
        const f = (q) => w + (.6 - w) * q / 5, y0 = k * H / 5, y1 = y0 + H / 5, m = k % 2 ? 1 : -1;
        for (const b of [-1, 1]) { beam([x - f(k) * m, y0, z + b * f(k)], [x + f(k + 1) * m, y1, z + b * f(k + 1)], .13, c); beam([x - f(k + 1), y1, z + b * f(k + 1)], [x + f(k + 1), y1, z + b * f(k + 1)], .16, c); }
      }
      p.add(new THREE.TorusGeometry(1.25, .1, 5, 18), 0x5a4a40, { p: [x, H + 1, z] });
      for (let k = 0; k < 3; k++) p.add(box, 0x5a4a40, { p: [x, H + 1, z], r: [0, 0, k * Math.PI / 3], s: [2.4, .08, .08] });
      win.add(quad, 0xd07a2c, { p: [x, H - .6, z + 1.0], s: [.7, .5, 1] });
    }
    const wallM = aged(new THREE.MeshLambertMaterial({ vertexColors: true }), { scale: .5, amt: .6, bump: .012, wood: .6 }), winM = new THREE.MeshBasicMaterial({ vertexColors: true });
    const parts = [p.mesh(wallM), win.mesh(winM), fac.mesh()];
    if (flags.pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(flags.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(flags.col, 3)); g.setAttribute('aPole', new THREE.Float32BufferAttribute(flags.pole, 1));
      parts.push(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.streetU,
        vertexShader: 'attribute vec3 color; attribute float aPole; uniform float uWind, uTime; varying vec3 c; void main(){ vec3 p = position; float w = clamp(uWind / 2.5, -1., 1.); float x = p.x; p.z += sin(uTime * 6. + p.y * 1.5 + position.z) * .16 * x; p.y -= x * .25 * (1. - abs(w)); p.x = aPole + x * (abs(w) < .12 ? .12 : w) + sin(uTime * 7. + p.y * 2.) * .05 * x; c = color * (.34 + .1 * sin(uTime * 6. + p.y * 3. + x * 4.)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
        fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c, 1.); }' })));
    }
    this.blocks = Array.from({ length: isTouch ? 5 : 7 }, () => { const g = new THREE.Group(); for (const m of parts) { const k = new THREE.Mesh(m.geometry, m.material); k.frustumCulled = false; g.add(k); } this.town.add(g); return g; });
    if (id === 'river') this.buildWater();
    this.buildLamps();
    this.moveStreet(0, 0, 0);
  }

  // 川。火と提灯の光が、さざ波に映る
  buildWater() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(80, 200), new THREE.ShaderMaterial({
      uniforms: this.streetU,
      vertexShader: 'varying vec3 w; void main(){ vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
      fragmentShader: /* glsl */`
        varying vec3 w; uniform float uTime, uGlow, uLit; uniform vec3 uFire;
        void main(){
          float r = sin(w.z * 2.1 + uTime * 1.3 + sin(w.x * .7) * 1.6) * sin(w.x * .9 - uTime * .7 + w.z * .35);
          float s = smoothstep(.15, .95, r);
          vec3 c = vec3(.016, .024, .055) + vec3(.03, .045, .09) * s;
          vec2 a = w.xz / max(1., 30. - w.z) - uFire.xz / 30.;
          float near = exp(-length(w.xz - uFire.xz) * .055);
          c += vec3(1., .42, .12) * uGlow * near * (.16 + 1.1 * s);
          c += vec3(.85, .28, .08) * uLit * exp(-(w.x - 7.) * .1) * (.05 + .6 * s);
          float far = smoothstep(26., 33., w.x);
          c += vec3(.5, .24, .08) * far * s * step(.4, sin(w.z * 1.05)) * .5;
          gl_FragColor = vec4(c, 1.);
        }` }));
    m.rotation.x = -Math.PI / 2; m.position.set(47.6, .06, -60); this.flat.add(m);
  }

  // 提灯。無地で、紋や文字は入れない
  buildLamps() {
    const { rows, lamps } = this.street = makeStreet(), g = this.rowG = new THREE.Group();
    this.town.add(g);
    const p = new Paint(), rope = [], pole = new THREE.CylinderGeometry(.09, .13, 1, 7, 1, true), knot = new THREE.CylinderGeometry(.128, .128, .04, 7, 1, true);
    for (const r of rows) {
      const top = Math.max(...r.hang.map((h) => h[1])) + 1.5;
      for (const s of [-1, 1]) { p.add(pole, 0x5d6436, { p: [s * 7.1, top / 2, r.z], s: [1, top, 1] }); for (let y = .5; y < top; y += .78) p.add(knot, 0x8a8a5c, { p: [s * 7.1, y, r.z] }); }
      const pts = [[-7.1, top], ...r.hang.map(([x, y]) => [x, y + 1.05]).sort((a, b) => a[0] - b[0]), [7.1, top]]
        .map(([x, y]) => new THREE.Vector3(x, y, r.z));
      const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(26);
      for (let i = 1; i < c.length; i++) rope.push(...c[i - 1].toArray(), ...c[i].toArray());
      for (const [x, y] of r.hang) rope.push(x, y + 1.05, r.z, x, y + .6, r.z);
    }
    g.add(p.mesh(aged(new THREE.MeshLambertMaterial({ vertexColors: true }), { scale: .5, amt: .8, bump: 0 })));
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rope, 3));
    g.add(new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x8d7a5c })));

    // 紙の胴（ひごの段つき）と、上下の黒い輪
    const prof = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; prof.push(new THREE.Vector2(.24 + .24 * Math.sin(a) + (i % 2 ? .018 : 0), -Math.cos(a) * .52)); }
    const n = lamps.length, seg = isTouch ? 12 : 18, lg = new THREE.LatheGeometry(prof, seg);
    // 中の灯りが透けて、真ん中ほど明るい
    const lc = []; for (let i = 0; i <= seg; i++) for (let j = 0; j <= 12; j++) { const b = (.42 + .75 * Math.sin(j / 12 * Math.PI) ** 1.5) * (j % 2 ? 1 : .72); lc.push(b, b, b); }
    lg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
    const paper = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
    lampPaper(paper, 15);
    this.lampM = new THREE.InstancedMesh(lg, paper, n);
    this.capM = new THREE.InstancedMesh((() => { const c = new Paint(), cy = new THREE.CylinderGeometry(.26, .26, .12, 10); c.add(cy, 0x1a1216, { p: [0, .55, 0] }).add(cy, 0x1a1216, { p: [0, -.55, 0] }); return c.mesh(null).geometry; })(), new THREE.MeshBasicMaterial({ vertexColors: true }), n);
    this.lampM.frustumCulled = this.capM.frustumCulled = false;
    this.flat.add(this.lampM, this.capM);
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
    halo.frustumCulled = false; halo.renderOrder = 3; this.flat.add(halo);
  }

  resetStreet() { for (const l of this.street.lamps) { l.lit = false; l.at = 0; } }

  // 進んだ距離に合わせて、通りを奥へ流す。cheer: 終わりに提灯が一斉に揺れる強さ
  moveStreet(scroll, now, cheer, slope = 0, wind = 0) {
    this.tilt.rotation.x = -Math.atan(slope);
    const lit = this.street.lamps.filter((l) => l.lit).length / this.street.lamps.length;
    this.streetU.uWind.value = wind; this.streetU.uTime.value = now; this.streetU.uLit.value = lit;
    const L = 18, span = L * this.blocks.length;
    this.blocks.forEach((b, i) => { b.position.z = ((i * L - scroll) % span + span) % span - span + 26; });
    this.showBlocks();
    this.stone.offset.y = -(scroll * 30 / 190) % 1;
    this.rowG.position.z = -scroll;
    const P = this.haloG.attributes.position, A = this.haloG.attributes.aLit;
    this.street.lamps.forEach((l, i) => {
      const z = l.z - scroll, age = now - l.at;
      const show = Math.max(0, Math.min(1, (15 - z) / 4));
      const near = z < T.lampAhead && z > -T.lampBehind;
      const pop = l.lit ? 1 + .55 * Math.exp(-age * 5) * Math.cos(age * 16) : 1;
      const sw = wind * .1 + Math.sin(now * 1.7 + i * 1.3) * .05 + (l.lit ? Math.sin(age * 7) * .4 * Math.exp(-age * 1.6) + Math.sin(now * 6 + i * .7) * .3 * cheer : 0);
      E1.set(0, 0, sw); Q1.setFromEuler(E1); S1.setScalar(Math.max(.001, show * pop * 1.15));
      V1.set(l.x + Math.sin(sw) * .6, l.y + slope * z, z);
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

  // 重い端末では、描く量を自動で下げていく。下げた段は次に開いたときも使う
  adapt(ms) {
    this.ema = this.ema ? this.ema * .94 + Math.min(ms, 90) * .06 : ms;
    this.frames = (this.frames || 0) + 1;
    if (this.frames > 45 && this.ema > 21 && this.level < LEVELS.length - 1) { this.setLevel(this.level + 1); this.onLevel?.(this.level); }
  }
  setLevel(n) {
    const L = LEVELS[n]; this.level = n; this.half = !!L.half;
    this.frames = 0; this.ema = 16;
    this.dpr = Math.max(Math.min(this.baseDpr, .8), this.baseDpr * L.dpr);
    this.fire.rate = L.rate; this.fire.smokeOn = L.smoke;
    this.key.castShadow = n < 2; this.showBlocks(); this.resize();
  }
  // 並びは手前から奥へ流れるので、奥の区画だけを隠す
  showBlocks() { const n = LEVELS[this.level].blocks, near = 26; for (const b of this.blocks) b.visible = b.position.z > near - 18 * (n + 1); }

  setSerpent() { this.serpent.dispose(); this.serpent = new Serpent(); this.scene.add(this.serpent.root); }

  // 競演：それぞれが埋めた夜空を、うっすら色で残す
  buildSkyMap(nx, ny) {
    const S = DUEL.sky, d = this.skyData = new Uint8Array(nx * ny * 4), t = this.skyTex = new THREE.DataTexture(d, nx, ny);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    this.skyEase = [new Float32Array(nx * ny), new Float32Array(nx * ny)];
    const m = this.skyMap = new THREE.Mesh(new THREE.PlaneGeometry(2 * S.x, S.y1 - S.y0), new THREE.ShaderMaterial({
      uniforms: { t: { value: t } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 v; uniform sampler2D t; void main(){ vec2 c = vec2(0.); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) c += texture2D(t, v + vec2(i, j) * vec2(.034, .05)).rg / 9.; vec2 e = smoothstep(0., .06, v) * smoothstep(1., .94, v); gl_FragColor = vec4((vec3(.21,.075,.015) * c.r + vec3(.015,.085,.22) * c.g) * e.x * e.y, 1.); }',
    }));
    m.position.set(0, (S.y0 + S.y1) / 2, -3.2); m.renderOrder = 1; m.visible = false; this.scene.add(m);
  }
  showSkyMap(cells, dt) {
    const e = 1 - Math.exp(-dt * 2.2), [a, b] = this.skyEase, d = this.skyData;
    for (let i = 0; i < a.length; i++) { a[i] += (cells[0][i] - a[i]) * e; b[i] += (cells[1][i] - b[i]) * e; d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; }
    this.skyTex.needsUpdate = true;
  }

  // 競演：相手の大蛇を出し、向かい合わせる。kind が null なら片づける
  setDuel(kind) {
    this.foe?.dispose(); this.foe = null;
    const on = kind !== null, me = this.serpent.root;
    this.wideTarget = on ? 1 : 0;
    if (on && !this.skyMap) this.buildSkyMap(NX, NY);
    if (this.skyMap) { this.skyMap.visible = on; this.skyEase.forEach((x) => x.fill(0)); }
    me.position.set(on ? -DUEL.x : 0, 0, on ? DUEL.z[0] : 0); me.rotation.y = on ? DUEL.turn : 0;
    this.shade[0].position.x = me.position.x; this.shade[0].position.z = me.position.z; this.shade[1].visible = on; this.shade[1].position.set(DUEL.x, .025, DUEL.z[1]);
    if (!on) return;
    const f = this.foe = new Serpent(kind); this.scene.add(f.root);
    f.root.position.set(DUEL.x, 0, DUEL.z[1]); f.root.rotation.y = -DUEL.turn;
  }

  place(dt, headX, fire) {
    const e = 1 - Math.exp(-dt * 2.6), tan = Math.tan(FOV * Math.PI / 360), asp = this.w / this.h;
    this.view += (this.viewTarget - this.view) * e;
    this.push += (fire - this.push) * (1 - Math.exp(-dt * 3));
    // 題名：頭を大きく。遊ぶとき：夜空を広く
    const near = Math.max(6.4 / asp, 11.5) / 2 / tan;
    this.wide = (this.wide || 0) + ((this.wideTarget || 0) - (this.wide || 0)) * e;
    const far = Math.max((11.8 + 4.8 * this.wide) / asp, 19) / 2 / tan; headX *= 1 - this.wide;
    const v = this.view * this.view * (3 - 2 * this.view), d = near + (far - near) * v + this.push * .8 * v;
    const halfFar = d * tan;
    const yNear = asp < 1 ? 7.0 : 4.9, yFar = halfFar * .86 - .8;
    const ty = yNear + (yFar - yNear) * v;
    const c = this.camera;
    c.position.set(headX * .12, 3.4 + v * .6, d);
    c.lookAt(headX * .05, ty, 0);
    // かませ：赤ちゃんの顔が見える所まで寄る
    this.close += (this.closeTarget - this.close) * (1 - Math.exp(-dt * 2.4));
    if (this.close > .001) {
      const k = this.close * this.close * (3 - 2 * this.close), L = this.serpent.lips;
      const dc = Math.max(3.1 / asp, 3.9) / 2 / tan + 5.4;
      c.position.lerp(V1.set(.55, 3.5, dc), k);
      V1.set(headX * .05, ty, 0).lerp(S1.set(.1, asp < 1 ? 3.25 : 2.55, L.z), k); c.lookAt(V1);
    }
    this.haloU.uScale.value = this.fire.u.uScale.value = this.h * this.dpr / (2 * tan);
  }

  // 観客。通りの傾きに合わせて立ち、火の色を浴びる
  moveCrowd(dt, now, scroll, glow, at, color) {
    const u = this.crowd.u; u.uGlow.value = glow; u.uFire.value.copy(at); u.uFireCol.value.setHex(color); u.uLit.value = this.streetU.uLit.value;
    const L = LEVELS[this.level]; this.crowd.update(dt, now, scroll, this.camera, Math.tan(FOV * Math.PI / 360), -(isTouch ? L.near : L.near * 1.5), 26 - 18 * Math.min(L.blocks, this.blocks.length));
  }

  movePullers(dt, now, moving) { this.pullers.show = !this.wideTarget && this.view > .35; this.pullers.update(dt, now, moving, this.closeTarget); }

  render() { this.renderer.render(this.scene, this.camera); }
}
const V1 = new THREE.Vector3(), S1 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), E1 = new THREE.Euler(), M1 = new THREE.Matrix4(), C1 = new THREE.Color();
