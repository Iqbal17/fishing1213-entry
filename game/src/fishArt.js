// fishArt.js — procedural fish portraits. Each species is drawn from its
// palette and pattern so a Sunperch never looks like a Lantern Angler:
// bars, koi patches, eel ribbons, armor plates, a glowing lure, gold scales.

function bodyPath(ctx, len, tall) {
  ctx.beginPath();
  ctx.moveTo(-len * 0.5, 0);
  ctx.bezierCurveTo(-len * 0.28, -tall, len * 0.18, -tall * 1.02, len * 0.5, 0);
  ctx.bezierCurveTo(len * 0.18, tall * 1.02, -len * 0.28, tall, -len * 0.5, 0);
  ctx.closePath();
}

function drawTail(ctx, species, len, tall, wag) {
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.46, 0);
  ctx.quadraticCurveTo(-len * 0.72, -tall * 1.15 + wag, -len * 0.78, -tall * 0.95 + wag);
  ctx.quadraticCurveTo(-len * 0.62, wag * 0.4, -len * 0.78, tall * 0.95 + wag);
  ctx.quadraticCurveTo(-len * 0.72, tall * 1.15 + wag, -len * 0.46, 0);
  ctx.fill();
}

function drawFins(ctx, species, len, tall, t) {
  ctx.fillStyle = species.fin;
  ctx.globalAlpha = 0.9;
  // dorsal fin
  ctx.beginPath();
  ctx.moveTo(-len * 0.18, -tall * 0.82);
  ctx.quadraticCurveTo(len * 0.02, -tall * 1.5, len * 0.24, -tall * 0.78);
  ctx.quadraticCurveTo(len * 0.02, -tall * 0.62, -len * 0.18, -tall * 0.82);
  ctx.fill();
  // pectoral fin, paddling
  const paddle = Math.sin(t * 7) * tall * 0.22;
  ctx.beginPath();
  ctx.moveTo(len * 0.12, tall * 0.25);
  ctx.quadraticCurveTo(-len * 0.05, tall * 0.95 + paddle, len * 0.02, tall * 1.05 + paddle);
  ctx.quadraticCurveTo(len * 0.2, tall * 0.7, len * 0.12, tall * 0.25);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawPattern(ctx, species, len, tall) {
  ctx.save();
  bodyPath(ctx, len, tall);
  ctx.clip();
  if (species.pattern === 'bars' || species.pattern === 'stripes') {
    ctx.fillStyle = species.fin;
    ctx.globalAlpha = species.pattern === 'bars' ? 0.55 : 0.4;
    for (let i = 0; i < 5; i++) {
      const x = -len * 0.32 + i * len * 0.16;
      ctx.beginPath();
      ctx.ellipse(x, 0, len * 0.035, tall * 1.05, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'spots' || species.pattern === 'pearl') {
    ctx.fillStyle = species.pattern === 'pearl' ? '#ffffff' : species.fin;
    ctx.globalAlpha = 0.75;
    const spots = [[-0.3, -0.3], [-0.12, 0.25], [0.05, -0.45], [0.2, 0.1], [0.32, -0.25], [-0.22, 0.5]];
    for (const [fx, fy] of spots) {
      ctx.beginPath();
      ctx.arc(fx * len, fy * tall, tall * 0.17, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'koi') {
    ctx.fillStyle = '#e4572e';
    const patches = [[-0.28, -0.35, 0.34], [0.02, 0.3, 0.42], [0.3, -0.2, 0.3], [-0.05, -0.55, 0.26]];
    for (const [fx, fy, r] of patches) {
      ctx.beginPath();
      ctx.ellipse(fx * len, fy * tall, r * tall, r * tall * 0.72, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'armor') {
    ctx.strokeStyle = species.fin;
    ctx.lineWidth = Math.max(1.5, tall * 0.09);
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < 6; i++) {
      const x = -len * 0.36 + i * len * 0.14;
      ctx.beginPath();
      ctx.moveTo(x, -tall * 0.85);
      ctx.quadraticCurveTo(x + len * 0.05, 0, x, tall * 0.85);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8eef2';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(-len * 0.36 + i * len * 0.14, -tall * 0.5, tall * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'gold') {
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = Math.max(1, tall * 0.05);
    ctx.globalAlpha = 0.85;
    for (let row = -2; row <= 2; row++) {
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.arc(-len * 0.38 + i * len * 0.13 + (row % 2) * len * 0.05, row * tall * 0.38, tall * 0.24, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawEel(ctx, species, len, t, wag) {
  ctx.strokeStyle = species.body;
  ctx.lineCap = 'round';
  const segments = 14;
  for (let pass = 0; pass < 2; pass++) {
    ctx.lineWidth = len * (pass === 0 ? 0.16 : 0.09);
    ctx.strokeStyle = pass === 0 ? species.fin : species.body;
    ctx.beginPath();
    for (let i = 0; i <= segments; i++) {
      const f = i / segments;
      const x = len * 0.5 - f * len;
      const y = Math.sin(t * 5 - f * 6.5) * len * 0.09 * f + wag * f;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#10231a';
  ctx.beginPath();
  ctx.arc(len * 0.42, -len * 0.03, Math.max(1.6, len * 0.022), 0, Math.PI * 2);
  ctx.fill();
}

// Draw one fish centred at (x, y), `len` pixels nose-to-tail, facing `dir`
// (+1 right, -1 left). `t` animates tail and fins; `tilt` pitches the body.
export function drawFish(ctx, species, x, y, len, dir, t, tilt) {
  const tall = len * (species.pattern === 'angler' ? 0.34 : 0.27);
  const wag = Math.sin(t * 6.2) * tall * 0.34;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((tilt || 0) * dir);
  ctx.scale(dir, 1);
  if (species.pattern === 'eel') {
    drawEel(ctx, species, len, t, wag);
    ctx.restore();
    return;
  }
  drawTail(ctx, species, len, tall, wag);
  drawFins(ctx, species, len, tall, t);
  const grad = ctx.createLinearGradient(0, -tall, 0, tall);
  grad.addColorStop(0, species.body);
  grad.addColorStop(0.62, species.body);
  grad.addColorStop(1, species.belly);
  bodyPath(ctx, len, tall);
  ctx.fillStyle = grad;
  ctx.fill();
  drawPattern(ctx, species, len, tall);
  // gill curve
  ctx.strokeStyle = 'rgba(10,30,45,0.35)';
  ctx.lineWidth = Math.max(1, len * 0.012);
  ctx.beginPath();
  ctx.arc(len * 0.24, 0, tall * 0.78, -1.05, 1.05);
  ctx.stroke();
  // eye with a catchlight
  ctx.fillStyle = '#0d1b26';
  ctx.beginPath();
  ctx.arc(len * 0.36, -tall * 0.28, Math.max(1.8, len * 0.028), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(len * 0.375, -tall * 0.37, Math.max(0.8, len * 0.011), 0, Math.PI * 2);
  ctx.fill();
  // mouth
  ctx.strokeStyle = 'rgba(10,30,45,0.55)';
  ctx.beginPath();
  ctx.arc(len * 0.47, tall * 0.12, len * 0.045, 0.4, 2.2);
  ctx.stroke();
  if (species.pattern === 'angler') drawAnglerLure(ctx, len, tall, t);
  ctx.restore();
}

function drawAnglerLure(ctx, len, tall, t) {
  const sway = Math.sin(t * 2.4) * len * 0.03;
  ctx.strokeStyle = '#1d2740';
  ctx.lineWidth = Math.max(1.5, len * 0.016);
  ctx.beginPath();
  ctx.moveTo(len * 0.3, -tall * 0.85);
  ctx.quadraticCurveTo(len * 0.52, -tall * 1.7, len * 0.62 + sway, -tall * 1.15);
  ctx.stroke();
  const glow = ctx.createRadialGradient(len * 0.62 + sway, -tall * 1.1, 0, len * 0.62 + sway, -tall * 1.1, len * 0.22);
  glow.addColorStop(0, 'rgba(255,240,170,0.95)');
  glow.addColorStop(0.35, 'rgba(255,214,110,0.45)');
  glow.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(len * 0.62 + sway, -tall * 1.1, len * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffeeb0';
  ctx.beginPath();
  ctx.arc(len * 0.62 + sway, -tall * 1.1, Math.max(2.5, len * 0.035), 0, Math.PI * 2);
  ctx.fill();
}

// A soft silhouette for fish still deciding whether to bite.
export function drawShadowFish(ctx, x, y, len, dir, t) {
  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  const tall = len * 0.26;
  const wag = Math.sin(t * 5.4) * tall * 0.3;
  ctx.fillStyle = '#06283d';
  ctx.beginPath();
  ctx.moveTo(-len * 0.46, 0);
  ctx.lineTo(-len * 0.76, -tall + wag);
  ctx.lineTo(-len * 0.7, wag);
  ctx.lineTo(-len * 0.76, tall + wag);
  ctx.closePath();
  ctx.fill();
  bodyPath(ctx, len, tall);
  ctx.fill();
  ctx.restore();
}
