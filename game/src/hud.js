// hud.js — everything readable: the top bar (clock, coins, spot tabs), the
// catch log that counts the day, the tackle shop, tension and cast meters,
// the catch card, and the end-of-day summary.

import { SPOTS, BAITS, rarityStars, rarityName } from './species.js';
import { drawFish } from './fishArt.js';
import { W, H } from './scenery.js';

export const SHOP_ITEMS = [
  { id: 'rod', name: 'Bamboo Rod +1', base: 70, note: 'Longer casts, gentler tension.' },
  { id: 'line', name: 'Braided Line +1', base: 60, note: 'Holds more tension before snapping.' },
  { id: 'reel', name: 'Swift Reel +1', base: 65, note: 'Winds fish in faster.' },
];

export function shopPrice(item, level) {
  return Math.round(item.base * Math.pow(1.75, level));
}

export function formatClock(hour) {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = 'rgba(8,26,42,' + (alpha ?? 0.78) + ')';
  ctx.strokeStyle = 'rgba(255,205,130,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color || '#f4ead8';
  ctx.font = (weight || 600) + ' ' + size + 'px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// Clickable rectangles, rebuilt every frame so mouse and drawing agree.
export const uiRects = [];

function button(ctx, id, x, y, w, h, label, active, sub) {
  uiRects.push({ id, x, y, w, h });
  ctx.fillStyle = active ? 'rgba(255,176,84,0.92)' : 'rgba(10,34,54,0.72)';
  ctx.strokeStyle = active ? '#ffe1ae' : 'rgba(160,210,235,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 - (sub ? 8 : 0), 15, active ? '#3a2410' : '#eaf4fb', 'center', 700);
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 11, 11, active ? '#6b451c' : '#a9c8dc', 'center', 600);
}

export function drawTopBar(ctx, g) {
  uiRects.length = 0;
  panel(ctx, 14, 12, 560, 58, 0.72);
  text(ctx, 'LANTERN TIDE', 30, 32, 21, '#ffd98a', 'left', 800);
  text(ctx, 'one dusk, one pier, ten fish', 30, 55, 12.5, '#b9d4e6', 'left', 600);
  // clock with a little sun-to-moon arc
  text(ctx, '🕐 ' + formatClock(g.hour), 252, 33, 19, '#ffffff', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(252, 46, 104, 5, 3);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.roundRect(252, 46, Math.max(6, 104 * g.dayT), 5, 3);
  ctx.fill();
  text(ctx, g.hour >= 20.6 ? 'last light!' : 'day ends 21:00', 252, 56, 12, g.hour >= 20.6 ? '#ffb36b' : '#b9d4e6', 'left', 700);
  text(ctx, '🪙 ' + g.coins, 392, 33, 19, '#ffd98a', 'left', 800);
  text(ctx, '🎣 ' + g.catches.length + ' caught', 392, 56, 12.5, '#b9d4e6', 'left', 700);
  text(ctx, '🌬 ' + (g.wind === 0 ? 'calm' : (g.wind > 0 ? '→ ' : '← ') + Math.abs(g.wind).toFixed(1)), 486, 33, 16, '#cfeaff', 'left', 700);
  text(ctx, 'wind', 486, 56, 12, '#b9d4e6', 'left', 600);
  // spot tabs
  SPOTS.forEach((spot, i) => {
    button(ctx, 'spot' + i, 590 + i * 158, 12, 148, 46, (i + 1) + ' · ' + spot.name, g.spotIdx === i, spot.depth);
  });
  button(ctx, 'shop', 1068, 12, 92, 46, '🛒 Shop', g.phase === 'shop', 'press B');
  button(ctx, 'mute', 1168, 12, 98, 46, g.muted ? '🔇 Muted' : '🔊 Sound', false, 'press M');
}

export function drawBaitBar(ctx, g) {
  const bait = BAITS[g.baitIdx];
  panel(ctx, 14, H - 64, 392, 50, 0.72);
  text(ctx, 'Bait (Q): ' + bait.name, 28, H - 47, 15.5, '#ffe1ae', 'left', 800);
  text(ctx, bait.note, 28, H - 27, 12, '#b9d4e6', 'left', 600);
  text(ctx, 'Rod ' + g.gear.rod + ' · Line ' + g.gear.line + ' · Reel ' + g.gear.reel, 268, H - 39, 13, '#cfeaff', 'left', 700);
}

export function drawHint(ctx, line1, line2) {
  panel(ctx, 418, H - 64, 560, 50, 0.72);
  text(ctx, line1, 698, H - 47, 16.5, '#ffffff', 'center', 800);
  if (line2) text(ctx, line2, 698, H - 26, 12.5, '#b9d4e6', 'center', 600);
}

// The log: every catch counted, priced, and summed — what the day was worth.
export function drawLog(ctx, g, t) {
  const x = W - 292, y = 72, w = 278;
  const rows = Math.min(6, g.catches.length);
  const h = 64 + Math.max(1, rows) * 30 + 40;
  panel(ctx, x, y, w, h, 0.8);
  text(ctx, '📖 Catch Log', x + 16, y + 24, 17, '#ffd98a', 'left', 800);
  text(ctx, g.catches.length + ' fish', x + w - 16, y + 24, 13, '#b9d4e6', 'right', 700);
  if (g.catches.length === 0) {
    text(ctx, 'Nothing yet. The lanterns', x + 16, y + 56, 13.5, '#d7e6f2', 'left', 600);
    text(ctx, 'are lit and the fish are curious.', x + 16, y + 76, 13.5, '#d7e6f2', 'left', 600);
  }
  const recent = g.catches.slice(-6).reverse();
  recent.forEach((c, i) => {
    const ry = y + 56 + i * 30;
    drawFish(ctx, c.species, x + 40, ry, 38, 1, t + i, 0);
    text(ctx, c.species.name, x + 70, ry - 7, 13.5, '#ffffff', 'left', 700);
    text(ctx, c.kg.toFixed(2) + ' kg · ' + rarityStars(c.species.rarity), x + 70, ry + 9, 11.5, '#ffd98a', 'left', 600);
    text(ctx, '+' + c.value + '🪙', x + w - 14, ry, 13.5, '#ffe1ae', 'right', 800);
  });
  const total = g.catches.reduce((sum, c) => sum + c.value, 0);
  ctx.strokeStyle = 'rgba(255,205,130,0.4)';
  ctx.beginPath();
  ctx.moveTo(x + 14, y + h - 34);
  ctx.lineTo(x + w - 14, y + h - 34);
  ctx.stroke();
  text(ctx, 'Day so far', x + 16, y + h - 17, 13.5, '#b9d4e6', 'left', 700);
  text(ctx, total + ' 🪙 · best ' + (g.best ? g.best.kg.toFixed(1) + ' kg' : '—'), x + w - 14, y + h - 17, 13.5, '#ffd98a', 'right', 800);
}

export function drawCastMeter(ctx, power, angleDeg) {
  const x = 470, y = H - 118, w = 340;
  panel(ctx, x - 14, y - 30, w + 28, 62, 0.8);
  text(ctx, 'CAST POWER', x, y - 14, 12, '#b9d4e6', 'left', 800);
  text(ctx, Math.round(angleDeg) + '°', x + w, y - 14, 13, '#ffe1ae', 'right', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 16, 8);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#57c785');
  grad.addColorStop(0.65, '#ffd166');
  grad.addColorStop(1, '#ef476f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(10, w * power), 16, 8);
  ctx.fill();
  // sweet-spot marker: full power overshoots the good water
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + w * 0.78 - 1.5, y - 4, 3, 24);
  text(ctx, 'sweet spot', x + w * 0.78, y + 27, 11, '#ffffff', 'center', 700);
}

export function drawTensionMeter(ctx, g) {
  const x = 420, y = H - 128, w = 440;
  panel(ctx, x - 16, y - 34, w + 32, 92, 0.82);
  text(ctx, 'LINE TENSION', x, y - 16, 12.5, '#b9d4e6', 'left', 800);
  text(ctx, g.surge ? '⚠ IT SURGES — LET GO!' : (g.reeling ? 'reeling…' : 'hold SPACE / mouse to reel'), x + w, y - 16, 13.5, g.surge ? '#ff8fa3' : '#cfeaff', 'right', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 18, 9);
  ctx.fill();
  const frac = Math.min(1, g.tension / g.tensionMax);
  ctx.fillStyle = frac < 0.55 ? '#57c785' : frac < 0.8 ? '#ffd166' : '#ef476f';
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(10, w * frac), 18, 9);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + w * 0.82 - 1.5, y - 4, 3, 26);
  text(ctx, 'snap', x + w * 0.82, y + 30, 11, '#ffb3c1', 'center', 700);
  // distance-to-pier bar
  text(ctx, 'FISH', x, y + 30, 11.5, '#b9d4e6', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x + 44, y + 22, w - 44, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#4cc9f0';
  ctx.beginPath();
  ctx.roundRect(x + 44, y + 22, Math.max(8, (w - 44) * (1 - g.fishDist / g.fishDistMax)), 12, 6);
  ctx.fill();
  text(ctx, g.fishDist.toFixed(1) + ' m out', x + w, y + 47, 12, '#cfeaff', 'right', 700);
}

