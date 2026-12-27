import { TUNE as T, RUN, KINDS, STREETS, KAMASE, setRun, setDuel, tuneOf, DUEL, HEAT, SLOW, GOALS, REDO, GAME_URL, isTouch } from './config.js';
import { LANGS, detectLang } from './i18n.js';
import { Neck, Jaw, beatSeconds } from './physics.js';
import { travelled, litBy, sections, slopeAt, windAt } from './street.js';
import { Sound } from './audio.js';
import { makePicture } from './picture.js';
import { Shelf, Eave, icon, TOTAL, PARTS } from './eave.js';
import { Heat } from './heat.js';
import { Duel } from './duel.js';
import { Ads } from './ads.js';
import { NATIVE, plugin, shareNative, saveNative } from './native.js';
import { APP_VERSION } from './build-info.js';
import { tonight, dayNumber, dayLabel, untilNext } from './daily.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem('daija.' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('daija.' + k, v); } catch { /* 保存できなくても遊べる */ } },
};

// 今夜の通りの記録
const LAMP = (r) => `<svg viewBox="0 0 24 34" aria-hidden="true"><path d="M8 4h8M8 30h8" stroke="#8d7a5c" stroke-width="3"/><ellipse cx="12" cy="17" rx="10" ry="12" fill="${r === null ? '#1f2038' : `hsl(${14 + r * 24} 95% ${24 + r * 38}%)`}" stroke="${r === null ? '#4a4b68' : 'none'}"${r ? ` style="filter:drop-shadow(0 0 ${2 + r * 7}px #ff7a30)"` : ''}/></svg>`;
const nights = () => { try { return JSON.parse(store.get('nights')) || {}; } catch { return {}; } };
let saved = null;            // 見返しているときの、その日の結果

// ── 大蛇と通り ──
const pickOf = (k, n) => { const v = +store.get(k); return v >= 0 && v < n ? Math.floor(v) : 0; };
setRun(pickOf('kind', KINDS.length), pickOf('street', STREETS.length));
function tellChoice() {
  const s = LANGS[lang];
  for (const [box, txt, n, names, about] of [['kinds', 'kindText', RUN.kind, s.k, s.kd], ['roads', 'roadText', RUN.street, s.r, s.rd]]) {
    [...$(box).children].forEach((b, i) => { b.setAttribute('aria-checked', i === n); b.setAttribute('aria-label', `${names[i]}: ${about[i]}`); });
    const b = document.createElement('b'), t = document.createElement('span');
    b.textContent = names[n]; t.textContent = about[n]; $(txt).replaceChildren(b, t);
  }
}
function choose(kind, street) {
  const k = kind !== RUN.kind, r = street !== RUN.street;
  if (!k && !r) return;
  setRun(kind, street); store.set('kind', kind); store.set('street', street); tellChoice();
  if (k) stage.setSerpent();
  stage.setStreet(); hideLamps();
  sound.unlock(); sound.play('ka', .4, 1.2);
}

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
  $('privacy').href = `https://techgym.jp/privacy-policy${lang === 'ja' ? '' : '-en'}/`;
  tellChoice(); tellTonight(); tellAgain(); tellDuel(); tellEave();
  const t = $('titleText'); t.className = s.stack ? 'stack' : ''; t.textContent = s.stack ? '' : s.title;
  if (s.stack) { t.setAttribute('aria-label', s.title); s.stack.forEach((x) => { const e = document.createElement('span'); e.textContent = x; t.append(e); }); } else t.removeAttribute('aria-label');
}
for (const [k, v] of Object.entries(LANGS)) $('lang').add(new Option(v.name, k));
$('lang').value = lang; $('sound').checked = sound.on; $('gentle').checked = gentle;
$('lang').onchange = (e) => { lang = e.target.value; store.set('lang', lang); applyLang(); };
$('sound').onchange = (e) => { sound.setOn(e.target.checked); store.set('sound', e.target.checked ? '1' : '0'); };
$('gentle').onchange = (e) => { gentle = e.target.checked; store.set('gentle', gentle ? '1' : '0'); };

// ── 画面 ──
let screen = 'load';
function show(name) {
  screen = name; document.body.dataset.screen = name;
  for (const id of ['title', 'select', 'tonight', 'duel', 'eave', 'play', 'result']) $(id).hidden = id !== name;
  Ads.banner(name === 'title' || name === 'result');      // 遊んでいる間と、選ぶ画面には出さない
}

// ── 遊び ──
const neck = new Neck();
let stage, now = 0, runTime = 0, pointer = null, target = 0, keys = 0, held = false, lastBlast = -9;
let ending = 0, flame = 0, creakAt = 0, prevVel = 0, cancelPicture = null, blob = null;
const dir = {};
let act = 'run', actAt = 0, touchAt = 0, twinAt = 0, jaw = null, luck = 1, bow = 0;
let scroll = 0, prevPush = 0, cueAt = 0;
let prevScroll = 0;
const hideLamps = () => { stage.rowG.visible = stage.lampM.visible = stage.capM.visible = false; };
let duel = null, foe = null, foeFlame = 0, foeTwin = 0;
let heat = new Heat(), newBest = false;
let paused = false, ask = '', askUntil = 0, redos = 0, fromResult = false;     // ask: かませのやり直し。open=たずねている、ad=広告中、done=済み
let litN = 0;
const litCount = () => litN;

