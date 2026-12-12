// All sound in Tidebound is synthesized live with WebAudio — no audio files.
// A small synth for effects and a quiet, slow arpeggio for the deep-sea
// music loop. Everything is created lazily on the first user gesture, and
// the mute toggle silences both.
let ctx = null;
let master = null;
let musicGain = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

// A minor-pentatonic ladder for the ambient loop, low and slow.
const MUSIC_NOTES = [110.0, 130.81, 146.83, 164.81, 196.0, 220.0, 261.63, 293.66];
const MUSIC_PATTERN = [0, 2, 4, 3, 5, 4, 7, 5, 6, 4, 3, 2];

/** Create the audio context on first use (browsers require a gesture). */
export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.16;
    musicGain.connect(master);
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Mute or unmute everything; returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  if (master && ctx) master.gain.setValueAtTime(muted ? 0 : 0.5, ctx.currentTime);
  return muted;
}

/** Is sound currently muted? */
export function isMuted() {
  return muted;
}

function tone(freq, duration, type, volume, when = 0, slideTo = null) {
  if (!ctx || !master || muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

function noiseBurst(duration, volume, lowpass = 1200) {
  if (!ctx || !master || muted) return;
  const t0 = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(t0);
}

/** Play one named effect. */
export function playSfx(name) {
  if (!ensureAudio()) return;
  switch (name) {
    case 'click': tone(660, 0.06, 'sine', 0.15); break;
    case 'play': tone(520, 0.1, 'triangle', 0.2, 0, 780); break;
    case 'hit': noiseBurst(0.14, 0.35, 900); tone(140, 0.16, 'sawtooth', 0.22, 0, 70); break;
    case 'block': tone(320, 0.12, 'sine', 0.22, 0, 240); break;
    case 'draw': tone(880, 0.07, 'sine', 0.12, 0, 1200); break;
    case 'heal': tone(523, 0.18, 'sine', 0.16); tone(784, 0.24, 'sine', 0.14, 0.09); break;
    case 'coin': tone(1320, 0.09, 'sine', 0.16); tone(1760, 0.16, 'sine', 0.14, 0.07); break;
    case 'death': tone(220, 0.4, 'sawtooth', 0.2, 0, 55); noiseBurst(0.3, 0.2, 500); break;
    case 'victory':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.2, i * 0.12));
      break;
    case 'defeat':
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'sine', 0.18, i * 0.16));
      break;
    case 'relic': tone(880, 0.2, 'sine', 0.18); tone(1175, 0.3, 'sine', 0.16, 0.1); break;
    case 'turn': tone(440, 0.09, 'triangle', 0.14, 0, 660); break;
    case 'error': tone(180, 0.14, 'square', 0.1); break;
    case 'map': tone(392, 0.12, 'sine', 0.15, 0, 523); break;
    default: break;
  }
}

/** Start the quiet ambient music loop (one soft note every ~0.9 s). */
export function startMusic() {
  if (!ensureAudio() || musicTimer) return;
  musicTimer = window.setInterval(() => {
    if (!ctx || muted) return;
    const note = MUSIC_NOTES[MUSIC_PATTERN[musicStep % MUSIC_PATTERN.length]];
    musicStep += 1;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(note, t0);
    osc.frequency.setValueAtTime(note * 1.005, t0 + 0.4);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.5, t0 + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
    osc.connect(gain);
    gain.connect(musicGain);
    osc.start(t0);
    osc.stop(t0 + 1.7);
    // A soft fifth above, every fourth step.
    if (musicStep % 4 === 0) {
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(note * 1.5, t0);
      gain2.gain.setValueAtTime(0.0001, t0);
      gain2.gain.linearRampToValueAtTime(0.12, t0 + 0.3);
      gain2.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
      osc2.connect(gain2);
      gain2.connect(musicGain);
      osc2.start(t0);
      osc2.stop(t0 + 1.5);
    }
  }, 900);
}

/** Stop the music loop. */
export function stopMusic() {
  if (musicTimer) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}
