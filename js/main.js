import { TUNE as T, GAME_URL, isTouch } from './config.js';
import { LANGS, detectLang } from './i18n.js';
import { Neck, beatSeconds } from './physics.js';
import { Sound } from './audio.js';
import { makePicture } from './picture.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem('daija.' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('daija.' + k, v); } catch { /* 保存できなくても遊べる */ } },
};

// ── 言語と設定 ──
let lang = LANGS[store.get('lang')] ? store.get('lang') : detectLang();
let gentle = store.get('gentle') !== null ? store.get('gentle') === '1' : matchMedia('(prefers-reduced-motion: reduce)').matches;
const sound = new Sound(); sound.on = store.get('sound') !== '0';
const S = () => LANGS[lang];

function applyLang() {
  const s = S(), h = document.documentElement;
  h.lang = lang; h.dir = s.rtl ? 'rtl' : 'ltr'; document.title = s.title;
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = s[e.dataset.t]; });
  document.querySelectorAll('[data-label]').forEach((e) => e.setAttribute('aria-label', s[e.dataset.label]));
  $('k1').textContent = isTouch ? s.t1 : s.p1;
  $('k3').textContent = isTouch ? s.t3 : s.p3;
  $('picture').setAttribute('aria-label', s.result);
  const t = $('titleText'); t.className = s.stack ? 'stack' : ''; t.textContent = s.stack ? '' : s.title;
  if (s.stack) { t.setAttribute('aria-label', s.title); s.stack.forEach((x) => { const e = document.createElement('span'); e.textContent = x; t.append(e); }); } else t.removeAttribute('aria-label');
}
for (const [k, v] of Object.entries(LANGS)) $('lang').add(new Option(v.name, k));
$('lang').value = lang; $('sound').checked = sound.on; $('gentle').checked = gentle;
$('lang').onchange = (e) => { lang = e.target.value; store.set('lang', lang); applyLang(); };
$('sound').onchange = (e) => { sound.setOn(e.target.checked); store.set('sound', e.target.checked ? '1' : '0'); };
$('gentle').onchange = (e) => { gentle = e.target.checked; store.set('gentle', gentle ? '1' : '0'); };
applyLang();

// ── 画面 ──
let screen = 'load';
function show(name) {
  screen = name; document.body.dataset.screen = name;
  for (const id of ['title', 'play', 'result']) $(id).hidden = id !== name;
}

// ── 遊び ──
const neck = new Neck();
let stage, now = 0, runTime = 0, pointer = null, target = 0, keys = 0, held = false, lastBlast = -9;
let ending = 0, flame = 0, creakAt = 0, prevVel = 0, cancelPicture = null, blob = null;
const dir = {};

function startRun() {
  sound.unlock();
  cancelPicture?.(); cancelPicture = null; blob = null;
  now = 0; runTime = -1.1; ending = 0; lastBlast = -9; pointer = null; held = false; keys = 0;
  neck.reset(); stage.fire.reset(); stage.viewTarget = 1;
  $('hint').classList.remove('off');
  sound.stopDrum(); sound.startDrum(.5);
  show('play');
}
function toTitle() {
  cancelPicture?.(); cancelPicture = null;
  stage.fire.reset(); neck.reset(); stage.viewTarget = 0; now = 0; pointer = null; held = false;
  show('title');
}
function setTarget(x) {
  const half = Math.min(innerWidth, 620) * .4;
  target = Math.max(-1, Math.min(1, (x - innerWidth / 2) / half));
}
function release() {
  if (!held) return;
  held = false; pointer = null;
  if (screen !== 'play' || ending || runTime < 0) return;
  const breath = Math.min(1, .35 + .65 * (now - lastBlast) / T.breathSeconds);
  const power = neck.firePower() * (.6 + .4 * breath);
  lastBlast = now;
  stage.fire.start(now, power, breath);
  sound.blast(power, Math.sin(neck.head) * .5);
  if (navigator.vibrate) navigator.vibrate(Math.round(12 + power));
}
function grab() { held = true; if (runTime >= 0) $('hint').classList.add('off'); }

addEventListener('pointerdown', (e) => {
  if (screen !== 'play' || pointer !== null || ending || e.button > 0) return;
  pointer = e.pointerId; setTarget(e.clientX); grab();
});
addEventListener('pointermove', (e) => { if (e.pointerId === pointer) setTarget(e.clientX); });
addEventListener('pointerup', (e) => { if (e.pointerId === pointer) release(); });
addEventListener('pointercancel', (e) => { if (e.pointerId === pointer) { pointer = null; held = false; } });
addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (screen !== 'play' || ending) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); keys = target = e.key === 'ArrowLeft' ? -1 : 1; grab(); }
  if (e.key === ' ' && !e.repeat) { e.preventDefault(); const k = keys; held = true; release(); if (k) held = true; }
});
addEventListener('keyup', (e) => {
  if ((e.key === 'ArrowLeft' && keys < 0) || (e.key === 'ArrowRight' && keys > 0)) { keys = 0; if (pointer === null) held = false; }
});

function finish() {
  sound.stopDrum(); sound.play('big', 1); sound.play('bell', .25, .8);
  show('result');
  const s = S(), font = getComputedStyle($('titleText')).fontFamily;
  blob = null; $('save').disabled = true;
  const cv = $('picture');
  cancelPicture = makePicture(cv, stage.fire.blasts, { title: s.title, rtl: s.rtl, font }, gentle, () => {
    cv.toBlob((b) => { blob = b; $('save').disabled = !b; }, 'image/png');
  });
}

