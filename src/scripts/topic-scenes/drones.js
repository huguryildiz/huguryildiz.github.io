/* Drones on a grid in the air. Some are lost, and others move so that the network can lose more again. One unit
   is one grid step (100 m); the drones are enlarged. */
import { BoxGeometry, CapsuleGeometry, Color, CylinderGeometry, DoubleSide, Group, Matrix4, Mesh, MeshBasicMaterial, RingGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { distance, RANGE } from '../../lib/research-models/drones.js';
import { pipes } from './gloss.js';
import { mix, part, segments, smooth } from './kit.js';

const AIR = .75, METRE = 100 / 1.04;                       /* height of the flight, and metres in one unit */
const relief = (x, z) => -1.75 + .42 * Math.sin(x * .9 + 1.1) * Math.cos(z * .8 - .4) + .2 * Math.sin(x * 1.9 - z * 1.2) + .07 * Math.cos(z * 3.3 + x * 1.4);
const place = ([i, j]) => new Vector3((j - 2) * 1.04, AIR, (2 - i) * 1.04);
const same = (a, b) => a[0] === b[0] && a[1] === b[1];

export function build(kit, data) {
  const {scene} = kit;
  Object.assign(kit.view, {turn: -.55, tilt: .58, y: -1.27, high: 3.42});
  kit.ground(relief, -2.7);
  const {GONE, many, rod, rods} = pipes(scene);

  /* ---- the grid in the air ---- */
  const net = segments(10, .13), marks = kit.solid(p => p.net, {transparent: true, opacity: .3});
  kit.paint(p => net.material.color.set(p.net));
  for (let k = 0; k < 5; k++) { net.put(k, place([k, 0]), place([k, 4])); net.put(k + 5, place([0, k]), place([4, k])); }
  scene.add(net);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const ring = new Mesh(new TorusGeometry(.055, .007, 6, 28).rotateX(Math.PI / 2), marks);
    ring.position.copy(place([i, j]));
    scene.add(ring);
  }

  /* ---- a drone: a body, four arms and four rotors ---- */
  const turn = (g, y) => g.rotateY(y), arms = [1, 3, 5, 7].map(k => k * Math.PI / 4);
  const hull = mergeGeometries([new CapsuleGeometry(.075, .1, 6, 16).rotateX(Math.PI / 2).scale(1, .7, 1),
    ...arms.map(a => turn(new BoxGeometry(.2, .02, .028).translate(.13, .01, 0), a))].map(g => g.toNonIndexed()));
  const guards = mergeGeometries(arms.map(a => turn(new TorusGeometry(.098, .011, 8, 30).rotateX(Math.PI / 2).translate(.25, .035, 0), a)));
  const discs = mergeGeometries(arms.map(a => turn(new CylinderGeometry(.092, .092, .004, 24).translate(.25, .035, 0), a)));
  const paintHull = kit.solid(p => p.dark ? '#f0f4f7' : '#17395a', {roughness: .4}), paintRing = kit.solid(p => p.dark ? '#a9bccd' : '#4c6f8f', {roughness: .5});
  const dead = kit.solid(p => p.dark ? '#5b6875' : '#a8abab', {roughness: .9});
  const blur = new MeshBasicMaterial({transparent: true, opacity: .28, depthWrite: false, side: DoubleSide});
  kit.paint(p => blur.color.set(p.dark ? '#dceaf5' : '#6d8ba6'));
  const craft = data.drones.map(cell => {
    const group = new Group(), hullMesh = new Mesh(hull, paintHull), guardMesh = new Mesh(guards, paintRing), disc = new Mesh(discs, blur);
    hullMesh.castShadow = guardMesh.castShadow = true;
    group.add(hullMesh, guardMesh, disc);
    group.scale.setScalar(.84);
    scene.add(group);
    return {cell, group, hullMesh, guardMesh, disc, at: place(cell), fall: 0};
  });
  const strings = segments(craft.length, .2);
  kit.paint(p => strings.material.color.set(p.soft));
  scene.add(strings);

  /* ---- a radio link is a rod between two drones; a lost link breaks towards the drone that is left ---- */
  const pairs = craft.flatMap((c, i) => craft.slice(i + 1).map(d => ({c, d, show: 0, works: false, ends: [0, 1], hot: 0})));
  const beams = rods(kit.solid(() => '#fff', {roughness: .35}), pairs.length), blue = new Color(), rust = new Color(), tint = new Color();
  beams.castShadow = true;
  kit.paint(p => { blue.set(p.dark ? '#7db4e0' : p.net); rust.set(p.accent); });
  const THICK = .031, THIN = .019;
  /* packets run along every link that works */
  const packets = many(new SphereGeometry(1, 14, 10), kit.solid(p => p.dark ? '#ffffff' : '#a9d4f5', {roughness: .3}), pairs.length), matrix = new Matrix4();

  /* ---- moves: a dashed way and the empty place ---- */
  const DASH = 9, ways = segments(9 * DASH, 1), empty = kit.solid(p => p.accent);
  kit.paint(p => ways.material.color.set(p.accent));
  scene.add(ways);
  const left = Array.from({length: 9}, () => {
    const ring = new Mesh(new RingGeometry(.15, .175, 40).rotateX(-Math.PI / 2), empty);
    empty.side = DoubleSide;
    ring.visible = false;
    scene.add(ring);
    return ring;
  });

  /* true while the flying drones stay one network after the loss of any one of them */
  function safe(up) {
    const whole = left => {
      const seen = new Set([left[0]]), queue = [left[0]];
      for (const c of queue) pairs.forEach(q => { const o = q.works && (q.c === c ? q.d : q.d === c ? q.c : null); if (o && left.includes(o) && !seen.has(o)) { seen.add(o); queue.push(o); } });
      return seen.size === left.length;
    };
    return whole(up) && up.every(c => whole(up.filter(o => o !== c)));
  }

  let moves = [], hover = 0, firm = true, girth = 1;
  const spot = new Vector3(), foot = new Vector3(), a = new Vector3(), b = new Vector3();
  const lostAt = c => data.lost.findIndex(q => same(q, c.cell));

  function layout() {
    craft.forEach((c, i) => {
      const down = c.fall, ground = relief(c.at.x, c.at.z) + .06;
      spot.copy(c.at);
      spot.y = (c.lift ?? 0) + mix(AIR + .022 * Math.sin(hover * 1.3 + i * 2.4), ground, down * down);
      c.group.position.copy(spot);
      c.group.rotation.set(down * .5, i * .6 + down * .8, down * .35);
      c.hullMesh.material = down > .5 ? dead : paintHull;
      c.guardMesh.material = down > .5 ? dead : paintRing;
      c.disc.visible = down < .5;
      strings.put(i, spot, down > .5 ? spot : foot.set(spot.x, relief(spot.x, spot.z), spot.z));
    });
    pairs.forEach(({c, d, show, works, ends, hot}, k) => {
      const size = show > 0 ? (works ? mix(THIN, THICK, girth) : THIN) * Math.min(1, .4 + show) : 0;
      high(c, a); high(d, b);
      rod(beams, k, spot.lerpVectors(a, b, ends[0]), foot.lerpVectors(a, b, ends[1]), size);
      beams.setColorAt(k, tint.copy(blue).lerp(rust, hot));
      const t = (hover * .55 + k * .37) % 1, r = !works || show < 1 ? 0 : 1.9 * size * Math.min(1, 6 * t, 6 * (1 - t));
      packets.setMatrixAt(k, r > .004 ? matrix.makeScale(r, r, r).setPosition(spot.lerpVectors(a, b, k % 2 ? t : 1 - t)) : GONE);
    });
    packets.instanceMatrix.needsUpdate = beams.instanceMatrix.needsUpdate = beams.instanceColor.needsUpdate = true;
    kit.shadows();
  }
  /* the place of a drone in the air; the links of a falling drone end where it was */
  const high = (c, out) => c.fall > 0 ? out.copy(c.at) : out.copy(c.group.position);
  return {
    time: 3500,
    begin(state) {
      moves = state.moves;
      craft.forEach(c => {
        const k = lostAt(c), move = moves.find(m => same(m[0], c.cell)), lost = k >= 0 && k < state.lost, cell = move ? move[1] : c.cell;
        c.start = c.at.clone();
        c.startFall = c.fall;
        c.next = {lost, cell, at: place(cell)};
        c.home = place(c.cell);
        /* a drone on a long way flies over the others */
        c.hop = move && distance(...move) > 150 ? .5 : 0;
        c.back = c.start.distanceTo(c.home) > 1.5 ? .5 : 0;
        c.startLift = c.lift ?? 0;
      });
    },
    /* every case starts from the whole network: drones fall and their links break, others move, and new links close the gaps */
    pose(p) {
      const home = smooth(part(p, 0, .14)), fall = smooth(part(p, .27, .46)), go = smooth(part(p, .58, .82)), show = smooth(part(p, .5, .62));
      craft.forEach(c => { c.fall = p < .2 ? c.startFall * (1 - home) : c.next.lost ? fall : 0; c.at.lerpVectors(c.start, c.home, home); if (go) c.at.lerpVectors(c.home, c.next.at, go); c.lift = mix(c.startLift, 0, home) + c.back * Math.sin(Math.PI * home) + c.hop * Math.sin(Math.PI * go); });
      let k = 0;
      moves.forEach(([f, t], i) => {
        a.copy(place(f)); b.copy(place(t));
        for (let d = 0; d < DASH; d++) if ((d + .6) / DASH <= show) ways.put(k++, spot.lerpVectors(a, b, d / DASH), foot.lerpVectors(a, b, (d + .55) / DASH));
        left[i].position.copy(a);
      });
      ways.geometry.setDrawRange(0, k * 2);
      left.forEach((r, i) => { r.visible = i < moves.length && show > .1; });
      const snap = smooth(part(p, .26, .4)), broken = p > .24;
      pairs.forEach(q => {
        const {c, d} = q, gone = c.next.lost || d.next.lost;
        q.hot = 0;
        q.ends = [0, 1];
        if (gone && broken) {
          /* the link turns rust and draws back to the drone that is left */
          q.show = distance(c.cell, d.cell) <= RANGE ? 1 - part(p, .38, .42) : 0;
          q.hot = part(p, .24, .28);
          q.ends = c.next.lost && d.next.lost ? [snap / 2, 1 - snap / 2] : c.next.lost ? [snap, 1] : [0, 1 - snap];
        } else {
          /* two flying drones have a link while they are in range; it closes over the last metres */
          const near = part(-METRE * Math.hypot(c.at.x - d.at.x, c.at.z - d.at.z), -RANGE, 8 - RANGE);
          q.show = near * part(-Math.max(c.fall, d.fall), -.1, 0);
          q.ends = [0, q.show];
        }
        q.works = q.show > 0 && !(gone && broken);
      });
      firm = safe(craft.filter(c => !(c.next.lost && broken) && c.fall < .1));
      if (p === 1) girth = +firm;
      layout();
    },
    tick(dt) { if (dt) { hover += dt; girth += (firm - girth) * Math.min(1, 7 * dt); layout(); } }
  };
}
