/* A network flow that stands on the page itself. Rust is what happens: the packets of the users and a broken relay.
   Blue is what the model decides: the stations that are on, and the links that carry the packets. */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshPhysicalMaterial, PlaneGeometry, PMREMGenerator, ShadowMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LINKS, RELAYS, STATIONS, USERS } from '../../lib/research-models/flow.js';
import { mix, part, segments, smooth } from './kit.js';

const FLOOR = -.75, COIN = .085, PORT = .17;                 /* floor, height of one packet in a stack, height of a link end */
const ALONG = 26, ROUND = 9, GAP = .8, SPEED = .5;           /* parts of a tube; distance of packets at flow 1; units per second */
const HIGH = 1.08, SHORT = .3;                               /* mast of a station that is on, and its share when it is off */
const first = USERS.length, last = first + RELAYS.length;

export function build(kit) {
  const {scene} = kit;
  Object.assign(kit.view, {turn: -.34, tilt: .6, y: -.4, wide: 2.5, high: 1.86});
  const add = (group, geometry, material, x, y, z) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const many = (geometry, material, count) => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };

  /* the light of a small studio, mirrored softly in the lacquer */
  const studio = new PMREMGenerator(kit.renderer), room = new RoomEnvironment();
  scene.environment = studio.fromScene(room, .05).texture;
  kit.paint(p => { scene.environmentIntensity = p.dark ? .42 : .3; });
  room.dispose();
  studio.dispose();
  const lacquer = (pick, extra = {}) => { const m = new MeshPhysicalMaterial({roughness: .5, clearcoat: .85, clearcoatRoughness: .22, fog: false, ...extra}); if (pick) kit.paint(p => m.color.set(pick(p))); return m; };

  /* ---- no ground: the page takes the shadows ---- */
  const shade = new ShadowMaterial({transparent: true}), page = new Mesh(new PlaneGeometry(16, 16).rotateX(-Math.PI / 2), shade);
  kit.paint(p => { shade.color.set(p.dark ? '#000309' : '#12314e'); shade.opacity = p.dark ? .5 : .17; });
  page.position.y = FLOOR;
  page.receiveShadow = true;
  scene.add(page);

  /* ---- all links that the model may use ---- */
  const places = [...USERS, ...RELAYS, ...STATIONS].map(([x, z]) => new Vector3(x, FLOOR, z));
  const may = segments(LINKS.length, .5);
  kit.paint(p => may.material.color.set(p.dark ? '#5a7086' : '#aab4ba'));
  LINKS.forEach(([i, j], k) => may.put(k, places[i].clone().setY(FLOOR + .006), places[j].clone().setY(FLOOR + .006)));
  scene.add(may);

  /* ---- users: a stack with one coin for each packet ---- */
  const MOST = 5, coins = many(new CylinderGeometry(.135, .135, COIN * .8, 32), lacquer(p => p.accent), USERS.length * MOST);
  coins.castShadow = true;
  const feet = lacquer(p => p.dark ? '#7d93a7' : '#c3cacd');
  places.slice(0, first).forEach(p => add(scene, new CylinderGeometry(.19, .2, .035, 40), feet, p.x, FLOOR + .018, p.z));

  /* ---- relays and stations; each one has its own colour, because the plan changes it ---- */
  const net = new Color(), rest = new Color(), rust = new Color();
  const own = () => lacquer();
  const relays = places.slice(first, last).map(p => {
    const group = new Group(), paint = own();
    group.position.copy(p);
    add(group, new CylinderGeometry(.2, .215, .075, 40), paint, 0, .038, 0);
    add(group, new CylinderGeometry(.125, .125, .06, 32), paint, 0, .105, 0);
    scene.add(group);
    return {group, paint, used: 0, broken: 0};
  });
  const stations = places.slice(last).map(p => {
    const group = new Group(), paint = own(), mast = new Group(), head = new Group();
    group.position.copy(p);
    add(group, new CylinderGeometry(.3, .32, .08, 48), paint, 0, .04, 0);
    const ring = add(group, new TorusGeometry(.42, .011, 8, 72).rotateX(Math.PI / 2), paint, 0, .012, 0);
    /* three legs lean to the top, with two frames between them */
    for (let k = 0; k < 3; k++) {
      const a = k * 2.0944 + .5, foot = new Vector3(.17 * Math.cos(a), 0, .17 * Math.sin(a)), tip = new Vector3(.035 * Math.cos(a), HIGH, .035 * Math.sin(a)), way = tip.clone().sub(foot);
      const leg = add(mast, new CylinderGeometry(.013, .018, way.length(), 10), paint, 0, 0, 0);
      leg.position.copy(foot).addScaledVector(way, .5);
      leg.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), way.normalize());
    }
    [.3, .58, .82].forEach(t => add(mast, new TorusGeometry(mix(.17, .035, t), .008, 6, 3).rotateX(Math.PI / 2).rotateY(-.5), paint, 0, HIGH * t, 0));
    mast.position.y = .08;
    for (let k = 0; k < 3; k++) {
      const a = k * 2.0944 + .5, panel = add(head, new BoxGeometry(.03, .27, .1), paint, .105 * Math.cos(a), .02, .105 * Math.sin(a));
      panel.rotation.y = -a;
    }
    add(head, new CylinderGeometry(.03, .03, .2, 16), paint, 0, 0, 0);
    add(head, new SphereGeometry(.034, 16, 12), paint, 0, .2, 0);
    group.add(mast, head);
    scene.add(group);
    return {group, paint, mast, head, ring, on: 0};
  });

  /* ---- the flow: a clear tube on every used link, with packets in it ---- */
  const at = new Float32Array(LINKS.length * (ALONG + 1) * ROUND * 3), up = new Float32Array(at.length), index = [];
  LINKS.forEach((_, k) => {
    const base = k * (ALONG + 1) * ROUND;
    for (let i = 0; i < ALONG; i++) for (let r = 0; r < ROUND; r++) {
      const a = base + i * ROUND + r, b = base + i * ROUND + (r + 1) % ROUND;
      index.push(a, a + ROUND, b, b, a + ROUND, b + ROUND);
    }
  });
  const shape = new BufferGeometry().setAttribute('position', new BufferAttribute(at, 3)).setAttribute('normal', new BufferAttribute(up, 3));
  shape.setIndex(index);
  const glass = lacquer(p => p.dark ? '#6fa9d8' : '#6d9cc4', {roughness: .15, transparent: true, opacity: .42, depthWrite: false}), tubes = new Mesh(shape, glass);
  tubes.frustumCulled = false;
  tubes.castShadow = true;
  tubes.renderOrder = 2;
  scene.add(tubes);
  const packets = many(new SphereGeometry(.054, 16, 12), lacquer(p => p.accent), 260);

  const ways = LINKS.map(([i, j]) => ({a: new Vector3(), bow: new Vector3(), b: places[j].clone().setY(FLOOR + PORT), long: places[i].distanceTo(places[j])}));
  const spot = (w, t, out) => out.copy(w.a).multiplyScalar((1 - t) * (1 - t)).addScaledVector(w.bow, 2 * t * (1 - t)).addScaledVector(w.b, t * t);
  const slope = (w, t, out) => out.copy(w.bow).sub(w.a).multiplyScalar(1 - t).addScaledVector(q.copy(w.b).sub(w.bow), t).normalize();

  /* ---- names ---- */
  const crowd = new Vector3(-2.15, FLOOR, 1.75);
  kit.name('Users', () => crowd, 'tm-centre tm-low');
  const signs = stations.map(() => new Vector3()), words = stations.map((_, s) => kit.name('', () => signs[s], 'tm-centre'));
  const trouble = new Vector3(), alarm = kit.name('Relay fails', () => ({at: trouble, show: Math.max(...relays.map(r => r.broken))}), 'tm-centre tm-mark');

  const matrix = new Matrix4(), c = new Vector3(), d = new Vector3(), q = new Vector3(), side = new Vector3(), over = new Vector3(), Y = new Vector3(0, 1, 0);
  let goal = null, from = null, now = {load: USERS.map(() => 0), flow: LINKS.map(() => 0), on: STATIONS.map(() => 0), broken: RELAYS.map(() => 0), used: RELAYS.map(() => 0)}, show = LINKS.map(() => 1), clock = 0;

  function layout() {
    /* a coin lands on its stack when the traffic grows */
    now.load.forEach((n, u) => {
      for (let k = 0; k < MOST; k++) {
        const t = part(n, k, k + 1), s = Math.min(1, t * 3);
        coins.setMatrixAt(u * MOST + k, matrix.makeScale(s, s, s).setPosition(places[u].x, FLOOR + .035 + COIN * (k + .5) + .5 * (1 - t) ** 2, places[u].z));
      }
    });
    coins.instanceMatrix.needsUpdate = true;
    relays.forEach((r, k) => {
      r.used = now.used[k];
      r.broken = now.broken[k];
      r.paint.color.copy(rest).lerp(net, r.used).lerp(rust, r.broken);
      r.group.rotation.set(.2 * r.broken, 0, -.34 * r.broken);
      r.group.position.y = FLOOR + .05 * r.broken;
      if (r.broken > .01) trouble.copy(r.group.position).setY(FLOOR + .5);
    });
    stations.forEach((s, k) => {
      const on = now.on[k], size = mix(SHORT, 1, on);
      s.paint.color.copy(rest).lerp(net, on);
      s.mast.scale.y = size;
      s.head.position.y = .08 + HIGH * size;
      s.ring.scale.setScalar(mix(.72, 1, on));
      const word = `${'ABC'[k]} ${on > .5 ? 'on' : 'off'}`;
      if (words[k].textContent !== word) { words[k].textContent = word; words[k].classList.toggle('tm-net', on > .5); }
      signs[k].copy(s.group.position).setY(FLOOR + .08 + HIGH * size + .42);
    });
    LINKS.forEach(([i], k) => {
      const w = ways[k], f = now.flow[k], r = .022 * Math.min(1, f) + .0036 * f;
      w.a.copy(places[i]).setY(FLOOR + (i < first ? .06 + COIN * now.load[i] : PORT));
      w.bow.copy(w.a).lerp(w.b, .5).setY(Math.max(w.a.y, w.b.y) + .2 + .2 * w.long);
      for (let n = 0; n <= ALONG; n++) {
        const t = n / ALONG;
        spot(w, t, c);
        slope(w, t, d);
        side.crossVectors(d, Y).normalize();
        over.crossVectors(side, d);
        for (let m = 0; m < ROUND; m++) {
          const a = 2 * Math.PI * m / ROUND, x = Math.cos(a), y = Math.sin(a), v = 3 * ((k * (ALONG + 1) + n) * ROUND + m);
          for (const [e, s, o, p] of [[0, side.x, over.x, c.x], [1, side.y, over.y, c.y], [2, side.z, over.z, c.z]]) { up[v + e] = x * s + y * o; at[v + e] = p + r * up[v + e]; }
        }
      }
    });
    shape.attributes.position.needsUpdate = shape.attributes.normal.needsUpdate = true;
    kit.shadows();
    stream();
  }
  /* packets keep one speed, so a link with twice the flow has them twice as close */
  function stream() {
    let n = 0;
    ways.forEach((w, k) => {
      const f = Math.round(show[k] < 0 ? from.flow[k] : goal?.flow[k] ?? 0), size = Math.abs(show[k]);
      if (!f || size < .02) return;
      const count = Math.max(1, Math.round(w.long * 1.12 * f / GAP));
      for (let m = 0; m < count && n < 260; m++) {
        const t = (m + (clock * SPEED * f / GAP) % 1) / count, s = size * Math.min(1, 9 * t, 9 * (1 - t));
        packets.setMatrixAt(n++, matrix.makeScale(s, s, s).setPosition(spot(w, t, c)));
      }
    });
    packets.count = n;
    packets.instanceMatrix.needsUpdate = true;
  }
  return {
    time: 2100,
    begin(state) {
      from = {load: [...now.load], flow: [...now.flow], on: [...now.on], broken: [...now.broken], used: [...now.used]};
      goal = {...state, off: RELAYS.map((_, r) => +(state.broken === first + r)), used: RELAYS.map((_, r) => +LINKS.some((l, k) => l[1] === first + r && state.flow[k] > 0))};
    },
    /* first something happens, then the model decides about the stations, then the packets take their links */
    pose(p) {
      const event = smooth(part(p, 0, .3)), decide = smooth(part(p, .26, .6)), route = smooth(part(p, .42, .82)), blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
      now.load = blend(from.load, goal.load, event);
      now.broken = blend(from.broken, goal.off, event);
      now.on = blend(from.on, goal.on, decide);
      now.used = blend(from.used, goal.used, route);
      /* links of the broken relay empty at once and other old links with the decision; then the new ones fill.
         Old packets leave before the new ones come; a negative sign marks the old ones */
      LINKS.forEach((l, k) => {
        const a = from.flow[k], b = goal.flow[k], cut = goal.broken !== null && l.includes(goal.broken);
        now.flow[k] = mix(a, b, b ? a ? route : smooth(part(p, .5, .84)) : smooth(cut ? part(p, .06, .24) : part(p, .26, .46)));
        show[k] = a === b ? 1 : p < .6 ? part(p, cut ? .16 : .42, cut ? .04 : .26) * -1 : part(p, .66, .9);
      });
      layout();
    },
    tick(dt) { if (dt) { clock += dt; stream(); } },
    dress(p) { net.set(p.dark ? '#7db4e0' : p.net); rest.set(p.dark ? '#4a5c6d' : '#b3bdc2'); rust.set(p.accent); layout(); }
  };
}
