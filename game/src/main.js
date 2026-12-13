// main.js — Lantern Tide game loop and state machine.
// Cast with a charged arc, read the bobber through fake nibbles, strike on
// the real bite, then fight the fish: reel in the calm, let go on the surge,
// lean against its pull. Sell nothing — every catch pays coins on the spot,
// and the tackle shop turns them into gear for the next cast.

import { SPOTS, BAITS, SPECIES, speciesById, pickSpecies, rollWeight, catchValue } from './species.js';
import { drawFish, drawShadowFish } from './fishArt.js';
import { W, H, SURFACE_Y, DECK_Y, ANGLER_X, drawBackdrop, drawPier, drawAngler } from './scenery.js';
import { drawTopBar, drawBaitBar, drawHint, drawLog, drawCastMeter, drawTensionMeter, drawCatchCard, drawShop, drawDayEnd, drawTitle, uiRects, SHOP_ITEMS, shopPrice } from './hud.js';
import { unlockAudio, setMuted, isMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// deterministic rng for screenshot poses, lively rng for real play
function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const params = new URLSearchParams(location.search);
const pose = params.get('pose');
const rng = pose ? mulberry(20261213) : Math.random;
const rand = (lo, hi) => lo + rng() * (hi - lo);

const DAY_START = 17, DAY_END = 21, DAY_SECONDS = 210; // one dusk ≈ 3.5 minutes

const g = {
  phase: 'title', // title | idle | charging | casting | waiting | bite | reeling | caught | dayend
  shopOpen: false,
  hour: DAY_START,
  dayT: 0,
  coins: 25,
  catches: [],
  best: null,
  lastCatch: null,
  catchAge: 0,
  spotIdx: 0,
  baitIdx: 0,
  ownedBaits: ['crumb'],
  gear: { rod: 1, line: 1, reel: 1 },
  wind: 0,
  muted: false,
  toast: '',
  toastAge: 99,
  angle: 0.78, // radians above horizontal
  power: 0,
  powerDir: 1,
  bobber: { x: 0, y: 0, vx: 0, vy: 0 },
  castQuality: '',
  visitor: null, // species investigating the bobber
  visitorPos: { x: 900, y: 520 },
  waitTimer: 0,
  nibbleTimer: 0,
  nibblesLeft: 0,
  dip: 0,
  biteTimer: 0,
  hooked: null, // {species, kg, value}
  fishDist: 0,
  fishDistMax: 10,
  fishPos: { x: 800, y: 470 },
  tension: 0,
  tensionMax: 122,
  reeling: false,
  surge: false,
  surgeWarn: false,
  surgeTimer: 0,
  pullSign: 1,
  lean: 0,
  reelClickTimer: 0,
  ambient: [],
  particles: [],
  ripples: [],
  t: 0,
};

function toast(msg) {
  g.toast = msg;
  g.toastAge = 0;
}

function newWind() {
  g.wind = Math.round(rand(-2.4, 2.4) * 10) / 10;
  if (Math.abs(g.wind) < 0.4) g.wind = 0;
}

function seedAmbient() {
  g.ambient = [];
  const pool = SPECIES.filter((s) => s.spot === SPOTS[g.spotIdx].id);
  for (let i = 0; i < 7; i++) {
    g.ambient.push({
      species: pool[i % pool.length],
      x: rand(430, 1220),
      y: rand(370, 640),
      dir: rng() < 0.5 ? -1 : 1,
      speed: rand(14, 38),
      len: rand(42, 86),
      phase: rand(0, 9),
    });
  }
}

function resetDay() {
  g.hour = DAY_START;
  g.dayT = 0;
  g.coins = 25;
  g.catches = [];
  g.best = null;
  g.lastCatch = null;
  g.spotIdx = 0;
  g.baitIdx = 0;
  g.ownedBaits = ['crumb'];
  g.gear = { rod: 1, line: 1, reel: 1 };
  g.shopOpen = false;
  g.phase = 'idle';
  newWind();
  seedAmbient();
  toast('The lanterns are lit. Cast into the gold water!');
}

function rodTip(hand) {
  const bend = g.phase === 'reeling' ? Math.min(1, g.tension / g.tensionMax) * 0.55
    : g.phase === 'charging' ? g.power * 0.3 : 0.08;
  const len = 205;
  const a = g.angle - bend * 0.7 + (g.phase === 'reeling' ? -0.25 : 0);
  return {
    x: hand.handX + Math.cos(a) * len,
    y: hand.handY - Math.sin(a) * len + bend * 46,
    bend,
  };
}

function startCharge() {
  if (g.phase !== 'idle' || g.shopOpen) return;
  g.phase = 'charging';
  g.power = 0;
  g.powerDir = 1;
}

function releaseCast(hand) {
  if (g.phase !== 'charging') return;
  const tip = rodTip(hand);
  const speed = 430 + g.power * 560 + g.gear.rod * 26;
  g.bobber = {
    x: tip.x,
    y: tip.y,
    vx: Math.cos(g.angle) * speed,
    vy: -Math.sin(g.angle) * speed,
  };
  g.phase = 'casting';
  sfx.cast();
}

function bobberLands() {
  const x = g.bobber.x;
  g.bobber.y = SURFACE_Y;
  splash(x, SURFACE_Y, 16);
  sfx.splash(false);
  g.ripples.push({ x, y: SURFACE_Y + 4, r: 6, age: 0 });
  const bait = BAITS[g.baitIdx];
  if (x < 440) {
    g.castQuality = 'Too close — only the boldest minnows bother.';
  } else if (x >= 640 && x <= 980) {
    g.castQuality = '✨ Perfect cast — right in the feeding lane!';
  } else if (x > 1080) {
    g.castQuality = 'A huge cast into deep, dark water…';
  } else {
    g.castQuality = 'A clean cast. Now we wait.';
  }
  toast(g.castQuality);
  g.visitor = pickSpecies(SPOTS[g.spotIdx].id, g.hour, bait.id, rng);
  if (x > 1080 && rng() < 0.35) {
    const pool = SPECIES.filter((s) => s.spot === SPOTS[g.spotIdx].id && s.rarity >= 3);
    if (pool.length) g.visitor = pool[Math.floor(rng() * pool.length)];
  }
  const laneBonus = x >= 640 && x <= 980 ? 0.62 : x < 440 ? 1.7 : 1;
  g.waitTimer = rand(2.6, 6.2) * laneBonus / bait.lure;
  g.nibblesLeft = Math.floor(rand(0, 3.4));
  g.nibbleTimer = g.waitTimer * rand(0.35, 0.7);
  g.visitorPos = { x: Math.min(1240, x + rand(180, 320)), y: rand(470, 600) };
  g.phase = 'waiting';
}

function startBite() {
  g.phase = 'bite';
  g.biteTimer = Math.max(0.55, 1.05 - g.visitor.rarity * 0.08);
  g.dip = 1;
  splash(g.bobber.x, SURFACE_Y, 22);
  g.ripples.push({ x: g.bobber.x, y: SURFACE_Y + 4, r: 8, age: 0 });
  sfx.bite();
}

function strike() {
  if (g.phase === 'waiting') {
    // struck at a nibble: the visitor spooks
    splash(g.bobber.x, SURFACE_Y, 12);
    toast('Too eager! That was only a nibble — it spooked.');
    sfx.escape();
    endCast();
    return;
  }
  if (g.phase !== 'bite') return;
  const kg = rollWeight(g.visitor, rng);
  g.hooked = { species: g.visitor, kg, value: catchValue(g.visitor, kg) };
  g.fishDist = Math.max(4.5, (g.bobber.x - ANGLER_X) / 62);
  g.fishDistMax = g.fishDist + 3.5;
  g.tensionMax = 100 + g.gear.line * 22;
  g.tension = 30;
  g.surge = false;
  g.surgeWarn = false;
  g.surgeTimer = rand(1.6, 2.6);
  g.pullSign = rng() < 0.5 ? -1 : 1;
  g.phase = 'reeling';
  g.reeling = pressHeld; // keep holding from the strike to start winding
  sfx.hook();
  sfx.splash(true);
  splash(g.bobber.x, SURFACE_Y, 30);
  toast('HOOKED! A ' + g.hooked.species.name + ' — feel its surges!');
}

function endCast() {
  g.phase = 'idle';
  g.visitor = null;
  g.hooked = null;
  g.reeling = false;
  newWind();
}

function landFish() {
  const c = {
    species: g.hooked.species,
    kg: g.hooked.kg,
    value: g.hooked.value,
    isNew: !g.catches.some((old) => old.species.id === g.hooked.species.id),
  };
  g.catches.push(c);
  g.coins += c.value;
  if (!g.best || c.kg > g.best.kg) g.best = c;
  g.lastCatch = c;
  g.catchAge = 0;
  g.phase = 'caught';
  sfx.splash(true);
  sfx.catchJingle(c.species.rarity);
  setTimeout(() => sfx.coin(), 420);
  splash(ANGLER_X + 120, SURFACE_Y, 34);
  for (let i = 0; i < 26; i++) {
    g.particles.push({
      x: ANGLER_X + 120 + rand(-30, 30), y: SURFACE_Y - rand(0, 40),
      vx: rand(-70, 130), vy: rand(-230, -60), age: 0, life: rand(0.7, 1.3),
      color: i % 3 ? '#ffe9b0' : '#bfeaff', size: rand(2, 4.5), gravity: 380,
    });
  }
}

function loseFish(reason) {
  if (reason === 'snap') {
    sfx.snap();
    toast('💥 The line snapped! Ease off during surges — or buy braided line.');
  } else {
    sfx.escape();
    toast('It shook free and vanished into the dark…');
  }
  splash(g.fishPos.x, SURFACE_Y, 24);
  endCast();
}

function splash(x, y, count) {
  for (let i = 0; i < count; i++) {
    g.particles.push({
      x: x + rand(-8, 8), y,
      vx: rand(-85, 85), vy: rand(-190, -40),
      age: 0, life: rand(0.4, 0.9),
      color: i % 4 ? '#dff6ff' : '#ffffff', size: rand(1.8, 4), gravity: 520,
    });
  }
}

function buyItem(id) {
  if (id.startsWith('buy-bait-')) {
    const bait = BAITS.find((b) => b.id === id.slice(9));
    if (!bait || g.ownedBaits.includes(bait.id) || g.coins < bait.price) return;
    g.coins -= bait.price;
    g.ownedBaits.push(bait.id);
    g.baitIdx = BAITS.indexOf(bait);
    sfx.buy();
    toast(bait.name + ' tied on. Press Q to swap baits.');
    return;
  }
  const item = SHOP_ITEMS.find((s) => 'buy-' + s.id === id);
  if (!item) return;
  const price = shopPrice(item, g.gear[item.id]);
  if (g.coins < price) {
    toast('Not enough coins yet — catch something shiny first.');
    return;
  }
  g.coins -= price;
  g.gear[item.id]++;
  sfx.buy();
  toast(item.name.replace(' +1', '') + ' upgraded to level ' + g.gear[item.id] + '!');
}

function setSpot(i) {
  if (g.phase !== 'idle' && g.phase !== 'title') {
    toast('Finish this cast before moving spots.');
    return;
  }
  g.spotIdx = i;
  seedAmbient();
  toast(SPOTS[i].name + ' — ' + SPOTS[i].note);
}

function cycleBait() {
  for (let step = 1; step <= BAITS.length; step++) {
    const next = (g.baitIdx + step) % BAITS.length;
    if (g.ownedBaits.includes(BAITS[next].id)) {
      g.baitIdx = next;
      toast('Bait: ' + BAITS[next].name + ' — ' + BAITS[next].note);
      return;
    }
  }
}

// ---------- update ----------

function update(dt) {
  g.t += dt;
  g.toastAge += dt;
  updateParticles(dt);
  updateAmbient(dt);
  if (pose) return; // screenshot poses hold their moment
  if (g.phase !== 'title' && g.phase !== 'dayend') {
    g.hour += dt * (DAY_END - DAY_START) / DAY_SECONDS;
    g.dayT = Math.min(1, (g.hour - DAY_START) / (DAY_END - DAY_START));
    if (g.hour >= DAY_END) {
      g.hour = DAY_END;
      g.phase = 'dayend';
      g.shopOpen = false;
      sfx.dayEnd();
      return;
    }
  }
  if (g.shopOpen) return;

  if (g.phase === 'charging') {
    g.power += g.powerDir * dt * 0.85;
    if (g.power >= 1) { g.power = 1; g.powerDir = -1; }
    if (g.power <= 0) { g.power = 0; g.powerDir = 1; }
  } else if (g.phase === 'casting') {
    g.bobber.vy += 760 * dt;
    g.bobber.vx += g.wind * 26 * dt;
    g.bobber.x += g.bobber.vx * dt;
    g.bobber.y += g.bobber.vy * dt;
    if (g.bobber.y >= SURFACE_Y && g.bobber.vy > 0) bobberLands();
    if (g.bobber.x > W - 30) { g.bobber.x = W - 30; bobberLands(); }
  } else if (g.phase === 'waiting') {
    g.dip = Math.max(0, g.dip - dt * 3);
    // the visitor circles in toward the bobber
    const tx = g.bobber.x + Math.sin(g.t * 1.7) * 46;
    const ty = SURFACE_Y + 74 + Math.sin(g.t * 2.3) * 16;
    g.visitorPos.x += (tx - g.visitorPos.x) * Math.min(1, dt * 0.85);
    g.visitorPos.y += (ty - g.visitorPos.y) * Math.min(1, dt * 0.85);
    if (rng() < dt * 2.2) bubble(g.visitorPos.x, g.visitorPos.y);
    g.waitTimer -= dt;
    g.nibbleTimer -= dt;
    if (g.nibblesLeft > 0 && g.nibbleTimer <= 0) {
      g.nibblesLeft--;
      g.nibbleTimer = rand(0.7, 1.5);
      g.dip = 0.55;
      g.ripples.push({ x: g.bobber.x, y: SURFACE_Y + 4, r: 5, age: 0 });
      sfx.nibble();
    }
    if (g.waitTimer <= 0) startBite();
  } else if (g.phase === 'bite') {
    g.biteTimer -= dt;
    g.visitorPos.x += (g.bobber.x - g.visitorPos.x) * Math.min(1, dt * 6);
    g.visitorPos.y += (SURFACE_Y + 42 - g.visitorPos.y) * Math.min(1, dt * 6);
    if (g.biteTimer <= 0) {
      toast('Too slow — it tasted the bait and left.');
      sfx.escape();
      endCast();
    }
  } else if (g.phase === 'reeling') {
    updateFight(dt);
  } else if (g.phase === 'caught') {
    g.catchAge += dt;
    if (g.catchAge > 3.4) endCast();
  }
}

function bubble(x, y) {
  g.particles.push({
    x: x + rand(-14, 14), y, vx: rand(-6, 6), vy: rand(-46, -26),
    age: 0, life: rand(0.8, 1.6), color: 'rgba(220,245,255,0.8)', size: rand(1.6, 3.6), gravity: -30,
  });
}

function updateFight(dt) {
  const sp = g.hooked.species;
  const strength = sp.strength * (0.75 + g.hooked.kg / sp.kg[1] * 0.55);
  g.surgeTimer -= dt;
  const cycle = { steady: [2.6, 1.15], dasher: [1.5, 0.75], diver: [3.1, 1.7], thrash: [1.9, 0.95] }[sp.fight];
  if (!g.surge && g.surgeTimer <= 0.42 && !g.surgeWarn) {
    g.surgeWarn = true;
    if (sp.fight === 'thrash') g.pullSign = rng() < 0.5 ? -1 : 1;
  }
  if (!g.surge && g.surgeTimer <= 0) {
    g.surge = true;
    g.surgeWarn = false;
    g.surgeTimer = cycle[1] * rand(0.85, 1.2);
    splash(g.fishPos.x, SURFACE_Y, 10);
  } else if (g.surge && g.surgeTimer <= 0) {
    g.surge = false;
    g.surgeTimer = cycle[0] * rand(0.8, 1.25);
    if (rng() < 0.55) g.pullSign = -g.pullSign;
  }
  const leanHelp = g.lean === -g.pullSign ? 0.62 : g.lean === g.pullSign ? 1.3 : 1;
  if (g.reeling) {
    const reelSpeed = (1.55 + g.gear.reel * 0.34) / (0.65 + strength * 0.42);
    g.fishDist -= reelSpeed * dt * (g.surge ? 0.25 : 1);
    const gain = (g.surge ? 40 : 14.5) * strength * leanHelp / (0.8 + g.gear.rod * 0.22);
    g.tension += gain * dt;
    g.reelClickTimer -= dt;
    if (g.reelClickTimer <= 0) { sfx.reelClick(); g.reelClickTimer = 0.09; }
    if (g.tension / g.tensionMax > 0.8 && rng() < dt * 3) sfx.strain();
  } else {
    g.tension -= 30 * dt;
    g.fishDist += (g.surge ? strength * 1.5 : 0.22) * dt;
  }
  g.tension = Math.max(4, g.tension);
  // where the fish shows itself
  const depthBase = sp.fight === 'diver' ? 540 : sp.fight === 'dasher' ? 420 : 475;
  g.fishPos.x = ANGLER_X + 90 + g.fishDist * 62;
  g.fishPos.y = depthBase + Math.sin(g.t * (g.surge ? 7 : 3.2)) * (g.surge ? 34 : 17);
  if (rng() < dt * (g.surge ? 9 : 3)) bubble(g.fishPos.x, g.fishPos.y);
  if (g.tension >= g.tensionMax) loseFish('snap');
  else if (g.fishDist > g.fishDistMax) loseFish('escape');
  else if (g.fishDist <= 2.1) landFish();
}

function updateAmbient(dt) {
  for (const f of g.ambient) {
    f.x += f.dir * f.speed * dt;
    if (f.x > 1260) f.dir = -1;
    if (f.x < 400) f.dir = 1;
  }
}

function updateParticles(dt) {
  for (const p of g.particles) {
    p.age += dt;
    p.vy += (p.gravity ?? 400) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  g.particles = g.particles.filter((p) => p.age < p.life);
  for (const r of g.ripples) { r.age += dt; r.r += dt * 46; }
  g.ripples = g.ripples.filter((r) => r.age < 1.5);
  if (rng() < dt * 1.6) bubble(rand(430, 1240), rand(560, 680));
}

// ---------- draw ----------

function drawLine(tip, tx, ty, sag, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + tx) / 2, Math.max(tip.y, ty) + sag, tx, ty);
  ctx.stroke();
}

