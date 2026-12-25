/* Grover search on a small quantum computer. The processor hangs in its gold cooler on the left and sends out eight
   waves, one for each candidate; the height of a wave is its amplitude. An iteration has two gates of glass. At the
   first one, the phase oracle, the wave of the marked candidate turns upside down. At the second one, the diffusion
   operator, the waves interfere: the marked candidate grows and the others shrink. The tubes on the right show the
   probability to measure each candidate. One iteration too many, and the marked one gets smaller again. */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  PlaneGeometry, ShaderMaterial, TorusGeometry, TubeGeometry, Vector3
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CANDIDATES, MOST, MARKED, amplitudes } from '../../lib/course-models/grover.js';
import { OUT, mix, part, smooth } from './kit.js';
import { bars } from './wire.js';

const EDGE = 1.25, LEFT = -3.35, RIGHT = 3.1, LANE = .26, STEPS = 560, STRANDS = 6;
const COOLER = -2.72, START = -2.6, END = 2.62, BASE = .62, SCALE = .47;             /* the waves run from START to END at the height BASE; SCALE is the height of the amplitude 1 */
const GATES = [-1.5, -.98, -.22, .3, 1.06, 1.58], TALL = 1.2, TUBE = 1.12;             /* places of the gates, oracle and diffuser in turn; heights of a gate and of a tube */
const lane = i => (i - (CANDIDATES - 1) / 2) * LANE;

