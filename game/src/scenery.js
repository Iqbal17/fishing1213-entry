// scenery.js — the dusk pier: sky that darkens from 17:00 to 21:00, lantern
// glow, layered hills, gradient water with light shafts, and the habitat of
// whichever spot you are fishing (shallows, kelp towers, or the deep reef).

export const W = 1280;
export const H = 720;
export const SURFACE_Y = 308;
export const PIER_END_X = 352;
export const DECK_Y = 296;
export const ANGLER_X = 268;

function lerp(a, b, t) { return a + (b - a) * t; }

function mixColor(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1), b = p(c2);
  const m = a.map((v, i) => Math.round(lerp(v, b[i], t)));
  return 'rgb(' + m.join(',') + ')';
}

// dayT: 0 at 17:00 (golden), 1 at 21:00 (lantern-lit night)
export function skyColors(dayT) {
  return {
    top: mixColor('#3d6ea5', '#0b1533', dayT),
    mid: mixColor('#e88ca0', '#27406e', dayT),
    low: mixColor('#ffb36b', '#3d4a7a', dayT),
    waterTop: mixColor('#2e8fb0', '#123a5e', dayT),
    waterDeep: mixColor('#0d4a68', '#04182e', dayT),
  };
}

function drawSky(ctx, dayT, t) {
  const c = skyColors(dayT);
  const grad = ctx.createLinearGradient(0, 0, 0, SURFACE_Y);
  grad.addColorStop(0, c.top);
  grad.addColorStop(0.55, c.mid);
  grad.addColorStop(1, c.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, SURFACE_Y);
  // stars fade in
  if (dayT > 0.35) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 90; i++) {
      const x = (i * 173.3) % W;
      const y = (i * 97.7) % 210;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.8 + i * 1.7));
      ctx.globalAlpha = (dayT - 0.35) * 1.4 * tw;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // sun sinking, then the moon taking over
  const sunX = 980, sunY = lerp(120, SURFACE_Y + 46, Math.min(1, dayT * 1.25));
  if (dayT < 0.85) {
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255,214,140,0.9)');
    glow.addColorStop(0.25, 'rgba(255,160,90,0.35)');
    glow.addColorStop(1, 'rgba(255,140,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
  }
  if (dayT > 0.45) {
    const moonX = 1080, moonY = lerp(190, 86, (dayT - 0.45) / 0.55);
    ctx.globalAlpha = Math.min(1, (dayT - 0.45) * 2.4);
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.top;
    ctx.beginPath();
    ctx.arc(moonX + 11, moonY - 6, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // drifting clouds, lit from below
  ctx.fillStyle = 'rgba(255,205,190,0.5)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 300 + t * (6 + i * 2)) % (W + 320)) - 160;
    const cy = 52 + (i % 3) * 46;
    const s = 0.8 + (i % 3) * 0.35;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 86 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44 * s, cy - 12 * s, 52 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 52 * s, cy - 7 * s, 46 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // far hills and a lighthouse silhouette
  ctx.fillStyle = mixColor('#5b5f8f', '#131c3a', dayT);
  ctx.beginPath();
  ctx.moveTo(0, SURFACE_Y);
  ctx.quadraticCurveTo(180, 238, 420, SURFACE_Y);
  ctx.quadraticCurveTo(700, 252, 940, SURFACE_Y);
  ctx.quadraticCurveTo(1120, 262, W, SURFACE_Y);
  ctx.closePath();
  ctx.fill();
  drawLighthouse(ctx, dayT, t);
}

function drawLighthouse(ctx, dayT, t) {
  const x = 1176, base = SURFACE_Y;
  ctx.fillStyle = '#1c2440';
  ctx.fillRect(x - 9, base - 86, 18, 86);
  ctx.fillRect(x - 13, base - 98, 26, 14);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(x - 6, base - 95, 12, 9);
  if (dayT > 0.3) {
    const sweep = Math.sin(t * 0.45) * 0.5;
    ctx.save();
    ctx.globalAlpha = 0.16 * Math.min(1, dayT + 0.2);
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.moveTo(x, base - 90);
    ctx.lineTo(x - 330, base - 150 + sweep * 130);
    ctx.lineTo(x - 330, base - 40 + sweep * 130);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawWater(ctx, dayT, spotId, t) {
  const c = skyColors(dayT);
  const grad = ctx.createLinearGradient(0, SURFACE_Y, 0, H);
  grad.addColorStop(0, c.waterTop);
  grad.addColorStop(0.45, mixColor('#14607f', '#0a2c4a', dayT));
  grad.addColorStop(1, c.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, SURFACE_Y, W, H - SURFACE_Y);
  // sun/moon glitter path
  ctx.fillStyle = dayT > 0.6 ? 'rgba(220,232,255,0.5)' : 'rgba(255,205,130,0.55)';
  for (let i = 0; i < 42; i++) {
    const y = SURFACE_Y + 8 + i * 9.5;
    const spread = 26 + i * 3.4;
    const x = 980 + Math.sin(i * 12.9898) * spread + Math.sin(t * 2 + i) * 7;
    ctx.globalAlpha = Math.max(0, 0.75 - i * 0.016);
    ctx.fillRect(x - spread * 0.32, y, spread * 0.64, 2.4);
  }
  ctx.globalAlpha = 1;
  // light shafts
  ctx.save();
  ctx.globalAlpha = 0.07 + (1 - dayT) * 0.05;
  ctx.fillStyle = '#cfeeff';
  for (let i = 0; i < 5; i++) {
    const x = 470 + i * 170 + Math.sin(t * 0.3 + i * 2) * 16;
    ctx.beginPath();
    ctx.moveTo(x, SURFACE_Y);
    ctx.lineTo(x + 56, SURFACE_Y);
    ctx.lineTo(x + 150, H);
    ctx.lineTo(x + 30, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  drawHabitat(ctx, spotId, t);
  // surface line with moving wavelets
  ctx.strokeStyle = 'rgba(230,250,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 8) {
    const y = SURFACE_Y + Math.sin(x * 0.045 + t * 2.6) * 2.2 + Math.sin(x * 0.013 - t * 1.4) * 1.6;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawHabitat(ctx, spotId, t) {
  // sandy floor
  ctx.fillStyle = 'rgba(214,186,130,0.28)';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.quadraticCurveTo(420, H - 44, 820, H - 26);
  ctx.quadraticCurveTo(1080, H - 48, W, H - 30);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  if (spotId === 'pier') {
    drawRocks(ctx, [[520, 676, 60], [760, 690, 84], [1040, 678, 66]]);
    drawGrass(ctx, t, 14, '#2e8b6e');
  } else if (spotId === 'kelp') {
    drawRocks(ctx, [[640, 688, 70], [980, 692, 90]]);
    drawKelp(ctx, t);
    drawGrass(ctx, t, 8, '#2e8b6e');
  } else {
    drawRocks(ctx, [[560, 682, 96], [850, 694, 120], [1130, 684, 88]]);
    drawCoral(ctx, t);
  }
}

function drawRocks(ctx, rocks) {
  for (const [x, y, s] of rocks) {
    ctx.fillStyle = '#274b5e';
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.42, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#35647c';
    ctx.beginPath();
    ctx.ellipse(x - s * 0.25, y - s * 0.16, s * 0.55, s * 0.26, -0.2, Math.PI, 0);
    ctx.fill();
  }
}

function drawGrass(ctx, t, count, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = 400 + ((i * 137.5) % 840);
    const h = 34 + (i % 4) * 13;
    const sway = Math.sin(t * 1.6 + i * 1.3) * 8;
    ctx.beginPath();
    ctx.moveTo(x, H - 24);
    ctx.quadraticCurveTo(x + sway * 0.4, H - 24 - h * 0.6, x + sway, H - 24 - h);
    ctx.stroke();
  }
}

function drawKelp(ctx, t) {
  for (let i = 0; i < 7; i++) {
    const x = 470 + i * 118 + (i % 2) * 34;
    const top = 392 + (i % 3) * 42;
    ctx.strokeStyle = '#1f7a4d';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, H - 20);
    for (let s = 1; s <= 5; s++) {
      const f = s / 5;
      ctx.lineTo(x + Math.sin(t * 1.1 + i + f * 4) * 17 * f, lerp(H - 20, top, f));
    }
    ctx.stroke();
    ctx.fillStyle = '#35a465';
    for (let s = 1; s <= 4; s++) {
      const f = s / 4.6;
      const lx = x + Math.sin(t * 1.1 + i + f * 4) * 17 * f;
      const ly = lerp(H - 20, top, f);
      ctx.beginPath();
      ctx.ellipse(lx + (s % 2 ? 17 : -17), ly, 19, 8, (s % 2 ? 0.6 : -0.6) + Math.sin(t + i) * 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCoral(ctx, t) {
  const corals = [[600, '#e2708a'], [900, '#f2a541'], [1150, '#b58ad6']];
  for (const [x, color] of corals) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let b = -2; b <= 2; b++) {
      ctx.beginPath();
      ctx.moveTo(x, H - 26);
      ctx.quadraticCurveTo(x + b * 16, H - 66, x + b * 27, H - 92 - Math.abs(2 - Math.abs(b)) * 12);
      ctx.stroke();
      ctx.fillStyle = '#ffe9f2';
      ctx.beginPath();
      ctx.arc(x + b * 27, H - 94 - Math.abs(2 - Math.abs(b)) * 12, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // drifting plankton sparks in the deep
  ctx.fillStyle = '#bfeaff';
  for (let i = 0; i < 40; i++) {
    const x = 380 + ((i * 211.7 + t * 9) % 880);
    const y = 360 + ((i * 83.3) % 300) + Math.sin(t + i) * 5;
    ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 1.4 + i * 2.1));
    ctx.fillRect(x, y, 2.4, 2.4);
  }
  ctx.globalAlpha = 1;
}

export function drawPier(ctx, dayT, t) {
  // posts into the water
  ctx.fillStyle = '#4a3220';
  for (const x of [36, 128, 220, 322]) ctx.fillRect(x, DECK_Y, 17, 190);
  ctx.fillStyle = 'rgba(20,60,80,0.45)';
  for (const x of [36, 128, 220, 322]) ctx.fillRect(x, SURFACE_Y + 26, 17, 160);
  // deck planks
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, DECK_Y, PIER_END_X + 14, 15);
  ctx.fillStyle = '#8f6238';
  ctx.fillRect(0, DECK_Y, PIER_END_X + 14, 5);
  ctx.strokeStyle = 'rgba(40,22,10,0.55)';
  ctx.lineWidth = 2;
  for (let x = 24; x < PIER_END_X + 14; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, DECK_Y);
    ctx.lineTo(x, DECK_Y + 15);
    ctx.stroke();
  }
  // railing behind the angler
  ctx.strokeStyle = '#5d3d22';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(6, DECK_Y - 52);
  ctx.lineTo(196, DECK_Y - 52);
  ctx.stroke();
  for (const x of [14, 74, 134, 190]) {
    ctx.beginPath();
    ctx.moveTo(x, DECK_Y);
    ctx.lineTo(x, DECK_Y - 52);
    ctx.stroke();
  }
  // crate, bucket and a resting spare rod
  ctx.fillStyle = '#96683a';
  ctx.fillRect(96, DECK_Y - 38, 44, 38);
  ctx.strokeStyle = '#6d4725';
  ctx.lineWidth = 3;
  ctx.strokeRect(96, DECK_Y - 38, 44, 38);
  ctx.beginPath();
  ctx.moveTo(96, DECK_Y - 38);
  ctx.lineTo(140, DECK_Y);
  ctx.moveTo(140, DECK_Y - 38);
  ctx.lineTo(96, DECK_Y);
  ctx.stroke();
  ctx.fillStyle = '#3f7f9e';
  ctx.beginPath();
  ctx.moveTo(160, DECK_Y - 30);
  ctx.lineTo(196, DECK_Y - 30);
  ctx.lineTo(190, DECK_Y);
  ctx.lineTo(166, DECK_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#bfe8f2';
  ctx.fillRect(163, DECK_Y - 33, 30, 5);
  drawLantern(ctx, 52, DECK_Y - 118, dayT, t);
  drawLantern(ctx, 330, DECK_Y - 104, dayT, t + 2);
}

function drawLantern(ctx, x, y, dayT, t) {
  ctx.strokeStyle = '#3c2a18';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, DECK_Y);
  ctx.lineTo(x, y - 16);
  ctx.stroke();
  const flicker = 0.9 + Math.sin(t * 9 + x) * 0.05 + Math.sin(t * 23 + x) * 0.04;
  const glowR = (58 + dayT * 66) * flicker;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, glowR);
  glow.addColorStop(0, 'rgba(255,205,110,0.75)');
  glow.addColorStop(0.4, 'rgba(255,170,80,0.28)');
  glow.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e2013';
  ctx.fillRect(x - 11, y - 17, 22, 6);
  ctx.fillRect(x - 11, y + 12, 22, 5);
  ctx.fillStyle = '#ffca7a';
  ctx.fillRect(x - 8, y - 11, 16, 23);
  ctx.fillStyle = '#fff3d0';
  ctx.fillRect(x - 3.5, y - 7, 7, 15);
}

// The angler: hat, coat, and arms that follow the rod angle. Returns the
// hand position the rod is drawn from.
export function drawAngler(ctx, t, lean, casting) {
  const x = ANGLER_X, feet = DECK_Y;
  const bob = Math.sin(t * 1.8) * 1.6;
  const hipY = feet - 52 + bob;
  const shoulderY = feet - 104 + bob;
  const leanX = lean * 15;
  ctx.lineCap = 'round';
  // legs and boots
  ctx.strokeStyle = '#33415e';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(x, hipY);
  ctx.lineTo(x - 13, feet - 4);
  ctx.moveTo(x, hipY);
  ctx.lineTo(x + 16, feet - 4);
  ctx.stroke();
  ctx.fillStyle = '#24303f';
  ctx.fillRect(x - 24, feet - 7, 20, 7);
  ctx.fillRect(x + 8, feet - 7, 21, 7);
  // coat
  ctx.fillStyle = '#c7512f';
  ctx.beginPath();
  ctx.moveTo(x - 17 + leanX * 0.4, hipY + 12);
  ctx.quadraticCurveTo(x - 20 + leanX, shoulderY + 6, x - 9 + leanX, shoulderY - 6);
  ctx.lineTo(x + 15 + leanX, shoulderY - 6);
  ctx.quadraticCurveTo(x + 21 + leanX * 0.5, hipY, x + 16 + leanX * 0.4, hipY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a63f22';
  ctx.fillRect(x - 16 + leanX * 0.4, hipY + 4, 33, 7);
  // head, hat, scarf
  const headX = x + 4 + leanX, headY = shoulderY - 24;
  ctx.fillStyle = '#f0c297';
  ctx.beginPath();
  ctx.arc(headX, headY, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e6f6a';
  ctx.beginPath();
  ctx.ellipse(headX, headY - 10, 23, 6.5, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(headX, headY - 12, 13.5, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#e8b23a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(headX - 6, headY + 14);
  ctx.quadraticCurveTo(headX + 14 + Math.sin(t * 3) * 3, headY + 20, headX + 8, headY + 36);
  ctx.stroke();
  // arms reaching to the rod grip
  const handX = x + 34 + leanX + (casting ? Math.sin(t * 10) * 3 : 0);
  const handY = shoulderY + 26;
  ctx.strokeStyle = '#c7512f';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(x + 8 + leanX, shoulderY + 8);
  ctx.quadraticCurveTo(x + 26 + leanX, shoulderY + 26, handX, handY);
  ctx.stroke();
  ctx.fillStyle = '#f0c297';
  ctx.beginPath();
  ctx.arc(handX, handY, 6, 0, Math.PI * 2);
  ctx.fill();
  return { handX, handY, headX, headY };
}

export function drawBackdrop(ctx, dayT, spotId, t) {
  drawSky(ctx, dayT, t);
  drawWater(ctx, dayT, spotId, t);
}