function drawBobber(x, y, dip) {
  const by = y + dip * 13 + Math.sin(g.t * 3.1) * 2;
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.arc(x, by, 9, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, by, 9, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = '#24303f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, by - 9);
  ctx.lineTo(x, by - 19);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(x, by - 21, 3.6, 0, Math.PI * 2);
  ctx.fill();
  return by - 19;
}

function hintForPhase() {
  switch (g.phase) {
    case 'idle': return ['Aim with mouse / ← → · HOLD Space or mouse to charge the cast', 'Spots 1·2·3 change the fish · Q bait · B shop · wind bends the cast'];
    case 'charging': return ['Release in the sweet spot!', 'Full power overshoots into deep water — longer fight, rarer fish'];
    case 'casting': return ['Away it goes…', ''];
    case 'waiting': return ['Watch the bobber… nibbles are lies', 'Strike only on the big dip and the "!"'];
    case 'bite': return ['❗ NOW! Press SPACE or click to strike! ❗', ''];
    case 'reeling': return [g.surge ? '⚠ SURGE — let go of the reel!' : 'HOLD Space/mouse to reel · lean A/D against the pull ' + (g.pullSign > 0 ? '◀' : '▶'), 'Tension in the red snaps the line'];
    case 'caught': return ['Counted in the log — coins in the purse', 'Click to cast again'];
    default: return ['', ''];
  }
}

function draw() {
  drawBackdrop(ctx, g.dayT, SPOTS[g.spotIdx].id, g.t);
  // ambient fish, behind everything
  for (const f of g.ambient) {
    const y = f.y + Math.sin(g.t * 1.4 + f.phase) * 9;
    if (f.len > 68) drawFish(ctx, f.species, f.x, y, f.len, f.dir, g.t + f.phase, 0);
    else drawShadowFish(ctx, f.x, y, f.len, f.dir, g.t + f.phase);
  }
  // ripples
  for (const r of g.ripples) {
    ctx.strokeStyle = 'rgba(230,250,255,' + (0.55 * (1 - r.age / 1.5)) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawPier(ctx, g.dayT, g.t);
  const hand = drawAngler(ctx, g.t, g.lean, g.phase === 'charging');
  const tip = rodTip(hand);
  // rod
  ctx.strokeStyle = '#5d3d22';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hand.handX - 26, hand.handY + 14);
  ctx.quadraticCurveTo(hand.handX + Math.cos(g.angle) * 110, hand.handY - Math.sin(g.angle) * 110, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = '#8f6238';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(hand.handX, hand.handY);
  ctx.quadraticCurveTo(hand.handX + Math.cos(g.angle) * 110, hand.handY - Math.sin(g.angle) * 110, tip.x, tip.y);
  ctx.stroke();

  if (g.phase === 'idle' || g.phase === 'charging') {
    // aim arc preview
    const power = g.phase === 'charging' ? g.power : 0.55;
    const speed = 430 + power * 560 + g.gear.rod * 26;
    let px = tip.x, py = tip.y;
    let vx = Math.cos(g.angle) * speed, vy = -Math.sin(g.angle) * speed;
    ctx.fillStyle = 'rgba(255,240,200,0.85)';
    for (let i = 0; i < 26; i++) {
      const dt = 0.055;
      vy += 760 * dt;
      vx += g.wind * 26 * dt;
      px += vx * dt;
      py += vy * dt;
      if (py > SURFACE_Y) break;
      if (i % 2 === 0) {
        ctx.globalAlpha = 0.9 - i * 0.03;
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    drawLine(tip, tip.x + 14, tip.y + 34, 6, 'rgba(240,250,255,0.8)', 1.6);
    drawBobber(tip.x + 14, tip.y + 44, 0);
  }

  if (g.phase === 'casting') {
    drawLine(tip, g.bobber.x, g.bobber.y - 8, 26, 'rgba(240,250,255,0.85)', 1.6);
    drawBobber(g.bobber.x, g.bobber.y, 0);
  }

  if (g.phase === 'waiting' || g.phase === 'bite') {
    // the visitor, still half a shadow until it commits
    const len = 74 + g.visitor.rarity * 13;
    if (g.phase === 'bite') {
      drawFish(ctx, g.visitor, g.visitorPos.x, g.visitorPos.y, len, g.visitorPos.x > g.bobber.x ? -1 : 1, g.t, -0.35);
    } else {
      drawShadowFish(ctx, g.visitorPos.x, g.visitorPos.y, len, g.visitorPos.x > g.bobber.x ? -1 : 1, g.t);
    }
    const topY = drawBobber(g.bobber.x, SURFACE_Y, g.phase === 'bite' ? 1 : g.dip);
    drawLine(tip, g.bobber.x, topY, 34, 'rgba(240,250,255,0.9)', 1.7);
    if (g.phase === 'bite') {
      const bounce = Math.abs(Math.sin(g.t * 9)) * 12;
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#7a4a12';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(g.bobber.x, SURFACE_Y - 74 - bounce, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7a2d12';
      ctx.font = '800 30px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', g.bobber.x, SURFACE_Y - 72 - bounce);
    }
  }

  if (g.phase === 'reeling' && g.hooked) {
    const sp = g.hooked.species;
    const len = 105 + Math.min(95, g.hooked.kg * 9) + sp.rarity * 7;
    const dir = g.surge ? 1 : -1;
    const tilt = g.surge ? 0.22 : -0.14 + Math.sin(g.t * 5) * 0.1;
    // wake and thrash foam
    ctx.strokeStyle = 'rgba(230,250,255,0.5)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(g.fishPos.x, SURFACE_Y + 5, len * 0.55 + Math.sin(g.t * 8) * 8, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    drawFish(ctx, sp, g.fishPos.x, g.fishPos.y, len, dir, g.t * (g.surge ? 1.7 : 1), tilt);
    const mouthX = g.fishPos.x + dir * len * 0.48;
    const mouthY = g.fishPos.y - 4;
    const strain = g.tension / g.tensionMax;
    drawLine(tip, mouthX, mouthY, 8 + (1 - strain) * 42,
      strain > 0.8 ? 'rgba(255,120,140,0.95)' : 'rgba(245,252,255,0.95)', strain > 0.8 ? 2.6 : 2);
    if (g.surgeWarn) {
      ctx.fillStyle = '#ffb36b';
      ctx.font = '800 21px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ it gathers itself…', g.fishPos.x, g.fishPos.y - len * 0.42 - 22);
    }
    if (g.surge) {
      ctx.fillStyle = '#ff8fa3';
      ctx.font = '800 24px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💨 SURGE!', g.fishPos.x, g.fishPos.y - len * 0.42 - 22);
    }
  }

  // particles above the water
  for (const p of g.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // HUD
  drawTopBar(ctx, g);
  drawLog(ctx, g, g.t);
  drawBaitBar(ctx, g);
  if (g.phase === 'charging') drawCastMeter(ctx, g.power, g.angle * 180 / Math.PI);
  if (g.phase === 'reeling') drawTensionMeter(ctx, g);
  if (g.phase !== 'title' && g.phase !== 'dayend' && !g.shopOpen) {
    const [h1, h2] = hintForPhase();
    drawHint(ctx, h1, h2);
  }
  if (g.toastAge < 3.6 && g.phase !== 'title') {
    ctx.globalAlpha = Math.min(1, (3.6 - g.toastAge) / 0.7);
    ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
    const w = ctx.measureText(g.toast).width + 44;
    ctx.fillStyle = 'rgba(8,26,42,0.82)';
    ctx.strokeStyle = 'rgba(255,205,130,0.6)';
    ctx.beginPath();
    ctx.roundRect(640 - w / 2, 76, w, 40, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe9c4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(g.toast, 640, 97);
    ctx.globalAlpha = 1;
  }
  if (g.phase === 'caught') drawCatchCard(ctx, g, g.t);
  if (g.shopOpen) drawShop(ctx, g);
  if (g.phase === 'title') drawTitle(ctx, g, g.t);
  if (g.phase === 'dayend') drawDayEnd(ctx, g, g.t);
}

// ---------- input ----------

let handCache = { handX: ANGLER_X + 34, handY: DECK_Y - 78 };
const keys = new Set();
let pressHeld = false;

function pressDown() {
  unlockAudio();
  if (pressHeld) return;
  pressHeld = true;
  if (g.phase === 'title') { resetDay(); return; }
  if (g.shopOpen || g.phase === 'dayend') return;
  if (g.phase === 'idle') startCharge();
  else if (g.phase === 'waiting' || g.phase === 'bite') strike();
  else if (g.phase === 'reeling') g.reeling = true;
  else if (g.phase === 'caught') endCast();
}

function pressUp() {
  pressHeld = false;
  if (g.phase === 'charging') releaseCast(handCache);
  if (g.phase === 'reeling') g.reeling = false;
}

function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * W / rect.width,
    y: (evt.clientY - rect.top) * H / rect.height,
  };
}

canvas.addEventListener('mousemove', (evt) => {
  const p = canvasPos(evt);
  if (g.phase === 'idle' || g.phase === 'charging') {
    const dx = p.x - ANGLER_X;
    const dy = (DECK_Y - 80) - p.y;
    if (dx > 30) g.angle = Math.max(0.32, Math.min(1.15, Math.atan2(Math.max(20, dy), dx)));
  }
});

canvas.addEventListener('mousedown', (evt) => {
  unlockAudio();
  const p = canvasPos(evt);
  for (const r of uiRects) {
    if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
      handleButton(r.id);
      return;
    }
  }
  pressDown();
});
window.addEventListener('mouseup', pressUp);

