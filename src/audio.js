// Procedural audio: ambient space music, UI/game SFX and the borzoi melody. All WebAudio, no files.

const A = {
  ctx: null,
  master: null,
  musicGain: null,
  sfxGain: null,
  musicVolume: 0.3,
  sfxVolume: 0.6,
  ambientWanted: false,
  ambientTimer: null,
  ambientBar: 0,
  unlocked: false
};

const NOTE_INDEX = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function ensureContext() {
  if (A.ctx) return A.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    A.ctx = new AC();
    A.master = A.ctx.createGain();
    A.master.gain.value = 0.9;
    A.master.connect(A.ctx.destination);
    A.musicGain = A.ctx.createGain();
    A.musicGain.gain.value = A.musicVolume;
    A.musicGain.connect(A.master);
    A.sfxGain = A.ctx.createGain();
    A.sfxGain.gain.value = A.sfxVolume;
    A.sfxGain.connect(A.master);
    return A.ctx;
  } catch (_e) {
    return null;
  }
}

/** Call once on first user gesture. Starts ambient if requested. */
export function unlockAudio() {
  const ctx = ensureContext();
  if (!ctx) return;
  A.unlocked = true;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  if (A.ambientWanted && !A.ambientTimer) scheduleAmbient();
}

/** Install one-time gesture listeners that unlock audio. */
export function installAudioUnlock() {
  if (typeof window === 'undefined') return;
  const handler = () => {
    unlockAudio();
    window.removeEventListener('pointerdown', handler);
    window.removeEventListener('keydown', handler);
  };
  window.addEventListener('pointerdown', handler);
  window.addEventListener('keydown', handler);
}

export function setMusicVolume(v) {
  A.musicVolume = Math.max(0, Math.min(1, Number(v) || 0));
  if (A.musicGain && A.ctx) A.musicGain.gain.setTargetAtTime(A.musicVolume * 0.8, A.ctx.currentTime, 0.08);
}

export function setSfxVolume(v) {
  A.sfxVolume = Math.max(0, Math.min(1, Number(v) || 0));
  if (A.sfxGain && A.ctx) A.sfxGain.gain.setTargetAtTime(A.sfxVolume, A.ctx.currentTime, 0.05);
}

export function applyVolumes(settings = {}) {
  setMusicVolume(settings.musicVolume ?? 0.3);
  setSfxVolume(settings.sfxVolume ?? 0.6);
}

// ---------------------------------------------------------------------------
// Ambient generative music
// ---------------------------------------------------------------------------

const AMBIENT_CHORDS = [
  [50, 57, 62, 66, 69], // Dmaj7-ish
  [47, 54, 59, 62, 66], // Bm7
  [43, 50, 55, 59, 62], // Gmaj7
  [45, 52, 57, 61, 64] // A6
];

function schedulePad(freqs, start, duration) {
  const ctx = A.ctx;
  const bus = ctx.createGain();
  bus.gain.value = 0.04;
  bus.connect(A.musicGain);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(620, start);
  filter.frequency.linearRampToValueAtTime(1100, start + duration * 0.5);
  filter.frequency.linearRampToValueAtTime(540, start + duration);
  filter.Q.value = 0.6;
  filter.connect(bus);
  freqs.forEach((midi, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(midi), start);
    osc.detune.setValueAtTime((idx - 2) * 4, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(0.32, start + 1.5);
    g.gain.linearRampToValueAtTime(0.22, start + duration * 0.65);
    g.gain.linearRampToValueAtTime(0.0001, start + duration);
    osc.connect(g);
    g.connect(filter);
    osc.start(start);
    osc.stop(start + duration + 0.2);
  });
}

function scheduleSparkles(chord, start, duration) {
  const ctx = A.ctx;
  const high = chord.slice(1).map((m) => m + 12);
  const pattern = [0, 2, 1, 3, 2, 0, 3, 1, 2, 3, 1, 0, 2, 1, 0, 3];
  const step = duration / 16;
  for (let i = 0; i < 16; i++) {
    if (i % 2 === 1 && i % 3 !== 0) continue;
    const midi = high[pattern[i] % high.length];
    const noteStart = start + i * step + (i % 3) * 0.02;
    schedulePluck(midi, noteStart, 1.6, 0.045, 'sine');
  }
}

function schedulePluck(midi, start, dur, vol, type = 'sine') {
  const ctx = A.ctx;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(midiToFreq(midi), start);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g);
  g.connect(A.musicGain);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

