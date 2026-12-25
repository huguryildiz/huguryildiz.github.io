/* The terms of a Fourier series stand behind each other, and their sum is in front. Rust is the part of the sum
   that goes past the signal beside a jump. The posts give the amplitude of each term. A glass pane moves through
   time: at each instant, the sum is the total of the heights on the pane. */
import { BufferAttribute, CylinderGeometry, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { SIGNALS, terms, wave } from '../../lib/course-models/fourier.js';
import { OUT, mix, part, segments, smooth } from './kit.js';
import { sheet, wire } from './wire.js';

const MOST = 20, FIRST = -.25, SPAN = 1.5, LEFT = -2.3, LONG = 4.0;     /* the picture shows one and a half periods */
const TALL = .68, MID = .02, FLOOR = -1.12, FRONT = 2.1, NEXT = .75, BACK = -2.25, POST = 2.15, PACE = .07, REST = .3;
const when = s => FIRST + s * SPAN, across = t => LEFT + (t - FIRST) / SPAN * LONG;

export function build(kit) {
  const {scene} = kit;
  Object.assign(kit.view, {turn: -.4, tilt: .56, y: -.78, wide: 3.35, high: 2.7});
  kit.ground(() => FLOOR, FLOOR - .36, .5);

  const blue = p => p.dark ? '#a9d3f2' : p.net;

  /* ---- the terms: one copy of a flat band per term. The shader places it, turns it towards the reader, and shades it like a wire ---- */
  const FINE = 900, rows = new InstancedBufferGeometry(), at = new Float32Array((FINE + 1) * 6), index = [];
  for (let i = 0; i <= FINE; i++) {
    at.set([i / FINE, -1, 0, i / FINE, 1, 0], i * 6);
    if (i < FINE) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3);
  }
  const live = size => { const a = new InstancedBufferAttribute(new Float32Array(MOST * size), size); a.setUsage(DynamicDrawUsage); return a; }, shape = live(3), seat = live(2);
  rows.setIndex(index);
  rows.setAttribute('position', new BufferAttribute(at, 3));
  rows.setAttribute('aWave', shape);
  rows.setAttribute('aSeat', seat);
  const waves = new Mesh(rows, new ShaderMaterial({
    uniforms: {uColor: kit.colour(blue)}, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `attribute vec3 aWave; attribute vec2 aSeat; varying float vSide, vFar;
      void main(){
        float a = 6.2831853 * aWave.x * (${FIRST.toFixed(3)} + position.x * ${SPAN.toFixed(3)}) + aWave.z;
        vec3 p = vec3(${LEFT.toFixed(3)} + position.x * ${LONG.toFixed(3)}, ${MID.toFixed(3)} + ${TALL.toFixed(3)} * aWave.y * sin(a), aSeat.x);
        vec3 way = normalize(vec3(${LONG.toFixed(3)}, ${TALL.toFixed(3)} * aWave.y * 6.2831853 * aWave.x * ${SPAN.toFixed(3)} * cos(a), 0.));
        vec3 side = normalize(cross(way, cameraPosition - p));
        vSide = position.y;
        vFar = 1. - smoothstep(${BACK.toFixed(3)}, ${NEXT.toFixed(3)}, aSeat.x);
        gl_Position = projectionMatrix * viewMatrix * vec4(p + side * position.y * .017 * aSeat.y, 1.);
      }`,
    fragmentShader: `varying float vSide, vFar; uniform vec3 uColor;
      void main(){
        float round = sqrt(max(0., 1. - vSide * vSide));
        gl_FragColor = vec4(uColor * mix(.72, 1.1, round), mix(.85, .5, vFar) * (1. - smoothstep(.72, 1., abs(vSide)))); ${OUT}
      }`
  }));
  waves.frustumCulled = false;
  waves.renderOrder = 2;
  scene.add(waves);

  /* the sum: its heights are computed here, because the overshoot needs them too */
  const STEPS = 1800, total = wire(kit, STEPS, {thick: .034, pick: blue, order: 6});

  /* the area between the sum and the signal, only where the sum goes past it beside a jump */
  const past = sheet(kit, STEPS, {opacity: .6, pick: p => p.accent, order: 5});

  /* the signal itself: a sheet of glass with an edge */
  const glass = sheet(kit, STEPS, {opacity: .13, pick: p => p.net}), rim = segments(STEPS, .9);
  kit.paint(p => rim.material.color.set(p.soft));
  rim.renderOrder = 4;
  scene.add(rim);

  /* ---- posts: the amplitude of each term ---- */
  const posts = new InstancedMesh(new CylinderGeometry(1, 1, 1, 20).translate(0, .5, 0), kit.solid(p => p.dark ? '#7fb2dc' : p.net, {roughness: .45}), MOST);
  posts.castShadow = true;
  posts.frustumCulled = false;
  scene.add(posts);

  /* ---- the instant ---- */
  const DEEP = FRONT - BACK + .3, pane = new Mesh(new PlaneGeometry(DEEP, 2.6 * TALL + .3).rotateY(Math.PI / 2), new MeshBasicMaterial({transparent: true, opacity: .1, depthWrite: false, side: DoubleSide}));
  kit.paint(p => pane.material.color.set(p.net));
  pane.renderOrder = 1;
  const beads = new InstancedMesh(new SphereGeometry(1, 20, 14), kit.solid(blue, {roughness: .4}), MOST), bead = new Mesh(new SphereGeometry(.075, 28, 20), kit.solid(p => p.dark ? '#f2f7fb' : '#12314e', {roughness: .35}));
  beads.frustumCulled = false;
  beads.castShadow = bead.castShadow = true;
  scene.add(pane, beads, bead);

  /* ---- names ---- */
  const now = {kind: 'square', gain: new Float32Array(MOST), space: .6, signal: 1, clock: REST}, spot = new Vector3(), tip = new Vector3();
  const low = FLOOR - .5, time = new Vector3(-.3, low, 2.95), sumAt = new Vector3(LEFT, MID - TALL, FRONT), postAt = new Vector3(2.62, FLOOR - .05, .1);
  kit.name('Time', () => time, 'tm-centre tm-low');
  /* a narrow stage has no room beside the posts */
  kit.name('Amplitudes', () => innerWidth < 600 ? null : postAt, 'tm-low');
  kit.name('Sum', () => sumAt, 'tm-low tm-left');
  kit.name('Overshoot', () => SIGNALS[now.kind].jumps ? {at: tip, show: now.signal} : null, 'tm-mark tm-centre');

  const a = new Vector3(), b = new Vector3(), matrix = new Matrix4(), height = new Float32Array(STEPS + 1), over = new Uint8Array(STEPS + 1);
  let from = null, goal = null, list = terms('square', MOST);

  /* a term below FAINT is not drawn, so its place can go */
  const FAINT = .02, there = g => Math.min(1, Math.max(0, g - FAINT) * 12);
  function layout() {
    const signal = SIGNALS[now.kind], seatOf = i => NEXT - i * now.space;
    for (let i = 0; i < MOST; i++) {
      const w = list[i], g = now.gain[i];
      shape.setXYZ(i, w.k, w.a * g, w.cos ? Math.PI / 2 : 0);
      seat.setXY(i, seatOf(i), there(g) * mix(.4, 1, g));
      const thick = Math.min(.055, now.space * .3) * there(g);
      posts.setMatrixAt(i, matrix.makeScale(thick, Math.max(w.a * g * TALL, .0001), thick).setPosition(POST, FLOOR, seatOf(i)));
    }
    shape.needsUpdate = seat.needsUpdate = posts.instanceMatrix.needsUpdate = true;

    /* the sum */
    const x = s => signal.value(when(s / STEPS) + 1e-7);
    for (let s = 0; s <= STEPS; s++) {
      let v = 0;
      for (let i = 0; i < MOST; i++) if (now.gain[i]) v += now.gain[i] * wave(list[i], when(s / STEPS));
      height[s] = v;
    }
    /* walk away from each jump: the first stretch on the far side of the signal is the overshoot */
    over.fill(0);
    if (signal.jumps) for (let j = -1; j <= 4; j++) {
      const at = Math.round((j / signal.jumps - FIRST) / SPAN * STEPS), reach = STEPS / SPAN / signal.jumps / 2, up = signal.value(j / signal.jumps + 1e-6) > 0 ? 1 : -1;
      for (const way of [1, -1]) {
        let inside = false;
        for (let d = 1; d < reach; d++) {
          const s = at + way * d;
          if (s < 0 || s > STEPS) continue;
          const beyond = (height[s] - signal.value(when(s / STEPS) + way * 1e-7)) * up * way > 0;
          if (beyond) { inside = true; over[s] = 1; } else if (inside) break;
        }
      }
    }
    let best = -9;
    for (let s = 0; s <= STEPS; s++) {
      const h = MID + TALL * height[s], q = MID + TALL * x(s), place = LEFT + s / STEPS * LONG;
      total.put(s, place, h, FRONT, over[s] * now.signal);
      past.put(s, place, q, over[s] ? h : q, FRONT);
      glass.put(s, place, MID, q, FRONT);
      if (s < STEPS) rim.put(s, a.set(place, q, FRONT), b.set(place + LONG / STEPS, MID + TALL * x(s + 1), FRONT));
      /* the name stands over the middle top of the picture */
      if (over[s] && s > STEPS * .12 && s < STEPS * .9 && height[s] > best + 1e-4) { best = height[s]; tip.set(place, h + .3, FRONT); }
    }
    [total, past, glass].forEach(c => c.done());
    [past, glass].forEach(c => c.show(now.signal));
    rim.material.opacity = .9 * now.signal;
    instant();
  }

  /* the pane and the beads; they fade in and out at the ends of the picture */
  function instant() {
    const s = now.clock, t = when(s), show = Math.min(part(s, 0, .04), 1 - part(s, .96, 1)), place = across(t);
    pane.position.set(place, MID, (FRONT + BACK) / 2);
    pane.material.opacity = .1 * show;
    let v = 0;
    for (let i = 0; i < MOST; i++) {
      const y = now.gain[i] * wave(list[i], t), r = there(now.gain[i]) * Math.min(.05, now.space * .32) * show;
      v += y;
      beads.setMatrixAt(i, matrix.makeScale(r, r, r).setPosition(spot.set(place, MID + TALL * y, NEXT - i * now.space)));
    }
    beads.instanceMatrix.needsUpdate = true;
    bead.position.set(place, MID + TALL * v, FRONT);
    bead.scale.setScalar(Math.max(show, .001));
    kit.shadows();
  }
  const spread = n => Math.min(.62, (NEXT - BACK) / Math.max(1, n - 1));
  return {
    time: 1700,
    begin(state) { goal = state; from = {kind: now.kind, gain: now.gain.slice(), space: now.space, signal: now.signal}; if (kit.resting()) now.clock = REST; },
    /* the same signal: terms come or go one after the other. Another signal: the old one goes down first */
    pose(p) {
      const other = goal.kind !== from.kind;
      if (!other || p >= .4) { if (now.kind !== goal.kind) { now.kind = goal.kind; list = terms(goal.kind, MOST); } }
      const q = other ? part(p, .4, 1) : p, down = other ? 1 - smooth(part(p, 0, .4)) : 1;
      now.space = mix(from.space, spread(goal.n), smooth(part(p, 0, .5)));
      now.signal = other ? (p < .4 ? from.signal * down : smooth(part(q, .5, 1))) : mix(from.signal, 1, p);
      for (let i = 0; i < MOST; i++) {
        const start = other ? 0 : from.gain[i], end = i < goal.n ? 1 : 0, late = .5 * (end >= start ? i : MOST - 1 - i) / MOST;
        now.gain[i] = other && p < .4 ? from.gain[i] * down : mix(start, end, smooth(part(q, late, late + .5)));
      }
      /* the waves that are still there have to fit on the plate */
      now.space = Math.min(now.space, (NEXT - BACK) / Math.max(1, ...now.gain.map((g, i) => g > .001 ? i - 1 + Math.min(1, g / FAINT) : 0)));
      layout();
    },
    tick(dt) { if (dt) { now.clock = (now.clock + dt * PACE) % 1; instant(); } },
    dress() { layout(); }
  };
}