function startRun() {
  sound.unlock(); endDuel(); heat = new Heat(); showHeat(); stage.crowd.base = stage.crowd.goal = stage.crowd.excite = 0;
  cancelPicture?.(); cancelPicture = null; blob = null;
  goal = RUN.seed ? GOALS[2] : goalNow(); coached = ''; $('coach').classList.remove('on'); $('say').className = '';      // 今夜の通りは、全員同じ目標
  redos = 0; setPause(false); $('redo').hidden = true;
  practice = !RUN.seed && taught < 3; assist = !RUN.seed && taught < SLOW.until; stay = 0; slow = 1; slowLeft = SLOW.seconds; treat = 0; $('learn').classList.toggle('teach', practice); showDone();
  now = 0; runTime = -1.1; ending = 0; act = 'run'; litN = 0; twinAt = 0; jaw = null; luck = 1; bow = 0; stage.closeTarget = 0; stage.people.root.visible = false; $('cap').classList.remove('on'); $('hint').classList.remove('press'); lastBlast = -9; pointer = null; held = false; keys = 0;
  neck.reset(); stage.fire.reset(); stage.resetStreet(); scroll = 0; stage.rowG.visible = stage.lampM.visible = stage.capM.visible = true; stage.viewTarget = 1;
  $('hint').classList.remove('off');
  showLamps(); sound.stopDrum(); sound.startDrum(.5); sound.startMusic(.42, .5);
  show('play');
}
function toTitle() {
  setPause(false); $('redo').hidden = true; fromResult = false;
  saved = null; tellTonight();
  cancelPicture?.(); cancelPicture = null;
  endDuel(); if (RUN.seed) useMine();
  litN = 0; stage.fire.reset(); stage.resetStreet(); hideLamps(); scroll = 0; neck.reset(); stage.viewTarget = 0; now = 0; pointer = null; held = false;
  show('title');
}
function setTarget(x) {
  const half = Math.min(innerWidth, 620) * .4;
  target = Math.max(-1, Math.min(1, (x - innerWidth / 2) / half));
}
function release() {
  if (!held) return;
  held = false; pointer = null;
  if (act === 'duel') { if (screen !== 'play' || !duel.can(0)) return; duel.fired = true; }
  else if (screen !== 'play' || act !== 'run' || runTime < 0) return;
  const breath = Math.min(1, .35 + .65 * (now - lastBlast) / T.breathSeconds);
  const power = neck.firePower() * (.6 + .4 * breath);
  lastBlast = now;
  const seen = assist && performance.now() - goldAt < (practice ? 380 : 220);      // 慣れるまでは、金色を見て離せば成功
  const h = duel ? {} : heat.release(seen ? Math.max(neck.lunge, HEAT.good[RUN.kind]) : neck.lunge); big = h.big ? HEAT.big : null;
  if (!duel) {
    const s = S(); showHeat(h); stage.crowd.base = heat.level * .3;
    if (h.big) { sound.play('big', .9); sound.play('cheer', .85, 1.05, sound.time(.3)); }
    else if (h.up) sound.play('cheer', .1 + .3 * heat.level, 1 + Math.random() * .12, sound.time(.35));
    if (h.up) { say(h.big ? s.bigFire : s.now, h.big ? 'big' : 'good'); if (taught < SLOW.until) { store.set('taught', ++taught); showDone(); if (practice) treat = now + .5; if (taught >= SLOW.until) assist = false; } }
    else { const out = neck.headVel * Math.sin(neck.head); say(out > 0 ? (neck.lunge > out * 1.02 ? s.late : s.early) : Math.abs(neck.head) > .5 ? s.late : s.early, 'miss'); }
    if (h.down) { stage.crowd.goal = 0; sound.play('creak', .25, .7); }
  }
  blow((seen ? Math.max(power, 13) : power) * (duel ? 1 : heat.boost) * (big ? big.power : 1), breath);
  twinAt = T.twin ? now + T.twin : 0;
  if (navigator.vibrate) navigator.vibrate(Math.round(12 + power));
}
let big = null;
// ── 目標と、離す合図 ──
// 初めての人の練習。3回うまく離すまで時間を進めず、金色の間だけ動きをゆっくりにする
let practice = false, assist = false, slow = 1, slowLeft = 0, treat = 0, stay = 0, goldAt = -1e4;
function showDone() { [...$('done').children].forEach((x, i) => x.classList.toggle('on', i < taught)); }
function teach(gold) {
  const n = !held ? 0 : gold ? 2 : 1; [...$('learn').querySelectorAll('li')].forEach((x, i) => x.classList.toggle('on', i === n));
  const e = $('say');
  if (gold && held) { goldAt = performance.now(); if (!e.classList.contains('go')) { e.textContent = S().letgo; e.className = 'go'; if (navigator.vibrate) navigator.vibrate(20); } place(e, 112); }
  else if (e.classList.contains('go')) e.className = '';
}
// 練習でうまく離せたら、火の向かう側の提灯を1つともす
function treatLamp() {
  const side = Math.sign(neck.head) || 1, l = stage.street.lamps.filter((q) => !q.lit && q.z - scroll < 16).sort((a, b) => (Math.abs(a.x - side * 3) + (a.z - scroll) * .6) - (Math.abs(b.x - side * 3) + (b.z - scroll) * .6))[0];
  if (l) { l.lit = true; l.at = now; lampLit(l, 0); }
}
function lampLit(l, slope, hits = 1) {
  litN++; showLamps(); if (litN === goal) { say(S().cleared, 'big'); sound.play('big', .7); sound.play('cheer', .7); stage.crowd.cheer(1, 0); }
  sound.lamp(hits, l.x * .1);
  stage.fire.burst(now, { x: l.x, y: l.y + slope * (l.z - scroll), z: l.z - scroll });
}
let lungeWas = 0, lungeTop = 0, goal = 0, taught = +store.get('taught') || 0, head2 = null, coached = '';
const goalNow = () => GOALS[Math.min(GOALS.length - 1, Math.max(0, Math.floor(+store.get('goal') || 0)))];
function showLamps() {
  $('lamps').querySelector('b').textContent = litN; $('lamps').querySelector('span').textContent = ` / ${goal}`;
  $('lamps').classList.toggle('done', litN >= goal);
}
function coach(t) { if (t === coached) return; coached = t; if (t) $('coach').textContent = t; $('coach').classList.toggle('on', !!t); }
// 言葉は頭の上に出す。上の表示に重なるほど低い画面では、頭の横（画面の中央寄り）に出す
function place(e, up) {
  if (!head2) return; let { x, y } = head2; const size = parseFloat(getComputedStyle(e).fontSize);
  if (y - up - size > 100) y -= up; else { const g = document.createRange(); g.selectNodeContents(e); x += (x > innerWidth / 2 ? -1 : 1) * (84 + g.getBoundingClientRect().width / 2); y += size * .4; }
  e.style.transform = `translate(${x}px,${y}px)`;
}
function say(t, kind) { const e = $('say'); e.className = ''; e.textContent = t; void e.offsetWidth; e.className = `on ${kind}`; place(e, 92); }
// 首が外へ向かう勢いを、頭のまわりの輪で見せる。金色のうちに離すと🔥が増える
function cue() {
  const on = act === 'run' && runTime >= 0 || act === 'duel' && duel.can(0), need = HEAT.good[RUN.kind], r = $('ring');
  head2 ??= stage.serpent.mouth.clone(); head2.copy(stage.serpent.mouth).project(stage.camera);
  head2.x = Math.min(innerWidth - 70, Math.max(70, (head2.x + 1) / 2 * innerWidth)); head2.y = Math.max(130, (1 - head2.y) / 2 * innerHeight - 10);
  r.classList.toggle('on', on && held);
  if (on && held) {
    // つく基準より、保つ基準を低くしてちらつきを防ぐ。勢いが落ち始めたら消し、次に乗るまでつけない
    const L = neck.lunge, was = r.classList.contains('gold'), up = L > lungeWas; lungeTop = was ? Math.max(lungeTop, L) : L; lungeWas = L;
    const gold = L >= need * HEAT.cue * (was ? .8 : 1) && (was ? L >= need || L >= lungeTop * .9 : up);
    r.style.transform = `translate(${head2.x}px,${head2.y}px)`; r.classList.toggle('gold', gold);
    r.lastElementChild.style.strokeDasharray = `${gold ? 100 : Math.min(100, 100 * neck.lunge / (need * HEAT.cue))} 100`;
  }
  if (practice && taught >= 3 && now > lastBlast + .8) { practice = false; stay = now + 2.4; $('learn').classList.remove('teach'); $('hint').classList.add('off'); }
  if (assist) teach(r.classList.contains('gold') && held); if (practice && !held && now > lastBlast + 1) $('hint').classList.remove('off');
  const s = S(), early = act === 'run' && (practice ? false : stay ? now < stay : runTime < 2.2);
  coach(duel || act !== 'run' ? '' : early ? s.goal.replace('{n}', goal) : taught >= 3 ? '' : held ? s.coach : lastBlast < 0 ? (isTouch ? s.t1 : s.p1) : s.coach);
}
function showHeat(h = {}) {
  const e = $('heat'), n = heat.n, on = n && n % HEAT.every === 0 ? HEAT.every : n % HEAT.every;
  [...e.querySelectorAll('i')].forEach((x, i) => x.classList.toggle('on', i < on));
  if (n) e.querySelector('b').textContent = n;
  e.classList.toggle('on', n > 0); e.classList.toggle('next', n % HEAT.every === HEAT.every - 1);
  e.classList.remove('pop', 'big'); if (h.up) { void e.offsetWidth; e.classList.add(h.big ? 'big' : 'pop'); }
}
function showStreak(n, best) { $('streak').hidden = !(n > 0); $('streak').querySelector('b').textContent = n; $('streak').querySelector('i').hidden = !best; }
function blow(power, breath) {
  stage.fire.start(now, power, breath, 0, T, big); stage.crowd.cheer(duel ? (power - 6) / 11 : big ? 1 : .25 + heat.level * .6);
  sound.blast(power, Math.sin(neck.head) * .5);
}
const ready = () => act === 'run' || act === 'duel' || (act === 'bite' && now - actAt > 2);
function grab() { if (!ready()) return; held = true; if (runTime >= 0) $('hint').classList.add('off'); }

