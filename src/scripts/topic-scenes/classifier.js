/* A wireless network on the floor and a neural network in a cloud above it. The traffic of the radios goes up into the
   cloud, and the choice of a relay comes down. Blue runs forward; rust is the error that runs back and changes the weights. */
import { BoxGeometry, Color, CylinderGeometry, Group, LatheGeometry, Matrix4, Mesh, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BASE, LAYERS, MOST, RADIOS, RELAYS, forward } from '../../lib/research-models/classifier.js';
import { cloud } from './cloud.js';
import { gloss } from './gloss.js';
import { mix, part, segments, smooth } from './kit.js';

const FLOOR = -2.1, TALL = 1.3;                              /* floor, and height of the tower */
const WAVE = 2300, BACK = 1150;                              /* milliseconds of one wave forward, and of one wave back */
const DOTS = 15;                                             /* dashes in one curved line */
/* part of the wave in which each group of lines carries its pulses: radios, three layers of weights, the choice */
const AHEAD = [[0, .2], [.16, .4], [.36, .6], [.56, .78], [.8, 1]], BEHIND = [null, [.62, 1], [.31, .69], [0, .38], null];
/* places of the neurons, layer by layer */
const SPOTS = LAYERS.map((n, l) => Array.from({length: n}, (_, k) =>
  l === 0 ? new Vector3(-2.2 + .08 * k, 1.72 - .39 * k, -.3) : l === 1 ? new Vector3(-.95, 1.88 - .54 * (k >> 1), k % 2 ? .25 : -.8)
    : l === 2 ? new Vector3(.4, 1.72 - .62 * (k >> 1), k % 2 ? .25 : -.75) : new Vector3(1.6 - .06 * k, 1.66 - .57 * k, -.25)));
/* the cloud: round puffs [x, y, z, radius] over a flat base */
const PUFFS = [[-1.95, .95, -.3, 1], [-1.15, 1.42, -.35, 1.08], [.1, 1.62, -.35, 1.12], [1.3, 1.33, -.3, 1.05], [2.15, .85, -.25, .88], [-.9, .7, -.2, 1.05], [.3, .7, -.2, 1.1], [1.3, .7, -.2, .95]];

