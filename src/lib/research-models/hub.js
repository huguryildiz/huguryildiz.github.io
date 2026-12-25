// A hub with two quantum memories connects user A with B and user A with C. A small illustration with round
// numbers; it is not a published model. In every slot the hub tries one link, or joins two stored links.
// The service age of a pair is the age of the entanglement that it received last: it grows by one per slot, and
// falls to the age of the older link when the hub joins two links for the pair.
export const KEEP = 4, CAP = 60, NEAR = .5;                  // slots a link stays usable, largest age, chance on A and B
const wrap = v => Math.min(CAP, v);

// State: age of the stored links with A, B, C (0: none) and the ages of the pairs A-B and A-C
export function actions([a, b, c]) {
  const held = (a > 0) + (b > 0) + (c > 0), out = [];
  [a, b, c].forEach((v, u) => { if (v || held < 2) out.push(u); });
  if (a && b) out.push(3);
  if (a && c) out.push(4);
  return out;
}
// Outcomes [chance, state] of one action
export function step([a, b, c, x, y], act, far) {
  const age = v => v && v < KEEP ? v + 1 : 0, next = [age(a), age(b), age(c), wrap(x + 1), wrap(y + 1)];
  if (act === 3) return [[1, [0, 0, next[2], Math.max(a, b), next[4]]]];
  if (act === 4) return [[1, [0, next[1], 0, next[3], Math.max(a, c)]]];
  const p = act === 2 ? far : NEAR, hit = [...next];
  hit[act] = 1;
  return [[p, hit], [1 - p, next]];
}

const states = [], index = new Map();
for (let a = 0; a <= KEEP; a++) for (let b = 0; b <= KEEP; b++) for (let c = 0; c <= KEEP; c++) {
  if ((a > 0) + (b > 0) + (c > 0) > 2) continue;
  for (let x = 1; x <= CAP; x++) for (let y = 1; y <= CAP; y++) { index.set([a, b, c, x, y].join(), states.length); states.push([a, b, c, x, y]); }
}
export {states, index};
export const cost = s => (s[3] + s[4]) / 2;

// A simple rule to compare with: join two links as soon as possible; else link A, then the user of the older pair
export function longestWait(s, can) {
  if (can.includes(3) && (!can.includes(4) || s[3] >= s[4])) return 3;
  if (can.includes(4)) return 4;
  const other = s[3] >= s[4] ? 1 : 2;
  return [0, other].find(u => !s[u] && can.includes(u)) ?? can.find(u => u < 3);
}

// Long-run mean age. Without a rule, the best action is chosen in every state (relative value iteration)
export function solve(far, rule) {
  const moves = states.map(s => {
    const can = actions(s);
    return (rule ? [rule(s, can)] : can).map(act => [act, step(s, act, far).map(([p, t]) => [p, index.get(t.join())])]);
  });
  let v = new Float64Array(states.length), low, high;
  const policy = new Uint8Array(states.length);
  for (let k = 0; k < 20000; k++) {
    const w = new Float64Array(states.length);
    low = Infinity; high = -Infinity;
    for (let i = 0; i < states.length; i++) {
      let best = Infinity;
      for (const [act, next] of moves[i]) {
        let q = 0;
        for (const [p, j] of next) q += p * v[j];
        if (q < best - 1e-12) { best = q; policy[i] = act; }
      }
      /* half of a stay keeps the iteration from cycling */
      w[i] = cost(states[i]) + .5 * best + .5 * v[i];
      const d = w[i] - v[i];
      low = Math.min(low, d); high = Math.max(high, d);
    }
    const base = w[0];
    for (let i = 0; i < w.length; i++) w[i] -= base;
    v = w;
    if (high - low < 1e-7) break;
  }
  return {age: (low + high) / 2, gap: high - low, policy};
}

// A run from an empty hub with fixed random numbers: [action, success, state after the slot]
export function play(policy, far, next, slots) {
  let s = [0, 0, 0, 1, 1];
  const out = [];
  for (let k = 0; k < slots; k++) {
    const act = policy[index.get(s.join())], ways = step(s, act, far), luck = next(), won = ways.length === 1 || luck < ways[0][0];
    s = ways[won ? 0 : 1][1];
    out.push([act, +won, ...s]);
  }
  return out;
}
