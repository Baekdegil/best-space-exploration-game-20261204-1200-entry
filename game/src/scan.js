// The survey scanner: a pulse that answers.
// One job: run a scan pulse, reveal what it touches, report what was found.
import { bodyPos, totalResources } from './world.js';

export const SCAN_RANGE = 720;
export const SCAN_COOLDOWN = 6; // seconds between scans

export function makeScanner() {
  return { cooldown: 0, pulse: null, lastFound: [] };
}

// Begin a pulse from the ship. Returns true if a scan started.
export function startScan(scanner, ship) {
  if (scanner.cooldown > 0 || scanner.pulse) return false;
  scanner.pulse = { x: ship.x, y: ship.y, r: 0, speed: 620, done: false };
  scanner.cooldown = SCAN_COOLDOWN;
  return true;
}

// Advance the pulse; when its ring passes a body, that body is scanned.
// `onFound` is called once per newly scanned body.
export function updateScan(scanner, world, t, dt, onFound) {
  if (scanner.cooldown > 0) scanner.cooldown -= dt;
  const p = scanner.pulse;
  if (!p) return;
  p.r += p.speed * dt;
  for (const body of world.bodies) {
    if (body.scanned || body.kind === 'station') continue;
    const pos = bodyPos(body, t, world);
    const d = Math.hypot(pos.x - p.x, pos.y - p.y);
    if (d <= p.r && !body._pulseHit) {
      body._pulseHit = true;
      body.scanned = true;
      body.visited = true;
      onFound(body, totalResources(body));
    }
  }
  if (p.r > SCAN_RANGE + 120) {
    scanner.pulse = null;
    for (const body of world.bodies) delete body._pulseHit;
  }
}

// What a scan of this body would report (shown in the scan readout).
export function scanReport(body) {
  const parts = Object.entries(body.resources)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `${v} ${k}`);
  return {
    name: body.name,
    kind: body.kind,
    yieldText: parts.length ? parts.join(' · ') : 'No extractable resources',
    total: totalResources(body),
  };
}
