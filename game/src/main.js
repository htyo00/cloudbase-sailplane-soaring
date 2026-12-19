// CLOUDBASE main: campaign state, input, task flow, scoring, feats, landing.
// Keyboard and mouse; progress in localStorage; no network, no external assets.
import { TASKS, SAILPLANES, REFITS, FLAPS } from './data.js';
import { newFlight, stepFlight, finalGlideHeight, clamp, angDiff, wrapDeg, DEG } from './flight.js';
import { buildWorld, stepRivals, stepThermals } from './world.js';
import { drawFlight, drawTitle, drawHangar, drawDebrief, W, H } from './render.js';
import { initAudio, updateAudio, chime, warn, thud, fanfare } from './audio.js';

const canvas = document.getElementById('world');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);

function loadCampaign() {
  try {
    const raw = localStorage.getItem('cloudbase-campaign-v1');
    if (raw) return { points: 0, done: Array(9).fill(null), refits: [], feats: [], ...JSON.parse(raw) };
  } catch { /* private mode */ }
  return { points: 160, done: Array(9).fill(null), refits: [], feats: [] };
}
function saveCampaign() {
  try { localStorage.setItem('cloudbase-campaign-v1', JSON.stringify(G.campaign)); } catch { /* ignore */ }
}
function refitFx() {
  const fx = { glide: 1 };
  for (const id of G.campaign.refits) {
    const r = REFITS.find((x) => x.id === id);
    if (!r) continue;
    for (const [k, v] of Object.entries(r.fx)) {
      if (k === 'glide') fx.glide *= v;
      else if (typeof v === 'number') fx[k] = (fx[k] ?? 0) + v;
      else fx[k] = v;
    }
  }
  return fx;
}

const G = {
  mode: 'title', selected: 0, hangarSel: 0, taskIndex: 0, task: TASKS[0],
  plane: SAILPLANES[0], planeName: SAILPLANES[0].name, world: null, flight: null,
  tpIndex: 1, score: 0, message: '', msgT: 0, paused: false, help: false,
  view: 'chase', muted: false, liftNow: 0, stallSpeedNow: 62, finalGlideNeed: null,
  dumping: false, result: null, campaign: loadCampaign(), refitFx: {},
  flags: {}, demo: params.get('scene'), autopilot: params.get('autopilot') === '1',
};
G.refitFx = refitFx();
window.__cloudbase = G;

function say(msg, secs = 4) { G.message = msg; G.msgT = secs; statusEl.textContent = msg; }

function setupTask(index, keepMode = false) {
  G.taskIndex = index; G.task = TASKS[index];
  G.plane = SAILPLANES[G.task.plane]; G.planeName = G.plane.name;
  G.refitFx = refitFx();
  G.world = buildWorld(G.task, index, G.refitFx);
  G.flight = newFlight(G.task, G.plane, G.refitFx);
  G.flight.pitchVis = 0;
  G.tpIndex = 1; G.score = 0; G.result = null; G.paused = false; G.view = 'chase';
  G.flags = { thermalClimb0: 0, circleT: 0, circleClimb: 0, warnedStall: false, radioCalled: -1 };
  if (!keepMode) G.mode = 'flight';
  say(`Task ${index + 1}: ${G.task.name} — round ${G.world.points[1].name}`, 5);
}

function awardFeat(id, bucket) {
  if (!G.campaign.feats.includes(id)) { G.campaign.feats.push(id); bucket?.push(id); }
}