// ── 軒先 ──
const shelf = new Shelf(store), eave = new Eave(shelf);
let given = null, eaveL = null, eaveT = 0, drag = null, down = null;
const partName = (id) => `${S().k[Math.floor(id / PARTS)]} · ${S().parts[id % PARTS]}`;
for (let i = 0; i < TOTAL; i++) { const b = document.createElement('button'); b.append(icon(i, 56)); b.onclick = () => useItem(i); $('tray').append(b); }
function tellEave() {
  $('owned').textContent = `${shelf.own.length} / ${TOTAL}`;
  [...$('tray').children].forEach((b, i) => {
    const has = shelf.own.includes(i); b.disabled = !has; b.setAttribute('aria-pressed', shelf.slots.includes(i));
    b.setAttribute('aria-label', has ? partName(i) : '?');
  });
  if (given !== null) $('giftName').textContent = partName(given);
}
// 遊び終えるごとに、その大蛇の部位を1つもらう
function gift(kind) {
  given = shelf.give(kind); $('gift').hidden = given === null;
  if (given !== null) $('giftIcon').replaceChildren(icon(given, 46));
  tellEave();
}
function useItem(id) {
  const r = shelf.toggle(id);
  if (r >= 0) { eave.nudge(r); sound.play('lit', .5); } else sound.play('ka', .3, .8);
  tellEave();
}
function openEave() { drag = down = null; if (given !== null) { const i = shelf.slots.indexOf(given); if (i >= 0) eave.nudge(i, 3.5); } tellEave(); show('eave'); }
function eaveFrame(ms) {
  const dt = Math.min(ms / 1000, .05), cv = $('house'), r = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
  eaveT += dt; for (let s = dt; s > 0; s -= STEP) eave.step(Math.min(s, STEP));
  if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  const q = document.querySelector('#eave .panel').getBoundingClientRect(), g = cv.getContext('2d');
  const box = q.width < w * .6 ? (q.left < w - q.right ? [q.right, 0, w - q.right, h] : [0, 0, q.left, h]) : [0, 0, w, q.top];
  g.setTransform(r, 0, 0, r, 0, 0); eaveL = eave.draw(g, [w, h], box, eaveT, gentle, drag);
}
// 吊るした飾りは、触れると揺れ、引いて別の釘へ移せる
$('house').addEventListener('pointerdown', (e) => {
  if (down || !eaveL) return; const i = eave.hit(eaveL, e.clientX, e.clientY);
  if (i >= 0 && shelf.slots[i] !== null) { down = { id: e.pointerId, i, x: e.clientX, y: e.clientY }; $('house').setPointerCapture(e.pointerId); }
});
$('house').addEventListener('pointermove', (e) => {
  if (!down || e.pointerId !== down.id) return;
  if (drag || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) drag = { from: down.i, x: e.clientX, y: e.clientY };
});
const drop = (e) => {
  if (!down || e.pointerId !== down.id) return;
  if (!drag) { eave.nudge(down.i, e.clientX < eaveL.hook(down.i).x ? 3 : -3); sound.play('bell', .25, 1.1 + Math.random() * .2); }
  else if (e.type === 'pointerup') { const j = eave.hit(eaveL, e.clientX, e.clientY); if (j >= 0 && j !== down.i) { shelf.move(down.i, j); eave.nudge(j); sound.play('ka', .3); } }
  down = drag = null;
};
$('house').addEventListener('pointerup', drop); $('house').addEventListener('pointercancel', drop);

