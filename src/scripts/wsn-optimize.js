import { route, txCost } from './wsn-routing.js';

// Column zero is 10^6 z. Each arc has a flow column and, only in
// the degree-constrained MIP, a binary activation column.
export function optimize(highs, {points, energy, rate, limit}, seconds = 10) {
  const started = performance.now();
  const n = points.length - 1;
  const sensors = Array.from({length:n}, (_, k) => k + 1);
  const total = sensors.reduce((s,i) => s + rate[i], 0);
  const arcs = sensors.flatMap(i => points.flatMap((_,j) =>
    i === j ? [] : [{i,j,cost:txCost(points[i], points[j])}]));
  const status = highs.constants.modelStatus;

  function solve(mip, fixed) {
    const numCols = 1 + arcs.length * (mip ? 2 : 1);
    const colCost = Array(numCols).fill(0), colLower = Array(numCols).fill(0);
    const colUpper = Array(numCols).fill(total), integrality = Array(numCols).fill(0);
    colCost[0] = fixed ? 0 : 1;
    colUpper[0] = fixed ? fixed.peak * (1 + 1e-8) : Infinity;
    const rowLower = [], rowUpper = [], starts = [0], indices = [], values = [];
    function row(terms, lower, upper) {
      for (const [column, coefficient] of terms) {
        indices.push(column);
        values.push(coefficient);
      }
      starts.push(indices.length);
      rowLower.push(lower);
      rowUpper.push(upper);
    }
    const balance = points.map(() => []), power = points.map(() => []), links = points.map(() => []);
    arcs.forEach(({i,j,cost}, k) => {
      const f = k + 1, y = f + arcs.length;
      balance[i].push([f,1]);
      balance[j].push([f,-1]);
      power[i].push([f,cost]);
      power[j].push([f,.05]);
      if (mip) {
        integrality[y] = colUpper[y] = 1;
        links[i].push([y,1]);
        row([[f,1],[y,-total]], -Infinity, 0);
        if (limit === 1) row([[f,1],[y,-rate[i]]], 0, Infinity);
      }
      if (fixed) {
        colCost[f] = cost + (j ? .05 : 0);
        if (!fixed.active[k]) colUpper[f] = 0;
      }
    });
    for (const i of sensors) {
      row(balance[i], rate[i], rate[i]);
      row([...power[i],[0,-energy[i]]], -Infinity, 0);
      if (mip) row(links[i], -Infinity, limit);
    }
    const numRows = rowLower.length;
    return highs.withModel({numCols,numRows,colCost,colLower,colUpper,integrality,rowLower,rowUpper,
      matrix:{format:'csr',numRows,numCols,starts,indices,values}}, model => {
      model.options.set({output_flag:false, time_limit:seconds, mip_rel_gap:1e-8,
        mip_abs_gap:0, mip_feasibility_tolerance:1e-9, primal_feasibility_tolerance:1e-9});
      const {modelStatus} = model.run();
      const optimal = modelStatus === status.optimal;
      if ((!optimal && modelStatus !== status.timeLimit) ||
          model.info.get('primal_solution_status') !== highs.constants.solutionStatus.feasible) {
        throw new Error(modelStatus === status.timeLimit ? 'Time limit without a feasible route.' : 'No verified solution.');
      }
      const x = model.getSolution().colValue;
      return {optimal, peak:x[0], gap:mip ? model.info.get('mip_gap') : 0,
        active:arcs.map((_,k) => mip ? x[1+arcs.length+k] > .5 : x[1+k] > 0),
        edges:arcs.flatMap(({i,j},k) => x[1+k] > 0 ? [[i,j,x[1+k]]] : [])};
    });
  }

  // A feasible optimum of the relaxation also certifies the bounded-degree model.
  let result = solve(false);
  if (!result.optimal || sensors.some(i => result.edges.filter(([a]) => a === i).length > limit)) {
    result = solve(true);
  }
  // Eliminate cycles and wasteful detours on the chosen support, as in the reference.
  const {edges} = solve(false, result);
  const network = route({points,edges},energy,rate);
  const peak = Math.max(...network.drain);
  if (!(peak > 0 && peak <= result.peak * (1+1e-6)) ||
      Math.abs(network.received-total) > 1e-6 ||
      sensors.some(i => network.edges.filter(([a]) => a === i).length > limit)) {
    throw new Error('The returned flows failed validation.');
  }
  return {...network, optimal:result.optimal, gap:result.gap, ms:performance.now()-started};
}
