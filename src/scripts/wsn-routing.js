export function txCost([x,y], [u,v]) {
  return .05 + .0001 * Math.hypot(x-u, y-v) ** 4;
}

// Propagate traffic in topological order after every
// upstream contribution is known, preserving each node's split ratios.
export function route({points, edges}, energy, rate) {
  const outgoing = points.map(() => []);
  const pending = points.map(() => 0);
  const traffic = [...rate];
  const power = points.map(() => 0);
  const flows = [];
  for (const edge of edges) {
    outgoing[edge[0]].push(edge);
    pending[edge[1]]++;
  }
  const queue = pending.flatMap((n, i) => n ? [] : [i]);
  for (const i of queue) {
    const total = outgoing[i].reduce((sum, edge) => sum + edge[2], 0);
    for (const [, j, weight] of outgoing[i]) {
      const f = traffic[i] * weight / total;
      power[i] += f * txCost(points[i],points[j]);
      if (j) power[j] += f * .05;
      traffic[j] += f;
      flows.push([i, j, f]);
      if (--pending[j] === 0) queue.push(j);
    }
  }
  if (queue.length !== points.length) throw new Error('Cyclic routing scenario');
  const drain = power.map((p, i) => i ? p / energy[i] : 0);
  return {points, edges: flows, drain, received: traffic[0]};
}
