// Canvas rendering for the Veyl Reach.
// One job: draw the system, the ship, the scan pulse and the star chart.
import { bodyPos, SYSTEM_RADIUS } from './world.js';
import { hash2 } from './rng.js';

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function planetGradient(ctx, x, y, r, body) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, body.light);
  g.addColorStop(0.45, body.base);
  g.addColorStop(1, body.dark);
  return g;
}

export function drawBody(ctx, body, pos, t, selected) {
  const { x, y } = pos;
  const r = body.radius;
  if (body.kind === 'star') {
    const glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 3.2);
    glow.addColorStop(0, 'rgba(253, 230, 138, 0.55)');
    glow.addColorStop(0.4, 'rgba(245, 158, 11, 0.18)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, Math.PI * 2); ctx.fillStyle = glow; ctx.fill();
    circle(ctx, x, y, r, planetGradient(ctx, x, y, r, body));
    // Flare tongues.
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const a = hash2(i, Math.floor(t * 2)) * Math.PI * 2;
      const len = r * (0.25 + hash2(i, 7) * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95);
      ctx.lineTo(x + Math.cos(a) * (r + len), y + Math.sin(a) * (r + len));
      ctx.stroke();
    }
    return;
  }

  if (body.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(252, 211, 77, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(252, 211, 77, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.95, r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  circle(ctx, x, y, r, planetGradient(ctx, x, y, r, body));

  // Surface detail: craters / bands / reefs, seeded per body.
  if (body.kind === 'gas giant') {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(69, 26, 3, 0.35)' : 'rgba(252, 211, 77, 0.22)';
      ctx.fillRect(x - r, y - r + (i * 2 * r) / 6, r * 2, r * 0.32);
    }
    ctx.fillStyle = 'rgba(254, 243, 199, 0.5)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 0.25, r * 0.34, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (body.craters) {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    for (const c of body.craters) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath(); ctx.arc(x + c.dx, y + c.dy, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath(); ctx.arc(x + c.dx - c.r * 0.25, y + c.dy - c.r * 0.25, c.r * 0.6, 0, Math.PI * 2); ctx.fill();
    }
    if (body.kind === 'ocean world') {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(x + (i - 1) * r * 0.4, y + r * 0.1, r * 0.45, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      }
    }
    if (body.kind === 'lava world') {
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x - r * 0.7 + i * r * 0.5, y - r * 0.5 + i * r * 0.3);
        ctx.quadraticCurveTo(x - r * 0.2 + i * r * 0.3, y + r * 0.4, x + r * 0.5, y + r * 0.6 - i * r * 0.2);
        ctx.stroke();
      }
    }
    if (body.kind === 'dark world') {
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.8)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        const sx = x - r * 0.6 + i * r * 0.4;
        ctx.beginPath();
        ctx.moveTo(sx, y + r * 0.55);
        ctx.lineTo(sx + r * 0.08, y - r * (0.3 + hash2(i, 3) * 0.4));
        ctx.lineTo(sx + r * 0.16, y + r * 0.55);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  if (body.kind === 'station') drawStation(ctx, x, y, t);
  if (body.kind === 'derelict') drawDerelict(ctx, x, y, t);
  if (body.kind === 'cache') drawCache(ctx, x, y, t);
  if (body.kind === 'anomaly') drawAnomaly(ctx, x, y, r, t);

  // Atmosphere / scan state ring.
  if (body.scanned) {
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.stroke();
  } else if (body.kind !== 'station') {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  // Name label.
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
  ctx.fillText(body.name, x, y + r + 20);
  ctx.font = '11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
  ctx.fillText(body.scanned ? body.kind : 'unscanned', x, y + r + 35);

  if (selected) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(x, y, r + 14, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawStation(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 0.3) * 0.05);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-16, -5, 32, 10);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-5, -16, 10, 32);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-22, -3, 6, 6);
  ctx.fillRect(16, -3, 6, 6);
  ctx.restore();
}

