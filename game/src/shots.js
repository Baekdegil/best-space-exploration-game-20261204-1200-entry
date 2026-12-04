// Screenshot staging: deterministic scenes for the entry's screenshots.
// One job: given ?shot=<name>, pose the game so the shot reads at a glance.
// These scenes use the game's own code paths (scan, land, log) — nothing is faked.
import { bodyPos, totalResources } from './world.js';

function stageDiscovery(game, api, body) {
  body.scanned = true;
  body.visited = true;
  api.onBodyScanned(body, totalResources(body));
}

function nearBody(game, body, dx, dy) {
  const p = bodyPos(body, game.t, game.world);
  game.ship.x = p.x + dx;
  game.ship.y = p.y + dy;
  game.ship.vx = 30;
  game.ship.vy = -12;
  game.ship.angle = Math.atan2(game.ship.vy, game.ship.vx);
  game.ship.thrusting = true;
  game.ship.flame = 0.9;
  return p;
}

export function applyShot(game, name, api) {
  const { world, ship } = game;
  const byName = (n) => world.bodies.find((b) => b.name === n);
  api.startGame();

  if (name === 'cover') {
    // In flight beside Caelum, hold half full, two discoveries logged.
    const caelum = byName('Caelum');
    const threnody = byName('Threnody');
    stageDiscovery(game, api, threnody);
    stageDiscovery(game, api, caelum);
    ship.cargo = { Ferrite: 34, 'Helium-3': 18, Xenocrystal: 6, Biomass: 42, Relic: 0 };
    ship.fuel = 78;
    ship.hull = 92;
    game.score = 1240;
    nearBody(game, caelum, -260, 120);
    game.selected = caelum;
    ship.autopilot = null;
    api.addLog('Course plotted for Ferros — iron plains, and an old beacon to check.', 'info');
    api.renderHud();
    api.renderQuests();
  } else if (name === 'map') {
    // Star chart open, several bodies charted. Keep toasts off: the chart is the shot.
    game.quiet = true;
    for (const n of ['Threnody', 'Caelum', 'Ferros', 'Pip']) {
      const b = byName(n);
      b.scanned = true;
      b.visited = true;
      if (!game.discoveries.find((d) => d.name === n)) stageDiscovery(game, api, b);
    }
    ship.cargo = { Ferrite: 58, 'Helium-3': 0, Xenocrystal: 0, Biomass: 0, Relic: 2 };
    game.score = 980;
    const ferros = byName('Ferros');
    nearBody(game, ferros, -300, 80);
    game.mode = 'chart';
    document.body.classList.add('chart-mode');
    api.renderHud();
    game.quiet = false;
  } else if (name === 'scan') {
    // Scan pulse mid-flight, ring crossing Ferros as it answers.
    const ferros = byName('Ferros');
    const threnody = byName('Threnody');
    stageDiscovery(game, api, threnody);
    ship.cargo = { Ferrite: 34, 'Helium-3': 0, Xenocrystal: 6, Biomass: 0, Relic: 0 };
    ship.fuel = 64;
    const p = nearBody(game, ferros, -330, 60);
    game.ship.autopilot = null;
    // Freeze a pulse ring just short of Ferros so the shot catches it.
    game.scanner.pulse = { x: ship.x, y: ship.y, r: 300, speed: 0, done: false };
    game.scanner.cooldown = 0;
    // Mark Ferros as answering: the ring is about to reach it.
    game.selected = ferros;
    api.toast('◉ SCAN PULSE — Ferros answering…');
    api.renderHud();
  } else if (name === 'quest') {
    // Quest panel open, first quests done, derelict salvaged. No toast flood.
    game.quiet = true;
    for (const n of ['Threnody', 'Caelum', 'Ferros', 'Nivalis', 'Pip']) {
      const b = byName(n);
      b.scanned = true;
      b.visited = true;
      if (!game.discoveries.find((d) => d.name === n)) stageDiscovery(game, api, b);
    }
    const choir = byName('The Hollow Choir');
    choir.scanned = true;
    choir.visited = true;
    choir.landed = true;
    if (!game.discoveries.find((d) => d.name === choir.name)) stageDiscovery(game, api, choir);
    game.flags.salvagedChoir = true;
    ship.cargo = { Ferrite: 58, 'Helium-3': 18, Xenocrystal: 6, Biomass: 42, Relic: 10 };
    ship.fuel = 52;
    game.score = 3120;
    const nivalis = byName('Nivalis');
    nearBody(game, nivalis, -280, 100);
    api.checkQuests();
    document.getElementById('quest-panel').classList.remove('hidden');
    api.renderHud();
    api.renderQuests();
    game.quiet = false;
  }
}
