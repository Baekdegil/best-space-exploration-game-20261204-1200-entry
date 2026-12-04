// Star system generation for the Veyl Reach.
// One job: build the seeded system — star, planets, moons, belt, derelict,
// anomaly and home station — and answer "where is this body right now?"
import { makeRng } from './rng.js';

export const SYSTEM_SEED = 'veyl-reach-2026';
export const SYSTEM_RADIUS = 4200;

const RESOURCE_NAMES = ['Ferrite', 'Helium-3', 'Xenocrystal', 'Biomass', 'Relic'];

const PLANET_DEFS = [
  {
    name: 'Threnody', kind: 'lava world', orbitR: 620, radius: 46,
    base: '#c2410c', light: '#fb923c', dark: '#431407',
    resources: { Ferrite: 34, 'Helium-3': 0, Xenocrystal: 6, Biomass: 0, Relic: 0 },
    discovery: 'Rivers of molten glass run between basalt ridges. The heat shimmer hides rich Xenocrystal seams.',
    blurb: 'A world still cooling from its birth. Landing crews wear double-shielded suits.',
  },
  {
    name: 'Caelum', kind: 'ocean world', orbitR: 980, radius: 58,
    base: '#0369a1', light: '#38bdf8', dark: '#082f49',
    resources: { Ferrite: 8, 'Helium-3': 0, Xenocrystal: 0, Biomass: 42, Relic: 0 },
    discovery: 'Bioluminescent reefs pulse in slow waves across the shallows. The biomass here is unlike anything in the archive.',
    blurb: 'One endless sea under a pale sky. Something below the waves answers the scan with light.',
  },
  {
    name: 'Ferros', kind: 'iron world', orbitR: 1380, radius: 52,
    base: '#92400e', light: '#d97706', dark: '#292524',
    resources: { Ferrite: 58, 'Helium-3': 0, Xenocrystal: 0, Biomass: 0, Relic: 2 },
    discovery: 'A shattered survey beacon from a forgotten expedition, half-buried in iron dust. Its log is intact.',
    blurb: 'Rust-red plains, cratered and quiet. Old metal lies everywhere, waiting to be picked up.',
  },
  {
    name: 'Nivalis', kind: 'ice world', orbitR: 1820, radius: 50,
    base: '#bae6fd', light: '#f0f9ff', dark: '#155e75',
    resources: { Ferrite: 12, 'Helium-3': 18, Xenocrystal: 0, Biomass: 6, Relic: 0 },
    discovery: 'Helium-3 frost coats the polar vents. Under the ice, a warm current carries drifting spores.',
    blurb: 'Glaciers grind slowly over a hidden ocean. The vents breathe out frozen gas.',
  },
  {
    name: 'Zephyr', kind: 'gas giant', orbitR: 2450, radius: 96,
    base: '#b45309', light: '#fcd34d', dark: '#451a03', ring: true,
    resources: { Ferrite: 0, 'Helium-3': 64, Xenocrystal: 0, Biomass: 0, Relic: 0 },
    discovery: 'The storm bands hide a calm eye the size of a moon. Skimming its edge yields pure Helium-3.',
    blurb: 'A banded giant with a gravity well that tugs at careless pilots. Its rings glitter with ice.',
  },
  {
    name: 'Umbra', kind: 'dark world', orbitR: 3100, radius: 44,
    base: '#334155', light: '#94a3b8', dark: '#020617',
    resources: { Ferrite: 20, 'Helium-3': 0, Xenocrystal: 22, Biomass: 0, Relic: 4 },
    discovery: 'Crystalline spires grow in the permanent night. They hum at a frequency the ship can almost translate.',
    blurb: 'The far world, tidally locked, one face forever dark. The spires there are not natural — or not only natural.',
  },
];

const MOON_DEFS = [
  { name: 'Pip', parent: 'Caelum', orbitR: 130, radius: 14, base: '#a8a29e', light: '#e7e5e4', dark: '#44403c',
    resources: { Ferrite: 10, 'Helium-3': 0, Xenocrystal: 0, Biomass: 0, Relic: 0 },
    discovery: 'A pockmarked moon with a crater full of loose Ferrite nodules, easy pickings.' },
  { name: 'Sable', parent: 'Zephyr', orbitR: 210, radius: 18, base: '#78716c', light: '#d6d3d1', dark: '#1c1917',
    resources: { Ferrite: 6, 'Helium-3': 8, Xenocrystal: 4, Biomass: 0, Relic: 0 },
    discovery: 'A captured rock with frost-filled cracks. A little of everything, if you land gently.' },
];

