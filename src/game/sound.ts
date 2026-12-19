import { getSettings } from './settings';

/**
 * Every sound is synthesised, so the game ships no audio files and nothing
 * needs a licence. Voices are layered (body + noise + sparkle) and go through
 * one master bus: a short room reverb for depth and a compressor, so that a
 * busy move with several effects at once never clips.
 */
interface Bus { ac: AudioContext; dry: GainNode; wet: GainNode; noise: AudioBuffer }

let bus: Bus | null = null;

function createBus(): Bus {
  const ac = new AudioContext();
  const master = ac.createDynamicsCompressor();
  master.threshold.value = -14;
  master.knee.value = 12;
  master.ratio.value = 6;
  master.attack.value = 0.002;
  master.release.value = 0.12;
  const out = ac.createGain();
  out.gain.value = 0.7;
  master.connect(out);
  out.connect(ac.destination);

  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  // Small bright room: decaying stereo noise
  const ir = ac.createBuffer(2, Math.floor(ac.sampleRate * 0.5), ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.5);
  }
  const room = ac.createConvolver();
  room.buffer = ir;
  const wet = ac.createGain();
  wet.gain.value = 0.22;
  wet.connect(room);
  room.connect(master);

  const dry = ac.createGain();
  dry.connect(master);
  return { ac, dry, wet, noise };
}

const lastPlayed: Record<string, number> = {};

/** Runs a recipe at "now"; the same sound asked for twice in one instant plays once. */
function play(name: string, recipe: (b: Bus, t: number) => void) {
  if (!getSettings().sound) return;
  try {
    bus ??= createBus();
    if (bus.ac.state === 'suspended') void bus.ac.resume();
    const now = performance.now();
    if (now - (lastPlayed[name] ?? -1e9) < 25) return;
    lastPlayed[name] = now;
    recipe(bus, bus.ac.currentTime + 0.005);
  } catch { /* audio unavailable */ }
}

/** Volume envelope: quick attack, exponential tail. */
function envelope(b: Bus, at: number, length: number, volume: number, attack: number, echo: boolean): GainNode {
  const g = b.ac.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(volume, at + attack);
  g.gain.exponentialRampToValueAtTime(volume * 0.02, at + length - 0.006);
  g.gain.linearRampToValueAtTime(0, at + length);
  g.connect(b.dry);
  if (echo) g.connect(b.wet);
  return g;
}

interface Tone { at: number; length: number; from: number; to?: number; volume: number; type?: OscillatorType; attack?: number; echo?: boolean }

function tone(b: Bus, { at, length, from, to, volume, type = 'sine', attack = 0.004, echo = true }: Tone) {
  const o = b.ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  if (to) o.frequency.exponentialRampToValueAtTime(to, at + length);
  o.connect(envelope(b, at, length, volume, attack, echo));
  o.start(at);
  o.stop(at + length);
}

interface Hiss { at: number; length: number; from: number; to?: number; volume: number; filter?: BiquadFilterType; q?: number; attack?: number; echo?: boolean }

function hiss(b: Bus, { at, length, from, to, volume, filter = 'bandpass', q = 1, attack = 0.003, echo = true }: Hiss) {
  const n = b.ac.createBufferSource();
  n.buffer = b.noise;
  n.loop = true;
  const f = b.ac.createBiquadFilter();
  f.type = filter;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, at);
  if (to) f.frequency.exponentialRampToValueAtTime(to, at + length);
  n.connect(f);
  f.connect(envelope(b, at, length, volume, attack, echo));
  n.start(at, Math.random() * 0.5);
  n.stop(at + length);
}

/** Bell: a tone with its bright upper partials. */
function bell(b: Bus, at: number, freq: number, volume: number, length = 0.5) {
  tone(b, { at, length, from: freq, volume });
  tone(b, { at, length: length * 0.6, from: freq * 2, volume: volume * 0.35 });
  tone(b, { at, length: length * 0.25, from: freq * 4.1, volume: volume * 0.18 });
}