// ── 競演 ──
const lookOf = (k) => { const v = store.get('duel' + k); return v !== null && +v >= 0 && +v < KINDS.length ? Math.floor(+v) : k === 'Me' ? RUN.kind : 1; };
const levelNow = () => Math.max(1, Math.min(5, Math.floor(+store.get('duelLevel') || 1)));
function tellDuel() {
  const s = LANGS[lang];
  for (const [id, n] of [['duelMe', lookOf('Me')], ['duelFoe', lookOf('Foe')]]) {
    [...$(id).children].forEach((b, i) => { b.setAttribute('aria-checked', i === n); b.setAttribute('aria-label', `${s.k[i]}: ${s.kd[i]}`); });
    const b = document.createElement('b'); b.textContent = s.k[n]; $(id + 'Text').replaceChildren(b);
  }
  const l = levelNow(); $('level').textContent = '★'.repeat(l) + '☆'.repeat(5 - l); $('level').setAttribute('aria-label', `${l} / 5`);
  if (duel) tellVerdict();
}
function tellVerdict() {
  const r = duel.result(), s = S();
  $('verdict').textContent = r.win > 0 ? s.win : r.win < 0 ? s.lose : s.draw;
  document.querySelector('#duelScore .me').textContent = r.me + '%'; document.querySelector('#duelScore .foe').textContent = r.foe + '%';
}
function openDuel() {
  const k = lookOf('Me'), other = k !== RUN.kind;
  setRun(k, 0); tellChoice(); if (other) stage.setSerpent();
  stage.setStreet(); hideLamps(); tellDuel(); show('duel');
}
function startDuel() {
  startRun(); hideLamps();
  setDuel(lookOf('Me')); act = 'duel'; runTime = 0;
  duel = new Duel(levelNow()); foe = new Neck(tuneOf(lookOf('Foe'))); foe.kind = lookOf('Foe'); foeFlame = foeTwin = 0;
  stage.setDuel(foe.kind); neck.reset(); stage.fire.trailMin = 1;      // 回数が少ないので、光の跡は減らさない
  $('versus').hidden = false; $('play').classList.add('duel'); showSky(); showTurn();
}
function endDuel() {
  if (!duel) return;
  const k = pickOf('kind', KINDS.length), other = k !== RUN.kind;
  duel = foe = null; stage.setDuel(null); stage.fire.trailMin = 0; act = 'run';
  setRun(k, pickOf('street', STREETS.length)); tellChoice(); if (other) stage.setSerpent(); stage.setStreet(); hideLamps();
  $('versus').hidden = true; $('play').classList.remove('duel'); $('turn').classList.remove('on');
}
function showSky() {
  ['me', 'foe'].forEach((n, i) => { const v = duel.sky.percent(i); $(n + 'P').textContent = v + '%'; $(n + 'Bar').style.transform = `scaleX(${v / 100})`; });
}
function showTurn() {
  const w = duel.who;
  document.querySelector('#versus .me').classList.toggle('on', w === 0); document.querySelector('#versus .foe').classList.toggle('on', w === 1);
}
const foeSide = () => foe.headVel * Math.cos(foe.head) * foe.tune.fireInherit, foeForce = () => -foe.tune.curl * Math.sin(foe.head);
function foeBlow() {
  const p = foe.firePower(); stage.fire.start(now, p, 1, 1, foe.tune); stage.crowd.cheer((p - 6) / 13); sound.blast(p * .8, .5);
}
// 1/120秒ごと。相手の首と火
const fd = {};
function duelStep() {
  foe.step(STEP, duel.over ? null : duel.pull());
  if (act === 'duel' && duel.decide(foe, () => {
    const p = foe.firePower(), m = stage.foe.mouth; foe.fireDir(fd);
    return duel.sky.paint(1, [[m.x, m.y, fd.x * p + foeSide(), fd.y * p, 0, Math.round(foeForce() * 4) / 4]], foe.tune.fireSpread, false);
  })) { duel.fired = true; foeBlow(); foeTwin = foe.tune.twin ? now + foe.tune.twin : 0; }
  if (foeTwin && now >= foeTwin) { foeTwin = 0; foeBlow(); }
  if (stage.fire.on(1)) { foe.fireDir(fd); foeFlame = stage.fire.emit(now, STEP, stage.foe.mouth, fd, foeSide(), foeForce(), 1); } else foeFlame *= Math.exp(-STEP * 7);
}
function duelFrame(dt) {
  if (act === 'duel' && duel.step(dt)) {
    showTurn();
    if (duel.over) { act = 'duelWait'; actAt = now + 2.2; if (held) { held = false; pointer = null; } sound.stopDrum(); $('hint').classList.add('off'); }
    else sound.play(duel.who === 0 ? 'bell' : 'don', .4);
  }
  // 吹き終えた火を、夜空の広さに数える
  for (const b of stage.fire.blasts) if (!b.painted && !stage.fire.now.includes(b)) {
    b.painted = true; const n = duel.sky.paint(b.who, b.samples, b.spread); showSky();
    if (n > 25) sound.play('cheer', b.who ? .22 : .4, 1 + Math.random() * .1);
  }
  const mine = act === 'duel' && duel.can(0);
  $('turn').classList.toggle('on', mine);
  $('versus').children[0].lastElementChild.style.transform = `scaleX(${mine ? duel.left : 0})`;
  $('versus').children[1].lastElementChild.style.transform = `scaleX(${duel.can(1) ? duel.left : 0})`;
  if (act === 'duelWait' && now > actAt) {
    act = 'duelEnd'; stage.crowd.cheer(1, 0); actAt = now + 1.8; sound.play('big', 1); sound.play('cheer', .9); sound.musicVolume(.3);
  } else if (act === 'duelEnd' && now > actAt) {
    // 勝つと相手が1つ強く、負けると1つ弱くなる
    store.set('duelLevel', Math.max(1, Math.min(5, duel.level + duel.result().win)));
    tellDuel(); finish(); return true;
  }
  return false;
}