let last = 0, acc = 0, demo = 0;
const STEP = 1 / 120;
function frame(ms) {
  requestAnimationFrame(frame);
  const raw = ms - last; last = ms;
  if (document.hidden) return;
  sound.tick(screen === 'result' ? 0 : Math.abs(neck.headVel) * (screen === 'play' ? 1 : 0));
  if (screen === 'result' || screen === 'load') return;      // 絵を見ている間は3Dを止めて電池を守る
  if (raw < 250) stage.adapt(raw);
  const dt = Math.min(raw / 1000, .05);

  let tgt = null;
  if (screen === 'title') { demo += dt; tgt = Math.sin(demo * Math.PI / beatSeconds() * .5) * .75; }
  else if (held) tgt = target;

  acc += dt;
  while (acc >= STEP) {
    acc -= STEP; now += STEP;
    neck.step(STEP, tgt);
    if (stage.fire.burning) {
      neck.fireDir(dir);
      flame = stage.fire.emit(now, STEP, stage.serpent.mouth, dir, neck.headVel * Math.cos(neck.head) * T.fireInherit);
    } else flame *= Math.exp(-STEP * 7);
  }

  if (screen === 'play') {
    if (!ending) {
      runTime += dt;
      $('timeBar').style.transform = `scaleX(${Math.max(0, 1 - Math.max(0, runTime) / T.playSeconds)})`;
      if (runTime >= T.playSeconds) { if (held) release(); ending = now + (stage.fire.burning ? 2.3 : 1.1); }
    } else if (now > ending) { finish(); return; }
    // 大きく振って折り返すとき、木がきしむ
    if (Math.sign(neck.vel) !== Math.sign(prevVel) && Math.abs(neck.angle) > .6 && now > creakAt) {
      creakAt = now + .5; sound.play('creak', Math.min(.5, (Math.abs(neck.angle) - .5) * .5), .85 + Math.random() * .25);
    }
    prevVel = neck.vel;
  }

  const sp = stage.serpent, k = gentle ? .4 : 1;
  sp.pose(neck.angle, neck.head, neck.headVel, neck.accel, held, dt, flame);
  sp.glow(flame, gentle);
  stage.glow.value = flame * (gentle ? .25 : 1);
  stage.fireLight.intensity = flame * 170 * k;
  stage.fireLight.position.copy(sp.mouth); stage.fireLight.position.y += 1.6; stage.fireLight.position.z += 1;
  const u = stage.fire.u;
  u.uTime.value = now; u.uGain.value = gentle ? .5 : 1; u.uLit.value = flame * k;
  stage.place(dt, sp.mouth.x, flame);
  stage.render();
}

// ── シェア ──
const toast = (m) => { const t = $('toast'); t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 1800); };
$('share').onclick = async () => {
  const text = `${S().shareText}\n${S().title} #techgym\n${GAME_URL}`;
  const file = blob && new File([blob], 'daija.png', { type: 'image/png' });
  if (navigator.share && isTouch) {
    // 画像と一緒だと URL を落とすアプリがあるので、URL は文の中に入れる
    const withFile = file && navigator.canShare?.({ files: [file] });
    try { await navigator.share(withFile ? { text, files: [file] } : { text }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const w = open('https://x.com/intent/tweet?text=' + encodeURIComponent(text), '_blank', 'noopener');
  if (!w) navigator.clipboard?.writeText(text).then(() => toast(S().copied)).catch(() => {});
};
$('save').onclick = () => {
  if (!blob) return;
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'daija.png'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('start').onclick = $('again').onclick = (e) => { e.currentTarget.blur(); startRun(); };
$('home').onclick = toTitle;
$('howBtn').onclick = () => $('how').showModal();
$('setBtn').onclick = () => $('settings').showModal();
document.querySelectorAll('dialog').forEach((d) => {
  d.querySelector('.closeDlg').onclick = () => d.close();
  d.onclick = (e) => { if (e.target === d) d.close(); };
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { sound.suspend(); if (screen === 'play') { pointer = null; held = false; keys = 0; } }
  else if (screen !== 'load') sound.unlock();
});
addEventListener('pointerup', () => { if (screen !== 'load') sound.unlock(); });

// ── 読み込み。音と3Dがすべて整ってから題名を出す ──
async function boot() {
  const t0 = performance.now(), bar = (v) => { $('loadBar').style.transform = `scaleX(${v})`; };
  bar(.05);
  const mod = import('./stage.js');
  await sound.load((p) => bar(.05 + p * .6)).catch((e) => console.warn('audio', e));
  const { Stage } = await mod;
  try { stage = new Stage($('gl')); } catch (e) { $('notice').textContent = 'WebGL ✕'; throw e; }
  stage.viewTarget = 0; bar(.85);
  await document.fonts?.ready;
  addEventListener('resize', () => stage.resize());
  stage.renderer.compile(stage.scene, stage.camera);
  stage.place(.016, 0, 0); stage.render(); bar(1);
  const rest = 1800 - (performance.now() - t0);            // 注意書きを読める時間を取る
  if (rest > 0) await new Promise((r) => setTimeout(r, rest));
  show('title'); $('load').classList.add('out'); setTimeout(() => { $('load').hidden = true; }, 520);
  if (new URLSearchParams(location.search).has('debug')) window.__daija = { neck, stage, state: () => ({ screen, now, runTime, blasts: stage.fire.blasts.length, dpr: stage.dpr }) };
  last = performance.now(); requestAnimationFrame(frame);
}
boot();