function finishFlight(won, touchdown) {
  const f = G.flight;
  const distHome = Math.hypot(f.x, f.y);
  let landing, grade, verdict, bonus = 0;
  if (won) {
    const soft = f.speed < 92, spot = distHome < 220;
    bonus = 420 + (soft ? 140 : 0) + (distHome < 450 ? 160 : distHome < 800 ? 70 : 0);
    landing = `${spot ? 'Spot' : 'Field'} touchdown ${Math.round(distHome)} m from marker at ${Math.round(f.speed)} km/h`;
    const timeBonus = Math.max(0, Math.round((G.task.par - f.time) * 1.4));
    bonus += timeBonus;
    const total = G.score + bonus;
    grade = total > 1500 ? 'S' : total > 1180 ? 'A' : total > 880 ? 'B' : total > 560 ? 'C' : 'D';
    verdict = grade === 'S' || grade === 'A' ? 'A clean cross-country flight, landed on the numbers.'
      : 'Home safe. The sky kept some of your height — take it back next time.';
    G.score = total;
  } else {
    landing = `Outlanding ${Math.round(distHome / 100) / 10} km from home at ${Math.round(f.speed)} km/h`;
    grade = f.speed < 100 ? 'OUT' : 'ROUGH';
    verdict = 'The field was kind and the trailer is coming. Height is money — spend it slower.';
    if (G.refitFx.chute) G.score = Math.round(G.score * 0.85); else G.score = Math.round(G.score * 0.62);
    if (G.refitFx.crew) G.score += 60;
  }
  const newFeats = [];
  if (won) {
    awardFeat('task-1', newFeats);
    if (G.campaign.done.filter(Boolean).length >= 2) awardFeat('task-3', newFeats);
    if (G.taskIndex === 8) awardFeat('task-9', newFeats);
    if (f.time < G.task.par) awardFeat('par', newFeats);
    if (distHome < 220) awardFeat('spot', newFeats);
    if (f.stalls === 0 && f.overspeeds === 0) awardFeat('clean', newFeats);
    const prev = G.campaign.done[G.taskIndex];
    if (!prev || G.score > prev) G.campaign.done[G.taskIndex] = G.score;
  } else awardFeat('outland', newFeats);
  if (f.distance >= 20) awardFeat('distance', newFeats);
  G.campaign.points += Math.round(G.score / 4);
  saveCampaign();
  G.result = { won, grade, verdict, landing, score: G.score, newFeats };
  G.mode = 'debrief';
  thud(!won || f.speed > 105);
  if (won) fanfare();
  statusEl.textContent = `${won ? 'Task complete' : 'Outlanded'}: grade ${grade}, score ${G.score}`;
}

function checkFeats(dt, info) {
  const f = G.flight, fl = G.flags;
  if (f.climbThermal >= 300) awardFeat('first-thermal');
  if (f.alt >= G.world.cloudbase - 25) awardFeat('cloudbase');
  if (f.maxAlt >= 2200) awardFeat('height');
  if (f.climbRidge >= 200) awardFeat('ridge');
  if (f.dumped) awardFeat('ballast-dump');
  if (f.speed > G.plane.vne * 0.9) awardFeat('speed');
  if (f.stalls > 0 && !f.stalled) awardFeat('stall');
  if (Math.abs(f.bank) > 24 && info.lift > 1.2) {
    fl.circleT += dt; fl.circleClimb += info.climb * dt;
    if (fl.circleT > 14 && fl.circleClimb / fl.circleT > 2.5) awardFeat('centred');
  } else { fl.circleT = 0; fl.circleClimb = 0; }
  if (Math.abs(f.bank) < 8 && info.climb > 0.4 && info.lift > 0.8) awardFeat('dolphin');
  if (G.task.name === 'Blue Day' && f.climbThermal >= 500) awardFeat('blue');
}

