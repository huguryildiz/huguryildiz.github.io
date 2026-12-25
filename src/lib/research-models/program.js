// A small optimization problem with two decisions, x1 and x2. Solved as a linear program, the best plan is a corner of
// the region. With whole numbers only, the problem splits at a decision that is not whole. A made-up teaching example.
export const VALUE = [5, 4];                                 // value of one unit of each decision
export const LIMITS = [[3, 0, 14], [2, 4, 16], [0, 2, 7]];   // a row [a, b, c] means a·x1 + b·x2 <= c
export const value = x => VALUE[0] * x[0] + VALUE[1] * x[1];
// Writes thirds as fractions, because a rounded corner would break a limit
export const exact = v => { const n = Math.round(3 * v), whole = Math.floor(n / 3); return Math.abs(3 * v - n) > 1e-4 ? v.toFixed(2) : `${whole}${['', '⅓', '⅔'][n - 3 * whole]}`; };

// Cuts a polygon at a·x <= b and keeps the inner side
export const cut = (shape, a, b) => shape.flatMap((p, i) => {
  const q = shape[(i + 1) % shape.length], u = a[0] * p[0] + a[1] * p[1] - b, v = a[0] * q[0] + a[1] * q[1] - b, t = u / (u - v);
  return [...(u <= 1e-9 ? [p] : []), ...((u < -1e-9 && v > 1e-9) || (u > 1e-9 && v < -1e-9) ? [[p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]] : [])];
});
// All allowed plans: a large square, cut by each limit
export const REGION = LIMITS.reduce((shape, [a, b, c]) => cut(shape, [a, b], c), [[0, 0], [9, 0], [9, 9], [0, 9]]);
export const top = shape => shape.reduce((p, q) => value(q) > value(p) + 1e-9 ? q : p);
export const WHOLE = [...Array(100)].map((_, k) => [k % 10, Math.floor(k / 10)]).filter(p => LIMITS.every(([a, b, c]) => a * p[0] + b * p[1] <= c));

// The way of the simplex method over the corners: the decision with the largest value first, then every better neighbour
function climb() {
  const way = [REGION.findIndex(p => !p[0] && !p[1])], n = REGION.length;
  for (;;) {
    const here = way.at(-1), next = [here + 1, here + n - 1].map(k => k % n).filter(k => value(REGION[k]) > value(REGION[here]) + 1e-9);
    if (!next.length) return way.map(k => REGION[k]);
    const first = VALUE.indexOf(Math.max(...VALUE));
    way.push(next.sort((p, q) => REGION[q][first] - REGION[p][first])[0]);
  }
}
// Solves the linear program, both branches and the integer program; the picture shows these results
export function solveSteps(highs) {
  const solve = (extra, whole) => {
    const r = highs.solve(`Maximize\n v: ${VALUE[0]} x1 + ${VALUE[1]} x2\nSubject To\n${LIMITS.map(([a, b, c], k) => ` c${k}: ${a} x1 + ${b} x2 <= ${c}`).join('\n')}\nBounds\n${extra}\n${whole ? 'General\n x1 x2\n' : ''}End`);
    if (r.Status !== 'Optimal') throw new Error(`No plan: ${r.Status}`);
    return {x: [r.Columns.x1.Primal, r.Columns.x2.Primal], value: r.ObjectiveValue};
  };
  const whole = v => Math.abs(v - Math.round(v)) < 1e-6, root = solve(' x1 >= 0\n x2 >= 0'), low = Math.floor(root.x[1]);
  const down = solve(` x1 >= 0\n 0 <= x2 <= ${low}`), up = solve(` x1 >= 0\n x2 >= ${low + 1}`), best = solve(' x1 >= 0\n x2 >= 0', true);
  /* one split must be enough: one side ends in a whole plan, and the other side cannot be better */
  if (!up.x.every(whole) || Math.abs(up.value - best.value) > 1e-6 || down.value >= best.value) throw new Error('One split does not solve the problem.');
  return [{step: 'lp', ...root, way: climb()}, {step: 'split', low, down, up}, {step: 'whole', ...best, low, lost: down.value}];
}
