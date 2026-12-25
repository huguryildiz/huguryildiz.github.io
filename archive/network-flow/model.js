// A small network flow problem. Users send whole packets over relays to base stations. The model decides which base
// stations are on and how many packets each link carries, at the lowest cost. A made-up teaching example.
// Places are [x, z] on the floor of the picture; the cost of a packet on a link grows with the square of its length.
export const USERS = [[-1.55, -1.75], [-2.2, -.95], [-2.45, 0], [-2.2, .95], [-1.55, 1.75]];
export const RELAYS = [[-.85, -.85], [-1.05, .2], [-.6, 1.15], [.35, -1.35], [.3, -.15], [.55, .95]];
export const STATIONS = [[1.6, -1.65], [1.9, -.2], [1.4, 1.75]];
const START = 50, STATION = 12, RELAY = 12, LINK = 8;         // cost of a station; most packets per station, relay and link

const nodes = [...USERS, ...RELAYS, ...STATIONS], first = USERS.length, last = first + RELAYS.length;
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// Links between neighbours: never into a user, never out of a station
export const LINKS = nodes.flatMap((a, i) => nodes.flatMap((b, j) =>
  i !== j && i < last && j >= first && !(i < first && j >= last) && far(a, b) < (i < first || j >= last ? 2.1 : 1.75) ? [[i, j]] : []));
const cost = ([i, j]) => Math.max(1, Math.round(4 * far(nodes[i], nodes[j]) ** 2));

// The traffic of each user, and the relay that is out of order
const CASES = [
  {name: 'Light traffic', load: [1, 2, 2, 1, 1]},
  {name: 'Traffic triples', load: [4, 5, 5, 4, 3]},
  {name: 'A relay fails', load: [4, 5, 5, 4, 3], fails: true},
];

// The mixed-integer program in the LP format of the solver
function program(load, broken) {
  const x = k => `x${k}`, out = i => LINKS.flatMap((l, k) => l[0] === i ? [x(k)] : []), into = i => LINKS.flatMap((l, k) => l[1] === i ? [x(k)] : []);
  const rows = [
    ...USERS.map((_, i) => `${out(i).join(' + ')} = ${load[i]}`),
    ...RELAYS.flatMap((_, r) => { const i = first + r; return [`${into(i).join(' + ')} - ${out(i).join(' - ')} = 0`, `${into(i).join(' + ')} <= ${i === broken ? 0 : RELAY}`]; }),
    ...STATIONS.map((_, s) => `${into(last + s).join(' + ')} - ${STATION} y${s} <= 0`),
  ];
  return `Minimize\n total: ${[...LINKS.map((l, k) => `${cost(l)} ${x(k)}`), ...STATIONS.map((_, s) => `${START} y${s}`)].join(' + ')}
Subject To\n${rows.map((r, n) => ` r${n}: ${r}`).join('\n')}\nBounds\n${LINKS.map((_, k) => ` 0 <= ${x(k)} <= ${LINK}`).join('\n')}
General\n ${LINKS.map((_, k) => x(k)).join(' ')}\nBinary\n ${STATIONS.map((_, s) => `y${s}`).join(' ')}\nEnd`;
}
export function solveCases(highs) {
  let busy = null;
  return CASES.map(({name, load, fails}) => {
    const broken = fails ? busy : null, r = highs.solve(program(load, broken));
    if (r.Status !== 'Optimal') throw new Error(`No plan for "${name}": ${r.Status}`);
    const flow = LINKS.map((_, k) => Math.round(r.Columns[`x${k}`].Primal)), on = STATIONS.map((_, s) => Math.round(r.Columns[`y${s}`].Primal));
    /* the relay with the most packets is the one that fails next */
    const through = RELAYS.map((_, q) => LINKS.reduce((s, l, k) => s + (l[1] === first + q ? flow[k] : 0), 0));
    busy = first + through.indexOf(Math.max(...through));
    return {name, load, broken, on, flow, total: Math.round(r.ObjectiveValue)};
  });
}