function step(dt) {
  if (G.mode !== 'flight' || G.paused || G.help) return;
  const f = G.flight;
  const input = readInput();
  G.dumping = !!input.dump; G.braking = !!input.brake;
  if (input.flapDelta) {
    const maxFlap = G.refitFx.reflex ? 4 : 3;
    f.flap = clamp(f.flap + input.flapDelta, 0, maxFlap);
    say(`Flap ${FLAPS[f.flap].name} · ${FLAPS[f.flap].label}`, 1.6);
  }
  const info = stepFlight(f, G.plane, G.world, input, dt, G.refitFx);
  f.pitchVis += ((input.pitch ?? 0) - f.pitchVis) * Math.min(1, dt * 4);
  G.liftNow = info.lift - info.sink;
  G.stallSpeedNow = info.stallSpeed;
  stepRivals(G.world, dt, f.time); stepThermals(G.world, dt);
  G.score = Math.round(f.distance * 26 + (G.tpIndex - 1) * 260 + Math.max(0, f.maxAlt - G.task.startAlt) * 0.12);
  checkFeats(dt, info);
  // final glide needle
  const homeDist = Math.hypot(f.x, f.y);
  G.finalGlideNeed = G.tpIndex >= G.world.points.length - 1
    ? G.world.groundAlt + finalGlideHeight(G.plane, homeDist, Math.max(96, f.speed), FLAPS[f.flap], f.ballast, G.refitFx) + 90
    : null;
  if (G.finalGlideNeed != null && !G.flags.finalCalled && Math.abs(f.alt - G.finalGlideNeed) < 60) {
    G.flags.finalCalled = true; awardFeat('final-glide'); say('Final glide — on the numbers. Hold your speed.', 4);
  }
  // turnpoint rounding
  const tp = G.world.points[G.tpIndex];
  if (tp) {
    const d = Math.hypot(tp.x - f.x, tp.y - f.y);
    if (G.refitFx.radio && d < 2000 && G.flags.radioCalled !== G.tpIndex) {
      G.flags.radioCalled = G.tpIndex; say(`${tp.name} in 2 km — sector ahead.`, 3);
    }
    if (!tp.home && d < 680) {
      G.tpIndex++; chime();
      const next = G.world.points[G.tpIndex];
      say(next.home ? `${tp.name} rounded! Final glide home.` : `${tp.name} rounded! Next: ${next.name}`, 4.5);
    } else if (tp.home && d < 900 && !G.flags.landingCalled) {
      G.flags.landingCalled = true;
      say('Home field below — flap LAND, aim for the marker, touch down slow.', 5);
    }
  }
  if (f.stalled && !G.flags.warnedStall) { G.flags.warnedStall = true; warn(); }
  if (!f.stalled) G.flags.warnedStall = false;
  updateAudio(G.refitFx.te ? f.teVario : f.vario, f.speed, dt, G.muted);
  // touchdown
  if (f.alt <= G.world.groundAlt + 2) {
    f.alt = G.world.groundAlt;
    const home = G.tpIndex >= G.world.points.length - 1 && homeDist < 1100;
    finishFlight(home, f.speed);
  }
  if (G.msgT > 0) G.msgT -= dt;
}

const keys = new Set();
let mouse = null;
function readInput() {
  if (G.autopilot) return autopilotInput();
  let bank = 0, pitch = 0;
  if (keys.has('arrowleft') || keys.has('a')) bank -= 1;
  if (keys.has('arrowright') || keys.has('d')) bank += 1;
  if (keys.has('arrowup') || keys.has('w')) pitch += 1;      // pull: slower, climb
  if (keys.has('arrowdown') || keys.has('s')) pitch -= 1;    // push: faster
  if (mouse) {
    bank = clamp((mouse.x - W / 2) / 330, -1, 1);
    pitch = clamp((H * 0.46 - mouse.y) / 260, -1, 1);
  }
  const flapDelta = G.pendingFlap ?? 0; G.pendingFlap = 0;
  return { bank, pitch, flapDelta, dump: keys.has('b'), brake: keys.has(' ') || keys.has('shift') };
}

function autopilotInput() {
  const f = G.flight, tp = G.world.points[G.tpIndex];
  const distTp = Math.hypot(tp.x - f.x, tp.y - f.y);
  const needAlt = G.world.groundAlt + distTp / (G.plane.bestGlide * 0.72) + 260;
  let near = null, nd = 1e9;
  for (const th of G.world.thermals) { const d = Math.hypot(th.x - f.x, th.y - f.y); if (d < nd) { nd = d; near = th; } }
  const wantClimb = f.alt < G.world.cloudbase - 220 && !tp.home && f.alt < needAlt + 170
    && (G.liftNow > 0.35 || (nd < 700 && f.alt < needAlt));
  if (wantClimb && G.liftNow > 0.35) {
    let bank = 0.72;
    if (near && nd < 1300) {
      const toC = angDiff(wrapDeg(Math.atan2(near.x - f.x, near.y - f.y) / DEG), f.heading);
      bank = clamp(0.72 + (nd > 420 ? clamp(toC / 90, -0.5, 0.5) : 0), 0.35, 1);
    }
    return { bank, pitch: f.speed < 90 ? 0.12 : 0.42, flapDelta: f.flap > 1 ? -1 : 0, dump: false };
  }
  const target = wantClimb && near ? near : tp;
  const brg = wrapDeg(Math.atan2(target.x - f.x, target.y - f.y) / DEG);
  const rel = angDiff(brg, f.heading);
  const lowFinal = tp.home && f.alt < G.world.groundAlt + 260;
  const spoil = tp.home && distTp < 1800 && f.alt > G.world.groundAlt + 320;
  return {
    bank: clamp(rel / 42, -1, 1),
    pitch: spoil ? -0.85 : lowFinal ? 0.35 : clamp((f.speed - 108) / 60, -0.7, 0.7),
    flapDelta: (lowFinal || spoil) && f.flap > 0 ? -1 : (!lowFinal && !spoil && f.flap < 2 ? 1 : 0),
    dump: tp.home && f.ballast > 4 && f.alt < G.world.groundAlt + 500, brake: spoil || lowFinal,
  };
}