const C5 = 523.25;
/** C major pentatonic, so any pile-up of effects still sounds in tune. */
const SCALE = [0, 2, 4, 7, 9];
const note = (step: number) => C5 * Math.pow(2, (SCALE[step % 5] + 12 * Math.floor(step / 5)) / 12);
const vary = (amount: number) => 1 + (Math.random() - 0.5) * amount;

/** Bubble pop per block, running up the scale: a bigger group climbs higher. */
export function playPop(count: number) {
  play('pop', (b, t) => {
    const pops = Math.min(count, 7);
    for (let i = 0; i < pops; i++) {
      const at = t + i * 0.032;
      const f = note(i) * vary(0.02);
      tone(b, { at, length: 0.11, from: f * 0.55, to: f * 1.15, volume: 0.34, attack: 0.002 });
      hiss(b, { at, length: 0.035, from: 2600 * vary(0.3), volume: 0.2, q: 0.8, echo: false });
    }
    tone(b, { at: t, length: 0.13, from: 190, to: 90, volume: 0.35, echo: false });
  });
}

/** A lone block that cannot be cleared: two soft, low knocks. */
export function playNope() {
  play('nope', (b, t) => {
    tone(b, { at: t, length: 0.08, from: 210, to: 160, volume: 0.22, type: 'triangle', echo: false });
    tone(b, { at: t + 0.085, length: 0.1, from: 170, to: 120, volume: 0.22, type: 'triangle', echo: false });
  });
}

/** Blocks landing after a fall. */
export function playLand() {
  play('land', (b, t) => {
    [0.2, 0.245].forEach((d, i) => {
      tone(b, { at: t + d, length: 0.07, from: 170 * vary(0.15), to: 95, volume: 0.16 - i * 0.05, echo: false });
      hiss(b, { at: t + d, length: 0.03, from: 900, volume: 0.06, echo: false });
    });
  });
}

/** Interface buttons. */
export function playClick() {
  play('click', (b, t) => {
    tone(b, { at: t, length: 0.06, from: 620, to: 880, volume: 0.3, attack: 0.002, echo: false });
    hiss(b, { at: t, length: 0.015, from: 3500, volume: 0.2, echo: false });
  });
}

/** A power-up appears: sparkling run upwards, richer for the stronger ones. */
export function playPowerUpCreated(type: 'rocket' | 'bomb' | 'disco') {
  play('created', (b, t) => {
    const steps = { rocket: [0, 2, 4], bomb: [0, 2, 3, 5], disco: [0, 2, 4, 5, 7, 9] }[type];
    hiss(b, { at: t, length: 0.28, from: 900, to: 5200, volume: 0.12, q: 2, attack: 0.12 });
    steps.forEach((s, i) => bell(b, t + i * 0.055, note(s), 0.2, 0.4));
    if (type === 'bomb') tone(b, { at: t, length: 0.25, from: 130, to: 260, volume: 0.25 });
  });
}

function explosion(b: Bus, at: number, power: number) {
  tone(b, { at, length: 0.42, from: 165, to: 38, volume: 0.95 * power, attack: 0.002 });
  hiss(b, { at, length: 0.4, from: 2800, to: 180, volume: 0.6 * power, filter: 'lowpass', q: 0.5, attack: 0.002 });
  hiss(b, { at: at + 0.05, length: 0.3, from: 1500, to: 500, volume: 0.14 * power, q: 2 });
}

export function playPowerUpActivate(type: 'rocket' | 'bomb' | 'disco') {
  play(`fire-${type}`, (b, t) => {
    if (type === 'rocket') {
      hiss(b, { at: t, length: 0.38, from: 500, to: 4800, volume: 0.8, q: 1.1, attack: 0.06 });
      tone(b, { at: t, length: 0.34, from: 170, to: 900, volume: 0.13, type: 'sawtooth', attack: 0.04 });
      tone(b, { at: t, length: 0.12, from: 150, to: 60, volume: 0.6, echo: false });
    } else if (type === 'bomb') {
      explosion(b, t, 1);
    } else {
      for (let i = 0; i < 10; i++) bell(b, t + i * 0.034, note(3 + i) * vary(0.006), 0.13, 0.3);
      hiss(b, { at: t, length: 0.45, from: 1200, to: 7000, volume: 0.15, q: 3, attack: 0.1 });
      tone(b, { at: t, length: 0.4, from: 110, to: 220, volume: 0.25 });
    }
  });
}

