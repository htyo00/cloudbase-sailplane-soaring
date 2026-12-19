// Sailplane flight model: energy, polar sink, thermals, ridge lift, stall.
// Pure functions over a plain state object so the same code can be unit-tested
// in Node and flown in the browser. Units: metres, seconds, km/h, degrees.

export const DEG = Math.PI / 180;
export const wrapDeg = (d) => ((d % 360) + 360) % 360;
export const angDiff = (a, b) => ((a - b + 540) % 360) - 180;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function polarSink(plane, speedKmh, flap, ballastKg, bankDeg, refitFx = {}) {
  const wingLoading = 1 + ballastKg / 320;              // heavier wing, faster polar
  const bestSpeed = 92 * Math.sqrt(wingLoading) + (flap?.speed ?? 0);
  const over = (speedKmh - bestSpeed) / 58;
  let sink = plane.minSink * Math.sqrt(wingLoading) + over * over * 1.02;
  sink += flap?.sink ?? 0;
  sink += (refitFx.sink ?? 0);
  const load = 1 / Math.max(0.45, Math.cos(Math.abs(bankDeg) * DEG));
  sink *= 0.72 + 0.28 * load * load;                     // circling costs height
  return Math.max(0.32, sink);
}

export function stallSpeed(plane, ballastKg, bankDeg) {
  const load = 1 / Math.max(0.45, Math.cos(Math.abs(bankDeg) * DEG));
  return plane.stall * Math.sqrt(1 + ballastKg / 320) * Math.sqrt(load);
}

// Lift field: thermals are gaussian columns with a sink ring around them;
// ridge lift blows up the windward slope band; cloud streets add a soft band.
export function liftAt(world, x, y, alt) {
  let lift = 0, ringMax = 0, nearest = null, nearestD = 1e9;
  for (const t of world.thermals) {
    const dx = x - t.x, dy = y - t.y;
    const d = Math.hypot(dx, dy);
    if (d < nearestD) { nearestD = d; nearest = t; }
    const r = t.radius;
    if (d < r * 2.6) {
      const core = Math.exp(-(d * d) / (r * r * 1.05));
      const ring = Math.exp(-Math.pow(d - r * 1.55, 2) / (r * r * 0.30));
      const heightFade = clamp(1 - Math.max(0, alt - world.cloudbase) / 260, 0.12, 1);
      lift += t.strength * heightFade * core;
      ringMax = Math.max(ringMax, t.strength * heightFade * 0.34 * ring);
    }
  }
  lift = Math.min(lift, 5.2) - ringMax; // stacked cores cap; only strongest sink ring counts
  if (world.ridge) {
    const r = world.ridge;
    const along = (x - r.x) * Math.cos(r.angle * DEG) + (y - r.y) * Math.sin(r.angle * DEG);
    const across = -(x - r.x) * Math.sin(r.angle * DEG) + (y - r.y) * Math.cos(r.angle * DEG);
    if (Math.abs(along) < r.length / 2 && across > -260 && across < 900 && alt < r.top + 420) {
      const band = Math.exp(-Math.pow(across - 240, 2) / (2 * 330 * 330));
      lift += r.lift * band * clamp(1 - Math.max(0, alt - r.top) / 420, 0, 1);
    }
  }
  return { lift, nearest, nearestD };
}

export function newFlight(task, plane, refitFx = {}) {
  return {
    x: 0, y: 0, alt: task.startAlt, heading: task.legs[0][0], speed: 105,
    bank: 0, pitch: 0, flap: 2, ballast: Math.min(plane.ballastMax + (refitFx.ballast ?? 0), 120),
    vario: 0, teVario: 0, g: 1, stalled: false, overspeed: false, time: 0,
    distance: 0, maxAlt: task.startAlt, climbThermal: 0, climbRidge: 0,
    stalls: 0, overspeeds: 0, dumped: false, trace: [[0, 0]], traceT: 0,
  };
}

