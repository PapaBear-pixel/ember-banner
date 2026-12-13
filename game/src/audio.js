// audio.js — synthesized WebAudio sound effects, no audio files.
let ctx = null;
let muted = false;

function ensureCtx() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  gain.gain.setValueAtTime(vol || 0.12, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noiseBurst(dur, vol, lowpass) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass || 900;
  const gain = ac.createGain();
  gain.gain.value = vol || 0.15;
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start();
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08); },
  move() { noiseBurst(0.12, 0.05, 500); },
  hit() { noiseBurst(0.16, 0.22, 1400); tone(140, 0.14, 'square', 0.08, 70); },
  miss() { noiseBurst(0.18, 0.08, 2600); },
  heal() { tone(523, 0.18, 'sine', 0.1); setTimeout(() => tone(784, 0.22, 'sine', 0.1), 90); },
  death() { tone(220, 0.4, 'sawtooth', 0.07, 55); },
  level() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.1), i * 90)); },
  phase() { tone(392, 0.16, 'triangle', 0.1); setTimeout(() => tone(523, 0.2, 'triangle', 0.1), 110); },
  enemyPhase() { tone(311, 0.18, 'triangle', 0.1); setTimeout(() => tone(233, 0.24, 'triangle', 0.1), 110); },
  victory() { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.12), i * 140)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.11), i * 170)); },
  coin() { tone(988, 0.08, 'square', 0.05); setTimeout(() => tone(1319, 0.14, 'square', 0.05), 70); },
};

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }
