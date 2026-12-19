// world-data.js — the archipelago the ledger flies over, generated once from a seed.
// Every count the title claims is built here: 12 island strips, 96 target rings,
// 36 cargo drop zones, 18 storm cells, 9 rival aces, 48 sorties.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function nextRandom() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const STRIP_NAMES = [
  'Ledger Cay', 'Brine Atoll', 'Kite Harbour', 'Saffron Isle', 'Gull Rock',
  'Tern Shoal', 'Copper Bay', 'Mica Point', 'Velvet Reef', 'Pumice Town',
  'Alder Quay', 'Last Light',
];
const ACE_NAMES = [
  'Mara Voss', 'Ilya Brandt', 'Sana Okafor', 'Petr Havel', 'June Calloway',
  'Rui Tavares', 'Noor Haddad', 'Elke Brandt', 'Tomas Rey',
];
const CARGO_KINDS = ['mail sacks', 'clinic crates', 'lamp oil', 'seed tins', 'radio valves', 'fresh bread'];
const SORTIE_KINDS = ['ring-run', 'cargo-drop', 'storm-rescue', 'precision-landing'];

export function buildArchipelago(seed = 1912) {
  const rand = makeRng(seed);
  const strips = STRIP_NAMES.map((name, i) => {
    const angle = (i / STRIP_NAMES.length) * Math.PI * 2 + rand() * 0.35;
    const dist = i === 0 ? 0 : 2600 + rand() * 5200;
    return {
      id: i, name,
      x: Math.cos(angle) * dist, z: Math.sin(angle) * dist,
      radius: 500 + rand() * 300,
      peak: 80 + rand() * 190,
      runwayHeading: Math.floor(rand() * 18) * 10,
      hue: 96 + rand() * 60,
    };
  });

  // 96 rings: eight threaded on a climbing arc out of every strip.
  const rings = [];
  for (const strip of strips) {
    const base = (strip.runwayHeading * Math.PI) / 180;
    for (let k = 0; k < 8; k++) {
      const along = 900 + k * 780;
      const sway = Math.sin(k * 1.15 + strip.id) * 420;
      rings.push({
        id: rings.length, stripId: strip.id,
        x: strip.x + Math.sin(base) * along + Math.cos(base) * sway,
        z: strip.z - Math.cos(base) * along + Math.sin(base) * sway,
        y: 260 + k * 95 + (k % 3) * 60,
        radius: 78 - k * 3, threaded: false,
      });
    }
  }

  // 36 cargo drop zones: three marked fields beside every strip.
  const cargoZones = [];
  for (const strip of strips) {
    for (let k = 0; k < 3; k++) {
      const a = rand() * Math.PI * 2;
      const d = strip.radius * (0.35 + rand() * 0.4);
      cargoZones.push({
        id: cargoZones.length, stripId: strip.id,
        x: strip.x + Math.cos(a) * d, z: strip.z + Math.sin(a) * d,
        radius: 150, kind: CARGO_KINDS[(strip.id + k) % CARGO_KINDS.length],
        delivered: false,
      });
    }
  }

  // 18 storm cells drifting between the islands.
  const storms = [];
  for (let i = 0; i < 18; i++) {
    const a = rand() * Math.PI * 2;
    const d = 1800 + rand() * 6200;
    storms.push({
      id: i, x: Math.cos(a) * d, z: Math.sin(a) * d,
      radius: 700 + rand() * 650, top: 900 + rand() * 700,
      drift: (rand() - 0.5) * 14, strength: 0.5 + rand() * 0.9,
    });
  }

  // 9 rival aces with a ledger time to beat on every kind of sortie.
  const aces = ACE_NAMES.map((name, i) => ({
    id: i, name, callsign: 'ACE-' + (i + 1),
    parSeconds: 150 + i * 17, ringsPar: 5 + (i % 4),
    colour: ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff', '#80ed99', '#ff9e00', '#4cc9f0'][i],
  }));

  // 48 sorties: four kinds of goal, twelve strips, one fuel ledger each.
  const sorties = [];
  for (let i = 0; i < 48; i++) {
    const kind = SORTIE_KINDS[i % 4];
    const strip = strips[(i * 5 + 3) % 12];
    const ace = aces[i % 9];
    sorties.push({
      id: i, kind, stripId: strip.id, aceId: ace.id,
      title: sortieTitle(kind, strip.name, i),
      fuel: kind === 'storm-rescue' ? 62 : kind === 'ring-run' ? 74 : 82,
      ringsNeeded: kind === 'ring-run' ? 5 + (i % 3) : 0,
      cargoNeeded: kind === 'cargo-drop' ? 2 : 0,
      phase: ['dawn', 'morning', 'golden', 'dusk'][i % 4],
      reward: 120 + (i % 7) * 45,
    });
  }

  return { strips, rings, cargoZones, storms, aces, sorties };
}

export function sortieTitle(kind, stripName, i) {
  const n = String(i + 1).padStart(2, '0');
  if (kind === 'ring-run') return `Sortie ${n}: thread the ${stripName} rings, land on fumes`;
  if (kind === 'cargo-drop') return `Sortie ${n}: drop cargo over ${stripName}, keep the hull whole`;
  if (kind === 'storm-rescue') return `Sortie ${n}: rescue beacon inside the ${stripName} storm`;
  return `Sortie ${n}: precision landing at ${stripName}, slow and soft`;
}

export const WORLD_COUNTS = {
  sorties: 48, strips: 12, rings: 96, cargoZones: 36, storms: 18, aces: 9,
};

export function nearestStrip(world, x, z) {
  let best = null;
  for (const strip of world.strips) {
    const d = Math.hypot(strip.x - x, strip.z - z);
    if (!best || d < best.distance) best = { strip, distance: d };
  }
  return best;
}

export function terrainHeightAt(world, x, z) {
  let height = 0;
  for (const strip of world.strips) {
    const d = Math.hypot(strip.x - x, strip.z - z);
    if (d < strip.radius) {
      const cone = strip.peak * Math.pow(1 - d / strip.radius, 1.6);
      const flat = d < 340 ? Math.min(cone, 26) : cone; // graded field around the runway
      height = Math.max(height, flat);
    }
  }
  return height;
}