export function drawCatchCard(ctx, g, t) {
  const c = g.lastCatch;
  if (!c) return;
  const w = 470, h = 252, x = 360, y = 168;
  const pop = Math.min(1, g.catchAge * 3.2);
  const scale = 0.82 + 0.18 * (1 - Math.pow(1 - pop, 3));
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-w / 2, -h / 2);
  panel(ctx, 0, 0, w, h, 0.9);
  const banner = c.isNew ? '✨ NEW SPECIES! ✨' : '🎣 CAUGHT!';
  text(ctx, banner, w / 2, 30, 24, '#ffd98a', 'center', 800);
  // halo behind the fish
  const halo = ctx.createRadialGradient(w / 2, 118, 6, w / 2, 118, 150);
  halo.addColorStop(0, 'rgba(255,220,150,0.4)');
  halo.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 20, w, 200);
  drawFish(ctx, c.species, w / 2, 110, 205, 1, t, Math.sin(t * 2.2) * 0.06);
  text(ctx, c.species.name, w / 2, 182, 27, '#ffffff', 'center', 800);
  text(ctx, rarityStars(c.species.rarity) + '  ' + rarityName(c.species.rarity) + '  ·  ' + c.kg.toFixed(2) + ' kg  ·  +' + c.value + ' 🪙', w / 2, 210, 16.5, '#ffe1ae', 'center', 700);
  text(ctx, '"' + c.species.blurb + '"', w / 2, 234, 13.5, '#b9d4e6', 'center', 600);
  ctx.restore();
}

export function drawShop(ctx, g) {
  const w = 640, h = 512, x = (W - w) / 2 - 90, y = 126;
  panel(ctx, x, y, w, h, 0.93);
  text(ctx, '🛒 Tackle Shop', x + 28, y + 36, 26, '#ffd98a', 'left', 800);
  text(ctx, '🪙 ' + g.coins, x + w - 28, y + 36, 21, '#ffe1ae', 'right', 800);
  text(ctx, 'Spend the day\'s catch. Gear changes the very next cast.', x + 28, y + 66, 14, '#b9d4e6', 'left', 600);
  let ry = y + 96;
  SHOP_ITEMS.forEach((item, i) => {
    const level = g.gear[item.id];
    const price = shopPrice(item, level);
    panel(ctx, x + 24, ry, w - 48, 62, 0.55);
    text(ctx, item.name, x + 44, ry + 21, 17, '#ffffff', 'left', 800);
    text(ctx, item.note + '  Level ' + level + ' → ' + (level + 1), x + 44, ry + 44, 13, '#b9d4e6', 'left', 600);
    button(ctx, 'buy-' + item.id, x + w - 176, ry + 11, 128, 40, price + ' 🪙', g.coins >= price, 'key ' + (4 + i));
    ry += 74;
  });
  BAITS.slice(1).forEach((bait, i) => {
    const owned = g.ownedBaits.includes(bait.id);
    panel(ctx, x + 24, ry, w - 48, 62, 0.55);
    text(ctx, bait.name + (owned ? '  ✓ owned' : ''), x + 44, ry + 21, 17, '#ffffff', 'left', 800);
    text(ctx, bait.note, x + 44, ry + 44, 13, '#b9d4e6', 'left', 600);
    if (!owned) button(ctx, 'buy-bait-' + bait.id, x + w - 176, ry + 11, 128, 40, bait.price + ' 🪙', g.coins >= bait.price, 'key ' + (7 + i));
    else text(ctx, 'press Q', x + w - 112, ry + 31, 14, '#a9c8dc', 'center', 700);
    ry += 74;
  });
  text(ctx, 'B or click Shop to close · the clock keeps ticking', x + w / 2, y + h - 24, 13.5, '#b9d4e6', 'center', 700);
}

