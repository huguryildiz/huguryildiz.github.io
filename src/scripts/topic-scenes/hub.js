/* A hub on the seabed with two quantum memories and three users. The run was computed when the page was made:
   in each slot the hub tries one link, or joins two stored links for a pair of users. Nothing is to scale. */
import { CapsuleGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { clamp, mix, part, random, segments, smooth, swell } from './kit.js';
import { photons } from './photons.js';

const TOP = 1.35, SLOT = .95, LONG = 3.2;                    /* water surface, seconds of a slot, and of a slot that joins two links */
const relief = (x, z) => {
  const calm = Math.min(1, Math.hypot(x, z) / 1.1);
  return -1.62 + calm * (.13 * Math.sin(x * 1.25 + .5) * Math.cos(z * 1.1) + .07 * Math.sin(x * 2.3 - z * 1.7));
};
const USERS = [[-1.75, .55], [-.25, 1.8], [1.95, -.95]];
/* where the run stood when the scene was last drawn: a paused model that comes back into view goes on from there */
let left = null;

export function build(kit, data) {
  const {scene} = kit;
  Object.assign(kit.view, {turn: -.3, tilt: .42, y: -.75, high: 3.1});
  kit.ground(relief, -2.45);
  kit.box(-1.4, TOP);

  const shell = kit.solid(p => p.dark ? '#e4ecf2' : '#fffdf8', {roughness: .4}), steel = kit.solid(p => p.dark ? '#7890a5' : '#54728c', {roughness: .5, metalness: .2});
  const glass = new MeshBasicMaterial({transparent: true, opacity: .25, depthWrite: false});
  kit.paint(p => glass.color.set(p.dark ? '#bfe3f5' : '#7fa6c2'));
  const add = (group, geometry, material, x, y, z) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = material !== glass;
    group.add(mesh);
    return mesh;
  };

  /* ---- hub: a round base with two glass memories ---- */
  const base = relief(0, 0), hub = new Group();
  hub.position.y = base;
  add(hub, new CylinderGeometry(.52, .6, .16, 48), steel, 0, .07, 0);
  add(hub, new CylinderGeometry(.46, .5, .1, 48), shell, 0, .2, 0);
  const cells = [-.2, .2].map(x => {
    add(hub, new CylinderGeometry(.13, .13, .4, 28), glass, x, .46, 0);
    add(hub, new CylinderGeometry(.145, .145, .035, 28), steel, x, .27, 0);
    add(hub, new CylinderGeometry(.145, .145, .035, 28), steel, x, .67, 0);
    return new Vector3(x, base + .46, 0);
  });
  scene.add(hub);
  const heart = new Vector3(0, base + .78, 0);

  /* ---- users: a small housing on a tripod ---- */
  const users = USERS.map(([x, z]) => {
    const group = new Group(), y = relief(x, z);
    group.position.set(x, y, z);
    for (let k = 0; k < 3; k++) {
      const leg = add(group, new CylinderGeometry(.016, .016, .42, 8), steel, .1 * Math.cos(k * 2.09), .18, .1 * Math.sin(k * 2.09));
      leg.rotation.set(-.4 * Math.sin(k * 2.09), 0, .4 * Math.cos(k * 2.09));
    }
    add(group, new CapsuleGeometry(.12, .16, 8, 20), shell, 0, .5, 0);
    add(group, new TorusGeometry(.122, .02, 8, 32).rotateX(Math.PI / 2), steel, 0, .5, 0);
    scene.add(group);
    return new Vector3(x, y + .5, z);
  });
  /* the name stands below the tripod, so it never covers the hub */
  ['A', 'B', 'C'].forEach((t, i) => { const at = users[i].clone().setY(users[i].y - .72); kit.name(t, () => at, 'tm-centre tm-low'); });

  /* ---- links: a stored one joins the hub and a user, a joined one shines between two users above their housings ---- */
  const light = photons(kit), over = users.map(u => u.clone().setY(.12));
  const stored = users.map(() => ({ray: light.ray(.18, .018, .55, .5), near: light.ball(1), far: light.ball(-1)}));
  const pair = {ray: light.ray(.36, .036), a: light.ball(1), b: light.ball(-1)}, flying = light.ball(1);
  const spot = new Vector3(), other = new Vector3();
  /* a thin line shows which user a photon belongs to */
  const strings = segments(2, .5);
  kit.paint(p => strings.material.color.set(p.soft));
  scene.add(strings);

  /* ---- bubbles that make the path to C harder ---- */
  const MOST = 130, next = random(9), bubbles = new InstancedMesh(new SphereGeometry(1, 14, 10), new MeshBasicMaterial({transparent: true, opacity: .42, depthWrite: false}), MOST);
  kit.paint(p => bubbles.material.color.set(p.dark ? '#9fc4dc' : '#6f97b5'));
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 3;
  const seeds = Array.from({length: MOST}, () => [mix(.3, .82, next()), (next() - .5) * .75, next(), .5 + next(), .014 + .03 * next() ** 2]), matrix = new Matrix4();
  scene.add(bubbles);

  const say = kit.name('', () => ({at: words, show: text ? 1 : 0}), 'tm-mark tm-centre'), words = new Vector3(-.6, 1.12, 0);
  let text = '', goal = null, murk = 0, from = 0, clock = 0, rise = 0;

  function bubble() {
    const n = Math.round(MOST * murk), c = users[2];
    bubbles.count = n;
    for (let i = 0; i < n; i++) {
      const [t, off, y, v, r] = seeds[i], h = (y + rise * .11 * v) % 1, x = c.x * t - c.z * off * .45, z = c.z * t + c.x * off * .45, ground = relief(x, z);
      const s = r * Math.min(1, h * 8, (1 - h) * 10);
      bubbles.setMatrixAt(i, matrix.makeScale(s, s, s).setPosition(x + .04 * Math.sin(h * 14 + i), mix(ground, TOP + swell(x, z, kit.shared.uTime.value) - .03, h), z));
    }
    bubbles.instanceMatrix.needsUpdate = true;
  }
  /* one slot: [action, success, ages of the stored links with A, B, C, ages of the pairs] */
  function slot() {
    const run = goal.run, k = Math.floor(clock) % (run.length + 1), t = clock % 1, empty = k === run.length;
    /* between the end of the run and its next start, the hub is empty */
    const [act, won, ...after] = empty ? [-1, 0, 0, 0, 0] : run[k], before = k && !empty ? run[k - 1].slice(2) : [0, 0, 0], join = act > 2;
    /* a try: one photon flies from the hub to a user, or is lost on the way */
    const away = smooth(part(t, 0, .55));
    flying.set(spot.lerpVectors(heart, users[Math.max(0, act) % 3], away * (won ? 1 : .72)), .11, !empty && !join && t < .6 ? 1 - part(t, won ? .52 : .4, .58) : 0);
    /* stored links; an old one is fainter, and the two that the hub joins go out */
    let c = 0;
    stored.forEach((link, u) => {
      const now = t < .55 ? before[u] : after[u], used = join && before[u] > 0 && (u === 0 || u === act - 2), age = used ? before[u] : now;
      const cell = age ? cells[Math.min(1, c++)] : heart, fresh = act === u && won && t >= .55 ? smooth(part(t, .55, .9)) : 1;
      const leaves = used ? 1 - part(t, .16, .3) : before[u] && !after[u] ? 1 - part(t, .35, .54) : 1, strength = age ? mix(1, .4, (age - 1) / (data.keep - 1)) * leaves : 0;
      link.ray.set(cell, users[u], strength, fresh);
      link.near.set(cell, .12, strength);
      link.far.set(users[u], .15, strength * fresh);
    });
    /* a join: the photons of two users rise, and light runs from both until it meets */
    const j = join ? act - 2 : 1, up = smooth(part(t, .14, .36)), out = 1 - part(t, .9, 1), shown = join ? part(t, .14, .22) * out : 0, size = mix(.15, .37, up);
    spot.lerpVectors(users[0], over[0], up); other.lerpVectors(users[j], over[j], up);
    strings.visible = shown > 0;
    strings.material.opacity = .5 * shown;
    strings.put(0, users[0], spot); strings.put(1, users[j], other);
    pair.a.set(spot, size, shown);
    pair.b.set(other, size, shown);
    pair.ray.set(spot, other, join ? out : 0, smooth(part(t, .34, .5)));
    const name = 'ABC'[act], fresh = empty ? 'New run' : act < 3 ? `Trying ${name}${t < .55 ? '' : won ? ': linked' : ': lost'}` : t < .48 ? `Joining A and ${'BC'[act - 3]}` : `A and ${'BC'[act - 3]} entangled`;
    if (fresh !== text) say.textContent = text = fresh;
  }
  return {
    time: 700,
    begin(state) {
      /* the loop starts, and a still picture rests, at the moment when two users are entangled */
      if (!goal) [clock, rise] = left && kit.resting() ? left : [state.run.findIndex(r => r[0] > 2) + .56, 0];
      goal = state;
      from = murk;
    },
    pose(p) { murk = mix(from, clamp((.56 - goal.far) / .36, 0, 1), smooth(p)); bubble(); slot(); if (p === 1 || !p) kit.shadows(); },
    tick(dt) { if (!dt || !goal) return; clock += dt / ((goal.run[Math.floor(clock) % (goal.run.length + 1)]?.[0] ?? 0) > 2 ? LONG : SLOT); rise += dt; left = [clock, rise]; bubble(); slot(); }
  };
}
