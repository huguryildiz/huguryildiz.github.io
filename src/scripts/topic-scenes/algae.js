/* Quorum sensing in a channel of water. A colony on the left wall grows and releases molecules, and one cell swims
   faster when the signal around it is above a threshold. The share of molecules at every distance follows the solved
   model at every hour; the way of a single molecule is simplified, and the cells are enlarged. */
import {
  BufferAttribute, BufferGeometry, Color, Group, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial,
  PlaneGeometry, Points, Quaternion, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3
} from 'three';
import { D, GROWTH, LOSS, START, THRESHOLD, colony, speed } from '../../lib/research-models/quorum.js';
import { pipes } from './gloss.js';
import { HALF, OUT, clamp, mix, part, random, smooth } from './kit.js';

const MM = 1, WALL = -HALF, TALL = 1.25, DEEP = 1.1;         /* units in one mm, the wall of the colony, half height and half depth */
const DOTS = 13000, OLDEST = 10, FLOW = .4;                  /* places for molecules, their highest age (h), hours of drift per second */

export function build(kit, data) {
  const {scene, shared} = kit, {GONE, many, rod, rods} = pipes(scene);
  Object.assign(kit.view, {turn: -.42, tilt: .3, y: -.1, wide: 2.95, high: 2.15});

  /* ---- the water: edges, and a tint on the walls behind ---- */
  const corner = [];
  for (const y of [-TALL, TALL]) for (const z of [-DEEP, DEEP]) corner.push(-HALF, y, z, HALF, y, z);
  for (const x of [-HALF, HALF]) for (const s of [-1, 1]) corner.push(x, -TALL, s * DEEP, x, TALL, s * DEEP, x, s * TALL, -DEEP, x, s * TALL, DEEP);
  const edges = new LineSegments(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(corner), 3)), new LineBasicMaterial({transparent: true, opacity: .5}));
  kit.paint(p => edges.material.color.set(p.net));
  const water = {uColor: kit.colour(p => p.net), uTint: {value: .2}}, walls = new Group();
  kit.paint(p => { water.uTint.value = p.dark ? .17 : .2; });
  const pane = (wide, long, fade) => new Mesh(new PlaneGeometry(wide, long), new ShaderMaterial({
    uniforms: water, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main(){ vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vAt; uniform vec3 uColor; uniform float uTint; void main(){ gl_FragColor = vec4(uColor, uTint * ${fade}); ${OUT} }`
  }));
  for (let k = 0; k < 4; k++) {
    const side = k % 2, wall = pane(side ? 2 * DEEP : 2 * HALF, 2 * TALL, 'mix(1., .3, vAt.y)');
    wall.rotation.y = k * Math.PI / 2;
    wall.position.set(-Math.sin(wall.rotation.y) * HALF, 0, -Math.cos(wall.rotation.y) * DEEP);
    walls.add(wall);
  }
  kit.walls = walls;
  const floor = pane(2 * HALF, 2 * DEEP, '.9');
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -TALL;
  scene.add(edges, walls, floor);
  /* soft shadow of the water on the page */
  const dark = {value: .2}, shade = new Mesh(new PlaneGeometry(9, 7).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: {uColor: kit.colour(p => p.dark ? '#02060b' : '#12314e'), uDark: dark}, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vAt; uniform vec3 uColor; uniform float uDark;
      void main(){ vec2 q = max(abs(vAt) - vec2(2.2, .8), 0.); gl_FragColor = vec4(uColor, uDark * pow(max(0., 1. - length(q) / 1.5), 2.2)); ${OUT} }`
  }));
  kit.paint(p => { dark.value = p.dark ? .5 : .16; });
  shade.position.y = -TALL - .02;
  shade.renderOrder = -1;
  scene.add(shade);

  /* ---- the colony: the number of cells follows the solved growth ---- */
  const next = random(31), matrix = new Matrix4(), size = new Vector3(), at = new Vector3(), axis = new Vector3(), STEP = .165, spots = [];
  for (let i = 0; i < 6; i++) for (let j = -6; j <= 6; j++) for (let k = -6; k <= 6; k++) {
    /* closely packed places on the wall, a little shaken */
    const p = new Vector3(.08 + i * STEP * .82, (j + (k + i & 1) / 2) * STEP, k * STEP * .87);
    spots.push(p.add(axis.set(next() * .03, (next() - .5) * .05, (next() - .5) * .05)));
  }
  spots.sort((a, b) => a.lengthSq() - b.lengthSq());
  const cells = spots.slice(0, 110).map(p => ({at: p.setX(p.x + WALL), s: .074 + .022 * next(), q: new Quaternion().setFromAxisAngle(axis.set(next() - .5, next() - .5, next() - .5).normalize(), next() * 6)}));
  const green = many(new SphereGeometry(1, 20, 14), kit.solid(p => p.dark ? '#7fd0bd' : '#1f7f6d', {roughness: .45}), cells.length), pips = many(new SphereGeometry(1, 10, 8), kit.solid(p => p.dark ? '#24584f' : '#bfe3d8'), cells.length);
  function grow(share) {
    const n = Math.max(1, share * cells.length);
    cells.forEach((c, i) => {
      /* a new cell swells to its full size */
      const s = c.s * smooth(clamp(n - i, 0, 1));
      if (s < .002) { green.setMatrixAt(i, GONE); pips.setMatrixAt(i, GONE); return; }
      green.setMatrixAt(i, matrix.compose(c.at, c.q, size.set(s, s * 1.25, s)));
      pips.setMatrixAt(i, matrix.compose(at.set(.4, .72, .55).applyQuaternion(c.q).multiplyScalar(s).add(c.at), c.q, size.setScalar(s * .3)));
    });
    green.instanceMatrix.needsUpdate = pips.instanceMatrix.needsUpdate = true;
  }

  /* ---- molecules ---- */
  const gauss = () => Math.sqrt(-2 * Math.log(next())) * Math.cos(6.28318 * next());
  const way = new Float32Array(DOTS * 3), luck = new Float32Array(DOTS * 2);
  for (let i = 0; i < DOTS; i++) { way.set([Math.abs(gauss()), gauss(), gauss()], i * 3); luck.set([next(), next()], i * 2); }
  const cloud = {uHour: {value: 0}, uShow: {value: 0}, uScale: {value: 1}, uInk: kit.colour(p => p.dark ? '#8fdcc9' : '#1f7f6d')};
  const molecules = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(way, 3)).setAttribute('luck', new BufferAttribute(luck, 2)), new ShaderMaterial({
    uniforms: {...shared, ...cloud}, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 luck; uniform float uHour, uShow, uScale, uTime; varying float vInk;
      /* a wall sends a molecule back into the water */
      float bounce(float v, float h){ return abs(mod(v + h, 4. * h) - 2. * h) - h; }
      void main(){
        /* a molecule leaves the colony, spreads with the root of its age, and starts again */
        float age = mod(luck.x * ${OLDEST.toFixed(1)} + uTime * ${FLOW}, ${OLDEST.toFixed(1)}), born = uHour - age;
        /* it is there if the colony was large enough at its birth and it is not lost yet */
        float share = step(0., born) / (1. + ${(1 / START - 1).toFixed(3)} * exp(${(-GROWTH).toFixed(3)} * born)) * exp(-age / ${LOSS.toFixed(1)});
        vec3 p = position * sqrt(${(2 * D).toFixed(3)} * age) * ${MM.toFixed(2)};
        p.yz += .3 * sin(luck.y * vec2(91., 57.)) + .05 * sin(uTime * .9 + luck.y * vec2(70., 40.));
        p = vec3(p.x + ${WALL.toFixed(2)}, bounce(p.y, ${TALL.toFixed(2)}), bounce(p.z, ${DEEP.toFixed(2)}));
        /* the picture ends at the right side; the water does not */
        vInk = smoothstep(1., 1.25, share / max(luck.y, 1e-5)) * (1. - smoothstep(${(HALF - .04).toFixed(2)}, ${HALF.toFixed(2)}, p.x)) * uShow * .8;
        vec4 view = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = uScale * .042 * projectionMatrix[1][1] / -view.z;
      }`,
    fragmentShader: `uniform vec3 uInk; varying float vInk; void main(){ float d = length(gl_PointCoord - .5); if (d > .5 || vInk < .01) discard; gl_FragColor = vec4(uInk, vInk * (1. - smoothstep(.32, .5, d))); ${OUT} }`
  }));
  molecules.frustumCulled = false;
  molecules.renderOrder = 3;
  molecules.onBeforeRender = r => { cloud.uScale.value = r.domElement.height / 2; };
  scene.add(molecules);

  /* ---- the receiving cell: a body with two flagella that beat as it swims ---- */
  const target = new Vector3(WALL + data.distance * MM, 0, 0), body = new Group(), blue = kit.solid(p => p.dark ? '#7db4e0' : p.net, {roughness: .4});
  const hull = new Mesh(new SphereGeometry(.2, 28, 20).scale(1.25, 1, 1), blue), eye = new Mesh(new SphereGeometry(.042, 12, 10), kit.solid(p => p.dark ? '#12314e' : '#cfe4f5'));
  eye.position.set(.09, .135, .1);
  body.add(hull, eye);
  /* the plane of the loop leans towards the reader, so that both flagella are in sight */
  const LEAN = .6;
  body.rotation.x = LEAN;
  scene.add(body);
  const PARTS = 11, tails = rods(blue, 2 * PARTS), from = new Vector3(), to = new Vector3(), LOOP = .17;
  /* the ring is a gauge: it closes as the signal comes near the threshold, and turns rust above it */
  const DASHES = 28, ring = many(new TorusGeometry(.68, .015, 6, 5, 2 * Math.PI / DASHES * .62), new MeshBasicMaterial({depthWrite: false, transparent: true}), DASHES), quiet = new Color(), near = new Color(), loud = new Color();
  kit.paint(p => { quiet.set(p.dark ? '#4d6478' : '#a9bccb'); near.set(p.dark ? '#7db4e0' : p.net); loud.set(p.accent); });
  const facing = new Quaternion(), spin = new Quaternion(), Z = new Vector3(0, 0, 1), ONE = new Vector3(1, 1, 1);
  ring.renderOrder = 4;

  /* ---- names, and the distance along the front edge ---- */
  kit.name('TX colony', () => at.set(WALL + .35, -.88, 0), 'tm-centre');
  const title = kit.name('RX cell', () => at.copy(target).setY(.93), 'tm-centre');
  const marks = rods(kit.solid(p => p.soft, {roughness: .9}), 3);
  [[WALL, -TALL, WALL + data.distance * MM, -TALL], [WALL, -TALL - .07, WALL, -TALL + .07], [target.x, -TALL - .07, target.x, -TALL + .07]]
    .forEach(([x, y, u, v], k) => rod(marks, k, from.set(x, y, DEEP), to.set(u, v, DEEP), .011));
  kit.name(`${data.distance} mm`, () => at.set(WALL + data.distance * MM / 2, -TALL - .17, DEEP), 'tm-centre tm-low');

  let goal = null, start = null, hour = 0, signal = 0, beat = 1, turn = 2;
  /* the signal at the cell, read between two solved hours */
  const heard = t => { const k = Math.min(Math.floor(t), data.signal.length - 2); return mix(data.signal[k], data.signal[k + 1], t - k); };

  function swim() {
    const pace = speed(signal), high = signal >= THRESHOLD, word = `RX cell · ${Math.round(pace)} µm/s`;
    if (title.textContent !== word) title.textContent = word;
    title.classList.toggle('tm-mark', high);
    body.position.set(Math.cos(turn), Math.sin(LEAN) * Math.sin(turn), -Math.cos(LEAN) * Math.sin(turn)).multiplyScalar(LOOP).add(target);
    body.rotation.y = turn + Math.PI / 2;
    body.updateMatrixWorld();
    /* a breaststroke: both flagella start at the front and bend as a wave runs along them */
    for (const side of [-1, 1]) {
      let x = .235, z = side * .04;
      for (let k = 0; k < PARTS; k++) {
        const s = k / PARTS, a = side * (.75 + 1.5 * s + .75 * Math.sin(beat - 2.6 * s));
        from.set(x, 0, z).applyMatrix4(body.matrixWorld);
        x += .05 * Math.cos(a);
        z += .05 * Math.sin(a);
        rod(tails, (side + 1) / 2 * PARTS + k, from, to.set(x, 0, z).applyMatrix4(body.matrixWorld), mix(.022, .012, s));
      }
    }
    tails.instanceMatrix.needsUpdate = true;
    facing.copy(kit.camera.quaternion);
    for (let k = 0; k < DASHES; k++) {
      const lit = high || (k + 1) / DASHES <= signal / THRESHOLD;
      spin.setFromAxisAngle(Z, Math.PI / 2 - (k + 1) / DASHES * 2 * Math.PI);
      ring.setMatrixAt(k, matrix.compose(target, spin.premultiply(facing), ONE));
      ring.setColorAt(k, high ? loud : lit ? near : quiet);
    }
    ring.instanceMatrix.needsUpdate = ring.instanceColor.needsUpdate = true;
  }
  function set(t) { hour = t; signal = heard(t); cloud.uHour.value = t; }

  return {
    time: 2500,
    begin(state) { start = {hour, again: state.hour < hour}; goal = state; },
    pose(p) {
      /* before a new run the water clears */
      const clear = start.again ? .2 : 0;
      if (p < clear) { cloud.uShow.value = 1 - p / clear; signal = heard(start.hour) * (1 - p / clear); grow(mix(colony(start.hour), colony(0), smooth(p / clear))); }
      else { set(mix(start.again ? 0 : start.hour, goal.hour, part(p, clear, 1))); cloud.uShow.value = 1; grow(colony(hour)); }
      swim();
    },
    tick(dt) { const pace = speed(signal); beat += dt * pace * .62; turn += dt * pace * .042; swim(); }
  };
}