export function build(kit, data) {
  const {scene} = kit, shine = gloss(kit), {lacquer, rod, GONE} = shine;
  Object.assign(kit.view, {turn: -.3, tilt: .26, y: .06, wide: 3.25, high: 2.7});
  shine.page(FLOOR, .15, .5);
  const add = (group, geometry, material, x, y, z) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  /* ---- the wireless network ---- */
  const floor = ([x, z], y = 0) => new Vector3(x, FLOOR + y, z), matrix = new Matrix4(), up = new Vector3(0, 1, 0);
  const stick = (group, paint, a, b, r, thin = r) => {
    const way = b.clone().sub(a), mesh = add(group, new CylinderGeometry(thin, r, way.length(), 12), paint, 0, 0, 0);
    mesh.position.copy(a).addScaledVector(way, .5);
    mesh.quaternion.setFromUnitVectors(up, way.normalize());
    return mesh;
  };
  const V = (x, y, z) => new Vector3(x, y, z), foot = lacquer(p => p.dark ? '#7d93a7' : '#c3cacd');

  /* radios: a case with an antenna, and one lit bar for each packet of a round */
  const shell = lacquer(p => p.dark ? '#5d80a0' : '#2f5b84'), rubber = lacquer(p => p.dark ? '#c4d6e6' : '#25384a', {clearcoat: .3}), glass = lacquer(p => p.dark ? '#16283a' : '#16324c', {roughness: .25});
  const meter = shine.many(new BoxGeometry(.19, .052, .02), lacquer(null, {clearcoat: .4}), RADIOS.length * MOST);
  const tips = RADIOS.map((place, i) => {
    const group = new Group(), at = floor(place);
    group.position.copy(at);
    add(group, new RoundedBoxGeometry(.36, .56, .2, 4, .055), shell, 0, .29, 0);
    add(group, new RoundedBoxGeometry(.25, .4, .02, 3, .01), glass, 0, .28, .1);
    add(group, new CylinderGeometry(.045, .05, .07, 20), rubber, -.1, .6, 0);
    stick(group, rubber, V(-.1, .62, 0), V(-.1, 1.02, 0), .026, .018);
    add(group, new SphereGeometry(.027, 14, 10), rubber, -.1, 1.03, 0);
    add(group, new CylinderGeometry(.034, .034, .05, 18), rubber, .1, .585, 0);
    scene.add(group);
    for (let k = 0; k < MOST; k++) meter.setMatrixAt(i * MOST + k, matrix.makeTranslation(at.x, at.y + .13 + .075 * k, at.z + .112));
    return at.clone().add(V(-.1, 1.05, 0));
  });
  /* relays: a box with two antennas on a stand; the chosen one takes the colour of the choice */
  const relays = RELAYS.map(place => {
    const group = new Group(), paint = lacquer(), at = floor(place);
    group.position.copy(at);
    for (let k = 0; k < 3; k++) { const a = k * 2.0944 + .5; stick(group, paint, V(.2 * Math.cos(a), 0, .2 * Math.sin(a)), V(0, .42, 0), .016, .013); }
    stick(group, paint, V(0, .38, 0), V(0, .52, 0), .022);
    add(group, new RoundedBoxGeometry(.32, .2, .17, 4, .04), paint, 0, .6, 0);
    for (const side of [-1, 1]) { stick(group, paint, V(.1 * side, .68, 0), V(.17 * side, 1, 0), .018, .013); add(group, new SphereGeometry(.022, 12, 10), paint, .17 * side, 1.01, 0); }
    const ring = add(group, new TorusGeometry(.32, .012, 8, 64).rotateX(Math.PI / 2), paint, 0, .014, 0);
    scene.add(group);
    return {at, group, paint, ring, top: floor(place, 1)};
  });
  /* base station: a lattice tower with panels and a dish */
  {
    const tower = new Group(), paint = lacquer(p => p.dark ? '#7db4e0' : p.net), corner = (k, t) => { const a = k * Math.PI / 2 + .55, r = mix(.27, .065, t); return V(r * Math.cos(a), TALL * t, r * Math.sin(a)); };
    tower.position.copy(floor(BASE));
    for (let k = 0; k < 4; k++) {
      stick(tower, paint, corner(k, 0), corner(k, 1), .021, .014);
      [0, .27, .5, .7, .86].forEach((t, n, all) => {
        const next = all[n + 1] ?? 1;
        stick(tower, paint, corner(k, next), corner(k + 1, next), .009);
        stick(tower, paint, n % 2 ? corner(k, t) : corner(k + 1, t), n % 2 ? corner(k + 1, next) : corner(k, next), .008);
      });
    }
    for (let k = 0; k < 3; k++) { const a = k * 2.0944 + 1.1, panel = add(tower, new RoundedBoxGeometry(.1, .32, .045, 3, .015), paint, .14 * Math.cos(a), TALL + .1, .14 * Math.sin(a)); panel.rotation.y = Math.PI / 2 - a; }
    stick(tower, paint, V(0, TALL, 0), V(0, TALL + .5, 0), .02, .01);
    const dish = add(tower, new LatheGeometry(Array.from({length: 9}, (_, k) => new Vector2(.015 * k, .0052 * k * k * .25)), 28).rotateX(Math.PI / 2), foot, -.09, TALL * .68, .14);
    dish.material = foot.clone();
    dish.material.side = 2;
    kit.paint(p => dish.material.color.set(p.dark ? '#c4d6e6' : '#dfe5e8'));
    dish.rotation.y = -.7;
    add(tower, new RoundedBoxGeometry(.24, .26, .2, 3, .025), foot, -.36, .13, .2);
    scene.add(tower);
  }
  const mast = floor(BASE, TALL + .28);
  /* every hop that the network could use is a thin line; the hops of the chosen relay carry waves */
  const may = segments(RELAYS.length * (RADIOS.length + 1), .3);
  kit.paint(p => may.material.color.set(p.dark ? '#5a7086' : '#9aa7af'));
  relays.forEach((g, k) => { tips.forEach((a, i) => may.put(k * (RADIOS.length + 1) + i, a, g.top)); may.put(k * (RADIOS.length + 1) + RADIOS.length, g.top, mast); });
  scene.add(may);
  const air = [kit.links(p => p.dark ? '#a9d3f2' : p.net), kit.links(p => p.accent)];
  let heard = -1;
  const talk = k => {
    if (heard === k) return;
    heard = k;
    air.forEach(set => set.set([...tips.map((a, i) => ({a, b: relays[k].top, w: .4 + .6 * data.traffic[i] / MOST})), {a: relays[k].top, b: mast, w: 1}]));
  };
  cloud(kit, PUFFS, -.28);

  /* ---- neurons, and one rod for each weight ---- */
  const cells = SPOTS.flatMap((list, l) => list.map((at, k) => ({at, l, k})));
  const balls = shine.many(new SphereGeometry(1, 32, 22), lacquer(), cells.length);
  const links = [1, 2, 3].flatMap(l => SPOTS[l].flatMap((b, k) => SPOTS[l - 1].map((a, i) => ({l, k, i, a, b, lag: ((k * 7 + i * 3) % 5) / 5}))));
  const wires = shine.rods(lacquer(null, {clearcoat: 0, roughness: .7}), links.length);
  /* dashed lines: the traffic goes up from each radio to its input, and the choice comes down to a relay */
  const bend = (a, m, b) => t => new Vector3().copy(a).multiplyScalar((1 - t) ** 2).addScaledVector(m, 2 * t * (1 - t)).addScaledVector(b, t * t);
  const feeds = tips.map((a, i) => bend(a, V(mix(a.x, SPOTS[0][i].x, .35) - .3 + .1 * i, mix(a.y, SPOTS[0][i].y, .6), mix(a.z, -.3, .4)), SPOTS[0][i]));
  const curves = shine.rods(lacquer(null, {clearcoat: 0, roughness: .7}), (RADIOS.length + 1) * DOTS);
  const pulses = shine.many(new SphereGeometry(1, 14, 10), lacquer(), links.length + RADIOS.length + 1);

  /* ---- the answer: a bar for the chance of each relay, and a ring around the answer of the exact model ---- */
  const bars = shine.rods(lacquer(), 3), ring = new Mesh(new TorusGeometry(.205, .019, 12, 56), lacquer());
  scene.add(ring);
  const names = SPOTS[3].map(spot => { const at = V(2.2, spot.y, spot.z), el = kit.name('', () => ({at, show: now.shown})); el.style.background = 'none'; return el; });
  RELAYS.forEach((g, k) => { const at = floor(g, 1.2); kit.name('ABC'[k], () => at, 'tm-centre tm-low'); });
  const net = new Color(), rest = new Color(), rust = new Color(), pale = new Color(), idle = new Color(), lit = new Color(), dim = new Color(), mixed = new Color();
  const now = {stage: data.stages.length - 1, shown: 1, pick: data.right, on: 1, wrong: 0, fault: 0}, last = data.stages.length - 1;
  let from = {...now}, goal = {step: 'after'}, clock = 0, back = false, weights = data.stages[last].weights, values = forward(weights, data.traffic), most = 1;

  /* weights between two stored moments of the training */
  function think() {
    const k = Math.min(last - 1, Math.floor(now.stage)), t = now.stage - k, [a, b] = [data.stages[k].weights, data.stages[k + 1].weights];
    weights = a.map((layer, l) => layer.map((row, j) => row.map((v, i) => mix(v, b[l][j][i], t))));
    values = forward(weights, data.traffic);
  }
  most = Math.max(...data.stages[last].weights.flat(2).map(Math.abs));
  /* change of each weight between one stored moment of the training and the next */
  const jumps = data.stages.slice(1).map(({weights: w}, k) => links.map(c => Math.abs(w[c.l - 1][c.k][c.i] - data.stages[k].weights[c.l - 1][c.k][c.i]))), leap = Math.max(...jumps.flat());

  function layout() {
    think();
    links.forEach((c, k) => {
      const w = Math.abs(weights[c.l - 1][c.k][c.i]) / most;
      rod(wires, k, c.a, c.b, .004 + .024 * w);
      wires.setColorAt(k, mixed.copy(pale).lerp(net, Math.min(1, .1 + 1.5 * w)));
    });
    wires.instanceMatrix.needsUpdate = wires.instanceColor.needsUpdate = true;
    SPOTS[3].forEach((at, k) => {
      const chance = values[3][k] * now.shown, right = k === data.right, a = at.clone().add(new Vector3(.19, 0, 0)), b = a.clone().add(new Vector3(.02 + .5 * chance, 0, 0));
      rod(bars, k, a, b, .05);
      bars.setColorAt(k, mixed.copy(rest).lerp(k === now.pick ? (right ? net : rust) : rest, now.shown));
      const text = `${'ABC'[k]} ${Math.round(100 * values[3][k])}%`;
      if (names[k].textContent !== text) names[k].textContent = text;
      names[k].classList.toggle('tm-net', k === now.pick && right);
      names[k].classList.toggle('tm-mark', k === now.pick && !right);
    });
    bars.instanceMatrix.needsUpdate = bars.instanceColor.needsUpdate = true;
    ring.position.copy(SPOTS[3][data.right]);
    ring.scale.setScalar(Math.max(now.fault, 1e-4));
    ring.material.color.copy(rust).lerp(net, now.pick === data.right ? 1 : 0);
    relays.forEach((g, k) => {
      const on = k === now.pick ? now.on : 0;
      g.paint.color.copy(idle).lerp(k === data.right ? net : rust, on);
      g.ring.scale.setScalar(mix(.6, 1, on));
    });
    talk(now.pick);
    air.forEach((set, k) => { set.show.value = (now.pick === data.right) === (k === 0) ? now.on : 0; });
    RADIOS.forEach((_, i) => { for (let k = 0; k < MOST; k++) meter.setColorAt(i * MOST + k, k < data.traffic[i] ? lit : dim); });
    meter.instanceColor.needsUpdate = true;
    const drop = bend(SPOTS[3][now.pick], V(2.1, -.1, .1), relays[now.pick].top.clone().add(V(0, .08, 0)));
    lines = [...feeds.map(f => ({f, r: .011, show: 1, c: net})), {f: drop, r: .017, show: now.on, c: now.pick === data.right ? net : rust}];
    lines.forEach(({f, r, show, c}, k) => {
      for (let n = 0; n < DOTS; n++) {
        rod(curves, k * DOTS + n, f(n / DOTS * show), f((n + .55) / DOTS * show), show > .02 ? r : 0);
        curves.setColorAt(k * DOTS + n, mixed.copy(pale).lerp(c, .6));
      }
    });
    curves.instanceMatrix.needsUpdate = curves.instanceColor.needsUpdate = true;
    kit.shadows();
    stream();
  }
  let lines = [];
  /* a wave of pulses: forward in blue with the size of each signal, back in rust with the size of each change */
  function stream() {
    /* one wave forward, or two back while the weights change; then the picture rests on the answer */
    const long = back ? BACK : WAVE, w = clock < WAVE ? clock / long % 1 : 2, plan = back ? BEHIND : AHEAD, jump = jumps[Math.min(last - 1, Math.floor(now.stage))];
    const put = (k, at, r, c) => { r > .004 ? pulses.setMatrixAt(k, matrix.makeScale(r, r, r).setPosition(at)) : pulses.setMatrixAt(k, GONE); pulses.setColorAt(k, c); };
    const run = (span, lag) => { const t = part(w, span[0] + .04 * lag, span[1]); return {t, r: Math.min(1, 7 * t, 7 * (1 - t))}; }, spot = new Vector3();
    links.forEach((c, k) => {
      const {t, r} = run(plan[c.l], c.lag), size = back ? jump[k] / leap : Math.abs(weights[c.l - 1][c.k][c.i] * values[c.l - 1][c.i]) / most;
      put(k, back ? spot.lerpVectors(c.b, c.a, t) : spot.lerpVectors(c.a, c.b, t), r * (.026 + .055 * Math.min(1, 1.8 * size)), back ? rust : net);
    });
    lines.forEach(({f, show, c}, k) => {
      const rise = k < RADIOS.length, {t, r} = run(rise ? AHEAD[0] : AHEAD[4], 0);
      put(links.length + k, f(t * show), back ? 0 : r * show * (rise ? .03 + .01 * data.traffic[k] : .075), c);
    });
    pulses.instanceMatrix.needsUpdate = pulses.instanceColor.needsUpdate = true;
    /* a neuron swells for a moment when the wave arrives */
    cells.forEach(({at, l, k}, n) => {
      const hit = back ? (l ? BEHIND[l]?.[0] ?? 0 : 1) : AHEAD[l][1], beat = Math.max(0, 1 - Math.abs(w - hit) / .07), v = l === 3 ? values[3][k] : Math.abs(values[l][k]), s = (l === 3 ? .135 : .105) * (1 + .28 * beat);
      balls.setMatrixAt(n, matrix.makeScale(s, s, s).setPosition(at));
      mixed.copy(rest).lerp(net, .15 + .85 * v);
      if (l === 3) mixed.copy(rest).lerp(k === data.right ? net : rust, k === now.pick ? now.shown * v : 0);
      balls.setColorAt(n, back ? mixed.lerp(rust, .75 * beat) : mixed);
    });
    balls.instanceMatrix.needsUpdate = balls.instanceColor.needsUpdate = true;
  }
  const picked = () => values[3].indexOf(Math.max(...values[3]));
  return {
    time: WAVE,
    begin(state) { from = {...now}; goal = state; clock = 0; back = false; },
    pose(p) {
      if (goal.step === 'learn') {
        back = true;
        now.stage = mix(0, last, smooth(part(p, .06, 1)));
        now.on = from.on * (1 - part(p, 0, .15));
        now.shown = 1;
        now.fault = 1;
        think();
        if (now.on < .01) now.pick = picked();
      } else {
        /* the old answer goes away, the weights change, the wave goes through the layers, and then the new answer appears */
        const gone = 1 - part(p, 0, .07);
        now.stage = mix(from.stage, goal.step === 'after' ? last : 0, smooth(part(p, .07, .16)));
        if (p < .16) { now.on = from.on * gone; now.shown = from.shown * gone; now.fault = from.fault * gone; }
        else {
          think();
          now.pick = picked();
          now.shown = smooth(part(p, .74, .9));
          now.on = smooth(part(p, .84, 1));
          now.fault = part(p, .86, 1);
        }
      }
      /* the pulses follow the same clock as the change, so a pause ends both */
      clock = p * WAVE;
      layout();
    },
    tick() { ring.quaternion.copy(kit.camera.quaternion); },
    dress(p) { net.set(p.dark ? '#7db4e0' : p.net); rest.set(p.dark ? '#4a5c6d' : '#a9b4ba'); rust.set(p.accent); pale.set(p.dark ? '#33475a' : '#ccd4d8'); idle.set(p.dark ? '#6b8094' : '#74848f'); lit.set(p.dark ? '#d6ecff' : '#bfe0fa'); dim.set(p.dark ? '#2b4258' : '#3a5a78'); layout(); }
  };
}