function startSelected() { initAudio(); setupTask(G.selected); }

addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k); initAudio();
  if (k === 'm') { G.muted = !G.muted; say(G.muted ? 'Sound off' : 'Sound on', 1.5); }
  if (k === 'h') G.help = !G.help;
  if (G.mode === 'title') {
    if (k === 'arrowup' || k === 'w') G.selected = (G.selected + 8) % 9;
    if (k === 'arrowdown' || k === 's') G.selected = (G.selected + 1) % 9;
    if (k === 'enter' || k === ' ') startSelected();
    if (k === 'g') G.mode = 'hangar';
  } else if (G.mode === 'hangar') {
    if (k === 'arrowup' || k === 'w') G.hangarSel = (G.hangarSel + REFITS.length - 1) % REFITS.length;
    if (k === 'arrowdown' || k === 's') G.hangarSel = (G.hangarSel + 1) % REFITS.length;
    if (k === 'escape') G.mode = 'title';
    if (k === 'enter') buyRefit();
  } else if (G.mode === 'flight') {
    if (k === 'p') G.paused = !G.paused;
    if (k === 'c') G.view = G.view === 'chase' ? 'cockpit' : 'chase';
    if (k === 'f') G.pendingFlap = 1;
    if (k === 'v') G.pendingFlap = -1;
    if (k === 'r') setupTask(G.taskIndex);
    if (k === 'escape') { G.mode = 'title'; G.selected = G.taskIndex; }
  } else if (G.mode === 'debrief') {
    if (k === 'enter') {
      if (G.result?.won && G.taskIndex < 8) { G.selected = G.taskIndex + 1; startSelected(); }
      else { G.mode = 'title'; G.selected = G.taskIndex; }
    }
    if (k === 'g') G.mode = 'hangar';
    if (k === 'escape') { G.mode = 'title'; G.selected = G.taskIndex; }
  }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

function buyRefit() {
  const r = REFITS[G.hangarSel];
  if (G.campaign.refits.includes(r.id)) { say('Already fitted.', 2); return; }
  if (G.campaign.points < r.cost) { say(`Need ${r.cost} points — fly a task first.`, 2.5); warn(); return; }
  G.campaign.points -= r.cost;
  G.campaign.refits.push(r.id);
  if (G.campaign.refits.length >= 5) awardFeat('refit-5');
  G.refitFx = refitFx(); saveCampaign(); chime();
  say(`${r.name} fitted.`, 2.5);
}

canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * W;
  const y = (e.clientY - rect.top) / rect.height * H;
  if (G.mode === 'title') {
    if (x > 750 && x < 1198 && y > 522 && y < 580) { startSelected(); return; }
    if (x > 56 && x < 696 && y > 247 && y < 628) {
      const i = clamp(Math.floor((y - 247) / 39), 0, 8);
      if (i === G.selected) startSelected(); else G.selected = i;
      return;
    }
  }
  if (G.mode === 'debrief') { G.mode = 'title'; return; }
  mouse = { x, y };
});
canvas.addEventListener('pointermove', (e) => {
  if (!mouse) return;
  const rect = canvas.getBoundingClientRect();
  mouse = { x: (e.clientX - rect.left) / rect.width * W, y: (e.clientY - rect.top) / rect.height * H };
});
addEventListener('pointerup', () => { mouse = null; });