/** Two power-ups fired together: charge, blast and a shower of sparkles. */
export function playPowerUpCombo() {
  play('mega', (b, t) => {
    tone(b, { at: t, length: 0.14, from: 200, to: 1100, volume: 0.2, type: 'triangle', attack: 0.05 });
    explosion(b, t + 0.1, 1.1);
    for (let i = 0; i < 8; i++) bell(b, t + 0.16 + i * 0.045, note(4 + i), 0.12, 0.4);
  });
}

/** Chain of power-up moves: a chord that climbs with the combo. */
export function playCombo(combo: number) {
  play('combo', (b, t) => {
    const base = Math.min(combo, 8);
    [0, 2, 4].forEach((s, i) => bell(b, t + i * 0.045, note(base + s), 0.17, 0.45));
  });
}

/** Firework: the pack hisses off, each missile whistles and bursts on landing. */
export function playFirework(missiles: number, flightMs: number) {
  play('firework', (b, t) => {
    const flight = flightMs / 1000;
    const n = Math.min(missiles, 5);
    hiss(b, { at: t, length: 0.2, from: 3500, to: 900, volume: 0.28 });
    for (let i = 0; i < n; i++) {
      const at = t + i * 0.03;
      const f = 620 * (1 + i * 0.13);
      tone(b, { at, length: flight * 0.85, from: f, to: f * 2.6, volume: 0.07, type: 'triangle', attack: 0.06 });
      const hit = t + flight - (i % 3) * 0.05;
      tone(b, { at: hit, length: 0.16, from: 260 * vary(0.2), to: 70, volume: 0.4 });
      hiss(b, { at: hit, length: 0.16, from: 4200, to: 900, volume: 0.28, filter: 'lowpass' });
      bell(b, hit + 0.02, note(5 + i), 0.09, 0.3);
    }
  });
}

export function playHammer() {
  play('hammer', (b, t) => {
    tone(b, { at: t, length: 0.16, from: 240, to: 65, volume: 0.85, attack: 0.001 });
    tone(b, { at: t, length: 0.12, from: 1250, to: 1150, volume: 0.1, type: 'square', attack: 0.001 });
    hiss(b, { at: t, length: 0.09, from: 2200, volume: 0.35 });
  });
}

/** +3 moves. */
export function playBonus() {
  play('bonus', (b, t) => [0, 3, 5].forEach((s, i) => bell(b, t + i * 0.08, note(s), 0.22, 0.5)));
}

export interface ObstacleSounds { crate: number; ice: number; balloon: number; duck: number; bird?: number; glass?: number }

