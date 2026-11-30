// Emberfall Vale — all sound is synthesized with WebAudio: no audio files, no
// network. A chop is a filtered noise thock, a pickup a bright blip, a wolf's
// howl a sliding sine, and the night gets a low wind drone.
let ctx = null;
let muted = false;
let drone = null;

export function setMuted(value) {
  muted = value;
  if (drone) drone.gain.gain.value = muted ? 0 : 0.035;
}

/** Create the audio context on first user gesture (browsers require one). */
export function ensureAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

function noise(dur, vol = 0.15, freq = 800) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  chop() { noise(0.09, 0.2, 600); tone(140, 0.08, 'triangle', 0.1, 70); },
  mine() { tone(320, 0.07, 'square', 0.06, 180); noise(0.05, 0.12, 2400); },
  pickup() { tone(660, 0.09, 'sine', 0.1, 990); },
  build() { tone(220, 0.12, 'triangle', 0.12, 330); tone(440, 0.14, 'sine', 0.08, 660); },
  bite() { noise(0.15, 0.22, 500); tone(90, 0.2, 'sawtooth', 0.12, 50); },
  howl() { tone(420, 1.1, 'sine', 0.05, 640); tone(640, 0.9, 'sine', 0.03, 380); },
  eat() { tone(300, 0.08, 'sine', 0.1, 500); tone(380, 0.08, 'sine', 0.08, 560); },
  click() { tone(520, 0.05, 'sine', 0.07); },
};

/** Start or stop the low night wind, called when the clock crosses dusk/dawn. */
export function setNightDrone(on) {
  if (!ctx) return;
  if (on && !drone) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 55;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 18;
    lfo.connect(lfoGain).connect(osc.frequency);
    const gain = ctx.createGain();
    gain.gain.value = muted ? 0 : 0.035;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    lfo.start();
    drone = { osc, lfo, gain };
  } else if (!on && drone) {
    try { drone.osc.stop(); drone.lfo.stop(); } catch { /* already stopped */ }
    drone = null;
  }
}
