// Canvas renderer: chase view over patchwork terrain, thermal spirals,
// turnpoint ring, lit instrument panel, task map. Cover-first composition:
// sailplane large, ring ahead, big altitude / speed / vario numbers.
import { DEG, clamp, angDiff, wrapDeg } from './flight.js';
import { LANDSCAPES, TASKS, REFITS, FEATS, FLAPS } from './data.js';
import { rng } from './world.js';

export const W = 1280, H = 720;
const INK = '#10222e', PAPER = '#fff8e7', AMBER = '#ffb703', CYAN = '#7ee8fa', RED = '#ff5a4e', GREEN = '#8be04e';

function panel(c, x, y, w, h, r = 12) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  c.fillStyle = 'rgba(8,24,34,0.78)'; c.fill();
  c.strokeStyle = 'rgba(126,232,250,0.35)'; c.lineWidth = 1.5; c.stroke();
}
function text(c, s, x, y, size, color = PAPER, align = 'left', weight = 'bold') {
  c.font = `${weight} ${size}px Verdana, Geneva, sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color;
  c.fillText(s, x, y);
}
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function skyAndLand(c, G, t) {
  const land = LANDSCAPES[G.task.land];
  const f = G.flight;
  const horizon = 318 - clamp((f?.pitchVis ?? 0), -1, 1) * 46 - clamp(((f?.alt ?? 1300) - 1300) / 26, -34, 44);
  const grad = c.createLinearGradient(0, 0, 0, horizon + 60);
  grad.addColorStop(0, land.sky[0]); grad.addColorStop(0.62, land.sky[1]); grad.addColorStop(1, land.sky[2]);
  c.fillStyle = grad; c.fillRect(0, 0, W, horizon + 2);
  // sun
  const sunX = 1055 - angDiff(f?.heading ?? 40, 118) * 4.2;
  const glow = c.createRadialGradient(sunX, 96, 8, sunX, 96, 190);
  glow.addColorStop(0, 'rgba(255,246,200,0.95)'); glow.addColorStop(0.25, 'rgba(255,236,170,0.45)'); glow.addColorStop(1, 'rgba(255,236,170,0)');
  c.fillStyle = glow; c.fillRect(sunX - 200, -60, 400, 340);
  c.beginPath(); c.arc(sunX, 96, 34, 0, 7); c.fillStyle = land.sun; c.fill();
  // far + near ridge layers, parallax with heading
  for (const [base, amp, col, par] of [[horizon - 6, 74, land.ridgeFar, 2.1], [horizon + 4, 48, land.ridge, 3.4]]) {
    c.beginPath(); c.moveTo(0, horizon + 4);
    const off = (f?.heading ?? 0) * par;
    for (let x = 0; x <= W; x += 32) {
      const y = base - Math.abs(Math.sin((x + off) * 0.0062)) * amp - Math.sin((x + off) * 0.021) * 13;
      c.lineTo(x, y);
    }
    c.lineTo(W, horizon + 4); c.closePath(); c.fillStyle = col; c.globalAlpha = 0.82; c.fill(); c.globalAlpha = 1;
  }
  c.fillStyle = land.fields[0]; c.fillRect(0, horizon, W, H - horizon);
  // patchwork fields in perspective
  const scroll = ((f?.distance ?? 0) * 9) % 1;
  const rows = 15;
  for (let r = rows - 1; r >= 0; r--) {
    const z0 = Math.pow((r + scroll) / rows, 2.15), z1 = Math.pow((r + 1 + scroll) / rows, 2.15);
    const y0 = horizon + z0 * (H - horizon), y1 = horizon + z1 * (H - horizon);
    const cols = 9, bankShift = (f?.bank ?? 0) * z0 * 2.4;
    for (let col = -3; col < cols + 2; col++) {
      const cell = Math.floor((f?.distance ?? 0) * 9) + r * 17 + col * 31 + G.task.land * 101;
      const rnd = rng(cell * 2654435761 % 4294967296)();
      const x0 = (col / cols) * W + (0.5 - col / cols) * (1 - z0) * 560 + bankShift;
      const x1 = ((col + 1) / cols) * W + (0.5 - (col + 1) / cols) * (1 - z0) * 560 + bankShift;
      const x2 = ((col + 1) / cols) * W + (0.5 - (col + 1) / cols) * (1 - z1) * 560 + (f?.bank ?? 0) * z1 * 2.4;
      const x3 = (col / cols) * W + (0.5 - col / cols) * (1 - z1) * 560 + (f?.bank ?? 0) * z1 * 2.4;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y0); c.lineTo(x2, y1); c.lineTo(x3, y1); c.closePath();
      c.fillStyle = land.fields[Math.floor(rnd * land.fields.length)]; c.fill();
      c.strokeStyle = 'rgba(46,74,44,0.35)'; c.lineWidth = 1; c.stroke();
    }
  }
  // river winding to the horizon
  c.beginPath();
  for (let i = 0; i <= 24; i++) {
    const z = i / 24, y = horizon + Math.pow(z, 1.7) * (H - horizon);
    const x = W * 0.30 + Math.sin(z * 5.2 + (f?.distance ?? 0) * 1.4) * (26 + z * 190) + (f?.bank ?? 0) * z * 2;
    i ? c.lineTo(x, y) : c.moveTo(x, y);
  }
  c.strokeStyle = land.river; c.lineWidth = 15; c.globalAlpha = 0.75; c.stroke(); c.globalAlpha = 1;
  // town dots near horizon
  const tr = rng(991 + G.task.land * 77);
  c.fillStyle = land.town;
  for (let i = 0; i < 42; i++) {
    const x = 120 + tr() * 1040, y = horizon + 8 + tr() * 46, s = 2 + tr() * 5;
    c.fillRect(x, y, s, s * 0.7);
  }
  return horizon;
}

function cloud(c, x, y, s, col, alpha = 0.92) {
  c.save(); c.globalAlpha = alpha; c.fillStyle = col;
  for (const [dx, dy, r] of [[0, 0, 46], [-44, 8, 32], [46, 9, 34], [-16, -16, 34], [22, -13, 30]]) {
    c.beginPath(); c.ellipse(x + dx * s, y + dy * s, r * s, r * 0.52 * s, 0, 0, 7); c.fill();
  }
  c.restore();
}

function project(G, wx, wy, walt, horizon) {
  const f = G.flight;
  const dx = wx - f.x, dy = wy - f.y;
  const dist = Math.hypot(dx, dy);
  const brg = wrapDeg(Math.atan2(dx, dy) / DEG);
  const rel = angDiff(brg, f.heading);
  if (Math.abs(rel) > 62 || dist < 60) return null;
  const x = W / 2 + rel * 15.5 - f.bank * 2.2;
  const y = horizon - clamp((walt - f.alt) / Math.max(220, dist) * 620, -190, 210);
  return { x, y, dist, rel };
}

function thermalsAndRing(c, G, horizon, t) {
  const land = LANDSCAPES[G.task.land];
  const sorted = [...G.world.thermals]
    .map((th) => ({ th, p: project(G, th.x, th.y, G.world.cloudbase, horizon) }))
    .filter((o) => o.p && o.p.dist < 9500)
    .sort((a, b) => b.p.dist - a.p.dist).slice(-6);
  for (const { th, p } of sorted) {
    const s = clamp(2600 / p.dist, 0.28, 1.5);
    // spiral column of rising air
    c.save();
    for (let i = 0; i < 4; i++) {
      const yy = p.y + 30 + i * 44 * s + ((t * 26 + th.phase * 40) % 44) * s;
      const rr = (58 - i * 6) * s;
      c.beginPath(); c.ellipse(p.x, yy, rr, rr * 0.30, 0, Math.PI * 0.08, Math.PI * 1.25);
      c.strokeStyle = `rgba(255,255,255,${0.13 + i * 0.05})`; c.lineWidth = 3.2 * s; c.stroke();
      c.beginPath(); c.ellipse(p.x, yy, rr, rr * 0.30, 0, Math.PI * 1.2, Math.PI * 2.05);
      c.strokeStyle = `rgba(255,183,3,${0.14 + i * 0.05})`; c.stroke();
    }
    // rising motes
    c.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 7; i++) {
      const ph = (t * 0.24 + th.phase + i / 7) % 1;
      const a = ph * 9 + th.phase;
      c.beginPath(); c.arc(p.x + Math.cos(a) * 44 * s * (1 - ph * 0.4), p.y + 235 * s - ph * 205 * s, 2.6 * s, 0, 7); c.fill();
    }
    c.restore();
    if (th.cloud) cloud(c, p.x, p.y - 6, s * 1.25, land.cloud, clamp(1.15 - p.dist / 9000, 0.35, 0.95));
    if (th.birds && p.dist < 4200) {
      c.strokeStyle = 'rgba(16,34,46,0.85)'; c.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const a = t * 0.9 + th.phase + i * 2.1;
        const bx = p.x + Math.cos(a) * 52 * s, by = p.y + 120 * s + Math.sin(a) * 13 * s;
        c.beginPath(); c.moveTo(bx - 8 * s, by); c.quadraticCurveTo(bx, by - 6 * s, bx + 8 * s, by); c.stroke();
      }
    }
  }
  // ambient clouds
  const cr = rng(4242 + G.taskIndex * 13);
  for (let i = 0; i < 7; i++) {
    const rel = angDiff(cr() * 360, G.flight.heading);
    if (Math.abs(rel) < 58) cloud(c, W / 2 + rel * 15.5, 58 + cr() * 110, 0.38 + cr() * 0.5, land.cloud, 0.42);
  }
  // turnpoint ring / runway
  const tp = G.world.points[G.tpIndex];
  if (tp) {
    const p = project(G, tp.x, tp.y, tp.home ? G.world.groundAlt + 130 : Math.min(G.world.cloudbase - 160, G.flight.alt + 120), horizon);
    if (p) {
      const r = clamp(30000 / Math.max(420, p.dist), 26, 118);
      c.save();
      c.beginPath(); c.arc(p.x, p.y, r, 0, 7);
      c.strokeStyle = tp.home ? GREEN : AMBER; c.lineWidth = 7; c.stroke();
      c.beginPath(); c.arc(p.x, p.y, r + 9, t * 1.4, t * 1.4 + 4.4);
      c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 3; c.stroke();
      c.beginPath(); c.roundRect(p.x - 92, p.y - r - 42, 184, 34, 9); c.fillStyle = 'rgba(8,24,34,0.72)'; c.fill();
      text(c, tp.home ? 'HOME FIELD' : tp.name.toUpperCase(), p.x, p.y - r - 24, 19, PAPER, 'center');
      text(c, `${(p.dist / 1000).toFixed(1)} km`, p.x, p.y + r + 22, 18, AMBER, 'center');
      c.restore();
    } else {
      // off-screen arrow toward the turnpoint
      const dx = tp.x - G.flight.x, dy = tp.y - G.flight.y;
      const rel = angDiff(wrapDeg(Math.atan2(dx, dy) / DEG), G.flight.heading);
      const x = clamp(W / 2 + rel * 15.5, 70, W - 70);
      text(c, rel > 0 ? '▶' : '◀', x, 210, 34, AMBER, 'center');
      text(c, `${tp.name} ${(Math.hypot(dx, dy) / 1000).toFixed(1)} km`, x, 244, 16, PAPER, 'center');
    }
  }
  // rivals
  for (const r of G.world.rivals) {
    const p = project(G, r.x, r.y, r.alt, horizon);
    if (!p || p.dist > 6500) continue;
    const s = clamp(820 / p.dist, 0.10, 0.42);
    drawGliderShape(c, p.x, p.y, s, Math.sin(t * 0.8 + r.phase) * 24, r.color, false);
    if (p.dist < 3200) text(c, r.name, p.x, p.y - 34 * s - 8, 12, PAPER, 'center');
  }
}

function drawGliderShape(c, cx, cy, s, bankDeg, accent, hero) {
  c.save(); c.translate(cx, cy); c.rotate(bankDeg * DEG); c.scale(s, s * 0.68);
  const span = hero ? 392 : 150;
  // shadow wing underside
  c.beginPath();
  c.moveTo(-span, 26); c.quadraticCurveTo(-span * 0.45, -6, -26, 2);
  c.lineTo(26, 2); c.quadraticCurveTo(span * 0.45, -6, span, 26);
  c.quadraticCurveTo(span * 0.45, 30, 24, 26); c.lineTo(-24, 26);
  c.quadraticCurveTo(-span * 0.45, 30, -span, 26); c.closePath();
  const wg = c.createLinearGradient(0, -14, 0, 34);
  wg.addColorStop(0, '#ffffff'); wg.addColorStop(0.55, '#eef4f2'); wg.addColorStop(1, '#c9d8d4');
  c.fillStyle = wg; c.fill(); c.strokeStyle = 'rgba(16,34,46,0.35)'; c.lineWidth = 2 / s; c.stroke();
  // accent stripes + winglets
  c.fillStyle = accent;
  c.beginPath(); c.moveTo(-span, 26); c.lineTo(-span + 58, 18); c.lineTo(-span + 58, 29); c.lineTo(-span, 32); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(span, 26); c.lineTo(span - 58, 18); c.lineTo(span - 58, 29); c.lineTo(span, 32); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(-span, 26); c.lineTo(-span - 4, -8); c.lineTo(-span + 13, 20); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(span, 26); c.lineTo(span + 4, -8); c.lineTo(span - 13, 20); c.closePath(); c.fill();
  // fuselage
  c.beginPath();
  c.moveTo(0, -64); c.quadraticCurveTo(21, -34, 19, 12); c.quadraticCurveTo(16, 62, 7, 96);
  c.lineTo(-7, 96); c.quadraticCurveTo(-16, 62, -19, 12); c.quadraticCurveTo(-21, -34, 0, -64);
  c.closePath(); c.fillStyle = '#fbfdfc'; c.fill(); c.strokeStyle = 'rgba(16,34,46,0.4)'; c.stroke();
  // canopy
  c.beginPath(); c.ellipse(0, -26, 14.5, 30, 0, 0, 7);
  const cg = c.createLinearGradient(-14, -56, 14, 4);
  cg.addColorStop(0, '#bfeaff'); cg.addColorStop(0.5, '#2e6f92'); cg.addColorStop(1, '#123a52');
  c.fillStyle = cg; c.fill();
  c.beginPath(); c.ellipse(-5, -38, 4.5, 13, -0.3, 0, 7); c.fillStyle = 'rgba(255,255,255,0.75)'; c.fill();
  // T-tail
  c.beginPath(); c.moveTo(-52, 96); c.quadraticCurveTo(0, 84, 52, 96); c.quadraticCurveTo(0, 106, -52, 96); c.closePath();
  c.fillStyle = '#eef4f2'; c.fill(); c.stroke();
  c.fillStyle = accent; c.fillRect(-4, 58, 8, 34);
  if (hero) text(c, 'CB-07', 0, 44, 15, INK, 'center');
  c.restore();
}

function gauge(c, cx, cy, r, frac, label, value, unit, color) {
  c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fillStyle = 'rgba(6,18,26,0.88)'; c.fill();
  c.strokeStyle = 'rgba(126,232,250,0.5)'; c.lineWidth = 2; c.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = (135 + i * 27) * DEG;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    c.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    c.strokeStyle = 'rgba(255,248,231,0.65)'; c.lineWidth = i % 5 ? 1.4 : 2.6; c.stroke();
  }
  const a = (135 + clamp(frac, 0, 1) * 270) * DEG;
  c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * (r - 13), cy + Math.sin(a) * (r - 13));
  c.strokeStyle = color; c.lineWidth = 4; c.lineCap = 'round'; c.stroke();
  c.beginPath(); c.arc(cx, cy, 5, 0, 7); c.fillStyle = PAPER; c.fill();
  text(c, value, cx, cy + r * 0.42, 20, PAPER, 'center');
  text(c, `${label} ${unit}`, cx, cy + r * 0.72, 10.5, CYAN, 'center');
}

function hud(c, G, t) {
  const f = G.flight, plane = G.plane;
  // task banner
  panel(c, 18, 16, 372, 86);
  text(c, `TASK ${G.taskIndex + 1}/9 · ${G.task.name.toUpperCase()}`, 34, 40, 19, AMBER);
  const tp = G.world.points[G.tpIndex];
  const dTp = tp ? Math.hypot(tp.x - f.x, tp.y - f.y) / 1000 : 0;
  text(c, tp ? `Next: ${tp.name}  ${dTp.toFixed(1)} km` : 'Task complete', 34, 66, 16, PAPER);
  text(c, `${G.plane.name} · ${LANDSCAPES[G.task.land].name} · wind ${G.task.wind[0]}°/${G.task.wind[1]}`, 34, 88, 13, CYAN, 'left', 'normal');
  // score / time
  panel(c, W - 292, 16, 274, 86);
  text(c, `${G.score}`, W - 44, 42, 34, PAPER, 'right');
  text(c, `POINTS · ${fmtTime(f.time)} / par ${fmtTime(G.task.par)}`, W - 44, 72, 13, CYAN, 'right');
  text(c, `${f.distance.toFixed(1)} km flown · max ${Math.round(f.maxAlt)} m`, W - 44, 90, 12.5, PAPER, 'right', 'normal');
  // heading tape
  panel(c, W / 2 - 215, 14, 430, 54);
  for (let d = -45; d <= 45; d += 15) {
    const hdg = wrapDeg(Math.round((f.heading + d) / 15) * 15);
    const x = W / 2 + angDiff(hdg, f.heading) * 4.4;
    if (x < W / 2 - 200 || x > W / 2 + 200) continue;
    const label = hdg === 0 ? 'N' : hdg === 90 ? 'E' : hdg === 180 ? 'S' : hdg === 270 ? 'W' : String(Math.round(hdg / 10)).padStart(2, '0');
    text(c, label, x, 34, hdg % 90 === 0 ? AMBER : PAPER, 'center');
    c.fillStyle = 'rgba(255,248,231,0.6)'; c.fillRect(x - 1, 46, 2, 9);
  }
  c.beginPath(); c.moveTo(W / 2, 58); c.lineTo(W / 2 - 8, 70); c.lineTo(W / 2 + 8, 70); c.closePath();
  c.fillStyle = AMBER; c.fill();
  text(c, `${String(Math.round(f.heading)).padStart(3, '0')}°`, W / 2, 88, 17, PAPER, 'center');
  // instruments left: altimeter + variometer
  panel(c, 18, 196, 196, 252);
  gauge(c, 116, 272, 66, (f.alt - G.world.groundAlt) / 2400, 'ALTITUDE', `${Math.round(f.alt)}`, 'm', AMBER);
  const vario = G.refitFx.te ? f.teVario : f.vario;
  gauge(c, 116, 392, 46, (vario + 5) / 10, 'VARIO', `${vario >= 0 ? '+' : ''}${vario.toFixed(1)}`, 'm/s', vario > 0.2 ? GREEN : vario < -1.5 ? RED : CYAN);
  // instruments right: speed + energy
  panel(c, W - 214, 196, 196, 252);
  gauge(c, W - 116, 272, 66, f.speed / (plane.vne + 30), 'AIRSPEED', `${Math.round(f.speed)}`, 'km/h', f.overspeed ? RED : CYAN);
  const energy = f.alt + Math.pow(f.speed / 3.6, 2) / (2 * 9.81);
  gauge(c, W - 116, 392, 46, (energy - G.world.groundAlt) / 2600, 'ENERGY HT', `${Math.round(energy)}`, 'm', GREEN);
  // task map bottom-left
  panel(c, 18, H - 218, 252, 200);
  text(c, 'TASK MAP', 34, H - 196, 13, CYAN);
  const pts = G.world.points;
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const minX = Math.min(...xs, f.x) - 900, maxX = Math.max(...xs, f.x) + 900;
  const minY = Math.min(...ys, f.y) - 900, maxY = Math.max(...ys, f.y) + 900;
  const sc = Math.min(216 / (maxX - minX), 142 / (maxY - minY));
  const mx = (x) => clamp(36 + (x - minX) * sc + (216 - (maxX - minX) * sc) / 2, 30, 258);
  const my = (y) => clamp(H - 182 + (maxY - y) * sc + (142 - (maxY - minY) * sc) / 2, H - 206, H - 30);
  if (G.refitFx.map) {
    c.beginPath(); c.arc(mx(0), my(0), Math.max(8, (f.alt - G.world.groundAlt) * plane.bestGlide * sc * 0.82), 0, 7);
    c.strokeStyle = 'rgba(139,224,78,0.55)'; c.setLineDash([5, 5]); c.lineWidth = 1.6; c.stroke(); c.setLineDash([]);
  }
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(mx(p.x), my(p.y)) : c.moveTo(mx(p.x), my(p.y)));
  c.strokeStyle = 'rgba(255,183,3,0.8)'; c.lineWidth = 2; c.stroke();
  if (f.trace.length > 1) {
    c.beginPath(); f.trace.forEach(([x, y], i) => i ? c.lineTo(mx(x), my(y)) : c.moveTo(mx(x), my(y)));
    c.strokeStyle = 'rgba(126,232,250,0.85)'; c.lineWidth = 1.8; c.stroke();
  }
  pts.forEach((p, i) => {
    c.beginPath(); c.arc(mx(p.x), my(p.y), i === G.tpIndex ? 7 : 4.5, 0, 7);
    c.fillStyle = i === G.tpIndex ? AMBER : p.home ? GREEN : PAPER; c.fill();
  });
  if (G.refitFx.flarm) for (const r of G.world.rivals) {
    c.beginPath(); c.arc(mx(r.x), my(r.y), 3.4, 0, 7); c.fillStyle = r.color; c.fill();
  }
  c.save(); c.translate(mx(f.x), my(f.y)); c.rotate(f.heading * DEG);
  c.beginPath(); c.moveTo(0, -9); c.lineTo(6, 7); c.lineTo(0, 3); c.lineTo(-6, 7); c.closePath();
  c.fillStyle = '#fff'; c.fill(); c.strokeStyle = INK; c.stroke(); c.restore();
  text(c, 'N ↑', 248, H - 196, 12, PAPER, 'right');
  // systems bottom-right
  panel(c, W - 270, H - 218, 252, 200);
  text(c, 'SAILPLANE SYSTEMS', W - 254, H - 196, 13, CYAN);
  const flap = FLAPS[f.flap];
  const rows = [
    ['Flap', `${flap.name} · ${flap.label}`],
    ['Ballast', `${Math.round(f.ballast)} kg${f.ballast > 1 ? '  [B dump]' : ''}`],
    ['Cloudbase', `${G.world.cloudbase} m`],
    ['Final glide', G.finalGlideNeed != null ? `${Math.round(G.finalGlideNeed)} m ${f.alt >= G.finalGlideNeed ? '✓' : '✗'}` : '—'],
    ['Lift now', `${G.liftNow >= 0 ? '+' : ''}${G.liftNow.toFixed(1)} m/s`],
    ['G / stall', `${f.g.toFixed(1)} g · ${Math.round(G.stallSpeedNow)} km/h`],
    ['Airbrakes', G.braking ? 'OUT [Space]' : 'in [Space]'],
  ];
  rows.forEach(([k, v], i) => {
    text(c, k, W - 254, H - 170 + i * 22, 13.5, PAPER, 'left', 'normal');
    text(c, v, W - 36, H - 170 + i * 22, 14, i === 3 && G.finalGlideNeed != null && f.alt < G.finalGlideNeed ? RED : AMBER, 'right');
  });
  // warnings + message
  if (f.stalled) { panel(c, W / 2 - 130, 128, 260, 44); text(c, '⚠ STALL — nose down', W / 2, 151, 20, RED, 'center'); }
  else if (f.overspeed) { panel(c, W / 2 - 140, 128, 280, 44); text(c, '⚠ OVERSPEED — ease back', W / 2, 151, 20, RED, 'center'); }
  else if (G.message && G.msgT > 0) {
    panel(c, W / 2 - 300, 122, 600, 46);
    text(c, G.message, W / 2, 146, 19, PAPER, 'center');
  }
  text(c, '←→ bank · ↑↓ pitch · F flap · B ballast · Space airbrakes · C cockpit · P pause · H help', W / 2, H - 16, 13.5, 'rgba(255,248,231,0.92)', 'center', 'normal');
}

export function drawFlight(c, G, t) {
  const horizon = skyAndLand(c, G, t);
  thermalsAndRing(c, G, horizon, t);
  const f = G.flight;
  if (G.view === 'cockpit') {
    // canopy frame + nose + instrument coaming
    c.save();
    c.beginPath(); c.moveTo(0, H); c.lineTo(0, 470); c.quadraticCurveTo(W / 2, 560, W, 470); c.lineTo(W, H); c.closePath();
    c.fillStyle = '#13262f'; c.fill();
    c.beginPath(); c.ellipse(W / 2, 690, 430, 130, 0, Math.PI, 0); c.fillStyle = '#1b3542'; c.fill();
    c.strokeStyle = 'rgba(126,232,250,0.4)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(120, H); c.quadraticCurveTo(300, 430, 520, 400); c.stroke();
    c.beginPath(); c.moveTo(W - 120, H); c.quadraticCurveTo(W - 300, 430, W - 520, 400); c.stroke();
    text(c, 'CLOUDBASE · CB-07', W / 2, 648, 17, CYAN, 'center');
    text(c, `${Math.round(f.alt)} m   ${Math.round(f.speed)} km/h   ${f.vario >= 0 ? '+' : ''}${f.vario.toFixed(1)} m/s`, W / 2, 680, 24, PAPER, 'center');
    c.restore();
  } else {
    const bob = Math.sin(t * 1.7) * 5 - clamp(f.vario, -3, 4) * 4;
    drawGliderShape(c, W / 2, 468 + bob, 1, f.bank * 0.92, '#e4572e', true);
    if (f.ballast > 1 && G.dumping) {
      c.fillStyle = 'rgba(220,244,255,0.8)';
      for (let i = 0; i < 26; i++) {
        const ph = (t * 2.2 + i / 26) % 1;
        c.beginPath(); c.arc(W / 2 + Math.sin(i * 7.3) * 16 - f.bank * ph * 2.4, 520 + ph * 130, 2.4, 0, 7); c.fill();
      }
    }
  }
  hud(c, G, t);
  if (G.paused) {
    c.fillStyle = 'rgba(6,16,24,0.55)'; c.fillRect(0, 0, W, H);
    text(c, 'PAUSED', W / 2, 320, 54, PAPER, 'center');
    text(c, 'P to resume · R restart task · Esc task board', W / 2, 372, 19, CYAN, 'center');
  }
  if (G.help) drawHelp(c);
}

function drawHelp(c) {
  c.fillStyle = 'rgba(6,16,24,0.72)'; c.fillRect(0, 0, W, H);
  panel(c, 290, 96, 700, 528);
  text(c, 'HOW TO SOAR', W / 2, 140, 34, AMBER, 'center');
  const lines = [
    'No engine. Height is money: spend it on distance, earn it in lift.',
    '← → or A/D bank · ↑ ↓ or W/S pitch (pull = slower, climb briefly)',
    'Mouse: hold and steer toward the pointer. F flap · B dump ballast · Space airbrakes.',
    'Circle inside thermal spirals under cumulus. Watch the variometer:',
    'beeps rise with climb. Slow down in lift, speed up between thermals.',
    'Ridge lift runs along the windward slope. Ballast = faster, worse climb.',
    'Round every turnpoint ring, then glide home and land on the field.',
    'Land slow, into wind, near the marker. Outlanding ends the task.',
    'C cockpit view · P pause · R restart · M mute · H close help',
  ];
  lines.forEach((l, i) => text(c, l, W / 2, 196 + i * 42, 18.5, PAPER, 'center', 'normal'));
}

export function drawTitle(c, G, t) {
  const horizon = skyAndLand(c, G, t);
  thermalsAndRing(c, G, horizon, t);
  drawGliderShape(c, W / 2 + 300, 300 + Math.sin(t * 1.6) * 6, 0.72, -14, '#e4572e', true);
  c.fillStyle = 'rgba(6,18,28,0.42)'; c.fillRect(0, 0, W, H);
  text(c, 'CLOUDBASE', 64, 92, 76, PAPER);
  text(c, 'Sailplane cross-country soaring — no engine, only rising air', 66, 140, 21, CYAN, 'left', 'normal');
  text(c, '9 tasks · 3 landscapes · 4 sailplanes · 18 refits · 20 feats', 66, 172, 18, AMBER);
  panel(c, 56, 204, 640, 424);
  text(c, 'TASK BOARD', 82, 232, 16, CYAN);
  TASKS.forEach((task, i) => {
    const y = 264 + i * 39;
    const done = G.campaign.done[i];
    if (i === G.selected) { c.beginPath(); c.roundRect(70, y - 17, 612, 35, 8); c.fillStyle = 'rgba(255,183,3,0.22)'; c.fill(); }
    text(c, `${done ? '✓' : '·'} ${i + 1}. ${task.name}`, 86, y, 18.5, i === G.selected ? PAPER : 'rgba(255,248,231,0.82)');
    text(c, `${LANDSCAPES[task.land].name} · par ${fmtTime(task.par)}${done ? ` · best ${done}` : ''}`, 672, y, 14.5, CYAN, 'right', 'normal');
  });
  panel(c, 724, 204, 500, 424);
  const task = TASKS[G.selected];
  text(c, task.name.toUpperCase(), 750, 238, 26, AMBER);
  wrap(c, task.brief, 750, 282, 448, 18, 27);
  text(c, `Sailplane: ${G.planeName}`, 750, 392, 18, PAPER);
  text(c, `Start ${task.startAlt} m · thermal ${task.thermal.toFixed(1)} m/s · wind ${task.wind[0]}°/${task.wind[1]} km/h`, 750, 424, 16, CYAN, 'left', 'normal');
  text(c, `Campaign points: ${G.campaign.points} · refits owned: ${G.campaign.refits.length}/18`, 750, 462, 16, PAPER, 'left', 'normal');
  text(c, `Feats: ${G.campaign.feats.length}/20 · tasks done: ${G.campaign.done.filter(Boolean).length}/9`, 750, 490, 16, PAPER, 'left', 'normal');
  c.beginPath(); c.roundRect(750, 522, 448, 58, 12); c.fillStyle = AMBER; c.fill();
  text(c, '▶  LAUNCH  (Enter / click)', 974, 552, 23, INK, 'center');
  text(c, '↑↓ choose task · G hangar & refits · H how to soar · M mute', W / 2, 682, 16.5, PAPER, 'center', 'normal');
  if (G.help) drawHelp(c);
}

function wrap(c, s, x, y, maxW, size, lh) {
  c.font = `normal ${size}px Verdana, Geneva, sans-serif`;
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (c.measureText(line + w).width > maxW && line) { text(c, line, x, yy, size, PAPER, 'left', 'normal'); line = ''; yy += lh; }
    line += w + ' ';
  }
  if (line) text(c, line, x, yy, size, PAPER, 'left', 'normal');
  return yy;
}

export function drawHangar(c, G, t) {
  const horizon = skyAndLand(c, G, t);
  c.fillStyle = 'rgba(6,18,28,0.58)'; c.fillRect(0, 0, W, H);
  text(c, 'HANGAR — REFITS', 64, 74, 44, PAPER);
  text(c, `Campaign points: ${G.campaign.points} · owned ${G.campaign.refits.length}/18 · ↑↓ choose · Enter buy · Esc back`, 66, 116, 17, CYAN, 'left', 'normal');
  REFITS.forEach((r, i) => {
    const col = i < 9 ? 0 : 1, row = i % 9;
    const x = 56 + col * 612, y = 158 + row * 56;
    const owned = G.campaign.refits.includes(r.id);
    panel(c, x, y, 588, 48, 10);
    if (i === G.hangarSel) { c.beginPath(); c.roundRect(x, y, 588, 48, 10); c.strokeStyle = AMBER; c.lineWidth = 3; c.stroke(); }
    text(c, `${owned ? '✓' : '·'} ${r.name}`, x + 18, y + 17, 16.5, owned ? GREEN : PAPER);
    text(c, r.desc, x + 18, y + 36, 13, CYAN, 'left', 'normal');
    text(c, owned ? 'OWNED' : `${r.cost} pts`, x + 568, y + 24, 15, owned ? GREEN : AMBER, 'right');
  });
  if (G.message && G.msgT > 0) text(c, G.message, W / 2, 688, 18, AMBER, 'center');
}

export function drawDebrief(c, G, t) {
  const horizon = skyAndLand(c, G, t);
  thermalsAndRing(c, G, horizon, t);
  if (G.result?.won) drawGliderShape(c, W / 2, 560, 0.9, 0, '#e4572e', true);
  c.fillStyle = 'rgba(6,18,28,0.52)'; c.fillRect(0, 0, W, H);
  const r = G.result;
  panel(c, 300, 64, 680, 592);
  text(c, r.won ? 'TASK COMPLETE' : 'OUTLANDED', W / 2, 118, 46, r.won ? GREEN : RED, 'center');
  text(c, `${G.task.name} · ${LANDSCAPES[G.task.land].name} · ${G.plane.name}`, W / 2, 158, 17, CYAN, 'center', 'normal');
  text(c, r.grade, W / 2, 216, 64, AMBER, 'center');
  text(c, r.verdict, W / 2, 258, 17.5, PAPER, 'center', 'normal');
  const rows = [
    ['Score', `${r.score} pts`], ['Time', `${fmtTime(G.flight.time)} (par ${fmtTime(G.task.par)})`],
    ['Distance flown', `${G.flight.distance.toFixed(1)} km`], ['Max altitude', `${Math.round(G.flight.maxAlt)} m`],
    ['Thermal climb', `${Math.round(G.flight.climbThermal)} m`], ['Ridge climb', `${Math.round(G.flight.climbRidge)} m`],
    ['Landing', r.landing], ['Stalls / overspeeds', `${G.flight.stalls} / ${G.flight.overspeeds}`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 306 + i * 34;
    text(c, k, 380, y, 17, PAPER, 'left', 'normal');
    text(c, v, 900, y, 17, AMBER, 'right');
  });
  if (r.newFeats.length) {
    text(c, `New feats: ${r.newFeats.map((id) => FEATS.find((f) => f[0] === id)?.[1] ?? id).join(' · ')}`, W / 2, 592, 15.5, GREEN, 'center', 'normal');
  }
  text(c, r.won && G.taskIndex < 8 ? 'Enter: next task · G hangar · Esc task board' : 'Enter / Esc: task board · G hangar', W / 2, 626, 16.5, PAPER, 'center', 'normal');
}
