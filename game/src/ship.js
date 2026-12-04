// The survey ship SSV Kestrel: thrust, drift, fuel and hull.
// One job: the ship's physics and its consumables.
export const SHIP = {
  maxFuel: 100,
  maxHull: 100,
  thrust: 260,      // px/s^2 of thrust
  boostMult: 1.9,
  maxSpeed: 340,
  brake: 320,
  fuelBurn: 3.2,    // fuel per second of full thrust
  boostBurn: 6.5,
};

export function makeShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.maxFuel, hull: SHIP.maxHull,
    cargo: { Ferrite: 0, 'Helium-3': 0, Xenocrystal: 0, Biomass: 0, Relic: 0 },
    thrusting: false, boosting: false, flame: 0,
    autopilot: null, // {x, y} world target or null
    landed: false,
  };
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// ax, ay: thrust direction (-1..1 each). Returns fuel used this step.
export function applyThrust(ship, ax, ay, dt, boost) {
  const mag = Math.hypot(ax, ay);
  if (mag < 0.05 || ship.fuel <= 0) { ship.thrusting = false; ship.boosting = false; return 0; }
  const power = SHIP.thrust * (boost ? SHIP.boostMult : 1);
  ship.vx += (ax / mag) * power * dt;
  ship.vy += (ay / mag) * power * dt;
  const sp = shipSpeed(ship);
  const cap = SHIP.maxSpeed * (boost ? 1.25 : 1);
  if (sp > cap) { ship.vx *= cap / sp; ship.vy *= cap / sp; }
  ship.angle = Math.atan2(ship.vy, ship.vx);
  ship.thrusting = true;
  ship.boosting = !!boost;
  ship.flame = Math.min(1, ship.flame + dt * 6);
  const burn = (boost ? SHIP.boostBurn : SHIP.fuelBurn) * dt;
  ship.fuel = Math.max(0, ship.fuel - burn);
  return burn;
}

export function applyBrake(ship, dt) {
  const sp = shipSpeed(ship);
  if (sp < 1) { ship.vx = 0; ship.vy = 0; return; }
  const dec = Math.min(sp, SHIP.brake * dt);
  ship.vx -= (ship.vx / sp) * dec;
  ship.vy -= (ship.vy / sp) * dec;
  ship.thrusting = false;
}

export function integrateShip(ship, dt) {
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // A whisper of drag so the ship settles instead of drifting forever.
  const drag = Math.pow(0.995, dt * 60);
  ship.vx *= drag;
  ship.vy *= drag;
  if (!ship.thrusting) ship.flame = Math.max(0, ship.flame - dt * 4);
}

export function cargoTotal(ship) {
  return Object.values(ship.cargo).reduce((s, v) => s + v, 0);
}

export function addCargo(ship, resources) {
  for (const [k, v] of Object.entries(resources)) {
    if (v > 0) ship.cargo[k] = (ship.cargo[k] || 0) + v;
  }
}
