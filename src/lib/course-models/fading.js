// A radio signal reaches a car on many paths. The ways are exact mirror paths off three flat faces: the row of houses
// behind the road, the ground, and the houses at the end of the road. Lengths are in units of the picture. The
// wavelength is drawn much longer than a real one, so that single fades can be seen. The two antennas of the car are a
// quarter of a wavelength apart.

export const CITY = {wall: -.95, end: 2.55, mast: [-2.45, 1.3, .85], road: .4, roof: .24, from: -1.8, to: 1.85, wave: .34, apart: .085};
// share of the field that a face gives back; the minus sign turns the phase
const BACK = {wall: -.8, ground: -.6, end: -.8};
// the faces of each path, from the plainest path to the longest one
export const PATHS = [[], ['wall'], ['end'], ['ground'], ['wall', 'end'], ['wall', 'ground'], ['ground', 'end'], ['wall', 'ground', 'end']];

// the mast as the car sees it in the mirrors
const image = faces => {
  const [x, y, z] = CITY.mast;
  return [faces.includes('end') ? 2 * CITY.end - x : x, faces.includes('ground') ? -y : y, faces.includes('wall') ? 2 * CITY.wall - z : z];
};
const strength = PATHS.map(faces => faces.reduce((a, f) => a * BACK[f], 1)), images = PATHS.map(image);
const span = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const share = k => strength[k];

// one path as corner points from the mast to the antenna: the straight way to the mirrored mast, folded at each face
export function corners(k, x) {
  const car = [x, CITY.roof, CITY.road], far = images[k], at = t => car.map((v, i) => v + (far[i] - v) * t);
  const cuts = PATHS[k].map(f => { const [i, v] = {end: [0, CITY.end], ground: [1, 0], wall: [2, CITY.wall]}[f]; return (v - car[i]) / (far[i] - car[i]); });
  const fold = ([a, b, c]) => [a > CITY.end ? 2 * CITY.end - a : a, Math.abs(b), c < CITY.wall ? 2 * CITY.wall - c : c];
  return [1, ...cuts.sort((a, b) => b - a), 0].map(t => fold(at(t)));
}

// power at one antenna in dB, compared with the direct path alone at the same place
export function level(x, paths) {
  const car = [x, CITY.roof, CITY.road], direct = span(car, images[0]);
  let re = 0, im = 0;
  for (let k = 0; k < paths; k++) {
    const d = span(car, images[k]), a = strength[k] * direct / d, turn = 2 * Math.PI * d / CITY.wave;
    re += a * Math.cos(turn);
    im += a * Math.sin(turn);
  }
  return 10 * Math.log10(re * re + im * im);
}
// with two antennas on the roof, the receiver takes the stronger one. The direct path at the front antenna is the
// measure for both, so the rear one gets the difference of the two direct paths
const farther = x => 20 * Math.log10(span([x, CITY.roof, CITY.road], CITY.mast) / span([x - CITY.apart, CITY.roof, CITY.road], CITY.mast));
export const received = (x, {paths, antennas}) => antennas > 1 ? Math.max(level(x, paths), level(x - CITY.apart, paths) + farther(x)) : level(x, paths);

// The road in COLUMNS parts. A fade is narrower than a part, so each place gets the lowest level around it: first a
// few samples, then a search beside the lowest one.
export const COLUMNS = 620;
const known = new Map();
export function levels(state) {
  const key = `${state.paths} ${state.antennas}`, step = (CITY.to - CITY.from) / COLUMNS / 8;
  if (!known.has(key)) known.set(key, Float64Array.from({length: COLUMNS + 1}, (_, i) => {
    const middle = CITY.from + 8 * step * i, at = x => received(Math.min(CITY.to, Math.max(CITY.from, x)), state);
    let best = middle, low = at(best);
    for (let k = -4; k <= 4; k++) { const v = at(middle + k * step); if (v < low) { low = v; best = middle + k * step; } }
    if (low < -5) for (let a = best - step, b = best + step, n = 0; n < 24; n++) { const p = a + (b - a) / 3, q = b - (b - a) / 3, u = at(p), v = at(q); low = Math.min(low, u, v); if (u < v) b = q; else a = p; }
    return low;
  }));
  return known.get(key);
}
// how far the signal falls below the direct path at the worst place of the road
export const deepest = state => -Math.min(0, ...levels(state));

// Handoff: a second mast at the other end of the road. The levels are averages without fading: they fall with the
// distance to the power 3. The car stays with its mast until the other one is stronger by the margin.
export const OTHER = [2.2, 1.3, .9], MARGIN = 6;
const LOSS = 30, NEAR = 2.4;
export const average = (x, mast) => -LOSS * Math.log10(span([x, CITY.roof, CITY.road], mast) / NEAR);
export const change = (() => {
  let a = CITY.from, b = CITY.to;
  for (let i = 0; i < 50; i++) { const x = (a + b) / 2; if (average(x, OTHER) - average(x, CITY.mast) < MARGIN) a = x; else b = x; }
  return b;
})();