// ── 最後の「かませ」 ──
function startBite() {
  ask = ''; $('heat').classList.remove('on'); act = 'bite'; actAt = now; jaw = new Jaw(); held = false; pointer = null; keys = 0; twinAt = 0;
  stage.closeTarget = 1; stage.people.root.visible = true; stage.people.last = '';
  sound.stopDrum(); sound.play('big', 1); sound.play('cheer', .5); sound.musicVolume(.16);
  $('cap').classList.add('on'); $('hint').className = 'off press';
}
function bite(dt) {
  const t = now - actAt;
  if (!jaw.touched) {
    if (t > 2 && !held && jaw.close < .02) $('hint').classList.remove('off');
    if (t > 2) for (let s = dt; s > 0; s -= STEP) jaw.step(Math.min(s, STEP), held);
    if (t > 2 + KAMASE.seconds && !jaw.touched) jaw.touched = { none: true, luck: 1 };
    if (jaw.touched) {
      touchAt = now; luck = jaw.touched.luck; held = false; pointer = null;
      $('hint').classList.add('off'); $('cap').classList.remove('on');
      if (jaw.touched.fast) { sound.play('ka', 1, .6); sound.play('creak', .6); sound.play('coo', .5, 1, sound.time(.7)); sound.play('cheer', .35, 1.25, sound.time(1)); }
      else if (jaw.touched.none) sound.play('coo', .5);
      else { sound.musicVolume(.05); sound.play('don', .4); stage.crowd.cheer(.3 + luck * .14, 1.1); sound.play('cry', .35 + luck * .1, .94 + luck * .02, sound.time(.12)); sound.play('cheer', .12 * luck, 1, sound.time(1.2)); sound.play('coo', .4, 1.1, sound.time(3)); }
    }
  }
  const since = jaw.touched ? now - touchAt : 0;
  if (since > 3.6 && !ask && NATIVE && luck <= REDO.under && redos < REDO.max && Ads.canReward) { ask = 'open'; askUntil = now + REDO.seconds; $('redo').hidden = false; }
  if (ask === 'open') { $('redoBar').style.transform = `scaleX(${Math.max(0, askUntil - now) / REDO.seconds})`; if (now > askUntil) closeAsk(); }
  const over = since > 3.6 && (!ask || ask === 'done');
  bow += ((over ? 0 : t > .4 ? 1 : 0) - bow) * (1 - Math.exp(-dt * 3));
  if (since > .8) jaw.close += (0 - jaw.close) * (1 - Math.exp(-dt * 2.5));     // 触れたあとは、すぐ口を開く
  if (over) {
    act = 'end'; ending = now + 2.7; stage.closeTarget = 0;
    sound.play('big', 1); sound.play('cheer', .8); sound.musicVolume(.3);
  }
}

const closeAsk = () => { ask = 'done'; $('redo').hidden = true; };
$('redoNo').onclick = closeAsk;
$('redoGo').onclick = async () => {
  if (ask !== 'open') return;
  ask = 'ad'; $('redo').hidden = true;
  if (await Ads.reward()) { redos++; luck = 1; startBite(); } else ask = 'done';       // 途中で閉じたときは、そのまま先へ
};

// ── 一時停止（アプリだけ）──
function setPause(on) {
  paused = on; $('pause').hidden = !on;
  if (on) { pointer = null; held = false; keys = 0; sound.suspend(); } else if (screen !== 'load') sound.unlock();
  if (screen === 'play') Ads.banner(on);
}
$('resume').onclick = () => Ads.then(() => setPause(false));
$('quit').onclick = () => Ads.then(toTitle);

addEventListener('pointerdown', (e) => {
  if (screen !== 'play' || paused || ask || pointer !== null || !ready() || e.button > 0 || ending) return;
  pointer = e.pointerId; setTarget(e.clientX); grab();
});
addEventListener('pointermove', (e) => { if (e.pointerId === pointer) setTarget(e.clientX); });
addEventListener('pointerup', (e) => { if (e.pointerId === pointer) release(); });
addEventListener('pointercancel', (e) => { if (e.pointerId === pointer) { pointer = null; held = false; } });
addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (screen !== 'play' || ending || paused || ask) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); keys = target = e.key === 'ArrowLeft' ? -1 : 1; grab(); }
  if (e.key === ' ' && act === 'bite') { e.preventDefault(); if (!e.repeat) grab(); return; }
  if (e.key === ' ' && !e.repeat) { e.preventDefault(); const k = keys; held = true; release(); if (k) held = true; }
});
addEventListener('keyup', (e) => {
  if (e.key === ' ' && act === 'bite' && pointer === null) held = false;
  if ((e.key === 'ArrowLeft' && keys < 0) || (e.key === 'ArrowRight' && keys > 0)) { keys = 0; if (pointer === null) held = false; }
});

// ── 今夜の通り ──
function tellTonight() {
  const t = tonight(), s = S(), n = nights();
  $('tonightDone').hidden = !n[t.day];
  $('tonightDay').textContent = dayLabel(t.day, lang);
  const b = document.createElement('b'), c = document.createElement('span');
  b.textContent = `${s.k[t.kind]} × ${s.r[t.street]}`; c.textContent = `${s.kd[t.kind]} / ${s.rd[t.street]}`;
  $('tonightWhat').replaceChildren(b, c);
  // この7日間。遊んだ夜は、ともした数だけ明るい
  const week = Array.from({ length: 7 }, (_, i) => n[t.day - 6 + i] || null);
  $('nights').innerHTML = week.map((v) => LAMP(v ? v[0] / v[1] : null)).join('');
  $('nights').setAttribute('aria-label', `${week.filter(Boolean).length} / 7`);
}
function tellAgain() { $('again').textContent = RUN.seed || saved ? S().start : S().again; }
function useRun(k, r, seed) {
  const kind = k !== RUN.kind; setRun(k, r, seed); tellChoice();
  if (kind) stage.setSerpent();
  stage.setStreet(); hideLamps(); litN = 0;
}
const useMine = () => useRun(pickOf('kind', KINDS.length), pickOf('street', STREETS.length), 0);
function openTonight() {
  const t = tonight(), old = nights()[t.day];
  tellTonight();
  if (old) { showSaved(t, old); return; }
  useRun(t.kind, t.street, t.seed); show('tonight');
}
function clock() {
  const m = Math.max(0, Math.ceil(untilNext() / 60000));
  $('nextTime').textContent = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}