/** What the move did to the obstacles; each kind has its own material. */
export function playObstacles({ crate, ice, balloon, duck, bird = 0, glass = 0 }: ObstacleSounds) {
  if (bird > 0) play('bird', (b, t) => {
    // Chirps: quick upward slides, one per bird
    for (let i = 0; i < Math.min(bird, 4); i++) {
      const at = t + 0.04 + i * 0.08;
      tone(b, { at, length: 0.05, from: 2300 * vary(0.2), to: 3500, volume: 0.16 });
      tone(b, { at: at + 0.055, length: 0.06, from: 2900, to: 2100, volume: 0.13 });
    }
  });
  if (glass > 0) play('glass', (b, t) => {
    // Clinking glass
    for (let i = 0; i < Math.min(glass, 4); i++) bell(b, t + 0.02 + i * 0.07, note(12 + i * 2), 0.12, 0.28);
  });
  if (crate > 0) play('crate', (b, t) => {
    // Splintering wood: a few dry, resonant cracks
    for (let i = 0; i < 4; i++) {
      const at = t + i * 0.028 * vary(0.5);
      hiss(b, { at, length: 0.06, from: 700 * vary(0.7), volume: 1.5, q: 4, attack: 0.001 });
    }
    tone(b, { at: t, length: 0.1, from: 230, to: 120, volume: 0.5, type: 'triangle' });
  });
  if (ice > 0) play('ice', (b, t) => {
    hiss(b, { at: t, length: 0.12, from: 6500, volume: 0.25, filter: 'highpass', attack: 0.001 });
    for (let i = 0; i < 6; i++) {
      tone(b, { at: t + 0.01 + i * 0.026 * vary(0.6), length: 0.16, from: 2300 + Math.random() * 2600, volume: 0.07, attack: 0.001 });
    }
  });
  if (balloon > 0) play('balloon', (b, t) => {
    for (let i = 0; i < Math.min(balloon, 3); i++) {
      const at = t + 0.02 + i * 0.07;
      hiss(b, { at, length: 0.05, from: 1900 * vary(0.2), volume: 0.6, q: 0.6, attack: 0.001 });
      tone(b, { at, length: 0.07, from: 520, to: 150, volume: 0.35, attack: 0.001 });
    }
  });
  if (duck > 0) play('duck', (b, t) => {
    // Ducks reach the water once the board has fallen: two quacks and a splash
    const quack = (at: number) => {
      const o = b.ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(330, at);
      o.frequency.exponentialRampToValueAtTime(215, at + 0.13);
      const f = b.ac.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 4;
      f.frequency.setValueAtTime(1350, at);
      f.frequency.exponentialRampToValueAtTime(850, at + 0.13);
      o.connect(f);
      f.connect(envelope(b, at, 0.14, 0.95, 0.012, true));
      o.start(at);
      o.stop(at + 0.14);
    };
    quack(t + 0.3);
    quack(t + 0.46);
    hiss(b, { at: t + 0.56, length: 0.3, from: 2400, to: 500, volume: 0.22, attack: 0.02 });
  });
}

/** Victory fanfare: a melody over chords, with a sparkling finish. */
export function playWin() {
  play('win', (b, t) => {
    const semi = (n: number) => C5 * Math.pow(2, n / 12);
    const melody: [number, number, number][] = [[0, 0, 0.16], [0.13, 4, 0.16], [0.26, 7, 0.16], [0.39, 12, 0.3], [0.62, 9, 0.18], [0.76, 12, 0.18], [0.9, 16, 0.9]];
    melody.forEach(([d, n, length]) => {
      tone(b, { at: t + d, length, from: semi(n), volume: 0.22, type: 'triangle' });
      bell(b, t + d, semi(n), 0.14, length + 0.2);
    });
    const chords: [number, number[], number][] = [[0, [-12, -5, 0], 0.4], [0.39, [-7, -3, 0], 0.45], [0.9, [-12, -5, 4], 1]];
    chords.forEach(([d, ns, length]) => ns.forEach(n =>
      tone(b, { at: t + d, length, from: semi(n), volume: 0.1, type: 'triangle', attack: 0.02 })));
    [0, 0.39, 0.9].forEach(d => tone(b, { at: t + d, length: 0.18, from: 150, to: 60, volume: 0.4 }));
    for (let i = 0; i < 8; i++) bell(b, t + 1.05 + i * 0.05, note(5 + i), 0.06, 0.35);
  });
}

/** Out of moves: gentle and a little funny, so it invites another try. */
export function playLose() {
  play('lose', (b, t) => {
    [392, 349, 311].forEach((f, i) => {
      tone(b, { at: t + i * 0.2, length: 0.2, from: f, to: f * 0.96, volume: 0.22, type: 'triangle', attack: 0.015 });
      tone(b, { at: t + i * 0.2, length: 0.2, from: f / 2, volume: 0.16 });
    });
    tone(b, { at: t + 0.6, length: 0.65, from: 294, to: 185, volume: 0.26, type: 'triangle', attack: 0.02 });
    tone(b, { at: t + 0.6, length: 0.65, from: 147, to: 92, volume: 0.22, attack: 0.02 });
  });
}