export function build(kit) {
  const {scene} = kit, num = v => v.toFixed(5);
  Object.assign(kit.view, {turn: -.42, tilt: .46, y: .33, wide: 3.35, high: 1.8});
  const add = (geometry, material, x = 0, y = 0, z = 0, to = scene) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const steel = kit.solid(p => p.dark ? '#dfe9f2' : '#12314e', {roughness: .4, metalness: .1}), dark = kit.solid(p => p.dark ? '#51687e' : '#1c3d5f', {roughness: .6});
  const gold = kit.solid(p => p.dark ? '#e3b960' : '#cf9f3f', {roughness: .34, metalness: .28}), copper = kit.solid(p => p.dark ? '#d98d5f' : '#b9683a', {roughness: .4, metalness: .25});
  const ink = p => p.dark ? '#7fb2da' : '#2f6ea5', teal = p => p.life;
  add(new BoxGeometry(RIGHT - LEFT, .16, 2 * EDGE), kit.solid(p => p.dark ? '#25364a' : '#efe9dc', {roughness: .95}), (LEFT + RIGHT) / 2, -.08).castShadow = false;

  /* ---- the cooler: gold plates that hang from a frame, with the processor at the cold end ---- */
  {
    const floors = [[1.76, .43], [1.47, .37], [1.21, .31], [.99, .25]], rows = [], frame = [], at = (x, y, z) => new Vector3(COOLER + x, y, z);
    floors.forEach(([y, r]) => add(new CylinderGeometry(r, r, .034, 64), gold, COOLER, y));
    for (let f = 0; f < 3; f++) for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3 + .3, r = floors[f + 1][1] * .84;
      rows.push([at(Math.cos(a) * r, floors[f][0], Math.sin(a) * r), at(Math.cos(a) * r, floors[f + 1][0], Math.sin(a) * r), .011]);
    }
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .8; rows.push([at(Math.cos(a) * .1, .99, Math.sin(a) * .1), at(Math.cos(a) * .07, .74, Math.sin(a) * .07), .009]); }
    scene.add(bars(rows, gold));
    /* the lines to the processor, wound between the plates */
    for (let f = 0; f < 3; f++) {
      const [top, low] = [floors[f][0], floors[f + 1][0]], r = floors[f + 1][1] * .46, turns = 4;
      const way = new CatmullRomCurve3(Array.from({length: turns * 12 + 1}, (_, i) => at(Math.cos(i * Math.PI / 6) * r, mix(top, low, i / turns / 12), Math.sin(i * Math.PI / 6) * r)));
      add(new TubeGeometry(way, turns * 24, .0095, 7), copper);
    }
    add(new RoundedBoxGeometry(.2, .24, .2, 3, .02), gold, COOLER, BASE);
    add(new BoxGeometry(.012, .13, .13), dark, COOLER + .104, BASE);
    /* the post stands behind the cooler, so it hides nothing */
    frame.push([at(0, 0, -.62), at(0, 1.94, -.62), .026], [at(0, 1.94, -.64), at(0, 1.94, .04), .024], [at(0, 1.94, 0), at(0, 1.76, 0), .018], [at(0, 1.66, -.62), at(0, 1.94, -.36), .014]);
    add(new RoundedBoxGeometry(.5, .04, .34, 2, .015), steel, COOLER, .02, -.62);
    scene.add(bars(frame, steel));
  }

  /* ---- the gates: two panes of glass for each iteration; the ring on an oracle is around the marked candidate ---- */
  const glass = pick => { const m = new MeshBasicMaterial({transparent: true, opacity: .15, depthWrite: false, side: DoubleSide}); kit.paint(p => { m.color.set(pick(p)); m.opacity = p.dark ? .16 : .15; }); return m; };
  const kinds = [{glass: glass(p => p.accent), frame: kit.solid(p => p.accent, {roughness: .5})}, {glass: glass(ink), frame: kit.solid(ink, {roughness: .5})}];
  const wide = CANDIDATES * LANE / 2 + .1;
  const gates = GATES.map((x, i) => {
    const gate = new Group(), kind = kinds[i % 2], corner = (y, z) => new Vector3(0, y, z);
    const pane = add(new PlaneGeometry(2 * wide, TALL - .06).rotateY(Math.PI / 2), kind.glass, 0, TALL / 2 + .03, 0, gate);
    pane.castShadow = pane.receiveShadow = false;
    pane.renderOrder = 5;
    gate.add(bars([[corner(0, -wide), corner(TALL, -wide), .014], [corner(0, wide), corner(TALL, wide), .014], [corner(TALL, -wide), corner(TALL, wide), .014], [corner(.012, -wide), corner(.012, wide), .014]], kind.frame));
    if (i % 2 === 0) add(new TorusGeometry(.105, .011, 12, 48).rotateY(Math.PI / 2), kind.frame, 0, BASE, lane(MARKED), gate);
    gate.position.x = x;
    scene.add(gate);
    return gate;
  });

  /* ---- the waves: each one is a small bundle of threads ---- */
  const COUNT = CANDIDATES * STRANDS, shape = new InstancedBufferGeometry(), at = [], index = [], who = new Float32Array(COUNT * 2);
  for (let i = 0; i <= STEPS; i++) { at.push(i / STEPS, -1, 0, i / STEPS, 1, 0); if (i < STEPS) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3); }
  for (let i = 0; i < COUNT; i++) who.set([Math.floor(i / STRANDS), i % STRANDS], i * 2);
  shape.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  shape.setIndex(index);
  shape.setAttribute('aWho', new InstancedBufferAttribute(who, 2));
  shape.instanceCount = COUNT;
  /* amplitudes at the start and behind each gate, for the marked candidate and for another one */
  const set = {
    uRun: {value: 0}, uMarked: {value: new Array(GATES.length + 1).fill(0)}, uOther: {value: new Array(GATES.length + 1).fill(0)}, uDark: {value: .1},
    uInk: kit.colour(ink), uTeal: kit.colour(teal), uPale: kit.colour(p => p.dark ? '#eaf6ff' : '#a9cfec'), uFresh: kit.colour(p => p.dark ? '#d8fff0' : '#7fd3b4'), uShade: kit.colour(p => p.dark ? '#02060b' : '#3b4a5a')
  };
  kit.paint(p => { set.uDark.value = p.dark ? .34 : .17; });
  const threads = shadow => new ShaderMaterial({
    defines: shadow ? {SHADOW: ''} : {}, uniforms: set, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `attribute vec2 aWho; uniform float uRun, uMarked[${GATES.length + 1}], uOther[${GATES.length + 1}]; varying float vSide, vMarked, vSize, vCrest, vThread;
      float size(float x){
        bool marked = aWho.x == ${num(MARKED)};
        float a = (marked ? uMarked[0] : uOther[0]) * smoothstep(${num(START)}, ${num(START + .75)}, x);
        ${GATES.map((x, i) => `a = mix(a, marked ? uMarked[${i + 1}] : uOther[${i + 1}], smoothstep(${num(x - .09)}, ${num(x + .09)}, x));`).join('\n        ')}
        return a;
      }
      vec3 way(float x){
        float a = size(x), out_ = smoothstep(${num(START)}, ${num(START + .8)}, x), in_ = 1. - smoothstep(${num(END - .24)}, ${num(END - .05)}, x);
        float wave = cos(6.2831853 * (x * 3. - uRun)) * a * in_ * (1. - .15 * aWho.y);
        return vec3(x, ${num(BASE)} + wave * ${num(SCALE)}, (aWho.x - ${num((CANDIDATES - 1) / 2)}) * ${num(LANE)} * out_);
      }
      void main(){
        float x = mix(${num(START)}, ${num(END)}, position.x);
        vec3 p = way(x), along = way(x + .004) - way(x - .004), side = normalize(cross(along, cameraPosition - p));
        vSide = position.y; vMarked = aWho.x == ${num(MARKED)} ? 1. : 0.; vSize = abs(size(x)); vThread = aWho.y / ${num(STRANDS - 1)};
        vCrest = .5 + .5 * cos(6.2831853 * (x * 3. - uRun));
        float wide = mix(.0062, .0105, smoothstep(.05, .5, vSize));
        #ifdef SHADOW
          p = vec3(x + ${num(BASE * .25)}, .006, p.z - ${num(BASE * .25)}); side = vec3(0., 0., 1.); wide = .012 + .06 * vSize;
        #endif
        gl_Position = projectionMatrix * viewMatrix * vec4(p + side * position.y * wide, 1.);
      }`,
    fragmentShader: `uniform vec3 uInk, uTeal, uPale, uFresh, uShade; uniform float uDark; varying float vSide, vMarked, vSize, vCrest, vThread;
      void main(){
        float soft = (1. - smoothstep(.5, 1., abs(vSide)));
        #ifdef SHADOW
          if (vThread > .01) discard;
          gl_FragColor = vec4(uShade, uDark * (1. - smoothstep(.1, 1., abs(vSide))) * smoothstep(0., .3, vSize));
        #else
          vec3 ink = mix(mix(uInk, uPale, .55 * vThread + .25 * vCrest), mix(uTeal, uFresh, .55 * vThread + .25 * vCrest), vMarked);
          gl_FragColor = vec4(ink, soft * mix(.4, 1., smoothstep(.04, .3, vSize)));
        #endif
        ${OUT}
      }`
  });
  for (const shadow of [true, false]) { const m = new Mesh(shape, threads(shadow)); m.frustumCulled = false; m.renderOrder = shadow ? 1 : 4; scene.add(m); }

  /* ---- the tubes: the level is the probability to measure a candidate, and the rings are at 25, 50 and 75% ---- */
  const matrix = new Matrix4(), wall = kit.solid(p => p.dark ? '#dfe9f2' : '#8fb4d2', {transparent: true, opacity: .12, depthWrite: false, side: DoubleSide}), foot = kit.solid(p => p.dark ? '#7f97ad' : '#335a80', {roughness: .6});
  const levels = Array.from({length: CANDIDATES}, (_, i) => {
    const fluid = kit.solid(i === MARKED ? teal : ink, {roughness: .35}), z = lane(i);
    add(new CylinderGeometry(.108, .115, .035, 40), i === MARKED ? kit.solid(teal, {roughness: .6}) : foot, END, .0175, z);
    const tube = add(new CylinderGeometry(.098, .098, TUBE, 40, 1, true), wall, END, .035 + TUBE / 2, z);
    tube.castShadow = false;
    tube.renderOrder = 6;
    return add(new CylinderGeometry(.084, .084, 1, 40).translate(0, .5, 0), fluid, END, .035, z);
  });
  const hoops = new InstancedMesh(new TorusGeometry(.099, .0036, 8, 48).rotateX(Math.PI / 2), steel, CANDIDATES * 4);
  for (let i = 0; i < CANDIDATES; i++) for (let k = 1; k <= 4; k++) hoops.setMatrixAt(i * 4 + k - 1, matrix.makeTranslation(END, .035 + TUBE * k / 4, lane(i)));
  hoops.frustumCulled = false;
  scene.add(hoops);

  /* ---- soft shadow of the plate on the page ---- */
  const deep = {value: .2}, shade = new Mesh(new PlaneGeometry(10.5, 6.6).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: {uColor: kit.colour(p => p.dark ? '#02060b' : '#12314e'), uDark: deep}, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vAt; uniform vec3 uColor; uniform float uDark; void main(){ vec2 q = max(abs(vAt) - vec2(3.05, 1.05), 0.); gl_FragColor = vec4(uColor, uDark * pow(max(0., 1. - length(q) / 1.3), 2.2)); ${OUT} }`
  }));
  kit.paint(p => { deep.value = p.dark ? .6 : .2; });
  shade.position.set((LEFT + RIGHT) / 2, -.17, 0);
  scene.add(shade);

  /* ---- one case: the gates that stand, the amplitude behind each of them, and the probabilities ---- */
  const plan = iterations => {
    const states = amplitudes(iterations), after = Array.from({length: GATES.length + 1}, (_, i) => states[Math.min(i, states.length - 1)]), last = states.at(-1);
    return {marked: after.map(s => s[0]), others: after.map(s => s[1]), stand: GATES.map((_, i) => i < 2 * iterations ? 1 : 0), level: [last[0] ** 2, last[1] ** 2]};
  };
  const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  let from = null, goal = null, now = null, last = 1;
  function draw(p) {
    last = p;
    /* the gates rise first, then the waves change, then the tubes fill */
    const a = smooth(part(p, 0, .4)), b = smooth(part(p, .2, .7)), c = smooth(part(p, .45, 1));
    now = {stand: blend(from.stand, goal.stand, a), marked: blend(from.marked, goal.marked, b), others: blend(from.others, goal.others, b), level: blend(from.level, goal.level, c)};
    gates.forEach((gate, i) => { gate.visible = now.stand[i] > .004; gate.scale.y = Math.max(.004, now.stand[i]); });
    set.uMarked.value = now.marked;
    set.uOther.value = now.others;
    levels.forEach((fluid, i) => { fluid.scale.y = Math.max(.002, now.level[i === MARKED ? 0 : 1] * TUBE); });
    kit.shadows();
  }
  return {
    time: 1800,
    begin(state) { goal = plan(Math.min(MOST, state.n)); from = now ?? goal; },
    pose: draw,
    tick(dt) { if (dt) set.uRun.value = (set.uRun.value + dt * .8) % 1; },
    dress() { if (goal) draw(last); }
  };
}