export function drawDayEnd(ctx, g, t) {
  const w = 660, h = 500, x = (W - w) / 2 - 90, y = 104;
  panel(ctx, x, y, w, h, 0.94);
  text(ctx, '🌙 The lanterns dim — day\'s end', x + w / 2, y + 42, 27, '#ffd98a', 'center', 800);
  const total = g.catches.reduce((sum, c) => sum + c.value, 0);
  const speciesSeen = new Set(g.catches.map((c) => c.species.id)).size;
  text(ctx, g.catches.length + ' fish · ' + speciesSeen + '/10 species · ' + total + ' 🪙 earned', x + w / 2, y + 78, 17, '#ffffff', 'center', 700);
  if (g.best) {
    drawFish(ctx, g.best.species, x + w / 2, y + 152, 240, 1, t, 0);
    text(ctx, 'Best of the day: ' + g.best.species.name + ' — ' + g.best.kg.toFixed(2) + ' kg (' + g.best.value + ' 🪙)', x + w / 2, y + 212, 16, '#ffe1ae', 'center', 700);
  } else {
    text(ctx, 'An empty bucket, but a beautiful sunset.', x + w / 2, y + 150, 17, '#d7e6f2', 'center', 600);
  }
  const verdict = total >= 600 ? '🏆 Legendary evening. The pier tells stories about you now.'
    : total >= 320 ? '⭐ A fine haul — the shopkeeper bows as you pass.'
    : total >= 140 ? '🎣 A respectable dusk. Tomorrow, the deep reef.'
    : '🌅 Every master started with an empty bucket.';
  text(ctx, verdict, x + w / 2, y + 252, 15.5, '#cfeaff', 'center', 700);
  // full tally by species
  const tally = {};
  for (const c of g.catches) {
    tally[c.species.name] = tally[c.species.name] || { n: 0, v: 0 };
    tally[c.species.name].n++;
    tally[c.species.name].v += c.value;
  }
  let ry = y + 292;
  for (const name of Object.keys(tally).slice(0, 6)) {
    text(ctx, name + ' × ' + tally[name].n, x + 90, ry, 14.5, '#eaf4fb', 'left', 600);
    text(ctx, tally[name].v + ' 🪙', x + w - 90, ry, 14.5, '#ffe1ae', 'right', 700);
    ry += 26;
  }
  button(ctx, 'restart', x + w / 2 - 130, y + h - 66, 260, 46, '↻ Fish another dusk (R)', true);
}

export function drawTitle(ctx, g, t) {
  const w = 620, h = 400, x = 330, y = 132;
  panel(ctx, x, y, w, h, 0.88);
  text(ctx, '🏮 LANTERN TIDE 🏮', x + w / 2, y + 52, 40, '#ffd98a', 'center', 800);
  text(ctx, 'One dusk on the pier. Ten fish in the darkening water.', x + w / 2, y + 92, 16.5, '#eaf4fb', 'center', 600);
  const lines = [
    '🖱 Aim with the mouse · HOLD Space/click to charge, release to cast',
    '🎣 Watch the bobber: nibbles lie — strike on the big dip + "!"',
    '💪 HOLD to reel, LET GO when it surges or the line snaps',
    '↔ A / D leans against the fish\'s pull to ease tension',
    '1·2·3 spots   Q bait   B shop   M sound   R restart',
    '🕐 17:00 → 21:00. Species bite in their own hours.',
  ];
  lines.forEach((line, i) => text(ctx, line, x + w / 2, y + 140 + i * 34, 15.5, '#d7e6f2', 'center', 600));
  const pulse = 0.75 + Math.sin(t * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, '— click or press SPACE to start fishing —', x + w / 2, y + h - 38, 18, '#ffe1ae', 'center', 800);
  ctx.globalAlpha = 1;
}
