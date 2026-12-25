// Solves the examples of the research topics and writes data/research_models.json.
// Run after a change in src/lib/research-models/:  node scripts/build_research_models.mjs
import { writeFileSync } from 'node:fs';
import loadHighs from 'highs';
import * as net from '../src/lib/research-models/void.js';
import * as program from '../src/lib/research-models/program.js';
import * as air from '../src/lib/research-models/drones.js';
import { trainSteps } from '../src/lib/research-models/classifier.js';
import * as hub from '../src/lib/research-models/hub.js';
import * as quorum from '../src/lib/research-models/quorum.js';

const round = (v, n = 3) => +v.toFixed(n), all = list => list.map(v => round(v));
const highs = await loadHighs(), out = {};

// Underwater network: void size and number of sinks
{
  const sensors = net.deploy(30, 10).map(p => p.map(v => round(v, 1)));
  out.void = {sensors, cases: [1, 4, 9].map(sinks => [0, .05, .1, .15, .2, .25].map(share => {
    const radius = net.voidRadius(share);
    const network = {sensors: net.displace(sensors, radius), sinks: net.sinkGrid(sinks), radius}, bound = net.solve(highs, network);
    if (!bound) throw new Error(`No path to a sink: ${sinks} sinks, void share ${share}`);
    /* flows are whole packets over the lifetime */
    const r = net.solveWhole(highs, network, bound.rounds);
    return {share, sinks, radius: round(radius), rounds: r.rounds, hops: round(r.hops, 5), flows: r.flows, load: all(r.load)};
  }))};
}
// Linear and integer program: the best corner, the split, and the best solution in whole numbers
out.program = {cases: [JSON.parse(JSON.stringify(program.solveSteps(highs), (_, v) => typeof v === 'number' ? round(v, 6) : v))]};
// Drones: number of lost drones, and the connectivity that the network must have
{
  const lost = [[1, 2], [3, 3], [2, 1], [0, 0], [2, 4]];
  out.drones = {drones: air.DRONES, lost, cases: [1, 2, 3].map(k => [0, 1, 2, 3, 4, 5].map(n => {
    const left = air.DRONES.filter(p => !lost.slice(0, n).some(q => q.join() === p.join())), r = air.restore(left, k);
    if (!r) throw new Error(`No plan for ${n} lost drones and k = ${k}`);
    return {lost: n, k, whole: air.connected(air.mask(left), 1), total: Math.round(r.total), moves: r.moves};
  }))};
}
// Classifier: one traffic pattern before, during and after the training
out.classifier = trainSteps();
// Quantum hub: chance of a link to the far user, and the way the hub decides
{
  out.hub = {keep: hub.KEEP, cases: [hub.longestWait, undefined].map((rule, i) => [.5, .4, .35, .3, .25, .2].map(far => {
    const r = hub.solve(far, rule), next = net.random(77);
    for (let k = 0; k < 9; k++) next();
    return {far, best: i === 1, age: round(r.age, 2), run: hub.play(r.policy, far, next, 60)};
  }))};
}
// Algae: signal of a growing colony at a cell 3 mm away, hour by hour, and three moments of it
{
  const distance = 3, {dx, rows} = quorum.solve(80), signal = rows.map(r => round(r.level[Math.round(distance / dx)], 4));
  out.algae = {distance, signal, cases: [[20, 40, 80].map(hour => ({hour, signal: signal[hour], speed: round(quorum.speed(signal[hour]), 2)}))]};
}

writeFileSync(new URL('../data/research_models.json', import.meta.url), JSON.stringify(out) + '\n');