function drawDerelict(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.5 + Math.sin(t * 0.1) * 0.03);
  ctx.fillStyle = '#475569';
  ctx.fillRect(-24, -7, 48, 14);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-30, -3, 10, 6);
  ctx.fillStyle = 'rgba(248, 113, 113, 0.9)';
  const blink = Math.sin(t * 2.4) > 0.6;
  if (blink) { ctx.beginPath(); ctx.arc(18, 0, 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

function drawCache(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#78350f';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('F', 0, 4);
  const pulse = 0.5 + Math.sin(t * 3) * 0.3;
  ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 15 + Math.sin(t * 3) * 2, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawAnomaly(ctx, x, y, r, t) {
  ctx.save();
  ctx.translate(x, y);
  const swirl = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.6);
  swirl.addColorStop(0, 'rgba(237, 233, 254, 0.9)');
  swirl.addColorStop(0.5, 'rgba(167, 139, 250, 0.35)');
  swirl.addColorStop(1, 'rgba(76, 29, 149, 0)');
  ctx.beginPath(); ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2); ctx.fillStyle = swirl; ctx.fill();
  ctx.strokeStyle = 'rgba(237, 233, 254, 0.85)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.4 + i * 0.3), t * (0.6 + i * 0.2), t * (0.6 + i * 0.2) + Math.PI * 1.4);
    ctx.stroke();
  }
  ctx.fillStyle = '#ede9fe';
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawShip(ctx, ship, cam) {
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  // Engine flame.
  if (ship.flame > 0.05) {
    const len = 14 + ship.flame * 16 + Math.random() * 6;
    const g = ctx.createLinearGradient(-10, 0, -10 - len, 0);
    g.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
    g.addColorStop(0.5, 'rgba(249, 115, 22, 0.8)');
    g.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - len, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a swept survey dart, teal and white.
  ctx.fillStyle = '#0d9488';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, -4);
  ctx.lineTo(-6, 4);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ccfbf1';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-2, -5);
  ctx.lineTo(-2, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath(); ctx.arc(6, 0, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Soft engine glow on the space behind.
  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawParticles(ctx, particles, cam) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x - cam.x, p.y - cam.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, game, view) {
  const { world, ship, t } = game;
  const W = view.w;
  const H = view.h;
  const cam = { x: ship.x - W / 2, y: ship.y - H / 2 };

  // Deep space.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#020617');
  bg.addColorStop(0.6, '#0b1026');
  bg.addColorStop(1, '#12081f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Parallax starfield.
  for (const s of world.starfield) {
    const sx = (s.x - cam.x * s.depth) % (W + 40);
    const sy = (s.y - cam.y * s.depth) % (H + 40);
    const px = sx < 0 ? sx + W + 40 : sx;
    const py = sy < 0 ? sy + H + 40 : sy;
    const tw = 0.5 + 0.5 * Math.sin(t * 1.5 + s.tw);
    ctx.globalAlpha = 0.35 + 0.55 * tw;
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.arc(px - 20, py - 20, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Orbit guides.
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (const b of world.bodies) {
    if (b.orbitR > 0 && !b.parentId) {
      ctx.beginPath(); ctx.arc(-cam.x, -cam.y, b.orbitR, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // Asteroid belt.
  for (const a of world.asteroids) {
    const ang = a.angle0 + a.angSpeed * t;
    const ax = Math.cos(ang) * a.orbitR - cam.x;
    const ay = Math.sin(ang) * a.orbitR - cam.y;
    if (ax < -30 || ax > W + 30 || ay < -30 || ay > H + 30) continue;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(a.spin * t);
    ctx.fillStyle = '#78716c';
    ctx.beginPath();
    ctx.moveTo(a.verts[0].x, a.verts[0].y);
    for (let i = 1; i < a.verts.length; i++) ctx.lineTo(a.verts[i].x, a.verts[i].y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.arc(-a.size * 0.25, -a.size * 0.25, a.size * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Bodies.
  for (const b of world.bodies) {
    const pos = bodyPos(b, t, world);
    const sx = pos.x - cam.x;
    const sy = pos.y - cam.y;
    if (sx < -260 || sx > W + 260 || sy < -260 || sy > H + 260) continue;
    drawBody(ctx, b, { x: sx, y: sy }, t, game.selected === b);
  }

  // Scan pulse.
  if (game.scanner.pulse) {
    const p = game.scanner.pulse;
    const px = p.x - cam.x;
    const py = p.y - cam.y;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, p.r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(px, py, p.r * 0.92, 0, Math.PI * 2); ctx.stroke();
  }

  // Autopilot line.
  if (ship.autopilot) {
    const tx = ship.autopilot.x - cam.x;
    const ty = ship.autopilot.y - cam.y;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ship.x - cam.x, ship.y - cam.y); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(tx, ty, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx - 16, ty); ctx.lineTo(tx + 16, ty); ctx.moveTo(tx, ty - 16); ctx.lineTo(tx, ty + 16); ctx.stroke();
  }

  drawParticles(ctx, game.particles, cam);
  drawShip(ctx, ship, cam);
  drawMinimap(ctx, game, view);
  return cam;
}

function drawMinimap(ctx, game, view) {
  const { world, ship, t } = game;
  const size = 150;
  const mx = view.w - size - 16;
  const my = view.h - size - 16;
  const scale = size / (SYSTEM_RADIUS * 2.2);
  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(mx, my, size, size, 8); ctx.fill(); ctx.stroke();
  const cx = mx + size / 2;
  const cy = my + size / 2;
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
  for (const b of world.bodies) {
    const p = bodyPos(b, t, world);
    const px = cx + p.x * scale;
    const py = cy + p.y * scale;
    ctx.fillStyle = b.scanned ? '#7dd3fc' : 'rgba(226, 232, 240, 0.75)';
    ctx.beginPath(); ctx.arc(px, py, b.kind === 'planet' || b.kind === 'gas giant' ? 3.5 : 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#2dd4bf';
  ctx.beginPath(); ctx.arc(cx + ship.x * scale, cy + ship.y * scale, 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2dd4bf';
  ctx.beginPath(); ctx.arc(cx + ship.x * scale, cy + ship.y * scale, 6, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
  ctx.font = '10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SYSTEM CHART', mx + 8, my + 14);
  ctx.restore();
}

// Full-system chart view (the M key map): visited vs unvisited at a glance.
export function drawChart(ctx, game, view) {
  const { world, ship, t } = game;
  const W = view.w;
  const H = view.h;
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, W, H);
  for (const s of world.starfield.slice(0, 200)) {
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.arc((s.x * 0.9 + W / 2) % W, (s.y * 0.9 + H / 2) % H, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const cx = W / 2;
  const cy = H / 2;
  const scale = Math.min(W, H) / 2 / (SYSTEM_RADIUS * 1.08);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  for (const b of world.bodies) {
    if (b.orbitR > 0 && !b.parentId) {
      ctx.beginPath(); ctx.arc(cx, cy, b.orbitR * scale, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // Belt.
  ctx.strokeStyle = 'rgba(120, 113, 108, 0.5)';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(cx, cy, 1620 * scale, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;

  for (const b of world.bodies) {
    const p = bodyPos(b, t, world);
    const px = cx + p.x * scale;
    const py = cy + p.y * scale;
    const r = Math.max(7, b.radius * scale * 2.2);
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = b.base; ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = b.scanned ? '#7dd3fc' : '#fbbf24';
    ctx.setLineDash(b.scanned ? [] : [4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(b.name, px, py + r + 15);
    ctx.font = '10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = b.scanned ? '#7dd3fc' : '#fbbf24';
    ctx.fillText(b.scanned ? 'charted ✓' : 'uncharted ?', px, py + r + 28);
  }
  // Ship.
  const sx = cx + ship.x * scale;
  const sy = cy + ship.y * scale;
  ctx.fillStyle = '#2dd4bf';
  ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2dd4bf';
  ctx.beginPath(); ctx.arc(sx, sy, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#2dd4bf';
  ctx.textAlign = 'left';
  ctx.fillText('SSV KESTREL', sx + 14, sy + 4);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('VEYL REACH — STAR CHART', 28, 112);
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('Gold ring = uncharted · Blue ring = charted · Click a body to set a course · M or Esc to close', 28, 134);
  const charted = world.bodies.filter((b) => b.scanned).length;
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(`Charted ${charted} of ${world.bodies.length} bodies`, 28, 156);
}