setInterval(() => { if (!$('nextIn').hidden) clock(); }, 10000);
function score(lit, of, l, streak = 0, best = false, again = 0) {
  $('redone').hidden = !again; $('redone').textContent = `${S().redone} ${again}`;
  showStreak(streak, best);
  $('count').textContent = `${lit} / ${of}`;
  $('luck').textContent = '●'.repeat(l) + '○'.repeat(5 - l); $('luck').setAttribute('aria-label', `${l} / 5`);
}
// 遊び終えた夜は、その絵をもう一度見られる
function showSaved(t, [lit, of, l, st = 0, re = 0]) {
  cancelPicture?.(); cancelPicture = null;
  $('goal').hidden = true; $('duelScore').hidden = true; $('runScore').hidden = false; $('gift').hidden = true;
  saved = { ...t, lit, of, luck: l, streak: st, redos: re }; blob = null; $('save').disabled = true;
  score(lit, of, l, st, false, re); tellAgain(); $('nextIn').hidden = false; clock(); show('result');
  const cv = $('picture'), src = store.get('nightPicture'), im = new Image(), me = saved;
  cv.width = 1080; cv.height = 1180;
  if (src) { im.onload = () => { if (saved !== me) return; cv.getContext('2d').drawImage(im, 0, 0); cv.toBlob((b) => { if (saved === me) { blob = b; $('save').disabled = !b; } }, 'image/png'); }; im.src = src; }
}
function keepNight() {
  const n = nights(); if (n[RUN.seed]) return;
  n[RUN.seed] = [litN, stage.street.lamps.length, luck, heat.best, redos];
  for (const k of Object.keys(n)) if (k < RUN.seed - 60) delete n[k];
  store.set('nights', JSON.stringify(n)); store.set('nightPicture', '');
  tellTonight();
}

function finish() {
  saved = null; tellAgain(); $('nextIn').hidden = !RUN.seed; clock();
  gift(RUN.kind);
  $('goal').hidden = true; $('duelScore').hidden = !duel; $('runScore').hidden = !!duel;
  if (RUN.seed) keepNight();
  sound.play('bell', .25, .8); sound.musicVolume(.2);
  show('result');
  const s = S(), font = getComputedStyle($('titleText')).fontFamily;
  blob = null; $('save').disabled = true;
  if (!duel) { newBest = heat.best > (+store.get('streak') || 0); if (newBest) store.set('streak', heat.best); }
  score(litN, stage.street.lamps.length, luck, heat.best, newBest, redos);
  if (!duel) {
    const ok = litN >= goal, s2 = S();
    $('goal').hidden = false; $('goal').className = ok ? '' : 'miss';
    if (ok && !RUN.seed) store.set('goal', Math.min(GOALS.length - 1, GOALS.indexOf(goal) + 1));
    $('goal').textContent = ok ? `✓ ${s2.cleared}${!RUN.seed && goal < GOALS.at(-1) ? `　→ ${s2.goal.replace('{n}', goalNow())}` : ''}` : s2.left.replace('{n}', goal - litN);
  }
  const cv = $('picture');
  cancelPicture = makePicture(cv, stage.fire.blasts, duel ? [] : stage.street.lamps, scroll, { title: s.title, rtl: s.rtl, font }, gentle, () => {
    if (RUN.seed) store.set('nightPicture', cv.toDataURL('image/jpeg', .82));
    cv.toBlob((b) => { blob = b; $('save').disabled = !b; }, 'image/png');
  });
}