function ambientTick() {
  if (!A.ctx || !A.ambientWanted) return;
  if (A.ctx.state === 'suspended') return;
  const chord = AMBIENT_CHORDS[A.ambientBar % AMBIENT_CHORDS.length];
  const start = A.ctx.currentTime + 0.08;
  schedulePad(chord, start, 6.6);
  scheduleSparkles(chord, start + 0.4, 5.2);
  A.ambientBar += 1;
}

function scheduleAmbient() {
  if (!A.ctx) return;
  if (A.ambientTimer) clearInterval(A.ambientTimer);
  ambientTick();
  A.ambientTimer = setInterval(ambientTick, 6400);
}

export function startAmbient() {
  A.ambientWanted = true;
  if (!A.ctx) ensureContext();
  if (A.ctx && A.unlocked && !A.ambientTimer) scheduleAmbient();
}

export function stopAmbient() {
  A.ambientWanted = false;
  if (A.ambientTimer) {
    clearInterval(A.ambientTimer);
    A.ambientTimer = null;
  }
}

// ---------------------------------------------------------------------------
// SFX
// ---------------------------------------------------------------------------

function tone(freq, startOffset, dur, { type = 'triangle', vol = 0.18, slideTo = null, bus = null } = {}) {
  const ctx = A.ctx;
  if (!ctx) return;
  const t0 = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.025, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(bus || A.sfxGain);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(startOffset, dur, vol = 0.1, filterFreq = 1200, sweepTo = null) {
  const ctx = A.ctx;
  if (!ctx) return;
  const t0 = ctx.currentTime + startOffset;
  const len = Math.ceil(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  filter.Q.value = 0.9;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(A.sfxGain);
  src.start(t0);
  src.stop(t0 + dur + 0.03);
}

export function sfx(name) {
  const ctx = ensureContext();
  if (!ctx || ctx.state === 'suspended') {
    // Still try to resume on the gesture; skip scheduling while suspended.
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  if (!A.unlocked) A.unlocked = true;
  switch (name) {
    case 'click':
      tone(560, 0, 0.06, { type: 'triangle', vol: 0.1 });
      break;
    case 'hover':
      tone(740, 0, 0.035, { type: 'sine', vol: 0.045 });
      break;
    case 'select':
      tone(620, 0, 0.07, { type: 'triangle', vol: 0.12 });
      tone(880, 0.05, 0.09, { type: 'triangle', vol: 0.11 });
      break;
    case 'back':
      tone(520, 0, 0.06, { type: 'triangle', vol: 0.09 });
      tone(390, 0.05, 0.08, { type: 'triangle', vol: 0.08 });
      break;
    case 'success':
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.085, 0.24, { type: 'triangle', vol: 0.14 }));
      break;
    case 'coin':
      tone(1318.5, 0, 0.09, { type: 'square', vol: 0.055 });
      tone(1760, 0.07, 0.16, { type: 'square', vol: 0.05 });
      break;
    case 'error':
      tone(196, 0, 0.16, { type: 'sawtooth', vol: 0.09, slideTo: 130 });
      tone(147, 0.1, 0.2, { type: 'sawtooth', vol: 0.07, slideTo: 110 });
      break;
    case 'message':
      tone(880, 0, 0.16, { type: 'sine', vol: 0.1 });
      tone(1174.7, 0.12, 0.2, { type: 'sine', vol: 0.085 });
      break;
    case 'alert':
      [0, 0.28, 0.56].forEach((t) => {
        tone(440, t, 0.2, { type: 'square', vol: 0.075 });
        tone(554.4, t, 0.2, { type: 'square', vol: 0.06 });
      });
      break;
    case 'warp':
      noiseBurst(0, 0.9, 0.09, 300, 2600);
      tone(180, 0, 0.85, { type: 'sawtooth', vol: 0.06, slideTo: 760 });
      tone(760, 0.72, 0.15, { type: 'sine', vol: 0.08 });
      break;
    case 'device':
      tone(700, 0, 0.07, { type: 'sine', vol: 0.08, slideTo: 980 });
      break;
    case 'deviceClose':
      tone(900, 0, 0.07, { type: 'sine', vol: 0.07, slideTo: 560 });
      break;
    case 'page':
      noiseBurst(0, 0.12, 0.035, 1800, 700);
      break;
    case 'buy':
      tone(659.25, 0, 0.1, { type: 'triangle', vol: 0.12 });
      tone(987.77, 0.08, 0.12, { type: 'triangle', vol: 0.12 });
      tone(1318.5, 0.16, 0.22, { type: 'triangle', vol: 0.13 });
      break;
    case 'quizCorrect':
      tone(783.99, 0, 0.12, { type: 'triangle', vol: 0.13 });
      tone(1046.5, 0.1, 0.2, { type: 'triangle', vol: 0.13 });
      break;
    case 'quizWrong':
      tone(233.08, 0, 0.18, { type: 'triangle', vol: 0.11, slideTo: 174.6 });
      break;
    case 'missed':
      tone(330, 0, 0.22, { type: 'sine', vol: 0.11, slideTo: 220 });
      tone(220, 0.2, 0.3, { type: 'sine', vol: 0.09, slideTo: 165 });
      break;
    case 'start':
      [392, 523.25, 659.25].forEach((f, i) => tone(f, i * 0.09, 0.3, { type: 'triangle', vol: 0.11 }));
      break;
    default:
      tone(600, 0, 0.07, { type: 'triangle', vol: 0.08 });
  }
}

/** Borzoi theme. The user-supplied meme track is the primary music; the synthesized melody remains as a fallback. */
let borzoiAudio = null;
let borzoiFadeTimer = null;
const BORZOI_TRACK_URL = new URL('../assets/audio/let-me-do-it-for-you.mp3', import.meta.url).href;

export function playBorzoiTrack() {
  stopBorzoiTrack(true);
  try {
    borzoiAudio = new Audio(BORZOI_TRACK_URL);
    borzoiAudio.preload = 'auto';
    borzoiAudio.volume = Math.min(1, Math.max(0.05, A.sfxVolume));
    const p = borzoiAudio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Autoplay blocked or file unavailable: fall back to the synthesized melody.
        try { playBorzoiMelody(); } catch (_e) { /* ignore */ }
      });
    }
    return borzoiAudio;
  } catch (_e) {
    try { playBorzoiMelody(); } catch (_e2) { /* ignore */ }
    return null;
  }
}

