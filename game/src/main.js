// Starlight Surveyor — game loop, input, HUD, screens and mission state.
// One job: wire the world, ship, scanner, quests and renderer into a playable game.
import { buildWorld, bodyPos, bodyAt, totalResources } from './world.js';
import { makeShip, applyThrust, applyBrake, integrateShip, shipSpeed, cargoTotal, addCargo, SHIP } from './ship.js';
import { makeScanner, startScan, updateScan, SCAN_RANGE, SCAN_COOLDOWN } from './scan.js';
import { makeQuests, updateQuests, questsDone } from './quests.js';
import { makeSound } from './audio.js';
import { drawWorld, drawChart } from './render.js';
import { applyShot } from './shots.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SEED = params.get('seed') || 'veyl-reach-2026';

const world = buildWorld(SEED);
const startPos = bodyPos(world.station, 0, world);
const ship = makeShip(startPos.x + 90, startPos.y + 40);
const scanner = makeScanner();
const quests = makeQuests();
const sound = makeSound();

const game = {
  world, ship, scanner, quests, t: 0,
  mode: 'title', // title | playing | paused | help | chart | gameover | complete
  prevMode: 'playing',
  selected: null,
  particles: [],
  discoveries: [], // {name, kind, text, time}
  log: [],         // {time, text, kind}
  flags: {},
  score: 0,
  toasts: [],
  flareWarned: false,
  strandedTimer: 0,
};