// input: {bank: -1..1 target roll, pitch: -1..1 (pull +), flapDelta, dump}
export function stepFlight(s, plane, world, input, dt, refitFx = {}) {
  const flap = world.flaps[s.flap];
  const targetBank = clamp(input.bank, -1, 1) * 52;
  s.bank += clamp(targetBank - s.bank, -68 * dt, 68 * dt);

  // Pitch trades speed for height; the polar decides what it costs.
  const trim = 96 + (flap?.speed ?? 0) + s.ballast * 0.055;
  const targetSpeed = clamp(trim - input.pitch * 34, 48, plane.vne + (refitFx.vne ?? 0) + 26) ;
  const targetSpeedBraked = input.brake ? Math.max(82, targetSpeed - 14) : targetSpeed;
  const accel = clamp(targetSpeedBraked - s.speed, -26 * dt, 30 * dt);
  s.speed += accel;
  const stickLift = -accel / 3.6 / 9.81 * (s.speed / 3.6) * 0.55; // zoom climb from trading speed

  const turnRate = 2024 * Math.tan(s.bank * DEG) / Math.max(52, s.speed); // deg/s
  s.heading = wrapDeg(s.heading + turnRate * dt);
  s.g = 1 / Math.max(0.45, Math.cos(Math.abs(s.bank) * DEG));

  const { lift, nearest, nearestD } = liftAt(world, s.x, s.y, s.alt);
  const sink = polarSink(plane, s.speed, flap, s.ballast, s.bank, refitFx) + (input.brake ? 3.4 : 0);
  const ridgePart = world.ridge && lift > 0 && nearestD > (nearest?.radius ?? 0) * 2.2 ? lift : 0;
  const climb = lift - sink + stickLift;
  s.alt += climb * dt;
  s.vario += (climb - s.vario) * Math.min(1, dt * 2.6);
  s.teVario += ((lift - sink) - s.teVario) * Math.min(1, dt * 2.6);
  if (lift > sink) {
    if (ridgePart > 0) s.climbRidge += climb * dt; else s.climbThermal += climb * dt;
  }

  const v = s.speed / 3.6;
  const wind = world.wind; // [fromDeg, kmh]
  const wx = -Math.sin(wind[0] * DEG) * wind[1] / 3.6;
  const wy = -Math.cos(wind[0] * DEG) * wind[1] / 3.6;
  s.x += (Math.sin(s.heading * DEG) * v + wx) * dt;
  s.y += (Math.cos(s.heading * DEG) * v + wy) * dt;
  s.distance += v * dt / 1000;
  s.time += dt;
  s.maxAlt = Math.max(s.maxAlt, s.alt);

  const vs = stallSpeed(plane, s.ballast, s.bank);
  const wasStalled = s.stalled;
  s.stalled = s.speed < vs;
  s.stallLatch = Math.max(0, (s.stallLatch ?? 0) - dt);
  if (s.stalled) {
    if (!wasStalled && s.stallLatch <= 0) { s.stalls++; s.stallLatch = 3; }
    s.alt -= 2.6 * dt;                       // nose drops, height pays
    s.speed += 34 * dt;                      // recovery dive
    s.bank *= 1 - Math.min(1, dt * 1.4);
  }
  const vne = plane.vne + (refitFx.vne ?? 0);
  if (s.speed > vne && !s.overspeed) s.overspeeds++;
  s.overspeed = s.speed > vne;

  if (input.dump && s.ballast > 0) {
    s.ballast = Math.max(0, s.ballast - 26 * dt);
    s.dumped = true;
  }
  s.traceT += dt;
  if (s.traceT > 4) { s.traceT = 0; s.trace.push([s.x, s.y]); if (s.trace.length > 900) s.trace.shift(); }
  return { lift, sink, climb, nearest, nearestD, stallSpeed: vs };
}

export function finalGlideHeight(plane, distM, speedKmh, flap, ballastKg, refitFx = {}) {
  const sink = polarSink(plane, speedKmh, flap, ballastKg, 0, refitFx) / (refitFx.glide ?? 1);
  return distM * sink / (speedKmh / 3.6);
}
