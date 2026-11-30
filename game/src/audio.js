// Synthesised sound effects: every sound is built from oscillators and filtered
// noise at run time, so the game ships no audio files and loads nothing.
// The context only exists after a player gesture; staged screenshots run silent.
import { mulberry32 } from './random.js';

let ctx = null;
let muted = false;
// Deterministic RNG keeps noise-buffer synthesis free of Math.random.
const noiseRng = mulberry32(9001);

export function unlockAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Audio is decoration; a failure must never break the fight.
  }
}

function noise(dur, vol, lowpass) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (noiseRng() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  } catch {
    // ignore
  }
}

export const sfx = {
  jab() { noise(0.07, 0.25, 1800); tone(180, 0.07, 'square', 0.12, 90); },
  heavy() { noise(0.14, 0.4, 900); tone(120, 0.16, 'sawtooth', 0.2, 45); },
  sweep() { noise(0.12, 0.32, 1100); tone(150, 0.13, 'triangle', 0.18, 55); },
  block() { tone(1400, 0.05, 'square', 0.1, 900); noise(0.04, 0.12, 4000); },
  jump() { tone(280, 0.14, 'sine', 0.12, 620); },
  special() { noise(0.28, 0.3, 2400); tone(520, 0.28, 'sawtooth', 0.1, 140); },
  ko() { noise(0.5, 0.5, 500); tone(70, 0.5, 'sine', 0.4, 30); },
  select() { tone(660, 0.06, 'square', 0.12); tone(990, 0.08, 'square', 0.1); },
  round() { tone(440, 0.1, 'square', 0.14); tone(660, 0.14, 'square', 0.14, 880); },
  clash() { noise(0.2, 0.35, 3000); tone(220, 0.2, 'square', 0.15, 60); },
};