let last = 0, acc = 0, demo = 0, skip = false;
const STEP = 1 / 120;
function frame(ms) {
  requestAnimationFrame(frame);
  const raw = ms - last; last = ms;
  if (document.hidden || paused || Ads.showing) return;
  sound.tick(screen === 'result' ? 0 : Math.abs(neck.headVel) * (screen === 'play' ? 1 : 0));
  if (screen === 'eave') { eaveFrame(raw); return; }
  if (screen === 'result' || screen === 'load') return;      // 絵を見ている間は3Dを止めて電池を守る
  if (stage.half && !skip && raw < 24) { skip = true; last -= raw; return; }
  skip = false;
  if (raw < 250) stage.adapt(raw);
  // 練習では、離し時を見のがさないよう、金色の間をゆっくりにする
  const gold = assist && held && screen === 'play' && $('ring').classList.contains('gold') && $('ring').classList.contains('on');
  slowLeft = gold ? slowLeft - raw / 1000 : Math.min(SLOW.seconds, slowLeft + raw / 1000); slow += ((gold && slowLeft > 0 ? practice ? SLOW.speed : SLOW.after : 1) - slow) * .4;
  const dt = Math.min(raw / 1000, .05) * slow;

  let tgt = null;
  if (screen === 'title' || screen === 'select' || screen === 'tonight' || screen === 'duel') { demo += dt; tgt = Math.sin(demo * Math.PI / beatSeconds() * .5) * .75; }
  else if (held && (act === 'run' || act === 'duel')) tgt = target;
  const slope = screen === 'play' ? slopeAt(runTime) : 0, wind = windAt(Math.max(0, runTime));
  T.reach = RUN.reach * (1 - 3 * slope);        // 上りは首が重く、下りは軽い

  acc += dt;
  while (acc >= STEP) {
    acc -= STEP; now += STEP;
    neck.step(STEP, tgt);
    if (duel) duelStep();
    if (twinAt && now >= twinAt) { twinAt = 0; blow(neck.firePower(), 1); }
    if (stage.fire.burning) {
      neck.fireDir(dir);
      flame = stage.fire.emit(now, STEP, stage.serpent.mouth, dir, neck.headVel * Math.cos(neck.head) * T.fireInherit, wind - T.curl * Math.sin(neck.head));
    } else flame *= Math.exp(-STEP * 7);
  }

  if (screen === 'play' && duel) { if (duelFrame(dt)) return; }
  if (screen === 'play') {
    if (duel) { /* 上で済み */ }
    else if (act === 'run') {
      runTime = practice ? Math.min(SLOW.wait, runTime + dt) : runTime + dt;
      if (treat && now >= treat) { treat = 0; treatLamp(); }
      $('timeBar').style.transform = `scaleX(${Math.max(0, 1 - Math.max(0, runTime) / T.playSeconds)})`;
      const sc = sections(); sound.part = runTime < sc.mid ? 0 : runTime < sc.plaza ? 1 : 2;
      scroll = travelled(runTime);
      if (runTime >= T.playSeconds) { if (held) release(); act = 'wait'; actAt = now + (stage.fire.burning ? 1.5 : .4); }
    } else if (act === 'wait') { if (now > actAt) startBite(); }
    else if (act === 'bite') bite(dt);
    else { bow *= Math.exp(-dt * 3); if (now > ending) { finish(); return; } }
    if (!duel) litBy(stage.street.lamps, stage.fire.blasts, now, scroll, stage.camera.position, (l, b) => lampLit(l, slope, b.hits), slope);
    // 勢いがいちばん乗った瞬間に、拍子木が鳴る。見なくても離す時が分かる
    const push = Math.max(0, neck.headVel * Math.sin(neck.head));
    if (held && (!duel || duel.can(0)) && push < prevPush && prevPush > 1.3 && now > cueAt) { cueAt = now + .4; sound.play('ka', Math.min(.75, prevPush * .22), .72); }
    prevPush = push;
    // 大きく振って折り返すとき、木がきしむ
    if (Math.sign(neck.vel) !== Math.sign(prevVel) && Math.abs(neck.angle) > .6 && now > creakAt) {
      creakAt = now + .5; sound.play('creak', Math.min(.5, (Math.abs(neck.angle) - .5) * .5), .85 + Math.random() * .25);
    }
    prevVel = neck.vel;
  }

  const sp = stage.serpent, k = gentle ? .4 : 1; let flameAt = sp.mouth, lit = flame;
  sp.pose(neck.angle, neck.head, neck.headVel, neck.accel, held, dt, flame, Math.min(1, neck.lunge / 3), bow, jaw ? jaw.close : 0);
  if (jaw && stage.people.root.visible) stage.people.update(sp.lips, now - actAt, jaw.touched, act === 'end' ? 9 : now - touchAt);
  if (duel) {
    stage.showSkyMap(duel.sky.cells, dt);
    stage.foe.pose(foe.angle, foe.head, foe.headVel, foe.accel, !duel.over, dt, foeFlame, Math.min(1, foe.lunge / 3)); stage.foe.glow(foeFlame, gentle);
    if (foeFlame > flame) { flameAt = stage.foe.mouth; lit = foeFlame; }
  }
  stage.fire.scroll = scroll; stage.moveStreet(scroll, now, ending ? 1 : 0, slope, wind);
  sp.glow(flame, gentle);
  stage.glow.value = lit * (gentle ? .25 : 1) + .3 * litCount() / stage.street.lamps.length;
  stage.fireLight.intensity = lit * 105 * k; stage.fireLight.color.setHex(flameAt === sp.mouth ? 0xff8a3a : 0x4a9cff);
  stage.fireLight.position.copy(flameAt); stage.fireLight.position.y += 2; stage.fireLight.position.z += 2;
  const u = stage.fire.u;
  stage.streetU.uFire.value.copy(sp.mouth); u.uSlope.value = slope;
  u.uTime.value = now; u.uScroll.value = scroll; u.uGain.value = gentle ? .5 : 1; u.uLit.value = lit * k;
  stage.place(dt, sp.mouth.x, lit);
  if (screen === 'play') cue();
  if (ending) stage.crowd.cheer(1, 0);
  stage.movePullers(dt, now, scroll !== prevScroll); prevScroll = scroll;
  stage.moveCrowd(dt, now, scroll, lit * k, flameAt, flameAt === sp.mouth ? 0xff8f3a : 0x4a9cff);
  stage.render();
}

// ── シェア ──
const toast = (m) => { const t = $('toast'); t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 1800); };
$('share').onclick = async () => {
  const w0 = saved || { ...RUN, luck, streak: heat.best, redos, day: RUN.seed }, night = w0.day ? `${S().tonight}（${dayLabel(w0.day, lang)}）\n` : '';
  const r = duel && duel.result();
  const text = r ? `${S().duel}：${$('verdict').textContent}\n${S().k[RUN.kind]} ${r.me}% – ${r.foe}% ${S().k[foe.kind]}\n${S().title} #techgym\n${GAME_URL}` : `${night}${S().shareText}\n🏮 ${$('count').textContent}　😭 ${w0.luck} / 5${w0.redos ? ` (${S().redone} ${w0.redos})` : ''}${w0.streak ? `　🔥 ${w0.streak}` : ''}\n${S().k[w0.kind]} × ${S().r[w0.street]}\n${S().title} #techgym\n${GAME_URL}`;
  send(text, blob);
};
async function send(text, img) {
  if (NATIVE) { shareNative(text, img); return; }
  const file = img && new File([img], img.type === 'image/jpeg' ? 'daija.jpg' : 'daija.png', { type: img.type });
  if (navigator.share && isTouch) {
    // 画像と一緒だと URL を落とすアプリがあるので、URL は文の中に入れる
    const withFile = file && navigator.canShare?.({ files: [file] });
    try { await navigator.share(withFile ? { text, files: [file] } : { text }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const w = open('https://x.com/intent/tweet?text=' + encodeURIComponent(text), '_blank', 'noopener');
  if (!w) navigator.clipboard?.writeText(text).then(() => toast(S().copied)).catch(() => {});
}
$('save').onclick = async () => {
  if (!blob) return;
  if (NATIVE) { if (await saveNative(blob)) toast('✓'); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'daija.png'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('start').onclick = (e) => { e.currentTarget.blur(); sound.unlock(); show('select'); };
$('kinds').onclick = (e) => { const b = e.target.closest('button'); if (b) choose(+b.dataset.i, RUN.street); };
$('roads').onclick = (e) => { const b = e.target.closest('button'); if (b) choose(RUN.kind, +b.dataset.i); };
$('go').onclick = (e) => { e.currentTarget.blur(); Ads.then(startRun); };
$('again').onclick = (e) => { e.currentTarget.blur(); if (duel) Ads.then(startDuel); else if (RUN.seed || saved) { toTitle(); show('select'); } else Ads.then(startRun); };
$('eaveBtn').onclick = (e) => { e.currentTarget.blur(); sound.unlock(); given = null; openEave(); };
$('gift').onclick = (e) => { e.currentTarget.blur(); const g = given; toTitle(); given = g; openEave(); fromResult = true; };
$('eaveBack').onclick = () => { if (fromResult) Ads.then(toTitle); else toTitle(); };
// 押した直後でないと共有できない端末があるため、待たずに絵を作る
$('eaveShare').onclick = () => {
  const s = S(), cv = eave.picture(s.title, getComputedStyle($('titleText')).fontFamily, s.rtl), b = atob(cv.toDataURL('image/jpeg', .9).split(',')[1]);
  const img = new Blob([Uint8Array.from(b, (c) => c.charCodeAt(0))], { type: 'image/jpeg' });
  send(`${s.eave} ${shelf.own.length} / ${TOTAL}\n${s.title} #techgym\n${GAME_URL}`, img);
};
$('duelBtn').onclick = (e) => { e.currentTarget.blur(); sound.unlock(); openDuel(); };
$('duelMe').onclick = (e) => { const b = e.target.closest('button'); if (b) { store.set('duelMe', b.dataset.i); openDuel(); sound.play('ka', .4, 1.2); } };
$('duelFoe').onclick = (e) => { const b = e.target.closest('button'); if (b) { store.set('duelFoe', b.dataset.i); tellDuel(); sound.play('ka', .4, .9); } };
$('duelGo').onclick = (e) => { e.currentTarget.blur(); Ads.then(startDuel); };
$('duelBack').onclick = () => { useMine(); toTitle(); };
$('tonightBtn').onclick = (e) => { e.currentTarget.blur(); sound.unlock(); openTonight(); };
$('tonightGo').onclick = (e) => { e.currentTarget.blur(); if (dayNumber() !== RUN.seed) { useMine(); openTonight(); } else Ads.then(startRun); };
$('tonightBack').onclick = toTitle;
$('home').onclick = () => Ads.then(toTitle);
$('howBtn').onclick = () => $('how').showModal();
$('setBtn').onclick = () => $('settings').showModal();
document.querySelectorAll('dialog').forEach((d) => {
  const shut = () => { d.close(); if (d.id === 'how') Ads.then(() => {}); };
  d.shut = shut; d.querySelector('.closeDlg').onclick = shut;
  d.onclick = (e) => { if (e.target === d) shut(); };
});

// ── アプリ ──
if (NATIVE) {
  $('appInfo').hidden = false; $('version').textContent = APP_VERSION; $('adset').onclick = () => Ads.privacyForm();
  Ads.start(() => { if (!paused && !document.hidden && screen !== 'load') sound.unlock(); }).then((need) => { $('adset').hidden = !need; });
  // 戻るボタン。遊んでいる間は一時停止、題名と結果ではアプリを終える
  plugin('App')?.addListener('backButton', () => {
    const d = document.querySelector('dialog[open]');
    if (Ads.showing || held) return;               // 端から首を振ったときに、止まらないように
    if (d) d.shut();
    else if (paused) $('quit').click();
    else if (ask === 'open') closeAsk();
    else if (screen === 'play') setPause(true);
    else if (screen === 'title' || screen === 'result' || screen === 'load') plugin('App').exitApp();
    else if (screen === 'select') toTitle();
    else $({ tonight: 'tonightBack', duel: 'duelBack', eave: 'eaveBack' }[screen]).click();
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { sound.suspend(); if (screen === 'play') { pointer = null; held = false; keys = 0; if (NATIVE && !Ads.showing && !paused) setPause(true); } }
  else { if (screen !== 'load' && !paused && !Ads.showing) sound.unlock(); if (screen === 'title') tellTonight(); }
});
addEventListener('pointerup', () => {
  if (screen === 'load' || paused || Ads.showing) return;
  sound.unlock();
  if (screen === 'title' && !sound.song) sound.startMusic(.26);   // 題名では、最初に触れたときから静かに流す
});

// ── 読み込み。音と3Dがすべて整ってから題名を出す ──
async function boot() {
  const t0 = performance.now(), bar = (v) => { $('loadBar').style.transform = `scaleX(${v})`; };
  bar(.05);
  const mod = import('./stage.js');
  // 音と3Dを並行して用意する
  const audio = sound.load((p) => bar(.05 + p * .6)).catch((e) => console.warn('audio', e));
  const { Stage } = await mod;
  try { stage = new Stage($('gl')); } catch (e) { $('notice').textContent = 'WebGL ✕'; throw e; }
  stage.viewTarget = 0; bar(.85);
  // 前に下げた描く量から始める。日が変わったら、1段だけ戻して試す
  const [lv, on] = (store.get('level') || '0,0').split(',').map(Number);
  if (lv > 0) stage.setLevel(Math.min(3, on === dayNumber() ? lv : lv - 1));
  stage.onLevel = (n) => store.set('level', `${n},${dayNumber()}`);
  await audio; await document.fonts?.ready;
  addEventListener('resize', () => stage.resize());
  stage.renderer.compile(stage.scene, stage.camera);
  stage.place(.016, 0, 0); stage.moveCrowd(.016, 0, 0, 0, stage.serpent.mouth, 0xff8f3a); stage.people.root.visible = true; stage.people.update(stage.serpent.lips, 0, null, 0); stage.render(); stage.people.root.visible = false;   // 初めて出る瞬間に止まらないよう、先に一度描く
  hideLamps(); bar(1);
  const rest = 1800 - (performance.now() - t0);            // 注意書きを読める時間を取る
  if (rest > 0) await new Promise((r) => setTimeout(r, rest));
  show('title'); $('load').classList.add('out'); setTimeout(() => { $('load').hidden = true; }, 520);
  if (new URLSearchParams(location.search).has('debug')) window.__daija = { neck, stage, duel: () => duel, state: () => ({ heat: heat.n, best: heat.best, lunge: neck.lunge, who: duel?.who, can: duel?.can(0), sky: duel && [duel.sky.percent(0), duel.sky.percent(1)], lv: duel?.level, screen, act, close: jaw?.close, jv: jaw?.vel, luck, hold: act === 'bite' ? now - actAt : 0, scroll, lit: litCount(), of: stage.street.lamps.length, now, runTime, blasts: stage.fire.blasts.length, dpr: stage.dpr, level: stage.level, paused, ask, redos }) };   // @web-only
  last = performance.now(); requestAnimationFrame(frame);
}
applyLang();          // 上の定義がすべて済んでから
boot();