function toggleShop() {
  if (g.shopOpen) { g.shopOpen = false; return; }
  if (g.phase !== 'idle') { toast('The shop waits until your line is out of the water.'); return; }
  g.shopOpen = true;
}

function handleButton(id) {
  unlockAudio();
  if (id.startsWith('spot')) setSpot(Number(id.slice(4)));
  else if (id === 'shop') toggleShop();
  else if (id === 'mute') { g.muted = setMuted(!isMuted()); }
  else if (id === 'restart') resetDay();
  else if (id.startsWith('buy-')) buyItem(id);
}

window.addEventListener('keydown', (evt) => {
  if (evt.code === 'Space') evt.preventDefault();
  if (evt.repeat) return;
  keys.add(evt.code);
  unlockAudio();
  if (evt.code === 'Space') pressDown();
  else if (evt.code === 'Digit1') setSpot(0);
  else if (evt.code === 'Digit2') setSpot(1);
  else if (evt.code === 'Digit3') setSpot(2);
  else if (evt.code === 'KeyQ') cycleBait();
  else if (evt.code === 'KeyB') toggleShop();
  else if (evt.code === 'KeyM') { g.muted = setMuted(!isMuted()); }
  else if (evt.code === 'KeyR') resetDay();
  else if (evt.code === 'Digit4') buyItem('buy-rod');
  else if (evt.code === 'Digit5') buyItem('buy-line');
  else if (evt.code === 'Digit6') buyItem('buy-reel');
  else if (evt.code === 'Digit7') buyItem('buy-bait-shrimp');
  else if (evt.code === 'Digit8') buyItem('buy-bait-lure');
  else if (evt.code === 'ArrowLeft') g.angle = Math.max(0.32, g.angle - 0.05);
  else if (evt.code === 'ArrowRight') g.angle = Math.min(1.15, g.angle + 0.05);
  else if (evt.code === 'Enter' && g.phase === 'title') resetDay();
});
window.addEventListener('keyup', (evt) => {
  keys.delete(evt.code);
  if (evt.code === 'Space') pressUp();
});