// Deterministic demo scenes for screenshots (real renders of the game's code).
function demoScene(name) {
  if (name === 'title') { setupTask(2, true); G.mode = 'title'; G.selected = 2; poseCover(); return; }
  if (name === 'cover') { setupTask(2); poseCover(); return; }
  if (name === 'victory') {
    setupTask(2); poseCover();
    G.flight.time = 384; G.flight.distance = 18.6; G.flight.maxAlt = 2060;
    G.flight.climbThermal = 1480; G.flight.climbRidge = 260; G.flight.speed = 84;
    G.flight.x = 140; G.flight.y = -90; G.tpIndex = G.world.points.length - 1; G.score = 1240;
    finishFlight(true, 84); G.result.newFeats = ['centred', 'spot'];
    return;
  }
  if (name === 'defeat') {
    setupTask(4); poseCover();
    G.flight.time = 512; G.flight.distance = 14.2; G.flight.maxAlt = 1880;
    G.flight.climbThermal = 920; G.flight.speed = 88; G.flight.stalls = 1;
    G.flight.x = 2600; G.flight.y = 3400; G.score = 640;
    finishFlight(false, 88);
  }
}
function poseCover() {
  const f = G.flight, tp = G.world.points[2];
  G.tpIndex = 2;
  f.x = tp.x - Math.sin(52 * DEG) * 2600;
  f.y = tp.y - Math.cos(52 * DEG) * 2600;
  f.heading = 52; f.alt = 1685; f.speed = 118; f.bank = -19; f.vario = 2.4; f.teVario = 2.2;
  f.flap = 1; f.ballast = 90; f.time = 231; f.distance = 9.8; f.maxAlt = 1910;
  f.trace = Array.from({ length: 26 }, (_, i) => [f.x - i * 190 + Math.sin(i * 0.8) * 260, f.y - i * 150]);
  G.score = 864; G.liftNow = 2.1; G.stallSpeedNow = 71;
  G.finalGlideNeed = null;
  say(`${G.world.points[1].name} rounded! Next: ${tp.name}`, 99);
  // a thermal right where the eye lands, cumulus over the ring
  G.world.thermals.push({ x: f.x + Math.sin(38 * DEG) * 1900, y: f.y + Math.cos(38 * DEG) * 1900,
    radius: 560, strength: 3.4, phase: 0.7, cloud: true, birds: true });
  G.world.rivals[0].x = f.x + Math.sin(66 * DEG) * 2100;
  G.world.rivals[0].y = f.y + Math.cos(66 * DEG) * 2100;
  G.world.rivals[0].alt = f.alt + 90;
}

setupTask(0, true);
G.mode = 'title';
if (G.demo) demoScene(G.demo);
if (params.get('task')) { G.selected = clamp(Number(params.get('task')) || 0, 0, 8); startSelected(); }

let last = performance.now(), fpsCount = 0, fpsT = 0;
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  fpsCount++; fpsT += dt;
  if (fpsT >= 1) { G.fps = fpsCount; fpsCount = 0; fpsT = 0; document.title = `CLOUDBASE ${G.fps}fps ${G.mode}`; }
  if (!G.demo || G.autopilot) { step(dt); if (G.msgT > 0 && G.mode !== 'flight') G.msgT -= dt; }
  const t = now / 1000;
  if (G.mode === 'title') { G.planeName = SAILPLANES[TASKS[G.selected].plane].name; drawTitle(ctx, G, t); }
  else if (G.mode === 'hangar') drawHangar(ctx, G, t);
  else if (G.mode === 'debrief') drawDebrief(ctx, G, t);
  else drawFlight(ctx, G, t);
  requestAnimationFrame(frame);
}
if (params.get('bench')) {
  const t0 = performance.now();
  for (let i = 0; i < 60; i++) drawFlight(ctx, G, i / 60);
  const ms = performance.now() - t0;
  statusEl.textContent = `bench 60 frames ${ms.toFixed(0)}ms ${(60000 / ms).toFixed(0)}fps`;
  document.title = statusEl.textContent;
}
requestAnimationFrame(frame);
statusEl.textContent = 'CLOUDBASE ready. Choose a task and launch.';