export function stopBorzoiTrack(immediate = false) {
  if (borzoiFadeTimer) {
    clearInterval(borzoiFadeTimer);
    borzoiFadeTimer = null;
  }
  const audio = borzoiAudio;
  borzoiAudio = null;
  if (!audio) return;
  if (immediate) {
    try { audio.pause(); audio.currentTime = 0; } catch (_e) { /* ignore */ }
    return;
  }
  // Gentle fade-out over ~0.65 s so the track ends with the overlay instead of cutting abruptly.
  const startVol = audio.volume;
  let ticks = 0;
  borzoiFadeTimer = setInterval(() => {
    ticks += 1;
    try {
      audio.volume = Math.max(0, startVol * (1 - ticks / 13));
      if (ticks >= 13) {
        clearInterval(borzoiFadeTimer);
        borzoiFadeTimer = null;
        audio.pause();
        audio.currentTime = 0;
      }
    } catch (_e) {
      clearInterval(borzoiFadeTimer);
      borzoiFadeTimer = null;
    }
  }, 50);
}

/** Borzoi theme fallback: bouncy, goofy, galloping "let me do this for you" melody (~4.5 s). */
export function playBorzoiMelody() {
  const ctx = ensureContext();
  if (!ctx) return 4.4;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  A.unlocked = true;
  const beat = 0.205;
  const bus = ctx.createGain();
  bus.gain.value = 0.95;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 2400;
  bus.connect(filter);
  filter.connect(A.sfxGain);
  const t0 = ctx.currentTime + 0.05;

  // Melody in C major, written as [note, beats]. It bounds in, trips over its ears, and recovers with dignity.
  const melody = [
    ['G4', 0.5], ['A4', 0.5], ['B4', 0.5], ['C5', 0.5],
    ['D5', 0.5], ['E5', 0.5], ['G5', 1.0],
    ['E5', 0.5], ['D5', 0.5], ['C5', 0.5], ['D5', 0.5],
    ['E5', 0.5], ['G5', 0.5], ['E5', 0.5], ['C5', 0.5],
    ['D5', 0.5], ['F5', 0.5], ['A5', 0.5], ['G5', 0.5],
    ['E5', 0.5], ['C5', 0.5], ['D5', 0.5], ['C5', 0.5],
    ['C5', 0.5], ['E5', 0.5], ['G5', 0.5], ['C6', 1.5]
  ];
  let cursor = t0;
  const melodyBus = ctx.createGain();
  melodyBus.gain.value = 0.085;
  melodyBus.connect(bus);
  const oscType = 'square';
  for (const [name, beats] of melody) {
    const midi = 12 * (parseInt(name[1], 10) + 1) + NOTE_INDEX[name[0]];
    const dur = beats * beat;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = oscType;
    osc.frequency.setValueAtTime(midiToFreq(midi) * 0.985, cursor);
    osc.frequency.exponentialRampToValueAtTime(midiToFreq(midi), cursor + Math.min(0.06, dur * 0.3));
    // playful upward scoop at the end of longer notes
    if (beats >= 1) osc.frequency.linearRampToValueAtTime(midiToFreq(midi) * 1.025, cursor + dur * 0.95);
    g.gain.setValueAtTime(0.0001, cursor);
    g.gain.exponentialRampToValueAtTime(1, cursor + 0.02);
    g.gain.setValueAtTime(0.8, cursor + Math.max(0.03, dur - 0.05));
    g.gain.exponentialRampToValueAtTime(0.0001, cursor + dur);
    osc.connect(g);
    g.connect(melodyBus);
    // warm kazoo-ish layer an octave lower
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(midiToFreq(midi - 12), cursor);
    g2.gain.setValueAtTime(0.0001, cursor);
    g2.gain.exponentialRampToValueAtTime(0.22, cursor + 0.03);
    g2.gain.exponentialRampToValueAtTime(0.0001, cursor + dur);
    osc2.connect(g2);
    g2.connect(melodyBus);
    osc.start(cursor);
    osc.stop(cursor + dur + 0.03);
    osc2.start(cursor);
    osc2.stop(cursor + dur + 0.03);
    cursor += dur;
  }
  const endTime = cursor;

  // Oom-pah bass on beats 1 and 3.
  const bassNotes = [48, 43, 45, 48, 41, 43, 48, 48, 48, 43, 48];
  let bassCursor = t0;
  let bi = 0;
  const bassBus = ctx.createGain();
  bassBus.gain.value = 0.085;
  bassBus.connect(bus);
  while (bassCursor < endTime - 0.1 && bi < 24) {
    const root = bassNotes[Math.floor(bi / 2) % bassNotes.length];
    const midi = bi % 2 === 0 ? root : root + 7;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(midi), bassCursor);
    g.gain.setValueAtTime(0.0001, bassCursor);
    g.gain.exponentialRampToValueAtTime(1, bassCursor + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, bassCursor + beat * 0.85);
    osc.connect(g);
    g.connect(bassBus);
    osc.start(bassCursor);
    osc.stop(bassCursor + beat + 0.02);
    bassCursor += beat;
    bi++;
  }

  // Galloping clip-clop percussion: da-da-dum, da-da-dum ...
  const drumBus = ctx.createGain();
  drumBus.gain.value = 0.07;
  drumBus.connect(bus);
  for (let i = 0; i < 40; i++) {
    const t = t0 + i * (beat / 2);
    if (t > endTime) break;
    const freq = i % 2 === 0 ? 1250 : 880;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.045);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(i % 2 === 0 ? 0.9 : 0.55, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    osc.connect(g);
    g.connect(drumBus);
    osc.start(t);
    osc.stop(t + 0.07);
    if (i % 4 === 3) noiseBurst(i * (beat / 2), 0.07, 0.03, 2200, 900);
  }

  // Final ta-da chord.
  ['C5', 'E5', 'G5', 'C6'].forEach((name, i) => {
    const midi = 12 * (parseInt(name[1], 10) + 1) + NOTE_INDEX[name[0]];
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = i === 0 ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(midiToFreq(midi), endTime - beat * 0.2);
    g.gain.setValueAtTime(0.0001, endTime - beat * 0.2);
    g.gain.exponentialRampToValueAtTime(i === 0 ? 0.11 : 0.045, endTime - beat * 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, endTime + 0.95);
    osc.connect(g);
    g.connect(bus);
    osc.start(endTime - beat * 0.2);
    osc.stop(endTime + 1.05);
  });

  return Math.max(4.0, endTime - t0 + 0.7);
}

export function getAudioState() {
  return { ...A };
}
