// species.js — the ten invented fish of Lantern Tide: where they live, when
// they bite, what bait tempts them, how they fight, and what they are worth.

export const SPOTS = [
  { id: 'pier', name: 'Pier Shallows', depth: '0–4 m', tint: '#1d6f8e', note: 'Sun-warmed shallows under the lanterns. Small, eager fish.' },
  { id: 'kelp', name: 'Kelp Garden', depth: '4–9 m', tint: '#14586b', note: 'Green towers and hiding places. Patient fish, better prices.' },
  { id: 'reef', name: 'Lantern Reef', depth: '9–16 m', tint: '#0d3d5c', note: 'Deep dark water. Things with lights of their own.' },
];

export const BAITS = [
  { id: 'crumb', name: 'Bread Crumb', price: 0, lure: 1.0, note: 'Free forever. Honest, humble.' },
  { id: 'shrimp', name: 'Glow Shrimp', price: 60, lure: 1.45, note: 'Bites come faster; dusk fish love it.' },
  { id: 'lure', name: 'Silver Lure', price: 150, lure: 1.9, note: 'Big hunters cannot resist the flash.' },
];

// fight: 'steady' pulls evenly, 'dasher' bursts, 'diver' sounds deep,
// 'thrash' shakes side to side. window: hours [from,to) when it bites best.
export const SPECIES = [
  { id: 'minnow', name: 'Glass Minnow', spot: 'pier', rarity: 1, kg: [0.05, 0.3], value: 4, fight: 'steady', strength: 0.35, window: [17, 21], bait: 'crumb', body: '#bfe8f2', belly: '#eefbfd', fin: '#7fc7dd', pattern: 'plain', blurb: 'Nearly transparent. Mostly optimism.' },
  { id: 'perch', name: 'Sunperch', spot: 'pier', rarity: 1, kg: [0.2, 0.9], value: 9, fight: 'steady', strength: 0.55, window: [17, 19.5], bait: 'crumb', body: '#f2a541', belly: '#ffe3ae', fin: '#d96f32', pattern: 'bars', blurb: 'Wears the sunset on its sides.' },
  { id: 'goby', name: 'Moon Goby', spot: 'pier', rarity: 2, kg: [0.15, 0.6], value: 16, fight: 'thrash', strength: 0.6, window: [19, 21], bait: 'shrimp', body: '#8d9fd6', belly: '#dfe6ff', fin: '#5f74b8', pattern: 'spots', blurb: 'Only wakes when the lanterns do.' },
  { id: 'eel', name: 'Kelp Eel', spot: 'kelp', rarity: 2, kg: [0.6, 2.4], value: 24, fight: 'diver', strength: 0.85, window: [17.5, 21], bait: 'shrimp', body: '#3f9e6e', belly: '#b9e6c8', fin: '#256b47', pattern: 'eel', blurb: 'A green ribbon with opinions.' },
  { id: 'koi', name: 'Ember Koi', spot: 'kelp', rarity: 3, kg: [1.2, 4.5], value: 48, fight: 'dasher', strength: 1.15, window: [17, 19], bait: 'crumb', body: '#f6f0e6', belly: '#ffffff', fin: '#e4572e', pattern: 'koi', blurb: 'White silk, coal-fire patches.' },
  { id: 'mackerel', name: 'Storm Mackerel', spot: 'kelp', rarity: 3, kg: [0.8, 3.2], value: 42, fight: 'dasher', strength: 1.3, window: [18, 20.5], bait: 'lure', body: '#4a7fb5', belly: '#dceefb', fin: '#2c4f78', pattern: 'stripes', blurb: 'Fast as weather, twice as rude.' },
  { id: 'carp', name: 'Pearl Carp', spot: 'reef', rarity: 4, kg: [2.5, 7.5], value: 95, fight: 'steady', strength: 1.5, window: [18.5, 21], bait: 'shrimp', body: '#e8d7f2', belly: '#fff7ff', fin: '#b58ad6', pattern: 'pearl', blurb: 'Scales like a string of moons.' },
  { id: 'angler', name: 'Lantern Angler', spot: 'reef', rarity: 4, kg: [1.5, 5.0], value: 120, fight: 'diver', strength: 1.65, window: [19.5, 21], bait: 'lure', body: '#33415e', belly: '#5b6f96', fin: '#1d2740', pattern: 'angler', blurb: 'Carries its own pier light.' },
  { id: 'sturgeon', name: 'Tide Sturgeon', spot: 'reef', rarity: 5, kg: [6, 16], value: 210, fight: 'steady', strength: 2.0, window: [17, 21], bait: 'lure', body: '#6e7f8c', belly: '#cfd9de', fin: '#43525e', pattern: 'armor', blurb: 'Older than the pier. Knows it.' },
  { id: 'leviathan', name: 'Golden Leviathan', spot: 'reef', rarity: 5, kg: [12, 30], value: 500, fight: 'thrash', strength: 2.6, window: [20, 21], bait: 'lure', body: '#f4c542', belly: '#ffedb3', fin: '#c78a1d', pattern: 'gold', blurb: 'The story every angler tells. Yours now.' },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

// Pick which fish investigates the bobber: spot table, time window and bait
// preference all weight the draw; rarity makes the good ones scarce.
export function pickSpecies(spotId, hour, baitId, rng) {
  const pool = SPECIES.filter((s) => s.spot === spotId);
  const weights = pool.map((s) => {
    let w = Math.pow(0.42, s.rarity - 1);
    const inWindow = hour >= s.window[0] && hour < s.window[1];
    w *= inWindow ? 2.2 : 0.25;
    if (s.bait === baitId) w *= 1.8;
    if (baitId === 'lure' && s.rarity >= 4) w *= 1.6;
    return w;
  });
  let total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

export function rollWeight(species, rng) {
  const [lo, hi] = species.kg;
  const t = Math.pow(rng(), 1.6); // most fish modest, a few are trophies
  return Math.round((lo + (hi - lo) * t) * 100) / 100;
}

export function catchValue(species, kg) {
  const sizeBonus = 1 + Math.max(0, kg / species.kg[1]) * 0.9;
  return Math.max(1, Math.round(species.value * sizeBonus));
}

export function rarityStars(rarity) {
  return '★'.repeat(rarity) + '☆'.repeat(5 - rarity);
}

export function rarityName(rarity) {
  return ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'][rarity - 1] || 'Common';
}