export function buildWorld(seedStr = SYSTEM_SEED) {
  const rng = makeRng(seedStr);
  const bodies = [];
  const cratersFor = (r, count, seed) => {
    const cr = makeRng(seed);
    const out = [];
    for (let i = 0; i < count; i++) {
      const a = cr.range(0, Math.PI * 2);
      const d = cr.range(0, r * 0.72);
      out.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, r: cr.range(r * 0.05, r * 0.16) });
    }
    return out;
  };

  const star = {
    id: 'star-aurelia', name: 'Aurelia Prime', kind: 'star', orbitR: 0, angle0: 0, angSpeed: 0,
    radius: 150, base: '#f59e0b', light: '#fde68a', dark: '#b45309',
    resources: {}, scanned: false, landed: false, visited: false,
    discovery: 'Aurelia Prime burns steady and gold. Its flare cycle is the clock the whole Reach runs on.',
    blurb: 'The heart of the system. Do not fly too close — flares scour hull plating.',
    craters: [], hazard: 'flare',
  };
  bodies.push(star);

  for (const def of PLANET_DEFS) {
    const angle0 = rng.range(0, Math.PI * 2);
    const body = {
      id: 'planet-' + def.name.toLowerCase(), ...def,
      angle0, angSpeed: (rng.range(0.004, 0.012) * (rng.chance(0.5) ? 1 : -1)) / (def.orbitR / 1000),
      scanned: false, landed: false, visited: false,
      craters: cratersFor(def.radius, def.kind === 'gas giant' ? 0 : 9, def.name),
      moons: [],
    };
    bodies.push(body);
  }

  for (const mdef of MOON_DEFS) {
    const parent = bodies.find((b) => b.name === mdef.parent);
    const moon = {
      id: 'moon-' + mdef.name.toLowerCase(), ...mdef, kind: 'moon',
      angle0: rng.range(0, Math.PI * 2), angSpeed: rng.range(0.02, 0.05),
      scanned: false, landed: false, visited: false, craters: cratersFor(mdef.radius, 4, mdef.name),
      parentId: parent.id,
    };
    parent.moons.push(moon);
    bodies.push(moon);
  }

  const stationPlanet = bodies.find((b) => b.name === 'Caelum');
  const station = {
    id: 'station-meridian', name: 'Meridian Anchorage', kind: 'station',
    orbitR: stationPlanet.orbitR + 150, angle0: stationPlanet.angle0 + 0.6,
    angSpeed: stationPlanet.angSpeed, radius: 26,
    base: '#e2e8f0', light: '#ffffff', dark: '#475569',
    resources: {}, scanned: true, landed: false, visited: true,
    discovery: 'Home berth. The Anchorage refuels and repairs the Kestrel, free of charge, no questions asked.',
    blurb: 'Your home station. Dock here to refuel and repair.',
    craters: [], hazard: null,
  };
  bodies.push(station);

  const derelict = {
    id: 'derelict-choir', name: 'The Hollow Choir', kind: 'derelict',
    orbitR: 2050, angle0: rng.range(0, Math.PI * 2), angSpeed: 0.004,
    radius: 30, base: '#64748b', light: '#cbd5e1', dark: '#0f172a',
    resources: { Ferrite: 16, 'Helium-3': 0, Xenocrystal: 0, Biomass: 0, Relic: 8 },
    scanned: false, landed: false, visited: false,
    discovery: 'A silent generation ship, dark for a century. Its vaults hold Relic fragments — and a choir of dead radios.',
    blurb: 'A derelict generation ship, drifting between the ice and the giant. Salvage crews never came back.',
    craters: [], hazard: null,
  };
  bodies.push(derelict);

  const anomaly = {
    id: 'anomaly-pale', name: 'The Pale Signal', kind: 'anomaly',
    orbitR: 3650, angle0: rng.range(0, Math.PI * 2), angSpeed: 0.002,
    radius: 34, base: '#c4b5fd', light: '#ede9fe', dark: '#4c1d95',
    resources: { Ferrite: 0, 'Helium-3': 0, Xenocrystal: 14, Biomass: 0, Relic: 6 },
    scanned: false, landed: false, visited: false,
    discovery: 'The signal repeats every 11 seconds: a prime-number countdown in a language no archive knows. It is waiting for an answer.',
    blurb: 'Something out past Umbra is broadcasting. The signal is old, patient, and addressed to no one.',
    craters: [], hazard: null,
  };
  bodies.push(anomaly);

  // Asteroid belt between Ferros and Nivalis.
  const asteroids = [];
  for (let i = 0; i < 90; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(1520, 1720);
    const verts = [];
    const n = rng.int(6, 9);
    for (let k = 0; k < n; k++) {
      const va = (k / n) * Math.PI * 2;
      const vr = rng.range(6, 16);
      verts.push({ x: Math.cos(va) * vr, y: Math.sin(va) * vr });
    }
    asteroids.push({ angle0: a, orbitR: r, angSpeed: rng.range(0.008, 0.02), size: rng.range(6, 16), verts, spin: rng.range(-0.4, 0.4) });
  }

  // Fuel caches: two small pods left by an earlier survey.
  const caches = [
    { id: 'cache-1', name: 'Fuel Cache Alpha', kind: 'cache', orbitR: 1150, angle0: rng.range(0, Math.PI * 2), angSpeed: 0.006, radius: 16, base: '#fbbf24', light: '#fef3c7', dark: '#78350f', resources: {}, scanned: false, landed: false, visited: false, discovery: 'A survey pod with a full fuel drum, left by the first expedition. Still sealed.', blurb: 'An emergency fuel pod. Land to take its drum.', craters: [] },
    { id: 'cache-2', name: 'Fuel Cache Beta', kind: 'cache', orbitR: 2750, angle0: rng.range(0, Math.PI * 2), angSpeed: 0.004, radius: 16, base: '#fbbf24', light: '#fef3c7', dark: '#78350f', resources: {}, scanned: false, landed: false, visited: false, discovery: 'A second survey pod, its drum untouched. Someone planned this route carefully.', blurb: 'An emergency fuel pod. Land to take its drum.', craters: [] },
  ];
  bodies.push(...caches);

  const starfield = [];
  for (let i = 0; i < 420; i++) {
    starfield.push({
      x: rng.range(-SYSTEM_RADIUS * 1.4, SYSTEM_RADIUS * 1.4),
      y: rng.range(-SYSTEM_RADIUS * 1.4, SYSTEM_RADIUS * 1.4),
      r: rng.range(0.5, 1.8), depth: rng.range(0.15, 0.6), tw: rng.range(0, Math.PI * 2),
    });
  }

  return { seed: seedStr, bodies, asteroids, starfield, star, station, derelict, anomaly, resourceNames: RESOURCE_NAMES };
}

// Current world position of a body at mission time t (seconds).
export function bodyPos(body, t, world) {
  if (body.kind === 'star') return { x: 0, y: 0 };
  if (body.parentId) {
    const parent = world.bodies.find((b) => b.id === body.parentId);
    const pp = bodyPos(parent, t, world);
    const a = body.angle0 + body.angSpeed * t;
    return { x: pp.x + Math.cos(a) * body.orbitR, y: pp.y + Math.sin(a) * body.orbitR };
  }
  const a = body.angle0 + body.angSpeed * t;
  return { x: Math.cos(a) * body.orbitR, y: Math.sin(a) * body.orbitR };
}

export function bodyAt(world, x, y, t, pad = 0) {
  let best = null;
  let bestD = Infinity;
  for (const b of world.bodies) {
    if (b.kind === 'star') continue;
    const p = bodyPos(b, t, world);
    const d = Math.hypot(x - p.x, y - p.y) - b.radius;
    if (d < bestD) { bestD = d; best = { body: b, pos: p, dist: d }; }
  }
  return bestD <= pad ? best : null;
}

export function totalResources(body) {
  return Object.values(body.resources).reduce((s, v) => s + v, 0);
}
