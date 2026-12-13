// audio.js — every sound is synthesized with WebAudio: no audio files.
// Gentle water, a cast whoosh, splash, the bite ding, reel clicks, and a
// little catch jingle whose pitch rises with rarity.

let ctx = null;
let muted = false;
let waterGain = null;

export function audioReady() {
  return ctx !== null;
}

export function setMuted(value) {
  muted = value;
  if (waterGain) waterGain.gain.value = muted ? 0 : 0.035;
  return muted;
}

export function isMuted() {
  return muted;
}

// Must be called from a user gesture at least once.
export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  startWaterLoop();
}

function startWaterLoop() {
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.96 + white * 0.04; // brown-ish, soft
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  waterGain = ctx.createGain();
  waterGain.gain.value = muted ? 0 : 0.035;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.13;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 140;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  src.connect(filter);
  filter.connect(waterGain);
  waterGain.connect(ctx.destination);
  src.start();
  lfo.start();
}

function tone(freq, dur, type, vol, slideTo, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol || 0.12, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, freq, vol, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  cast() { noiseBurst(0.35, 1400, 0.10); tone(520, 0.3, 'sine', 0.03, 900); },
  splash(big) { noiseBurst(big ? 0.5 : 0.28, 700, big ? 0.22 : 0.13); tone(240, 0.18, 'sine', 0.05, 90); },
  nibble() { tone(880, 0.07, 'triangle', 0.05); },
  bite() { tone(1320, 0.16, 'triangle', 0.16); tone(1760, 0.22, 'triangle', 0.14, null, 0.09); },
  hook() { noiseBurst(0.2, 2000, 0.12); tone(392, 0.18, 'square', 0.05, 587); },
  reelClick() { noiseBurst(0.03, 3200, 0.045); },
  strain() { tone(140, 0.12, 'sawtooth', 0.035, 110); },
  snap() { noiseBurst(0.16, 2600, 0.2); tone(900, 0.3, 'sawtooth', 0.06, 160); },
  escape() { tone(440, 0.4, 'sine', 0.08, 220); noiseBurst(0.3, 600, 0.1); },
  coin() { tone(1568, 0.1, 'square', 0.045); tone(2093, 0.18, 'square', 0.045, null, 0.07); },
  buy() { sfx.coin(); tone(1047, 0.2, 'triangle', 0.09, null, 0.14); },
  catchJingle(rarity) {
    const base = 523 * Math.pow(1.122, rarity - 1);
    [0, 4, 7, 12].forEach((step, i) => {
      tone(base * Math.pow(2, step / 12), 0.34, 'triangle', 0.12, null, i * 0.11);
    });
    if (rarity >= 4) tone(base * 2, 0.6, 'sine', 0.1, null, 0.46);
  },
  dayEnd() { [392, 330, 262].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, null, i * 0.24)); },
};
