/* The joint density of two Gaussian variables is a hill. The hill is cut where X was measured, and the rust face of
   the cut is what remains to be known about Y. Each ball is one random pair: more balls land where the hill is high. */
import { BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';
import { density, guess, left } from '../../lib/course-models/gaussian.js';
import { HALF, mix, part, random, segments, smooth } from './kit.js';

/* Y runs to the right, X towards the reader */
const FLOOR = -.9, SIZE = .8, TALL = 5.4, GRID = 110, END = HALF - .001, BALLS = 150, FALL = 1.7;

export function build(kit) {
  const {scene} = kit;
  Object.assign(kit.view, {turn: -.42, tilt: .5, y: -.5, wide: 3.35, high: 2.5});
  kit.ground(() => FLOOR, FLOOR - .36, .5);
  const now = {r: 0, x: 0, clock: 0}, lift = (x, y) => FLOOR + .012 + TALL * density(x, y, now.r);

  /* ---- the hill in two pieces, with lines at one, two and three standard deviations ---- */
  const ratio = {value: 0};
  const lined = material => {
    const ink = kit.colour(p => p.dark ? '#e3eef7' : '#12314e');
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, {uRatio: ratio, uInk: ink});
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPair;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvPair = position.zx / ${SIZE.toFixed(3)};`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPair;\nuniform float uRatio;\nuniform vec3 uInk;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float far = sqrt(max(0., (vPair.x * vPair.x - 2. * uRatio * vPair.x * vPair.y + vPair.y * vPair.y) / (1. - uRatio * uRatio)));
          float w = fwidth(far), ring = (1. - smoothstep(w * .6, w * 1.7, abs(fract(far + .5) - .5))) * step(.5, far) * step(far, 3.5) * (1. - smoothstep(.3, .8, w));
          diffuseColor.rgb = mix(diffuseColor.rgb, uInk, ring * .75);
          diffuseColor.a = max(diffuseColor.a, ring * .3);
          /* the flat outer part gives the plate back */
          diffuseColor.a *= 1. - smoothstep(3., 3.35, far);`);
    };
    return material;
  };
  const piece = material => {
    const geometry = new BufferGeometry(), n = GRID + 1, index = [], live = () => { const a = new BufferAttribute(new Float32Array(n * n * 3), 3); a.setUsage(DynamicDrawUsage); return a; };
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { const a = j * n + i; index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    geometry.setIndex(index);
    geometry.setAttribute('position', live());
    geometry.setAttribute('normal', live());
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    /* fills the piece between two values of X */
    mesh.fill = (from, to) => {
      const at = geometry.attributes.position, up = geometry.attributes.normal, q = 1 - now.r * now.r;
      for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
        const x = mix(from, to, j / GRID), y = (i / GRID * 2 - 1) * END / SIZE, f = density(x, y, now.r) * TALL;
        /* slopes along Y and X, in the units of the picture */
        const sy = -f * (y - now.r * x) / q / SIZE, sx = -f * (x - now.r * y) / q / SIZE, size = Math.hypot(sy, 1, sx);
        at.setXYZ(k, y * SIZE, FLOOR + .012 + f, x * SIZE);
        up.setXYZ(k, -sy / size, 1 / size, -sx / size);
      }
      at.needsUpdate = up.needsUpdate = true;
    };
    return mesh;
  };
  const hill = piece(lined(kit.solid(p => p.dark ? '#4d7da6' : '#a9c4d9', {roughness: .7, transparent: true, side: DoubleSide})));
  /* no shadow from the hill itself: its flat outer part would put a pattern on the plate */
  hill.receiveShadow = true;
  const ghost = piece(lined(kit.solid(p => p.net, {roughness: .9, transparent: true, opacity: .1, depthWrite: false, side: DoubleSide})));
  ghost.renderOrder = 4;

  /* ---- the face of the cut ---- */
  const STEPS = 160, face = new Mesh(new BufferGeometry(), new MeshBasicMaterial({side: DoubleSide})), edge = segments(STEPS, 1), index = [];
  for (let i = 0; i < STEPS; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3);
  const spots = new BufferAttribute(new Float32Array((STEPS + 1) * 6), 3);
  spots.setUsage(DynamicDrawUsage);
  face.geometry.setAttribute('position', spots);
  face.geometry.setIndex(index);
  face.frustumCulled = false;
  kit.paint(p => { face.material.color.set(p.accent); edge.material.color.set(p.dark ? '#ffd9bd' : '#6d2a0c'); });
  scene.add(face, edge);

  /* ---- best guess, and the spread of Y before and after the measurement ---- */
  const rust = kit.solid(p => p.accent, {roughness: .5}), blue = kit.solid(p => p.dark ? '#a9d3f2' : p.net, {roughness: .5});
  const pin = new Mesh(new CylinderGeometry(.018, .018, 1, 12).translate(0, .5, 0), kit.solid(p => p.dark ? '#fff4ea' : '#3f1705', {roughness: .5}));
  const rod = ink => { const m = new Mesh(new CylinderGeometry(.045, .045, 1, 20).rotateZ(Math.PI / 2), ink); m.castShadow = true; scene.add(m); return m; };
  const before = rod(blue), after = rod(rust), ROW = [2.02, 2.3];
  scene.add(pin);

  /* ---- balls: fixed random pairs, so every visit looks the same ---- */
  const luck = random(20261), normal = () => Math.sqrt(-2 * Math.log(luck())) * Math.cos(2 * Math.PI * luck());
  const pairs = Array.from({length: BALLS}, () => ({x: normal(), v: normal(), at: luck()}));
  const balls = new InstancedMesh(new SphereGeometry(1, 16, 12), kit.solid(p => p.dark ? '#f2f7fb' : '#12314e', {roughness: .4}), BALLS);
  balls.castShadow = true;
  balls.frustumCulled = false;
  scene.add(balls);

  /* ---- names ---- */
  const low = FLOOR - .42, nameY = new Vector3(.4, low, 2.95), nameX = new Vector3(-2.75, low, .3), cut = new Vector3(), old = new Vector3(), fresh = new Vector3();
  kit.name('Y', () => nameY, 'tm-centre tm-low');
  kit.name('X', () => nameX, 'tm-centre tm-low');
  kit.name('X is measured here', () => cut, 'tm-mark tm-centre');
  kit.name('Before', () => old, 'tm-low');
  kit.name('After', () => fresh, 'tm-low');

  const a = new Vector3(), b = new Vector3(), matrix = new Matrix4();
  let from = null, goal = null;

  function layout() {
    ratio.value = now.r;
    const limit = END / SIZE, middle = guess(now.x, now.r), wide = left(now.r);
    hill.fill(-limit, now.x);
    ghost.fill(now.x, limit);
    for (let i = 0; i <= STEPS; i++) {
      /* the steps are finer near the top of the face */
      const y = Math.max(-limit, Math.min(limit, middle + (i / STEPS * 2 - 1) * 4 * wide));
      spots.setXYZ(2 * i, y * SIZE, FLOOR + .01, now.x * SIZE + .004);
      spots.setXYZ(2 * i + 1, y * SIZE, lift(now.x, y), now.x * SIZE + .004);
      b.set(y * SIZE, lift(now.x, y), now.x * SIZE + .008);
      if (i) edge.put(i - 1, a, b);
      a.copy(b);
    }
    spots.needsUpdate = true;
    const top = lift(now.x, middle);
    pin.position.set(middle * SIZE, FLOOR, now.x * SIZE + .02);
    pin.scale.y = top - FLOOR + .22;
    cut.set(middle * SIZE, top + .42, now.x * SIZE);
    before.scale.x = 2 * SIZE;
    before.position.set(0, FLOOR + .05, ROW[0]);
    after.scale.x = 2 * SIZE * wide;
    after.position.set(middle * SIZE, FLOOR + .05, ROW[1]);
    old.set(SIZE + .05, FLOOR + .05, ROW[0]);
    fresh.set((middle + wide) * SIZE + .05, FLOOR + .05, ROW[1]);
    rain();
  }

  /* each ball falls, rests where it landed, and goes; it rests on the hill, or on the plate in front of the cut */
  function rain() {
    pairs.forEach((q, i) => {
      const y = now.r * q.x + left(now.r) * q.v, inside = Math.max(Math.abs(q.x), Math.abs(y)) * SIZE < HALF - .05;
      const age = kit.resting() ? .5 : (now.clock * .06 + q.at) % 1, drop = 1 - part(age, 0, .07), size = .034 * (inside ? 1 : 0) * smooth(part(age, 0, .015)) * (1 - smooth(part(age, .93, 1)));
      const ground = q.x <= now.x ? lift(q.x, y) : FLOOR + .012;
      balls.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(y * SIZE, ground + .03 + FALL * (1 - (1 - drop) ** 2), q.x * SIZE));
    });
    balls.instanceMatrix.needsUpdate = true;
    kit.shadows();
  }
  return {
    time: 1400,
    begin(state) { goal = state; from = {...now}; },
    pose(p) { const t = smooth(p); now.r = mix(from.r, goal.r, t); now.x = mix(from.x, goal.x, t); layout(); },
    tick(dt) { if (dt) { now.clock += dt; rain(); } },
    dress() { layout(); }
  };
}