// ---------- screenshot poses ----------
// ?pose=cover|bite|catch|shop stages a real game state for the entry's
// screenshots: same code paths, same drawing, a held moment.

function fakeCatch(id, kg) {
  const species = speciesById(id);
  return { species, kg, value: catchValue(species, kg), isNew: false };
}

function setupPose(name) {
  resetDay();
  g.t = 12.4;
  g.catches = [fakeCatch('perch', 0.62), fakeCatch('minnow', 0.21), fakeCatch('goby', 0.44), fakeCatch('eel', 1.7)];
  g.best = g.catches[3];
  g.coins = 25 + g.catches.reduce((s, c) => s + c.value, 0);
  if (name === 'cover') {
    g.spotIdx = 1;
    g.hour = 18.72;
    g.dayT = (g.hour - DAY_START) / 4;
    seedAmbient();
    g.hooked = { species: speciesById('koi'), kg: 3.4, value: catchValue(speciesById('koi'), 3.4) };
    g.phase = 'reeling';
    g.fishDist = 7.4;
    g.fishDistMax = 11;
    g.fishPos = { x: ANGLER_X + 90 + 7.4 * 62, y: 452 };
    g.tensionMax = 122;
    g.tension = 84;
    g.reeling = true;
    g.surgeWarn = true;
    g.pullSign = 1;
    g.lean = -1;
    g.angle = 0.72;
    toast('HOOKED! An Ember Koi — feel its surges!');
  } else if (name === 'bite') {
    g.hour = 19.25;
    g.dayT = (g.hour - DAY_START) / 4;
    g.baitIdx = 1;
    g.ownedBaits = ['crumb', 'shrimp'];
    g.visitor = speciesById('goby');
    g.bobber = { x: 812, y: SURFACE_Y, vx: 0, vy: 0 };
    g.visitorPos = { x: 796, y: SURFACE_Y + 46 };
    g.phase = 'bite';
    g.angle = 0.8;
    toast('✨ Perfect cast — right in the feeding lane!');
  } else if (name === 'catch') {
    g.spotIdx = 2;
    g.hour = 20.1;
    g.dayT = (g.hour - DAY_START) / 4;
    seedAmbient();
    const c = fakeCatch('carp', 5.9);
    c.isNew = true;
    g.catches.push(c);
    g.best = c;
    g.coins += c.value;
    g.lastCatch = c;
    g.catchAge = 1;
    g.phase = 'caught';
    toast('Counted in the log — coins in the purse');
  } else if (name === 'shop') {
    g.hour = 19.6;
    g.dayT = (g.hour - DAY_START) / 4;
    g.catches.push(fakeCatch('mackerel', 2.3), fakeCatch('koi', 2.8));
    g.coins = 238;
    g.ownedBaits = ['crumb', 'shrimp'];
    g.baitIdx = 1;
    g.gear = { rod: 2, line: 1, reel: 2 };
    g.phase = 'idle';
    g.shopOpen = true;
    toast('Spend the day\'s catch before last light');
  }
  g.toastAge = 0.4;
}

// ---------- loop ----------

seedAmbient();
newWind();
if (pose) setupPose(pose);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  g.lean = (keys.has('KeyA') || keys.has('ArrowLeft') && g.phase === 'reeling' ? -1 : 0)
    + (keys.has('KeyD') ? 1 : 0);
  if (pose && pose === 'cover') g.lean = -1;
  update(dt);
  // remember the hand position for cast release
  handCache = { handX: ANGLER_X + 34 + g.lean * 15, handY: DECK_Y - 78 };
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
