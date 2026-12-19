// Procedural WebAudio: variometer beeps, wind rush, turnpoint chime, landing thud.
// Starts only after a user gesture; every call is safe before that.
let ctx = null, master = null, windGain = null, beepT = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filt = ctx.createBiquadFilter(); filt.type = 'bandpass'; filt.frequency.value = 640; filt.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0.0;
    src.connect(filt).connect(windGain).connect(master); src.start();
  } catch { ctx = null; }
}

function tone(freq, dur, vol, type = 'sine', slide = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(master); o.start(); o.stop(ctx.currentTime + dur);
}

export function updateAudio(vario, speedKmh, dt, muted) {
  if (!ctx) return;
  if (windGain) windGain.gain.value = muted ? 0 : Math.min(0.16, Math.max(0, (speedKmh - 70) / 900));
  if (muted) return;
  beepT -= dt;
  if (vario > 0.25 && beepT <= 0) {
    // Classic audio vario: pitch and rate both rise with climb.
    tone(620 + vario * 190, 0.09, 0.10);
    beepT = Math.max(0.16, 0.62 - vario * 0.11);
  } else if (vario < -1.6 && beepT <= 0) {
    tone(300 + vario * 26, 0.16, 0.05, 'triangle');
    beepT = 0.55;
  }
}

export const chime = () => { tone(880, 0.14, 0.12); setTimeout(() => tone(1318, 0.2, 0.12), 110); };
export const warn = () => tone(196, 0.22, 0.14, 'square');
export const thud = (hard) => tone(hard ? 70 : 95, 0.32, 0.22, 'sine', -38);
export const fanfare = () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.26, 0.12), i * 130));
