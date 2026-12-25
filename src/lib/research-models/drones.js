// Least total movement that makes a drone network k-connected again on a grid.
// Problem and assumptions: Asci et al., Computer Standards & Interfaces, 2025, doi 10.1016/j.csi.2024.103941.
// The network is the ten-drone example of the home page. All plans are enumerated, so the optimum is proven.
export const GRID = 5, STEP = 100, RANGE = 180;
export const DRONES = [[0, 0], [0, 1], [1, 1], [1, 2], [2, 1], [2, 3], [2, 4], [3, 2], [3, 3], [4, 2]];
const CELLS = GRID * GRID, id = ([i, j]) => i * GRID + j, at = c => [Math.floor(c / GRID), c % GRID];
export const distance = (a, b) => STEP * Math.hypot(a[0] - b[0], a[1] - b[1]);
// For each cell, a bit mask of the cells in radio range
const near = Array.from({length: CELLS}, (_, a) => Array.from({length: CELLS}, (_, b) => a !== b && distance(at(a), at(b)) <= RANGE ? 1 << b : 0).reduce((s, v) => s | v, 0));

function joined(set) {
  let seen = set & -set, edge = seen;
  while (edge) {
    const c = 31 - Math.clz32(edge);
    edge &= ~(1 << c);
    const next = near[c] & set & ~seen;
    seen |= next;
    edge |= next;
  }
  return seen === set;
}
// k-connected: still one network after the loss of any k - 1 drones
export function connected(set, k) {
  if (k > 1) for (let s = set; s; s &= s - 1) if (!connected(set & ~(s & -s), k - 1)) return false;
  return joined(set);
}
export const mask = list => list.reduce((s, p) => s | 1 << id(p), 0);
const bits = set => { const out = []; for (let s = set; s; s &= s - 1) out.push(31 - Math.clz32(s & -s)); return out; };
export const links = list => list.flatMap((a, i) => list.slice(i + 1).flatMap((b, j) => distance(a, b) <= RANGE ? [[i, i + 1 + j]] : []));

// Cheapest way to send the leaving drones to the new cells
function assign(out, into) {
  const n = out.length, cost = Array(1 << n).fill(Infinity), from = [];
  cost[0] = 0;
  for (let s = 0; s < 1 << n; s++) {
    let i = 0;
    for (let q = s; q; q &= q - 1) i++;
    for (let j = 0; j < n && i < n; j++) if (!(s >> j & 1)) {
      const c = cost[s] + distance(at(out[i]), at(into[j])), t = s | 1 << j;
      if (c < cost[t] - 1e-9) { cost[t] = c; from[t] = j; }
    }
  }
  const moves = [];
  for (let s = (1 << n) - 1, i = n - 1; i >= 0; i--) { moves.unshift([at(out[i]), at(into[from[s]])]); s ^= 1 << from[s]; }
  return {total: cost[(1 << n) - 1], moves};
}

// Every mover costs at least one step, which ends the search as soon as more movers cannot be better
export function restore(list, k) {
  const start = mask(list), cells = bits(start), free = bits(~start & (1 << CELLS) - 1);
  if (connected(start, k)) return {total: 0, moves: [], optima: 1};
  let best = {total: Infinity, optima: 0};
  const choose = (from, m, first = 0, picked = []) => picked.length === m ? [picked]
    : from.slice(first).flatMap((c, i) => choose(from, m, first + i + 1, [...picked, c]));
  for (let m = 1; m <= cells.length && m * STEP <= best.total + 1e-6; m++) {
    const ins = choose(free, m).map(p => [p, p.reduce((s, c) => s | 1 << c, 0)]);
    for (const out of choose(cells, m)) {
      const rest = out.reduce((s, c) => s & ~(1 << c), start);
      for (const [into, add] of ins) {
        if (!connected(rest | add, k)) continue;
        const plan = assign(out, into);
        if (plan.total < best.total - 1e-6) best = {...plan, optima: 1};
        else if (plan.total < best.total + 1e-6) best.optima++;
      }
    }
  }
  return best.total < Infinity ? best : null;
}
