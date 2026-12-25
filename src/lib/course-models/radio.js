// A random message sent by AM or FM through noise, and what the receiver gives back. One unit of time is the time that
// one wave of a middle tone of the message takes. Everything repeats after PERIOD units.
export const PERIOD = 24, CARRIER = 6, INDEX = .9, SWING = 4;       // carrier waves per unit, AM index, largest FM shift
const TURN = 2 * Math.PI, HIGH = 1.5;                               // highest frequency in the message

const luck = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
// The message: five tones with fixed random phases, close to 1 at most. k counts waves in one period.
const draw = luck(312);
export const TONES = [10, 15, 22, 29, 35].map((k, i) => ({k, a: [.25, .33, .3, .21, .13][i], p: TURN * draw()}));
export const message = t => TONES.reduce((s, w) => s + w.a * Math.cos(TURN * w.k * t / PERIOD + w.p), 0);
// the phase of the FM signal is the running sum of the message
export const phase = t => TONES.reduce((s, w) => s + SWING * w.a * PERIOD / w.k * Math.sin(TURN * w.k * t / PERIOD + w.p), 0);

// Runs the receiver on samples of the slow part of the signal (without the carrier). `db` compares the received power
// with the noise power in the band of the message. AM: envelope detector. FM: speed of the phase.
const N = 1200, kept = new Map();
export function receive(kind, db, seed = 7) {
  const key = `${kind} ${db} ${seed}`;
  if (kept.has(key)) return kept.get(key);
  const next = luck(seed * 7919 + 1), normal = () => Math.sqrt(-2 * Math.log(next())) * Math.cos(TURN * next());
  const re = new Float64Array(N), im = new Float64Array(N), out = new Float64Array(N), noise = new Float32Array(2 * N);
  let power = 0;
  for (let i = 0; i < N; i++) {
    const t = i / N * PERIOD, size = kind === 'AM' ? 1 + INDEX * message(t) : 1, q = kind === 'AM' ? 0 : phase(t);
    re[i] = size * Math.cos(q); im[i] = size * Math.sin(q); power += size * size / N;
  }
  /* white noise, cut to the band that the signal needs: one random wave at each multiple of 1/PERIOD */
  const band = Math.round((kind === 'AM' ? HIGH : SWING + HIGH) * PERIOD), each = Math.sqrt(power / 10 ** (db / 10) / (HIGH * PERIOD) / 2);
  for (let k = -band; k <= band; k++) {
    const x = normal() * each, y = normal() * each, c = Math.cos(TURN * k / N), s = Math.sin(TURN * k / N);
    let a = x, b = y;
    for (let i = 0; i < N; i++) { re[i] += a; im[i] += b; noise[2 * i] += a; noise[2 * i + 1] += b; const h = a * c - b * s; b = a * s + b * c; a = h; }
  }
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, h = (i + N - 1) % N;
    /* the turn of the signal between two neighbours gives its frequency */
    out[i] = kind === 'AM' ? (Math.hypot(re[i], im[i]) - 1) / INDEX : Math.atan2(im[j] * re[h] - re[j] * im[h], re[j] * re[h] + im[j] * im[h]) / (TURN * 2 * PERIOD / N) / SWING;
  }
  /* the last filter keeps the band of the message and takes the constant part away */
  const clean = new Float32Array(N);
  let good = 0, bad = 0;
  for (let k = 1; k <= HIGH * PERIOD; k++) {
    let x = 0, y = 0;
    const c = Math.cos(TURN * k / N), s = Math.sin(TURN * k / N);
    let a = 1, b = 0;
    for (let i = 0; i < N; i++) { x += out[i] * a; y += out[i] * b; const h = a * c - b * s; b = a * s + b * c; a = h; }
    x *= 2 / N; y *= 2 / N; a = 1; b = 0;
    for (let i = 0; i < N; i++) { clean[i] += x * a + y * b; const h = a * c - b * s; b = a * s + b * c; a = h; }
    const w = TONES.find(q => q.k === k), u = w ? w.a * Math.cos(w.p) : 0, v = w ? -w.a * Math.sin(w.p) : 0;
    good += (u * u + v * v) / 2; bad += ((x - u) ** 2 + (y - v) ** 2) / 2;
  }
  const result = {output: clean, noise, good, bad};
  kept.set(key, result);
  return result;
}

// Every thread of the picture is one more reception of the same message, with its own noise
export const THREADS = 24;
export function quality(kind, db) {
  const all = Array.from({length: THREADS}, (_, i) => receive(kind, db, i + 1));
  return 10 * Math.log10(all.reduce((s, r) => s + r.good, 0) / all.reduce((s, r) => s + r.bad, 0));
}
