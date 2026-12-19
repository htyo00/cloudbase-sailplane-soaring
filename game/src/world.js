// Deterministic world building: turnpoints, thermals, ridge, rivals, fields.
// Same seed, same sky — screenshots and replays match the flight recorder.
import { DEG } from './flight.js';
import { FLAPS } from './data.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TP_NAMES = ['Ternwater', 'Miller\'s Ford', 'High Pasture', 'Salt Gate', 'Ember Steps', 'Old Quarry', 'Larkspur', 'North Ridge', 'Home Field'];

export function buildWorld(task, taskIndex, refitFx = {}) {
  const rand = rng(20261219 + taskIndex * 7919);
  const points = [{ x: 0, y: 0, name: 'Home Field', home: true }];
  let x = 0, y = 0;
  task.legs.forEach(([brg, km], i) => {
    const last = i === task.legs.length - 1;
    if (last) { points.push({ x: 0, y: 0, name: 'Home Field', home: true }); return; }
    x += Math.sin(brg * DEG) * km * 1000;
    y += Math.cos(brg * DEG) * km * 1000;
    points.push({ x, y, name: TP_NAMES[(taskIndex + i) % (TP_NAMES.length - 1)], home: false });
  });
  // Closed circuit: the final leg always returns to the home field at origin.
  const end = points[points.length - 2];
  const totalKm = task.legs.reduce((a, l) => a + l[1], 0);
  const thermals = [];
  const nT = Math.round(totalKm * 2.1);
  for (let i = 0; i < nT; i++) {
    const leg = Math.floor(rand() * (points.length - 1));
    const t = rand();
    const a = points[leg], b = points[leg + 1];
    const off = (rand() - 0.5) * 2600;
    const ang = Math.atan2(b.x - a.x, b.y - a.y);
    thermals.push({
      x: a.x + (b.x - a.x) * t + Math.cos(ang) * off,
      y: a.y + (b.y - a.y) * t - Math.sin(ang) * off,
      radius: 540 + rand() * 460,
      strength: task.thermal * (0.62 + rand() * 0.85),
      phase: rand() * Math.PI * 2,
      cloud: task.name !== 'Blue Day' && rand() > 0.22,
      birds: rand() > 0.55,
    });
  }
  // One generous thermal near the start so the first climb teaches the game.
  thermals.push({ x: Math.sin(task.legs[0][0] * DEG) * 1500, y: Math.cos(task.legs[0][0] * DEG) * 1500,
    radius: 820, strength: task.thermal * 1.15, phase: 1.3, cloud: true, birds: true });
  const ridge = {
    x: end.x / 2, y: end.y / 2, angle: task.wind[0] + 90, length: totalKm * 620,
    top: 780, lift: Math.min(2.6, task.wind[1] / 15),
  };
  const rivals = Array.from({ length: 3 }, (_, i) => ({
    name: ['M. Voss', 'A. Lindqvist', 'R. Okafor'][i],
    x: (rand() - 0.5) * 5000, y: 2000 + rand() * 5000, alt: 1050 + rand() * 650,
    heading: rand() * 360, speed: 96 + rand() * 30, phase: rand() * 9, color: ['#e4572e', '#2e86e4', '#f2b134'][i],
  }));
  return {
    task, points, thermals, ridge, rivals, flaps: FLAPS,
    wind: task.wind, cloudbase: 2050 + (refitFx.base ?? 0) + taskIndex * 24,
    totalKm, home: { x: end.x, y: end.y, heading: task.legs[task.legs.length - 1][0] },
    groundAlt: 240,
  };
}

// Thermals drift downwind with the air mass, as real cumulus do.
export function stepThermals(world, dt) {
  const wx = -Math.sin(world.wind[0] * DEG) * world.wind[1] / 3.6;
  const wy = -Math.cos(world.wind[0] * DEG) * world.wind[1] / 3.6;
  for (const t of world.thermals) { t.x += wx * dt; t.y += wy * dt; }
}

export function stepRivals(world, dt, t) {
  for (const r of world.rivals) {
    r.heading += Math.sin(t * 0.24 + r.phase) * 21 * dt;   // lazy thermal circles
    r.alt += Math.sin(t * 0.4 + r.phase * 2) * 1.5 * dt;
    r.alt = Math.max(650, Math.min(world.cloudbase - 90, r.alt));
    r.x += Math.sin(r.heading * DEG) * r.speed / 3.6 * dt;
    r.y += Math.cos(r.heading * DEG) * r.speed / 3.6 * dt;
  }
}
