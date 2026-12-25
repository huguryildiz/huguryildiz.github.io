// A small classifier that learns a decision of a wireless network. Five radios send packets through one of three relays to
// a base station, and an exact model finds the relay with which the first battery lasts the longest. The neural network
// sees only the traffic of the radios and learns to name that relay. A made-up teaching example.
import { random } from './void.js';

// Places are [x, z] on the floor of the picture; one unit is 100 m
export const RADIOS = [[-2.7, 1.1], [-2.2, -1.2], [-1.7, .45], [-1.1, -.8], [-.2, 1]];
export const RELAYS = [[.7, -1.3], [1.2, .1], [1.3, 1.25]];
export const BASE = [2.75, -.4];
export const MOST = 5;                                       // most packets of one radio in a round
export const LAYERS = [5, 8, 6, 3];                          // neurons in each layer
const BATTERY = 100000, STRONG = 3, FIXED = .6;              // energy of a radio, how much more a relay has, and energy to send or receive one packet over no distance

// Rounds until the first battery is empty, for each relay; the energy to send a packet grows with the square of the distance
const send = (a, b) => FIXED + (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
export const lifetimes = traffic => RELAYS.map(relay => Math.floor(Math.min(
  STRONG * BATTERY / (traffic.reduce((a, b) => a + b) * (FIXED + send(relay, BASE))),
  ...RADIOS.map((radio, i) => BATTERY / (traffic[i] * send(radio, relay))))));
const best = list => list.indexOf(Math.max(...list));

// Values of all neurons for one traffic pattern; the last layer holds the chance of each relay
export function forward(weights, traffic) {
  const out = [traffic.map(t => 2 * (t - 1) / (MOST - 1) - 1)];
  weights.forEach((layer, l) => {
    const sum = layer.map(row => row.reduce((s, w, i) => s + w * (i < out[l].length ? out[l][i] : 1), 0));
    if (l < weights.length - 1) return out.push(sum.map(Math.tanh));
    const top = Math.max(...sum), e = sum.map(v => Math.exp(v - top)), all = e.reduce((a, b) => a + b);
    out.push(e.map(v => v / all));
  });
  return out;
}
// One step of learning: the error goes back through the layers and changes every weight a little
function backward(weights, batch, rate, speed) {
  const slope = weights.map(layer => layer.map(row => row.map(() => 0)));
  batch.forEach(({traffic, right}) => {
    const a = forward(weights, traffic);
    let error = a.at(-1).map((v, k) => v - (k === right));
    for (let l = weights.length - 1; l >= 0; l--) {
      const below = a[l].map((v, i) => l ? (1 - v * v) * weights[l].reduce((s, row, k) => s + row[i] * error[k], 0) : 0);
      weights[l].forEach((row, k) => row.forEach((_, i) => { slope[l][k][i] += error[k] * (i < a[l].length ? a[l][i] : 1) / batch.length; }));
      error = below;
    }
  });
  weights.forEach((layer, l) => layer.forEach((row, k) => row.forEach((_, i) => { speed[l][k][i] = .9 * speed[l][k][i] - rate * slope[l][k][i]; row[i] += speed[l][k][i]; })));
}
export const score = (weights, cases) => cases.filter(c => best(forward(weights, c.traffic).at(-1)) === c.right).length;

// Solves the cases, trains the network, and keeps its weights at a few moments of the training
export function learn({seed = 5, train = 400, test = 200, rounds = 45, keep = [0, 1, 2, 3, 5, 9, 18, 45]} = {}) {
  const next = random(seed), cases = [], seen = new Set();
  for (let i = 0; i < 9; i++) next();
  while (cases.length < train + test) {
    const traffic = RADIOS.map(() => 1 + Math.floor(next() * MOST)), life = lifetimes(traffic), order = [...life].sort((a, b) => b - a);
    if (seen.has(traffic.join()) || order[0] === order[1]) continue;
    seen.add(traffic.join());
    cases.push({traffic, life, right: best(life)});
  }
  const known = cases.slice(0, train), fresh = cases.slice(train);
  const weights = LAYERS.slice(1).map((n, l) => Array.from({length: n}, () => Array.from({length: LAYERS[l] + 1}, () => (next() - .5) * 1.6 / Math.sqrt(LAYERS[l] / 3)))), speed = weights.map(l => l.map(r => r.map(() => 0)));
  const stages = [];
  for (let round = 0; round <= rounds; round++) {
    if (keep.includes(round)) stages.push({round, right: score(weights, fresh), weights: structuredClone(weights)});
    if (round === rounds) break;
    for (let k = known.length - 1; k > 0; k--) { const j = Math.floor(next() * (k + 1)); [known[k], known[j]] = [known[j], known[k]]; }
    for (let k = 0; k < known.length; k += 20) backward(weights, known.slice(k, k + 20), .05, speed);
  }
  return {known, fresh, stages};
}

// The story of the card: one new case, shown before the training, during it, and after it
export function trainSteps(traffic = [1, 2, 2, 2, 5]) {
  const {known, fresh, stages} = learn(), example = fresh.find(c => c.traffic.join() === traffic.join());
  if (!example) throw new Error('The example must be a case that the training has not seen.');
  const tidy = stages.map(s => ({...s, weights: s.weights.map(l => l.map(r => r.map(v => +v.toFixed(4))))}));
  /* the rounded weights must still give the same results */
  if (tidy.some((s, k) => score(s.weights, fresh) !== stages[k].right)) throw new Error('Rounding changes a result.');
  const say = s => { const chance = forward(s.weights, traffic).at(-1), pick = best(chance); return {pick, chance: chance[pick]}; };
  const share = s => s.right / fresh.length, [a, z] = [tidy[0], tidy.at(-1)];
  if (say(a).pick === example.right || say(z).pick !== example.right) throw new Error('The training must correct the example.');
  return {traffic, life: example.life, right: example.right, solved: known.length, tested: fresh.length, stages: tidy,
    cases: [[{step: 'after', ...say(z), right: example.right}, {step: 'before', ...say(a), right: example.right}, {step: 'learn', from: share(a), to: share(z), solved: known.length}]]};
}
