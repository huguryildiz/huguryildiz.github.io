import assert from 'node:assert/strict';
import test from 'node:test';
import cases from '../data/wsn.json' with { type: 'json' };
import { route } from '../src/scripts/wsn-routing.js';

test('Uniform routing reproduces stored energy costs', () => {
  for (const scenario of cases) {
    const {points} = scenario;
    const {drain} = route(scenario, points.map(() => 1), points.map((_, i) => i ? 1 : 0));
    scenario.drain.forEach((cost, i) => assert.ok(Math.abs(cost - drain[i]) <= 1e-6 * Math.max(1, cost)));
  }
});

test('Individual rates conserve flow and battery changes only affect normalized drain', () => {
  for (const scenario of cases) {
    const rate = scenario.points.map((_, i) => i ? i % 10 + 1 : 0);
    const energy = scenario.points.map((_, i) => i + 1);
    const {edges, drain, received} = route(scenario, energy, rate);
    const uniform = route(scenario, energy.map(() => 1), rate);
    assert.deepEqual(edges, uniform.edges);
    assert.ok(Math.abs(received - rate.reduce((x,y) => x+y)) < 1e-8);
    const balance = [...rate];
    for (const [i,j,f] of edges) {
      balance[i] -= f;
      balance[j] += f;
    }
    for (let i=1; i<rate.length; i++) {
      assert.ok(Math.abs(balance[i]) < 1e-8);
      assert.ok(Math.abs(drain[i]*energy[i] - uniform.drain[i]) < 1e-8);
    }
  }
});

import loadHighs from 'highs';
import { optimize } from '../src/scripts/wsn-optimize.js';
const highs = await loadHighs();

test('HiGHS matches all Gurobi reference lifetimes', () => {
  for (const scenario of cases) {
    const {points,limit} = scenario;
    const result = optimize(highs, {points,limit,energy:points.map(() => 10),rate:points.map((_,i) => i ? 1 : 0)});
    assert.ok(result.optimal);
    assert.ok(Math.abs(Math.max(...scenario.drain) / (10 * Math.max(...result.drain)) - 1) < 1e-6);
  }
});

test('A weaker relay changes the optimal route', () => {
  const input = {points:[[0,0],[50,0],[100,0]], energy:[0,10,10], rate:[0,1,1], limit:1};
  const uniform = optimize(highs,input);
  assert.ok(uniform.edges.some(([i,j]) => i===2 && j===1));
  input.energy[1] = 1;
  const changed = optimize(highs,input);
  assert.ok(changed.edges.some(([i,j]) => i===2 && j===0));
  assert.ok(Math.max(...changed.drain) < Math.max(...route(uniform,input.energy,input.rate).drain));
});

test('Intermediate sizes, link caps and nonuniform inputs conserve traffic', () => {
  const sample = cases.find(s => s.points.length === 17);
  for (let n=8; n<=16; n++) {
    const points = sample.points.slice(0,n+1);
    const limit = 1 + n%7;
    const rate = points.map((_,i) => i ? (i%10)+.5 : 0);
    const energy = points.map((_,i) => i+1);
    const result = optimize(highs,{points,limit,rate,energy});
    assert.ok(result.optimal);
    assert.ok(Math.abs(result.received-rate.reduce((a,b) => a+b))<1e-6);
    for (let i=1; i<=n; i++) {
      assert.ok(result.edges.filter(([a]) => a===i).length <= limit);
    }
  }
});

import {layout, position} from '../src/scripts/wsn-position.js';

test('Dragging respects the field radius and keeps nodes separate', () => {
  const points = [[0,0],[35,10],[-30,0]];
  assert.deepEqual(position(points,1,120,160), [60,80]);
  assert.equal(position(points,0,60,0),null);
  assert.equal(position(points,1,5,0),null);
  assert.equal(position(points,1,-35,0),null);
  const edited = layout(points, [null,[-30,0]], 2);
  assert.deepEqual(edited[1],[-30,0]);
  assert.ok(Math.hypot(edited[2][0]+30,edited[2][1])>=18);
  assert.deepEqual(layout(points,[],2),points);
});

test('Moving a sensor changes the optimized route without changing the seed', () => {
  const seed = [[0,0],[50,0],[100,0]];
  const input = {energy:[0,10,10],rate:[0,1,1],limit:1};
  const before = optimize(highs,{...input,points:seed});
  const after = optimize(highs,{...input,points:layout(seed,[null,[-50,0]],2)});
  assert.ok(before.edges.some(([a,b]) => a===2 && b===1));
  assert.ok(after.edges.some(([a,b]) => a===2 && b===0));
  assert.ok(Math.max(...after.drain)>Math.max(...before.drain));
  assert.deepEqual(seed[1],[50,0]);
});
