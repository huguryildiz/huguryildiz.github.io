// Partial sums of a Fourier series. Time is in periods, and every signal lies between -1 and 1.
// A term is {k, a, cos}: harmonic number, amplitude, and cosine instead of sine.
const frac = t => t - Math.floor(t);

export const SIGNALS = {
  square: {
    name: 'Square', jumps: 2, term: i => ({k: 2 * i - 1, a: 4 / Math.PI / (2 * i - 1), cos: false}),
    value: t => frac(t) < .5 ? 1 : -1,
  },
  saw: {
    name: 'Sawtooth', jumps: 1, term: i => ({k: i, a: 2 / Math.PI / i, cos: false}),
    value: t => 1 - 2 * frac(t),
  },
  /* no jump: the signal is continuous, only its slope changes at once */
  triangle: {
    name: 'Triangle', jumps: 0, term: i => ({k: 2 * i - 1, a: 8 / Math.PI ** 2 / (2 * i - 1) ** 2, cos: true}),
    value: t => 4 * Math.abs(frac(t) - .5) - 1,
  },
};
export const terms = (kind, n) => Array.from({length: n}, (_, i) => SIGNALS[kind].term(i + 1));
export const wave = (w, t) => w.a * (w.cos ? Math.cos : Math.sin)(2 * Math.PI * w.k * t);
export const sum = (list, t) => list.reduce((s, w) => s + wave(w, t), 0);

// The sum is farthest above the signal at its first peak after the jump. The slope of the error is zero there:
// sin(4 pi n t) = 0 for the square wave, sin((2n + 1) pi t) = 0 for the sawtooth. The jump has height 2.
export function overshoot(kind, n) {
  if (!SIGNALS[kind].jumps) return 0;
  const t = kind === 'square' ? 1 / (4 * n) : 1 / (2 * n + 1);
  return (sum(terms(kind, n), t) - SIGNALS[kind].value(t)) / 2;
}
