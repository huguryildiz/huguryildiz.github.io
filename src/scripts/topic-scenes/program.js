/* A linear and an integer program as a glass body. The floor holds the two decisions, and the height is the value, so the
   best plan is the highest point. Blue is the region of allowed plans; rust is the plan that is best so far. */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Matrix4, Mesh, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { REGION, WHOLE, cut, exact, top, value } from '../../lib/research-models/program.js';
import { gloss } from './gloss.js';
import { mix, part, segments, smooth } from './kit.js';

const UNIT = .96, RISE = .098, FLOOR = -1.62;                /* one unit of a decision, one unit of value, height of the floor */
const WIDE = 5, DEEP = 4;                                    /* size of the floor in units */
const place = (x, v = 0, out = new Vector3()) => out.set((x[0] - 2.45) * UNIT, FLOOR + v * RISE, (1.85 - x[1]) * UNIT);
const on = (x, out) => place(x, value(x), out);

export function build(kit) {
  const {scene} = kit;
  Object.assign(kit.view, {turn: -.5, tilt: .5, y: -.62, wide: 3.3, high: 2.62});

  const shine = gloss(kit), {lacquer, rod, GONE} = shine, rods = (material, count) => shine.rods(material, count);

  /* ---- the page takes the shadow; lines on it count the decisions ---- */
  shine.page(FLOOR - .004, .1, .45);
  const rule = segments(WIDE + DEEP + 2, .55), axes = segments(2, 1);
  for (let k = 0; k <= WIDE; k++) rule.put(k, place([k, 0]), place([k, DEEP]));
  for (let k = 0; k <= DEEP; k++) rule.put(WIDE + 1 + k, place([0, k]), place([WIDE, k]));
  axes.put(0, place([0, 0]), place([WIDE + .35, 0]));
  axes.put(1, place([0, 0]), place([0, DEEP + .35]));
  kit.paint(p => { rule.material.color.set(p.dark ? '#46596c' : '#b9c0c2'); axes.material.color.set(p.soft); });
  scene.add(rule, axes);

  const matrix = new Matrix4(), middle = new Vector3();

  /* ---- the region: one glass body, or two after the split ---- */
  const MOST = 8, net = new Color(), rest = new Color(), rust = new Color(), dot = new Color(), mixed = new Color();
  let clear = .3;
  const halves = [0, 1].map(() => {
    const glass = lacquer(null, {roughness: .12, transparent: true, side: DoubleSide, depthWrite: false, vertexColors: true}), edge = lacquer(null);
    const body = new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(MOST * 36), 3)).setAttribute('normal', new BufferAttribute(new Float32Array(MOST * 36), 3)).setAttribute('color', new BufferAttribute(new Float32Array(MOST * 48).fill(1), 4)), glass);
    body.frustumCulled = false;
    body.castShadow = true;
    body.renderOrder = 2;
    const level = segments(6, .6);
    level.renderOrder = 3;
    scene.add(body, level);
    return {glass, edge, body, level, rims: rods(edge, MOST * 3)};
  });
  function shapeOf(half, shape, faded) {
    const g = half.body.geometry, at = g.attributes.position, up = g.attributes.normal, tint = g.attributes.color, n = shape.length;
    let v = 0;
    const face = (strong, ...p) => {
      const normal = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize();
      for (let i = 1; i < p.length - 1; i++) [p[0], p[i], p[i + 1]].forEach(q => { at.setXYZ(v, q.x, q.y, q.z); up.setXYZ(v, normal.x, normal.y, normal.z); tint.setW(v++, strong); });
    };
    const roof = shape.map(p => on(p)), base = shape.map(p => place(p));
    if (n > 2) {
      /* the slanted face is the strongest, because the plans lie on it */
      face(1, ...roof);
      face(.35, ...[...base].reverse());
      shape.forEach((_, i) => { const j = (i + 1) % n; face(.45, base[i], base[j], roof[j], roof[i]); });
    }
    g.setDrawRange(0, v);
    at.needsUpdate = up.needsUpdate = tint.needsUpdate = true;
    for (let i = 0; i < MOST; i++) {
      const j = (i + 1) % n, ok = i < n && n > 2;
      if (ok) { rod(half.rims, i, roof[i], roof[j], .017); rod(half.rims, MOST + i, base[i], base[j], .009); rod(half.rims, 2 * MOST + i, base[i], roof[i], .011); }
      else [0, 1, 2].forEach(k => half.rims.setMatrixAt(k * MOST + i, GONE));
    }
    half.rims.instanceMatrix.needsUpdate = true;
    /* lines of equal value on the slanted face */
    for (let k = 0; k < 6; k++) { const l = line(shape, 5 * (k + 1)); half.level.put(k, ...(l ?? [middle.set(0, 0, 0), middle])); }
    half.edge.color.copy(net).lerp(rest, faded);
    half.glass.color.copy(net).lerp(rest, faded);
    half.glass.opacity = mix(clear, clear * .42, faded);
    half.level.material.color.copy(half.edge.color);
  }
  /* the two ends of the line where the value is v */
  function line(shape, v) {
    const ends = [];
    shape.forEach((p, i) => {
      const q = shape[(i + 1) % shape.length], a = value(p) - v, b = value(q) - v;
      if ((a < 0) !== (b < 0)) { const t = a / (a - b); ends.push(on([mix(p[0], q[0], t), mix(p[1], q[1], t)]).add(new Vector3(0, .006, 0))); }
    });
    return ends.length === 2 ? ends : null;
  }

  /* ---- every whole plan is a pin whose head lies on the slanted face ---- */
  const heads = shine.many(new SphereGeometry(1, 20, 14), lacquer(), WHOLE.length), stems = rods(lacquer(), WHOLE.length);

  /* ---- the best plan: a ball with a line down to the floor; a ring keeps the place of the first one ---- */
  const balls = [0, 1].map(() => { const m = lacquer(null), ball = new Mesh(new SphereGeometry(.115, 40, 28), m); ball.castShadow = true; scene.add(ball); return {ball, m, foot: new Mesh(new TorusGeometry(.1, .014, 10, 40).rotateX(Math.PI / 2), m)}; });
  balls.forEach(b => scene.add(b.foot));
  const lead = rods(lacquer(p => p.accent), 8), ring = new Mesh(new TorusGeometry(.15, .016, 12, 56), lacquer(p => p.accent)), sweep = segments(1, 1);
  kit.paint(p => sweep.material.color.set(p.accent));
  sweep.renderOrder = 4;
  scene.add(ring, sweep);

  /* ---- names ---- */
  const X = place([WIDE + .55, 0]), Z = place([0, DEEP + .6]), first = new Vector3(), low = place([-.5, .5]), high = place([-.5, 2.9]);
  kit.name('x₁', () => X, 'tm-centre tm-low');
  kit.name('x₂', () => Z, 'tm-centre tm-low');
  const names = ['tm-centre tm-mark', 'tm-mark tm-far'].map((kind, k) => kit.name('', () => ({at: balls[k].name, show: balls[k].show}), kind));
  balls.forEach(b => { b.name = new Vector3(); b.show = 0; });
  let past = 0, open = 0;
  const old = kit.name('LP 30', () => ({at: first, show: past}), 'tm-centre');
  const sides = [kit.name('', () => ({at: low, show: open * (1 - .6 * now.lost)}), 'tm-centre tm-net'), kit.name('', () => ({at: high, show: open}), 'tm-centre tm-net')];

  const now = {climb: 1, gap: 0, lost: 0, won: 0, ball: 1};
  let from = null, goal = null, climb = REGION, root = [0, 0], floor = 1;
  const spot = [0, 0], point = new Vector3();

  function layout() {
    /* the cut opens from the best corner to the whole numbers on both sides */
    const split = now.gap > .001, a = cut(REGION, [0, 1], mix(root[1], floor, now.gap)), b = cut(REGION, [0, -1], -mix(root[1], floor + 1, now.gap));
    shapeOf(halves[0], split ? b : REGION, 0);
    shapeOf(halves[1], split ? a : [], now.lost);
    /* the ball walks over the edges, and after the cut each side has its own highest corner */
    let far = now.climb * climb.slice(1).reduce((s, p, i) => s + on(p).distanceTo(on(climb[i])), 0);
    const walked = [];
    spot[0] = climb[0][0]; spot[1] = climb[0][1];
    for (let i = 1; i < climb.length; i++) {
      const p = on(climb[i - 1]), q = on(climb[i]), t = Math.min(1, far / p.distanceTo(q));
      if (far <= 0) break;
      spot[0] = mix(climb[i - 1][0], climb[i][0], t); spot[1] = mix(climb[i - 1][1], climb[i][1], t);
      walked.push([p, on(spot)]);
      far -= p.distanceTo(q);
    }
    const best = split ? top(b) : [...spot], other = split ? top(a) : best;
    [[best, 1, 0], [other, split ? 1 : 0, now.lost]].forEach(([x, shown, faded], k) => {
      const {ball, m, foot} = balls[k], s = shown * now.ball * mix(1, .7, faded);
      on(x, ball.position);
      balls[k].value = value(x);
      place(x, 0, foot.position).y += .012;
      ball.scale.setScalar(Math.max(s, 1e-4));
      foot.scale.setScalar(Math.max(s, 1e-4));
      m.color.copy(rust).lerp(rest, faded);
      rod(lead, k, foot.position, ball.position, .012 * s * (1 - faded));
      balls[k].name.copy(ball.position).y += k ? 0 : .34;
      balls[k].show = shown * now.ball * (1 - .65 * faded);
    });
    for (let k = 0; k < 6; k++) { const w = walked[k]; w ? rod(lead, 2 + k, w[0], w[1], .026 * now.ball * (1 - part(now.gap, 0, .3))) : lead.setMatrixAt(2 + k, GONE); }
    lead.instanceMatrix.needsUpdate = true;
    /* the line of equal value through the ball */
    const l = !split && now.ball > .5 && line(REGION, Math.min(value(spot), value(root) - .02));
    sweep.visible = !!l;
    if (l) sweep.put(0, l[0], l[1]);
    on(root, ring.position);
    past = part(now.gap, .3, .9);
    ring.scale.setScalar(Math.max(past, 1e-4));
    first.copy(ring.position).y += .34;
    open = part(now.gap, .5, 1);
    WHOLE.forEach((p, k) => {
      const mine = now.won * +(p[0] === best[0] && p[1] === best[1]), gone = now.lost * +(p[1] <= floor);
      on(p, point);
      heads.setMatrixAt(k, matrix.makeScale(.05, .05, .05).setPosition(point));
      heads.setColorAt(k, mixed.copy(dot).lerp(rest, gone).lerp(rust, mine));
      rod(stems, k, place(p), point, .007);
      stems.setColorAt(k, mixed);
    });
    [heads, stems].forEach(m => { m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
    kit.shadows();
  }
  const scenery = {
    time: 2300,
    begin(state) {
      from = {...now};
      goal = {climb: 1, gap: +(state.step !== 'lp'), lost: +(state.step === 'whole'), won: +(state.step === 'whole'), ball: 1};
      goal.again = state.step === 'lp';
      if (state.way) { climb = state.way; root = state.x; }
      if (state.step === 'split') floor = state.low;
      const text = state.step === 'lp' ? [`LP ${exact(value(root))}`, ''] : state.step === 'split' ? [state.up, state.down].map(q => exact(q.value)) : [`IP ${exact(state.value)}`, names[1].next];
      names.forEach((n, k) => { n.next = text[k]; });
      old.textContent = `LP ${exact(value(root))}`;
      sides[0].textContent = `x₂ ≤ ${floor}`;
      sides[1].textContent = `x₂ ≥ ${floor + 1}`;
      scenery.time = goal.again ? 2500 : 2000;
    },
    pose(p) {
      if (goal.again) {
        /* back to one body, then the climb starts at zero */
        const back = smooth(part(p, 0, .26));
        now.gap = mix(from.gap, 0, back);
        now.lost = mix(from.lost, 0, back);
        now.won = mix(from.won, 0, back);
        now.climb = p < .3 ? from.climb : smooth(part(p, .36, 1));
        now.ball = p < .3 ? 1 - part(p, .08, .24) : part(p, .3, .38);
      } else {
        const t = smooth(part(p, .1, 1));
        ['gap', 'lost', 'won', 'climb', 'ball'].forEach(k => { now[k] = mix(from[k], goal[k], t); });
      }
      if (p > (goal.again ? .3 : .45)) names.forEach(n => { n.now = n.next; });
      layout();
      /* the number counts while a ball is on its way */
      const moving = now.gap > .001 ? now.gap < .999 : now.climb < .999;
      names.forEach((n, k) => { const t = moving ? balls[k].value.toFixed(0) : n.now ?? ''; if (n.textContent !== t) n.textContent = t; });
    },
    tick() { ring.quaternion.copy(kit.camera.quaternion); },
    dress(p) {
      net.set(p.dark ? '#6cabdd' : p.net); rest.set(p.dark ? '#4a5c6d' : '#a9b4ba'); rust.set(p.accent); dot.set(p.dark ? '#dcebf7' : p.head);
      clear = p.dark ? .34 : .44;
      layout();
    }
  };
  return scenery;
}
