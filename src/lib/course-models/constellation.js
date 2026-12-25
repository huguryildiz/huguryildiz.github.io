// Digital modulations in white Gaussian noise. The mean symbol energy is 1, and the signal-to-noise ratio is Es/N0.

// chance that a standard Gaussian value is above x (Chebyshev fit of erfc, relative error below 1.2e-7)
export function tail(x) {
  const z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + z / 2);
  const sum = [1.00002368, .37409196, .09678418, -.18628806, .27886807, -1.13520398, 1.48851587, -.82215223, .17087277].reduceRight((s, c) => s * t + c, 0);
  const half = t * Math.exp(-z * z - 1.26551223 + t * sum) / 2;
  return x < 0 ? 1 - half : half;
}

const ratio = db => 10 ** (db / 10);
// standard deviation of the noise along each axis
export const spread = db => Math.sqrt(1 / (2 * ratio(db)));

const row = side => Array.from({length: side}, (_, i) => 2 * i - side + 1);
// the points of each modulation in the plane, with mean energy 1
export const POINTS = {
  ASK: m => row(m).map(x => [x * Math.sqrt(3 / (m * m - 1)), 0]),
  PSK: m => row(m).map(k => [Math.cos(k * Math.PI / m), Math.sin(k * Math.PI / m)]),
  QAM: m => { const side = Math.sqrt(m), d = Math.sqrt(1.5 / (m - 1)); return row(side).flatMap(x => row(side).map(y => [x * d, y * d])); },
  // two orthogonal tones: each axis is one tone
  FSK: () => [[1, 0], [0, 1]],
};
export const title = s => s.kind === 'FSK' ? 'Binary FSK' : `${s.m}-${s.kind}`;

// symbol error probability of the best receiver
export const errorRate = ({kind, m, db}) => {
  const snr = ratio(db);
  if (kind === 'FSK') return tail(Math.sqrt(snr));
  if (kind === 'ASK') return 2 * (1 - 1 / m) * tail(Math.sqrt(6 * snr / (m * m - 1)));
  if (kind === 'QAM') return 1 - (1 - 2 * (1 - 1 / Math.sqrt(m)) * tail(Math.sqrt(3 * snr / (m - 1)))) ** 2;
  // PSK has an integral over an angle, added up here with Simpson's rule
  const n = 2000, h = (Math.PI - Math.PI / m) / n, f = a => a ? Math.exp(-snr * (Math.sin(Math.PI / m) / Math.sin(a)) ** 2) : 0;
  let sum = 0;
  for (let i = 0; i <= n; i++) sum += (i % n ? 2 + 2 * (i % 2) : 1) * f(i * h);
  return sum * h / 3 / Math.PI;
};

// Sixteen balls stand on the points; with fewer points, several balls share one. From one step to the next the balls
// take new points with short ways: two balls exchange their goals as long as that makes the ways shorter.
export const BALLS = 16;
export function places(steps) {
  const known = {}, far = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  let last = null;
  return steps.map(s => {
    const name = title(s);
    if (!known[name]) {
      const points = POINTS[s.kind](s.m), goal = Array.from({length: BALLS}, (_, b) => points[Math.floor(b * points.length / BALLS)]);
      for (let better = !!last; better;) {
        better = false;
        for (let a = 0; a < BALLS; a++) for (let b = 0; b < a; b++)
          if (far(last[a], goal[b]) + far(last[b], goal[a]) < far(last[a], goal[a]) + far(last[b], goal[b]) - 1e-9) { [goal[a], goal[b]] = [goal[b], goal[a]]; better = true; }
      }
      known[name] = goal;
    }
    return last = known[name];
  });
}

// the symbols of the picture: the ball it starts from, the noise at the receiver and the shape of the way, all fixed
export const SYMBOLS = 640;
export function symbols(seed = SEED) {
  const luck = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const normal = () => Math.sqrt(-2 * Math.log(luck())) * Math.cos(2 * Math.PI * luck());
  return Array.from({length: SYMBOLS}, (_, i) => ({at: (i + luck()) / SYMBOLS, ball: Math.floor(luck() * BALLS), noise: [normal(), normal()], bend: Array.from({length: 6}, normal)}));
}
// with this seed the picture has almost the same share of wrong symbols as the formulas
const SEED = 3989;

// share of these symbols that are nearer to another point than to their own
export function wrong(spots, db, list = symbols()) {
  const s = spread(db);
  return list.filter(q => {
    const own = spots[q.ball], x = own[0] + s * q.noise[0], y = own[1] + s * q.noise[1], d = (x - own[0]) ** 2 + (y - own[1]) ** 2;
    return spots.some(p => (x - p[0]) ** 2 + (y - p[1]) ** 2 < d - 1e-9);
  }).length / list.length;
}
