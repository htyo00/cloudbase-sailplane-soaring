// CLOUDBASE campaign data: landscapes, sailplanes, tasks, refits, feats.
// All names, places and numbers are original to this game.

export const LANDSCAPES = [
  { id: 'vale', name: 'Ternwater Vale', sky: ['#7ec8e3', '#cfeef2', '#f7e3b0'], sun: '#fff3c4',
    fields: ['#7fae4c', '#a8c256', '#d9b95c', '#5d9448', '#c98f4e', '#8fbf6a'], river: '#3f8fae',
    ridge: '#4d7a63', ridgeFar: '#7fa393', town: '#e8ddc8', cloud: '#ffffff' },
  { id: 'pan', name: 'Salt Pan Basin', sky: ['#5fb6d9', '#bfe6ee', '#fbe8bd'], sun: '#fff7d6',
    fields: ['#e6ddc4', '#d9c9a3', '#c4b28a', '#efe6cf', '#b7a67e', '#e0d2ae'], river: '#57b6c9',
    ridge: '#9a7a56', ridgeFar: '#c2a37c', town: '#f2ead8', cloud: '#ffffff' },
  { id: 'terraces', name: 'Ember Terraces', sky: ['#6fb7cf', '#d8eedd', '#ffd9a0'], sun: '#ffe9b8',
    fields: ['#4f9e57', '#79b657', '#b5c65a', '#3d8a52', '#d9a84e', '#67ad6b'], river: '#2f8f9e',
    ridge: '#3f6b52', ridgeFar: '#6f9a7d', town: '#f0e2c4', cloud: '#fffaf0' },
];

export const SAILPLANES = [
  { id: 'tern', name: 'Tern 15', span: 15, bestGlide: 38, minSink: 0.62, stall: 62, vne: 240,
    ballastMax: 80, note: 'Club trainer. Forgiving stall, honest thermalling.' },
  { id: 'kestrel', name: 'Kestrel 18', span: 18, bestGlide: 44, minSink: 0.55, stall: 66, vne: 260,
    ballastMax: 140, note: 'Standard class racer. Flaps reward a tidy pilot.' },
  { id: 'albatross', name: 'Albatross 21', span: 21, bestGlide: 52, minSink: 0.48, stall: 70, vne: 275,
    ballastMax: 200, note: 'Open class. Long legs, lazy roll, huge energy.' },
  { id: 'swift', name: 'Swift Duo', span: 20, bestGlide: 47, minSink: 0.52, stall: 68, vne: 265,
    ballastMax: 160, note: 'Two-seat tourer. Stable in rough air, kind landings.' },
];

// Turnpoints are [bearingDeg, legKm] from the previous point; home is the last leg.
export const TASKS = [
  { name: 'First Thermal', land: 0, plane: 0, startAlt: 720, thermal: 2.6, wind: [240, 12],
    par: 420, legs: [[40, 3.2], [130, 3.0], [225, 3.4]], brief: 'Three easy turnpoints over the vale. Find one good thermal and stay patient.' },
  { name: 'River Bend Run', land: 0, plane: 0, startAlt: 760, thermal: 2.9, wind: [260, 16],
    par: 480, legs: [[75, 4.2], [170, 3.6], [285, 4.4]], brief: 'Follow the river bends. The valley ridge lifts on the windward side.' },
  { name: 'Cloud Street', land: 0, plane: 1, startAlt: 800, thermal: 3.2, wind: [250, 20],
    par: 600, legs: [[55, 5.2], [150, 4.6], [240, 4.8], [330, 3.8]], brief: 'A street of cumulus runs north-east. Dolphin-fly: slow in lift, fast between.' },
  { name: 'Salt Pan Crossing', land: 1, plane: 1, startAlt: 820, thermal: 3.4, wind: [200, 18],
    par: 660, legs: [[95, 5.6], [185, 4.8], [300, 5.4]], brief: 'White pans, blue holes. Strong thermals, long sink between them. Carry ballast.' },
  { name: 'Blue Day', land: 1, plane: 1, startAlt: 860, thermal: 2.4, wind: [220, 14],
    par: 720, legs: [[30, 5.0], [120, 5.2], [215, 5.0], [315, 4.2]], brief: 'No cumulus to mark the lift. Read the variometer and the birds.' },
  { name: 'Dust Devil Alley', land: 1, plane: 2, startAlt: 900, thermal: 4.0, wind: [210, 24],
    par: 660, legs: [[80, 6.2], [175, 5.4], [275, 6.0]], brief: 'Desert thermals punch to cloudbase. Dump ballast before the final glide.' },
  { name: 'Terrace Steps', land: 2, plane: 2, startAlt: 850, thermal: 3.0, wind: [270, 22],
    par: 720, legs: [[45, 5.4], [140, 5.0], [230, 5.2], [325, 4.6]], brief: 'Stepped fields, stepped lift. Each terrace edge kicks a thermal loose.' },
  { name: 'Ridge Runner', land: 2, plane: 3, startAlt: 780, thermal: 2.2, wind: [280, 34],
    par: 660, legs: [[10, 6.0], [105, 4.4], [200, 5.6], [300, 4.8]], brief: 'Weak thermals, strong wind. Work the ridge line or land in a field.' },
  { name: 'Cloudbase Final', land: 2, plane: 2, startAlt: 920, thermal: 3.6, wind: [255, 26],
    par: 840, legs: [[60, 6.4], [155, 5.8], [245, 6.2], [340, 5.0]], brief: 'The full task: four turnpoints, a final glide on the numbers, a spot landing.' },
];

