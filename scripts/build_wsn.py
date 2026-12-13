"""Rebuild the browser scenarios with Python 3.12 and gurobipy 13.0.2.

Based on huguryildiz/wsn-opt-python/main.py at e3d4a95. Use flow rates f/T
and minimize peak energy per second (10/T) for equal batteries. At unit
generation a cycle-free flow never needs more than n units on one arc.
"""
import json
import math
import random
from pathlib import Path

import gurobipy as gp


def scenario(env, seed, n, limit):
    rng = random.Random(seed)
    points = [(0, 0)]
    for _ in range(n):
        angle = 2 * math.pi * rng.random()
        radius = 100 * math.sqrt(rng.random())
        points.append((radius * math.cos(angle), radius * math.sin(angle)))

    sensors = range(1, n + 1)
    arcs = [(i, j) for i in sensors for j in range(n + 1) if i != j]
    # Microjoules per data unit to keep coefficients well scaled.
    tx = {(i, j): 0.05 + 0.0001 * math.dist(points[i], points[j]) ** 4 for i, j in arcs}
    with gp.Model(env=env) as model:
        model.Params.MIPGap = 1e-8
        model.Params.Threads = 2
        model.Params.IntFeasTol = 1e-9
        model.Params.FeasibilityTol = 1e-9
        rate = model.addVars(arcs)
        active = model.addVars(arcs, vtype=gp.GRB.BINARY)
        peak = model.addVar()
        for i in sensors:
            incoming = rate.sum('*', i)
            model.addConstr(rate.sum(i, '*') == 1 + incoming)
            model.addConstr(rate.prod(tx, i, '*') + 0.05 * incoming <= peak)
            model.addConstr(active.sum(i, '*') <= limit)
        for a in arcs:
            model.addConstr(rate[a] <= n * active[a])
        model.setObjective(peak)
        model.optimize()
        assert model.Status == gp.GRB.OPTIMAL
        # Break lifetime ties by eliminating wasteful detours and cycles.
        optimum = peak.X
        enabled = model.getAttr("X", active)
        for a in arcs:
            active[a].ub = round(enabled[a])
        peak.ub = optimum * (1 + 1e-8)
        model.setObjective(gp.quicksum((tx[i, j] + (0.05 if j else 0)) * rate[i, j]
                                       for i, j in arcs))
        model.optimize()
        assert model.Status == gp.GRB.OPTIMAL
        edges = [[i, j, rate[i, j].X] for i, j in arcs if rate[i, j].X > 1e-7]
        drain = [0.0] * (n + 1)
        for i, j, flow in edges:
            drain[i] += tx[i, j] * flow
            if j:
                drain[j] += 0.05 * flow
        for i in sensors:
            outgoing = [f for a, b, f in edges if a == i]
            assert len(outgoing) <= limit, (seed,n,limit,outgoing)
            assert abs(sum(outgoing) - sum(f for a, b, f in edges if b == i) - 1) < 1e-6
        assert math.isclose(max(drain), optimum, rel_tol=1e-6)
        return dict(seed=seed, limit=limit, points=points, edges=edges, drain=drain)


if __name__ == '__main__':
    with gp.Env(empty=True) as env:
        env.setParam('OutputFlag', 0)
        env.start()
        # Fixed seeds chosen for legible separation on the diagram.
        cases = [scenario(env, s, n, k) for s in (91, 147, 373)
                 for n in (8, 12, 16) for k in (1, 2, 7)]
    target = Path(__file__).resolve().parents[1] / 'data/wsn.json'
    target.write_text('[\n' + ',\n'.join(map(json.dumps, cases)) + '\n]\n')
