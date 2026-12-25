// Lifetime of an underwater sensor network around a spherical void region.
// Energy model and parameters: H. U. Yildiz, IEEE Sensors Journal 23(10), 2023,
// doi 10.1109/JSEN.2023.3264159, Eqs. (1)-(12) and Table II.
// Flows are summed over the sources: any sink accepts any packet, so the optimum stays the same.
// `solve` uses continuous flows and gives an upper bound; `solveWhole` then finds the plan with whole packets.
export const EDGE = 500;          // edge of the cube (m)
export const RANGE = 250;         // transmission range (m)
const A0 = 30, SPREAD = 2, FREQ = 10, SOUND = 1500, I0 = .67e-18;
const RATE = 5e4, DATA = 800, ACK = 32, P_RX = .1, P_IDLE = .01, BATTERY = 1000, ROUND = 100;

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// Radius of one void that takes the given share of the cube
export const voidRadius = share => Math.cbrt(3 * share * EDGE ** 3 / (4 * Math.PI));

// Energy of one packet over one link, with retransmissions: sender, receiver (J) and time (s)
export function link(d, pTx) {
  const f2 = FREQ ** 2;
  // Thorp absorption (dB/km), path loss, noise, source level and signal-to-noise ratio (dB)
  const thorp = .11 * f2 / (1 + f2) + 44 * f2 / (4100 + f2) + 2.75e-4 * f2 + .003;
  const loss = A0 + 10 * SPREAD * Math.log10(d) + d * 1e-3 * thorp;
  const noise = 50 - 18 * Math.log10(FREQ);
  const source = 10 * Math.log10(pTx / (2 * Math.PI * EDGE * I0));
  const snr = 10 ** ((source - noise - loss) / 10);
  // Bit error rate, packet success and mean number of tries
  const ber = .5 - .5 * Math.sqrt(snr / (1 + snr));
  const data = (1 - ber) ** DATA, both = data * (1 - ber) ** ACK, tries = 1 / both;
  const tData = DATA / RATE, tAck = ACK / RATE, slot = tData + 2 * d / SOUND + tAck;
  return {
    tx: tries * ((1 - both) * (pTx * tData + P_IDLE * (slot - tData))
      + both * (pTx * tData + P_RX * tAck + P_IDLE * (slot - tData - tAck))),
    rx: tries * ((1 - data) * P_IDLE * slot
      + data * (pTx * tAck + P_RX * tData + P_IDLE * (slot - tData - tAck))),
    time: tries * slot,
  };
}

// Sinks at the centres of equal squares on the surface (z = 0)
export function sinkGrid(count) {
  const k = Math.sqrt(count), side = EDGE / k;
  return Array.from({length: count}, (_, i) => [(i % k + .5) * side, (Math.floor(i / k) + .5) * side, 0]);
}

// True if the straight path between two nodes crosses the void
export function blocked(a, b, radius) {
  if (!radius) return false;
  const c = [EDGE / 2, EDGE / 2, -EDGE / 2], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
  const t = Math.min(1, Math.max(0, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2)));
  return distance(a.map((v, k) => v + t * u[k]), c) < radius - 1e-6;
}

// Every usable link from a sensor, with its energy and time per packet
function usable({sensors, sinks, radius = 0, pTx = 4}) {
  const n = sensors.length, nodes = [...sensors, ...sinks], arcs = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < nodes.length; j++) {
    const d = distance(nodes[i], nodes[j]);
    if (i !== j && d <= RANGE && !blocked(nodes[i], nodes[j], radius)) arcs.push({i, j, ...link(d, pTx)});
  }
  return {n, nodes, arcs};
}

// Longest lifetime when packets and rounds are whole numbers, as in the paper. `limit` is the continuous optimum,
// so its whole part is an upper bound: the first count of rounds with a valid plan is the optimum. Among the plans
// with that lifetime, one with nearly the least total energy is taken (within 0.1%)
export function solveWhole(highs, network, limit) {
  const {n, arcs} = usable(network);
  for (let rounds = Math.floor(limit); rounds > 0; rounds--) {
    const starts = [0], indices = [], values = [], rowLower = [], rowUpper = [];
    const row = (terms, low, high) => { terms.forEach(([c, v]) => { indices.push(c); values.push(v); }); starts.push(indices.length); rowLower.push(low); rowUpper.push(high); };
    for (let i = 0; i < n; i++) {
      const own = arcs.flatMap((a, k) => a.i === i ? [[k, 1, a.tx, a.time]] : a.j === i ? [[k, -1, a.rx, a.time]] : []);
      row(own.map(([k, s]) => [k, s]), rounds, rounds);
      row(own.map(([k, , e]) => [k, e]), -Infinity, BATTERY);
      row(own.map(([k, , , t]) => [k, t]), -Infinity, ROUND * rounds);
    }
    const plan = highs.withModel({
      numCols: arcs.length, numRows: rowLower.length, colCost: arcs.map(a => a.tx + (a.j < n ? a.rx : 0)), colLower: arcs.map(() => 0), colUpper: arcs.map(() => n * rounds),
      integrality: arcs.map(() => 1), rowLower, rowUpper, matrix: {format: 'csr', numRows: rowLower.length, numCols: arcs.length, starts, indices, values},
    }, model => {
      model.options.set({output_flag: false, time_limit: 60, mip_rel_gap: 1e-3});
      const {modelStatus} = model.run(), known = highs.constants.modelStatus;
      if (modelStatus === known.infeasible) return null;
      if (modelStatus !== known.optimal) throw new Error('No answer for whole packets in time.');
      return Array.from(model.getSolution().colValue);
    });
    /* the plan is checked again with exact whole numbers */
    if (plan) {
      const x = plan.map(Math.round), used = Array(n).fill(0), net = Array(n).fill(0);
      arcs.forEach((a, k) => { used[a.i] += a.tx * x[k]; net[a.i] += x[k]; if (a.j < n) { used[a.j] += a.rx * x[k]; net[a.j] -= x[k]; } });
      if (used.some(e => e > BATTERY + 1e-6) || net.some(v => v !== rounds)) throw new Error('The plan with whole packets breaks a limit.');
      const flows = arcs.flatMap(({i, j}, k) => x[k] ? [[i, j, x[k]]] : []);
      return {rounds, flows, load: used.map(e => e / BATTERY), hops: x.reduce((s, v) => s + v, 0) / (n * rounds)};
    }
  }
  return null;
}