export const REFITS = [
  { id: 'winglets', name: 'Blended winglets', cost: 120, desc: '+4% glide at speed', fx: { glide: 1.04 } },
  { id: 'sealed', name: 'Sealed control gaps', cost: 90, desc: '-0.03 m/s sink', fx: { sink: -0.03 } },
  { id: 'vario', name: 'Total-energy variometer', cost: 80, desc: 'Vario reads true air, no stick lift', fx: { te: true } },
  { id: 'ballast', name: 'Tail ballast tank', cost: 110, desc: '+60 kg water ballast', fx: { ballast: 60 } },
  { id: 'flaps', name: 'Reflex flap detent', cost: 130, desc: 'Extra flap setting for fast glides', fx: { reflex: true } },
  { id: 'oxygen', name: 'Oxygen set', cost: 70, desc: 'Cloudbase +250 m', fx: { base: 250 } },
  { id: 'radio', name: 'Task radio', cost: 60, desc: 'Turnpoint calls at 2 km', fx: { radio: true } },
  { id: 'logger', name: 'Flight recorder', cost: 60, desc: 'Trace + sector scoring on the map', fx: { logger: true } },
  { id: 'canopy', name: 'Tinted canopy', cost: 50, desc: 'Glare cut, cloud streets stand out', fx: { tint: true } },
  { id: 'wheel', name: 'Retractable gear', cost: 100, desc: '-0.02 m/s sink, cleaner final glide', fx: { sink: -0.02 } },
  { id: 'bugwiper', name: 'Bug wipers', cost: 55, desc: 'Wing stays clean in weak lift', fx: { glide: 1.02 } },
  { id: 'parachute', name: 'Slim parachute', cost: 45, desc: 'Outlandings score half penalty', fx: { chute: true } },
  { id: 'solar', name: 'Solar panel', cost: 65, desc: 'Instruments never dim', fx: { solar: true } },
  { id: 'trailer', name: 'Crew + trailer', cost: 75, desc: 'Retrieve after an outlanding is free', fx: { crew: true } },
  { id: 'map', name: 'Laminated task map', cost: 40, desc: 'Final-glide ring drawn on the map', fx: { map: true } },
  { id: 'seat', name: 'Energy-absorbing seat', cost: 50, desc: 'Hard landings grade one step kinder', fx: { seat: true } },
  { id: 'antenna', name: 'Flarm antenna', cost: 85, desc: 'Rival gliders shown on the map', fx: { flarm: true } },
  { id: 'polish', name: 'Gelcoat polish', cost: 95, desc: '+3% glide, +6 km/h VNE', fx: { glide: 1.03, vne: 6 } },
];

export const FEATS = [
  ['first-thermal', 'First Thermal', 'Climb 300 m in one thermal'],
  ['cloudbase', 'Cloudbase', 'Reach cloudbase'],
  ['centred', 'Centred', 'Average 2.5 m/s over a full circle'],
  ['dolphin', 'Dolphin', 'Gain height in a straight glide'],
  ['final-glide', 'On The Numbers', 'Start the final glide within 50 m of the ring'],
  ['spot', 'Spot Landing', 'Touch down within 60 m of the marker'],
  ['ballast-dump', 'Rainmaker', 'Dump ballast in flight'],
  ['ridge', 'Ridge Rat', 'Gain 200 m from ridge lift'],
  ['blue', 'Blue Day Reader', 'Climb 500 m with no cloud marker'],
  ['speed', 'Red Line', 'Touch 90% of VNE and live'],
  ['stall', 'Stall Recovery', 'Recover from a full stall'],
  ['task-1', 'Task Pilot', 'Complete any task'],
  ['task-3', 'Cross-Country', 'Complete 3 tasks'],
  ['task-9', 'Cloudbase Champion', 'Complete all 9 tasks'],
  ['par', 'Under Par', 'Finish a task faster than par'],
  ['height', 'High Point', 'Reach 2,200 m'],
  ['distance', 'Long Leg', 'Fly 20 km in one flight'],
  ['outland', 'Field Landing', 'Outland safely and walk away'],
  ['refit-5', 'Hangar Queen', 'Own 5 refits'],
  ['clean', 'Clean Sheet', 'Finish with no stall and no overspeed'],
];

export const FLAPS = [
  { name: 'L', label: 'LAND', sink: 0.34, speed: -14 },
  { name: '1', label: 'THERMAL', sink: -0.05, speed: -6 },
  { name: '0', label: 'CRUISE', sink: 0, speed: 0 },
  { name: '-1', label: 'FAST', sink: 0.06, speed: 12 },
  { name: '-2', label: 'REFLEX', sink: 0.10, speed: 22 },
];