const canvas = $('game');
const ctx = canvas.getContext('2d');
let view = { w: 1280, h: 800 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.floor(view.w * dpr);
  canvas.height = Math.floor(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---- logging, toasts, score -------------------------------------------------
function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function addLog(text, kind = 'info') {
  game.log.unshift({ time: game.t, text, kind });
  if (game.log.length > 40) game.log.pop();
  renderLog();
}

function toast(text, ms = 4200) {
  if (game.quiet) return; // screenshot staging: keep the frame clean
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  $('toasts').appendChild(el);
  game.toasts.push(el);
  setTimeout(() => { el.classList.add('fade'); setTimeout(() => el.remove(), 600); }, ms);
}

function addScore(n) { game.score += n; }

function renderLog() {
  const el = $('log-list');
  el.innerHTML = '';
  for (const entry of game.log.slice(0, 14)) {
    const li = document.createElement('li');
    li.className = 'log-' + entry.kind;
    const time = document.createElement('span');
    time.className = 'log-time';
    time.textContent = fmtTime(entry.time);
    li.appendChild(time);
    li.appendChild(document.createTextNode(' ' + entry.text));
    el.appendChild(li);
  }
  $('log-count').textContent = `${game.discoveries.length} discoveries`;
}

function renderQuests() {
  const el = $('quest-list');
  el.innerHTML = '';
  for (const q of quests) {
    const li = document.createElement('li');
    li.className = q.done ? 'quest-done' : '';
    const mark = document.createElement('span');
    mark.className = 'quest-mark';
    mark.textContent = q.done ? '✓' : '○';
    const body = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = q.title + (q.done ? '' : `  ·  +${q.reward} pts`);
    const desc = document.createElement('div');
    desc.className = 'quest-desc';
    desc.textContent = q.desc;
    body.appendChild(title);
    body.appendChild(desc);
    li.appendChild(mark);
    li.appendChild(body);
    el.appendChild(li);
  }
  $('quest-count').textContent = `${questsDone(quests)}/${quests.length} quests`;
}

function renderHud() {
  $('fuel-fill').style.width = `${(ship.fuel / SHIP.maxFuel) * 100}%`;
  $('fuel-text').textContent = `${Math.ceil(ship.fuel)} / ${SHIP.maxFuel}`;
  $('fuel-fill').classList.toggle('low', ship.fuel < 25);
  $('hull-fill').style.width = `${(ship.hull / SHIP.maxHull) * 100}%`;
  $('hull-text').textContent = `${Math.ceil(ship.hull)} / ${SHIP.maxHull}`;
  $('hull-fill').classList.toggle('low', ship.hull < 30);
  $('res-ferrite').textContent = ship.cargo.Ferrite;
  $('res-helium').textContent = ship.cargo['Helium-3'];
  $('res-xeno').textContent = ship.cargo.Xenocrystal;
  $('res-bio').textContent = ship.cargo.Biomass;
  $('res-relic').textContent = ship.cargo.Relic;
  $('score').textContent = game.score.toLocaleString('en-US');
  $('clock').textContent = fmtTime(game.t);
  $('speed').textContent = `${Math.round(shipSpeed(ship))} m/s`;
  const cd = Math.max(0, scanner.cooldown);
  $('scan-btn').textContent = scanner.pulse ? 'SCANNING…' : cd > 0 ? `SCAN (${Math.ceil(cd)}s)` : 'SCAN [E]';
  $('scan-btn').disabled = cd > 0 || !!scanner.pulse;
  const near = nearestBody(120);
  $('land-btn').disabled = !near;
  $('land-btn').textContent = near ? `LAND — ${near.body.name} [L]` : 'LAND [L]';
  $('objective').textContent = nextObjective();
  $('status').textContent = `Fuel ${Math.ceil(ship.fuel)}, hull ${Math.ceil(ship.hull)}, ${game.discoveries.length} discoveries, score ${game.score}.`;
}

function nextObjective() {
  const q = quests.find((x) => !x.done);
  if (!q) return 'All quests complete — survey finished.';
  return 'Next: ' + q.title + ' — ' + q.desc;
}

// ---- discovery, landing, hazards -------------------------------------------
function onBodyScanned(body, total) {
  const entry = { name: body.name, kind: body.kind, text: body.discovery, time: game.t };
  game.discoveries.push(entry);
  addScore(150 + total * 5);
  addLog(`Scanned ${body.name} (${body.kind}) — ${body.discovery}`, 'discovery');
  toast(`✦ DISCOVERY — ${body.name}: ${body.discovery}`, 6000);
  sound.discovery();
  if (body.id === 'anomaly-pale') game.flags.scannedAnomaly = true;
  if (body.kind === 'anomaly' || body.kind === 'derelict') burst(ship.x, ship.y, 26, '#c4b5fd');
  checkQuests();
}

function nearestBody(pad = 120) {
  return bodyAt(world, ship.x, ship.y, game.t, pad);
}

function landOrDock() {
  const near = nearestBody(110);
  if (!near) return;
  const { body, pos } = near;
  if (shipSpeed(ship) > 60) {
    toast('Too fast to land — brake first [Space].');
    sound.alarm();
    return;
  }
  if (body.kind === 'station') {
    ship.fuel = SHIP.maxFuel;
    ship.hull = SHIP.maxHull;
    ship.x = pos.x + 90;
    ship.y = pos.y + 40;
    ship.vx = 0; ship.vy = 0;
    addLog('Docked at Meridian Anchorage — fuel and hull restored.', 'good');
    toast('⛽ Docked — fuel and hull fully restored.');
    sound.land();
    if (cargoTotal(ship) >= 100 && !game.flags.homecoming) {
      game.flags.homecoming = true;
      addLog('Homecoming: delivered a full hold to the Anchorage.', 'good');
    }
    checkQuests();
    return;
  }
  if (body.kind === 'cache') {
    if (body.landed) { toast('This cache is already empty.'); return; }
    body.landed = true;
    body.visited = true;
    ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + 45);
    addScore(80);
    addLog(`Opened ${body.name} — took a fuel drum (+45 fuel).`, 'good');
    toast(`⛽ ${body.name}: +45 fuel.`);
    sound.land();
    burst(ship.x, ship.y, 18, '#fbbf24');
    return;
  }
  if (body.kind === 'star') return;
  if (body.landed) { toast(`${body.name} is already surveyed — its hold is empty.`); return; }
  body.landed = true;
  body.visited = true;
  const gained = { ...body.resources };
  addCargo(ship, gained);
  const total = totalResources(body);
  addScore(100 + total * 10);
  addLog(`Landed on ${body.name} — collected ${total} units (${Object.entries(gained).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${k}`).join(', ') || 'nothing new'}).`, 'good');
  toast(`⬇ Landed on ${body.name} — collected ${total} units of cargo.`);
  sound.land();
  burst(ship.x, ship.y, 22, '#2dd4bf');
  if (body.id === 'derelict-choir') {
    game.flags.salvagedChoir = true;
    addLog('Salvaged the Hollow Choir — Relic fragments secured from its vaults.', 'discovery');
  }
  ship.vx *= 0.2; ship.vy *= 0.2;
  checkQuests();
}

function checkQuests() {
  const state = {
    discoveries: game.discoveries,
    cargoTotal: cargoTotal(ship),
    flags: game.flags,
  };
  const fresh = updateQuests(quests, state);
  for (const q of fresh) {
    addScore(q.reward);
    addLog(`Quest complete: ${q.title} (+${q.reward} pts).`, 'quest');
    toast(`★ QUEST COMPLETE — ${q.title} (+${q.reward} pts)`, 5200);
    sound.quest();
  }
  renderQuests();
  if (questsDone(quests) === quests.length && game.mode === 'playing') {
    endGame(true);
  }
}

function burst(x, y, n, color) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 140;
    game.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.7 + Math.random() * 0.5, maxLife: 1.2, r: 1.5 + Math.random() * 2.5, color,
    });
  }
}

function damageHull(n, cause) {
  if (game.mode !== 'playing') return;
  ship.hull = Math.max(0, ship.hull - n);
  addLog(`Hull damage (${cause}) — ${n} pts. Hull ${Math.ceil(ship.hull)}.`, 'bad');
  sound.thud();
  burst(ship.x, ship.y, 12, '#f87171');
  if (ship.hull <= 0) endGame(false, 'Hull destroyed — the Kestrel broke apart in the dark.');
}

function updateHazards(dt) {
  // Solar flares near the star.
  const dStar = Math.hypot(ship.x, ship.y);
  if (dStar < 480) {
    ship.hull = Math.max(0, ship.hull - 6 * dt);
    if (!game.flareWarned) {
      game.flareWarned = true;
      toast('⚠ SOLAR FLARE — hull taking damage. Pull away from Aurelia Prime!');
      addLog('Solar flare warning — too close to Aurelia Prime.', 'bad');
      sound.alarm();
    }
    if (ship.hull <= 0) { endGame(false, 'Hull destroyed — the Kestrel burned in a solar flare.'); return; }
  } else if (dStar > 700) game.flareWarned = false;

  // Gravity well of the gas giant.
  const zephyr = world.bodies.find((b) => b.name === 'Zephyr');
  const zp = bodyPos(zephyr, game.t, world);
  const dz = Math.hypot(ship.x - zp.x, ship.y - zp.y);
  if (dz < 420 && dz > zephyr.radius + 10) {
    const pull = 90 * (1 - dz / 420);
    ship.vx += ((zp.x - ship.x) / dz) * pull * dt;
    ship.vy += ((zp.y - ship.y) / dz) * pull * dt;
  }

  // Asteroid collisions.
  for (const a of world.asteroids) {
    const ang = a.angle0 + a.angSpeed * game.t;
    const ax = Math.cos(ang) * a.orbitR;
    const ay = Math.sin(ang) * a.orbitR;
    const d = Math.hypot(ship.x - ax, ship.y - ay);
    if (d < a.size + 12) {
      const now = game.t;
      if (!a._hitAt || now - a._hitAt > 1.2) {
        a._hitAt = now;
        const nx = (ship.x - ax) / (d || 1);
        const ny = (ship.y - ay) / (d || 1);
        ship.vx = nx * 160;
        ship.vy = ny * 160;
        damageHull(8, 'asteroid impact');
      }
    }
  }

  // Stranded: no fuel, far from help.
  if (ship.fuel <= 0 && shipSpeed(ship) < 12) {
    const sp = bodyPos(world.station, game.t, world);
    const ds = Math.hypot(ship.x - sp.x, ship.y - sp.y);
    if (ds > 500) {
      game.strandedTimer += dt;
      if (game.strandedTimer > 8) {
        endGame(false, 'Out of fuel, adrift far from help — the survey ends here.');
        return;
      }
      if (Math.floor(game.strandedTimer) !== Math.floor(game.strandedTimer - dt)) {
        toast(`⚠ Out of fuel — drifting. Rescue window closing… (${Math.ceil(8 - game.strandedTimer)}s)`);
      }
    } else {
      game.strandedTimer = 0;
    }
  } else {
    game.strandedTimer = 0;
  }
}

// ---- screens ----------------------------------------------------------------
function showOverlay(id) {
  for (const o of document.querySelectorAll('.overlay')) o.classList.add('hidden');
  if (id) $(id).classList.remove('hidden');
}

function setMode(mode) {
  game.mode = mode;
  document.body.classList.toggle('chart-mode', mode === 'chart');
  if (mode === 'title') showOverlay('title-screen');
  else if (mode === 'paused') showOverlay('pause-screen');
  else if (mode === 'help') showOverlay('help-screen');
  else if (mode === 'chart') showOverlay(null);
  else showOverlay(null);
  $('hud').classList.toggle('dim', mode === 'title');
}

function startGame() {
  sound.unlock();
  setMode('playing');
  if (game.log.length === 0) {
    addLog('SSV Kestrel cleared Meridian Anchorage. Survey of the Veyl Reach begins.', 'info');
    addLog('Tip: press E to scan, L to land when close and slow, M for the star chart.', 'info');
  }
}

function endGame(won, reason) {
  if (game.mode === 'gameover' || game.mode === 'complete') return;
  sound.thrust(false);
  if (won) {
    game.mode = 'complete';
    $('end-title').textContent = 'SURVEY COMPLETE';
    $('end-reason').textContent = 'Every quest done. The Veyl Reach is charted, its holds are full, and the Pale Signal has been answered — or at least heard.';
  } else {
    game.mode = 'gameover';
    $('end-title').textContent = 'MISSION FAILED';
    $('end-reason').textContent = reason || 'The survey ends here.';
  }
  $('end-stats').textContent =
    `Score ${game.score.toLocaleString('en-US')} · ${game.discoveries.length} discoveries · ${cargoTotal(ship)} cargo · ${questsDone(quests)}/${quests.length} quests · ${fmtTime(game.t)} mission time`;
  showOverlay('end-screen');
}

function restart() {
  location.search = location.search; // full reset via reload (keeps ?shot staging off)
}

// ---- input ------------------------------------------------------------------
const keys = {};
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys[e.code] = true;
  sound.unlock();
  if (game.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); startGame(); return; }
  if ((game.mode === 'gameover' || game.mode === 'complete') && (e.code === 'Enter' || e.code === 'KeyR')) { restart(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (game.mode === 'playing') setMode('paused');
    else if (game.mode === 'paused') setMode('playing');
    else if (game.mode === 'chart') setMode('playing');
    else if (game.mode === 'help') setMode(game.prevMode);
    return;
  }
  if (game.mode !== 'playing') return;
  if (e.code === 'KeyE') doScan();
  if (e.code === 'KeyL') landOrDock();
  if (e.code === 'KeyM') setMode('chart');
  if (e.code === 'KeyQ') { $('quest-panel').classList.toggle('hidden'); renderQuests(); }
  if (e.code === 'KeyH') { game.prevMode = 'playing'; setMode('help'); }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

function doScan() {
  if (startScan(scanner, ship)) {
    sound.ping();
    addLog('Scan pulse away…', 'info');
  }
}

canvas.addEventListener('click', (e) => {
  sound.unlock();
  if (game.mode === 'chart') {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const cx = view.w / 2;
    const cy = view.h / 2;
    const scale = Math.min(view.w, view.h) / 2 / (4200 * 1.08);
    let best = null;
    let bestD = 40;
    for (const b of world.bodies) {
      const p = bodyPos(b, game.t, world);
      const px = cx + p.x * scale;
      const py = cy + p.y * scale;
      const d = Math.hypot(mx - px, my - py);
      if (d < bestD) { bestD = d; best = { body: b, pos: p }; }
    }
    if (best) {
      ship.autopilot = { x: best.pos.x, y: best.pos.y };
      game.selected = best.body;
      toast(`Course set — ${best.body.name}. Autopilot engaged.`);
      sound.click();
      setMode('playing');
    }
    return;
  }
  if (game.mode !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const wx = mx - view.w / 2 + ship.x;
  const wy = my - view.h / 2 + ship.y;
  const hit = bodyAt(world, wx, wy, game.t, 90);
  if (hit) {
    game.selected = hit.body;
    ship.autopilot = { x: hit.pos.x, y: hit.pos.y };
    toast(`Course set — ${hit.body.name}${hit.body.scanned ? '' : ' (unscanned)'}. Autopilot engaged.`);
    sound.click();
  } else {
    game.selected = null;
    ship.autopilot = { x: wx, y: wy };
    sound.click();
  }
});

// HUD buttons.
$('scan-btn').addEventListener('click', () => { if (game.mode === 'playing') doScan(); });
$('land-btn').addEventListener('click', () => { if (game.mode === 'playing') landOrDock(); });
$('map-btn').addEventListener('click', () => { if (game.mode === 'playing') setMode('chart'); else if (game.mode === 'chart') setMode('playing'); });
$('quest-btn').addEventListener('click', () => { $('quest-panel').classList.toggle('hidden'); renderQuests(); sound.click(); });
$('help-btn').addEventListener('click', () => { game.prevMode = game.mode === 'playing' ? 'playing' : game.prevMode; setMode('help'); });
$('pause-btn').addEventListener('click', () => { if (game.mode === 'playing') setMode('paused'); else if (game.mode === 'paused') setMode('playing'); });
$('sound-btn').addEventListener('click', () => {
  const on = sound.toggle();
  $('sound-btn').textContent = on ? '🔊 SOUND' : '🔇 MUTED';
});
$('start-btn').addEventListener('click', startGame);
$('resume-btn').addEventListener('click', () => setMode('playing'));
$('restart-btn').addEventListener('click', restart);
$('help-close').addEventListener('click', () => setMode(game.prevMode));
$('quest-close').addEventListener('click', () => $('quest-panel').classList.add('hidden'));
$('end-restart').addEventListener('click', restart);

// Errors during play-test surface in the DOM so headless runs can see them.
window.addEventListener('error', (e) => {
  const el = $('errors');
  if (el) el.textContent += `ERROR: ${e.message} @ ${e.filename}:${e.lineno}\n`;
});

// ---- main loop ---------------------------------------------------------------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (game.mode === 'playing') {
    game.t += dt;
    // Keyboard thrust.
    let ax = 0;
    let ay = 0;
    if (keys.KeyW || keys.ArrowUp) ay -= 1;
    if (keys.KeyS || keys.ArrowDown) ay += 1;
    if (keys.KeyA || keys.ArrowLeft) ax -= 1;
    if (keys.KeyD || keys.ArrowRight) ax += 1;
    const boost = !!(keys.ShiftLeft || keys.ShiftRight);
    if (ax || ay) {
      ship.autopilot = null;
      applyThrust(ship, ax, ay, dt, boost);
    } else if (ship.autopilot) {
      const dx = ship.autopilot.x - ship.x;
      const dy = ship.autopilot.y - ship.y;
      const d = Math.hypot(dx, dy);
      if (d < 60) {
        ship.autopilot = null;
        applyBrake(ship, dt);
      } else {
        const want = Math.min(1, d / 300);
        applyThrust(ship, (dx / d) * want, (dy / d) * want, dt, false);
      }
    } else if (keys.Space) {
      applyBrake(ship, dt);
    } else {
      ship.thrusting = false;
      ship.boosting = false;
    }
    integrateShip(ship, dt);
    sound.thrust(ship.thrusting);
    updateScan(scanner, world, game.t, dt, onBodyScanned);
    updateHazards(dt);
    // Thrust particles.
    if (ship.thrusting && Math.random() < 0.6) {
      const back = ship.angle + Math.PI;
      game.particles.push({
        x: ship.x + Math.cos(back) * 12, y: ship.y + Math.sin(back) * 12,
        vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
        vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
        life: 0.5, maxLife: 0.5, r: 2, color: '#f59e0b',
      });
    }
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const p = game.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) game.particles.splice(i, 1);
    }
    // Keep the ship inside the system.
    const d0 = Math.hypot(ship.x, ship.y);
    if (d0 > 4300) {
      const nx = ship.x / d0;
      const ny = ship.y / d0;
      ship.x = nx * 4300;
      ship.y = ny * 4300;
      ship.vx = -nx * 40;
      ship.vy = -ny * 40;
      toast('Edge of the charted Reach — turning back.');
    }
    renderHud();
  }

  if (game.mode === 'chart') {
    drawChart(ctx, game, view);
  } else {
    drawWorld(ctx, game, view);
  }

  // Title screen keeps the world visible behind the overlay.
  if (game.mode === 'title') {
    game.t += dt * 0.25; // slow drift so the backdrop lives
  }
}

// ---- boot -------------------------------------------------------------------
renderLog();
renderQuests();
renderHud();
setMode('title');
addLog('SSV Kestrel cleared Meridian Anchorage. Survey of the Veyl Reach begins.', 'info');

// Screenshot staging (?shot=cover|map|scan|quest) — deterministic scenes.
if (params.get('shot')) {
  applyShot(game, params.get('shot'), { startGame, onBodyScanned, addLog, toast, renderHud, renderQuests, checkQuests });
}
if (params.get('selftest')) {
  // Drive the game headlessly: start, thrust, scan, land, and report.
  setTimeout(() => {
    const report = [];
    try {
      startGame();
      applyThrust(ship, 1, 0, 0.5, false);
      integrateShip(ship, 0.5);
      report.push('thrust-ok speed=' + Math.round(shipSpeed(ship)));
      doScan();
      report.push('scan-ok pulse=' + !!scanner.pulse);
      // Fast-forward the pulse to completion.
      for (let i = 0; i < 40; i++) updateScan(scanner, world, game.t, 0.05, onBodyScanned);
      report.push('discoveries=' + game.discoveries.length);
      report.push('quests=' + questsDone(quests));
      report.push('errors=' + ($('errors').textContent.trim() || 'none'));
      document.title = 'SELFTEST ' + report.join(' | ');
      const el = document.createElement('div');
      el.id = 'selftest-result';
      el.textContent = 'SELFTEST ' + report.join(' | ');
      document.body.appendChild(el);
    } catch (err) {
      document.title = 'SELFTEST FAILED: ' + err.message;
    }
  }, 300);
}

requestAnimationFrame(frame);