// Longest lifetime in rounds with continuous flows and the flows that reach it; null if a sensor has no path to a sink
export function solve(highs, network) {
  const {n, nodes, arcs} = usable(network), {sinks} = network;
  // Every sensor needs a path to a sink
  const linked = new Set(sinks.map((_, k) => n + k));
  for (let size = 0; size !== linked.size;) {
    size = linked.size;
    for (const {i, j} of arcs) if (linked.has(j)) linked.add(i);
  }
  if (linked.size < nodes.length) return null;

  // Column 0 is the largest share of a battery used per round, scaled by 1e4; the others are flows
  const run = cap => {
    const rows = [];
    for (let i = 0; i < n; i++) {
      const balance = [], energy = [[0, -BATTERY / 1e4]], time = [];
      arcs.forEach((a, k) => {
        if (a.i === i) { balance.push([k + 1, 1]); energy.push([k + 1, a.tx]); time.push([k + 1, a.time]); }
        if (a.j === i) { balance.push([k + 1, -1]); energy.push([k + 1, a.rx]); time.push([k + 1, a.time]); }
      });
      rows.push([balance, 1, 1], [energy, -Infinity, 0], [time, -Infinity, ROUND]);
    }
    const numRows = rows.length, numCols = arcs.length + 1, starts = [0], indices = [], values = [];
    for (const [terms] of rows) {
      for (const [c, v] of terms) { indices.push(c); values.push(v); }
      starts.push(indices.length);
    }
    return highs.withModel({
      numCols, numRows,
      // First the longest lifetime; then, with that lifetime fixed, the least total energy
      colCost: [cap ? 0 : 1, ...arcs.map(a => cap ? a.tx + (a.j < n ? a.rx : 0) : 0)],
      colLower: Array(numCols).fill(0), colUpper: [cap ?? Infinity, ...arcs.map(() => n)],
      integrality: Array(numCols).fill(0),
      rowLower: rows.map(r => r[1]), rowUpper: rows.map(r => r[2]),
      matrix: {format: 'csr', numRows, numCols, starts, indices, values},
    }, model => {
      model.options.set({output_flag: false, primal_feasibility_tolerance: 1e-9});
      if (model.run().modelStatus !== highs.constants.modelStatus.optimal) throw new Error('No optimal solution.');
      return model.getSolution().colValue;
    });
  };
  const peak = run()[0], x = run(peak * (1 + 1e-7));
  const flows = arcs.flatMap(({i, j}, k) => x[k + 1] > 1e-6 ? [[i, j, x[k + 1]]] : []);
  // Share of the largest battery drain that each sensor carries; 1 means its battery is empty first
  const load = Array(n).fill(0);
  arcs.forEach(({i, j, tx, rx}, k) => { load[i] += tx * x[k + 1]; if (j < n) load[j] += rx * x[k + 1]; });
  // Mean hops: all traffic on the links over the packets generated
  return {rounds: 1e4 / peak, flows, load: load.map(e => e * 1e4 / (BATTERY * peak)),
    hops: flows.reduce((s, f) => s + f[2], 0) / n};
}

// Fixed random numbers, so a seed always gives the same network
export function random(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

export function deploy(count, seed) {
  const next = random(seed);
  for (let i = 0; i < 10; i++) next();
  return Array.from({length: count}, () => [next() * EDGE, next() * EDGE, -next() * EDGE]);
}

// A sensor inside the void keeps its position on the map and moves down to just below the void.
// The simulation behind the paper places its sensors in this way.
export function displace(sensors, radius) {
  const half = EDGE / 2;
  return sensors.map(([x, y, z]) => {
    const rest = radius ** 2 - (x - half) ** 2 - (y - half) ** 2;
    return rest > (z + half) ** 2 ? [x, y, -half - Math.sqrt(rest) - 1] : [x, y, z];
  });
}
