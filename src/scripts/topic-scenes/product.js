/* The matrix product C = A*B in space. A stands on the left, B at the back, and k runs upwards in both. Where a row of A
   and a column of B meet, there is one product A(i, k)*B(k, j): a gold piece, as tall as the product. The pieces above
   one place fall down and pile up, so the pile on the floor is the sum over k, the element C(i, j). */
import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector3
} from 'three';
import { COURSES } from '../../lib/course-models/courses.js';
import { A, B, COLUMNS, INNER, ONE, ROWS, term } from '../../lib/course-models/product.js';
import { OUT, mix, part, smooth } from './kit.js';
import { laptop } from './laptop.js';
import { bars } from './wire.js';

const LEFT = -3.3, RIGHT = 3.3, EDGE = 1.36, WALL = -2.85, BACK = -1.14;              /* A stands at x = WALL, and B at z = BACK */
const UNIT = .0262, FLOOR = .012;                                                     /* height of a piece for the value 1 */
const across = j => -2.32 + j * .4, deep = i => -.7 + i * .41, up = k => .27 + (INNER - 1 - k) * .258;    /* k = 1 is the top row, as on paper */

export function build(kit) {
  const {scene} = kit, COUNT = ROWS * COLUMNS * INNER;
  Object.assign(kit.view, {turn: .4, tilt: .47, y: .33, wide: 3.55, high: 1.84});
  /* a little to the right, so the course code does not cover wall A */
  kit.camera.setViewOffset(1, 1, ...(innerWidth < 380 ? [-.1, -.08] : [-.055, -.02]), 1, 1);
  const add = (geometry, material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const ink = p => p.dark ? '#7fb2da' : '#2f6ea5', teal = p => p.life, gold = p => p.dark ? '#ffcf66' : '#e3a02c';
  add(new BoxGeometry(RIGHT - LEFT, .16, 2 * EDGE), kit.solid(p => p.dark ? '#25364a' : '#efe9dc', {roughness: .95}), 0, -.08).castShadow = false;

  /* ---- the walls of glass, their frames, and the thin lines of the grid between them ---- */
  const at = (x, y, z) => new Vector3(x, y, z), HIGH = 1.47, x1 = across(COLUMNS - 1) + .24, z1 = deep(ROWS - 1) + .24;
  const glass = pick => { const m = new MeshBasicMaterial({transparent: true, opacity: .13, depthWrite: false, side: DoubleSide}); kit.paint(p => m.color.set(pick(p))); return m; };
  const pane = (wide, material, x, z, turn) => { const m = add(new PlaneGeometry(wide, HIGH - .04), material, x, HIGH / 2, z); m.rotation.y = turn; m.castShadow = m.receiveShadow = false; m.renderOrder = 2; };
  pane(z1 - BACK, glass(ink), WALL, (z1 + BACK) / 2, Math.PI / 2);
  pane(x1 - WALL, glass(teal), (x1 + WALL) / 2, BACK, 0);
  scene.add(bars([[at(WALL, 0, z1), at(WALL, HIGH, z1), .014], [at(WALL, HIGH, z1), at(WALL, HIGH, BACK), .014], [at(WALL, .012, z1), at(WALL, .012, BACK), .014]], kit.solid(ink, {roughness: .5})));
  scene.add(bars([[at(x1, 0, BACK), at(x1, HIGH, BACK), .014], [at(x1, HIGH, BACK), at(WALL, HIGH, BACK), .014], [at(x1, .012, BACK), at(WALL, .012, BACK), .014]], kit.solid(teal, {roughness: .5})));
  scene.add(bars([[at(WALL, 0, BACK), at(WALL, HIGH + .02, BACK), .018]], kit.solid(p => p.dark ? '#dfe9f2' : '#12314e', {roughness: .4})));
  const grid = [];
  for (let k = 0; k < INNER; k++) {
    for (let i = 0; i < ROWS; i++) grid.push([at(WALL, up(k), deep(i)), at(x1 - .2, up(k), deep(i)), .0022]);
    for (let j = 0; j < COLUMNS; j++) grid.push([at(across(j), up(k), BACK), at(across(j), up(k), z1 - .2), .0022]);
  }
  const web = new MeshBasicMaterial({transparent: true, opacity: .4, depthWrite: false});
  kit.paint(p => web.color.set(p.dark ? '#7f97ad' : '#93a4b3'));
  const lines = bars(grid, web);
  lines.castShadow = false;
  scene.add(lines);
  /* a small tile on the floor for each element of C */
  const tiles = new InstancedMesh(new BoxGeometry(.3, .012, .3), kit.solid(p => p.dark ? '#34485e' : '#ddd6c6', {roughness: .9}), ROWS * COLUMNS), spot = new Matrix4();
  for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLUMNS; j++) tiles.setMatrixAt(i * COLUMNS + j, spot.makeTranslation(across(j), .006, deep(i)));
  tiles.receiveShadow = true;
  scene.add(tiles);

  /* ---- the elements of A and B: a larger ball is a larger number ---- */
  const size = v => .022 + .0245 * v;
  const wall = (values, place, pick) => {
    const n = values[0].length, m = new InstancedMesh(new SphereGeometry(1, 24, 18), kit.solid(pick, {roughness: .42}), values.length * n);
    m.castShadow = true;
    scene.add(m);
    return grow => {
      values.forEach((row, r) => row.forEach((v, c) => { const s = size(v) * (1 + grow(r, c)); m.setMatrixAt(r * n + c, spot.makeScale(s, s, s).setPosition(...place(r, c))); }));
      m.instanceMatrix.needsUpdate = true;
    };
  };
  const left = wall(A, (i, k) => [WALL, up(k), deep(i)], ink), back = wall(B, (k, j) => [across(j), up(k), BACK], teal);

  /* ---- the names of the matrices ---- */
  const letter = (text, pick, x, z) => {
    const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), face = new CanvasTexture(canvas);
    canvas.width = canvas.height = 128;
    face.colorSpace = SRGBColorSpace;
    kit.paint(p => { pen.clearRect(0, 0, 128, 128); pen.fillStyle = pick(p); pen.font = 'italic 700 112px Georgia, serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(text, 64, 68); face.needsUpdate = true; });
    const m = add(new PlaneGeometry(.38, .38), new MeshBasicMaterial({map: face, transparent: true, depthWrite: false}), x, .016, z);
    m.castShadow = m.receiveShadow = false;
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 8;
  };
  letter('A', ink, WALL + .2, z1 - .01);
  letter('B', teal, x1 + .2, BACK + .1);
  letter('C', gold, x1 + .16, deep(ROWS - 1));

  /* ---- the products ---- */
  const pieces = new InstancedMesh(new CylinderGeometry(.095, .095, 1, 28), kit.solid(() => '#ffffff', {roughness: .38}), COUNT), light = new Color(), full = new Color(), tone = new Color();
  pieces.castShadow = pieces.receiveShadow = true;
  pieces.frustumCulled = false;
  scene.add(pieces);
  kit.paint(p => { full.set(gold(p)); light.set(p.dark ? '#ffe7ad' : '#f6cf7e'); });
  const list = [];
  for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLUMNS; j++) {
    /* the pieces pile up from the lowest one */
    let under = 0;
    for (let k = INNER - 1; k >= 0; k--) { const v = term(i, j, k); list.push({i, j, k, v, rest: FLOOR + (under + v / 2) * UNIT, one: i === ONE.i && j === ONE.j}); under += v; }
  }

  /* ---- the light from a row of A and a column of B to the place where they meet ---- */
  const beam = pick => { const m = new InstancedMesh(new CylinderGeometry(.011, .011, 1, 10).translate(0, .5, 0), kit.solid(pick, {roughness: .5}), INNER); m.frustumCulled = false; scene.add(m); return m; };
  const rays = [beam(ink), beam(teal)], tip = {x: across(ONE.j), z: deep(ONE.i)}, tilt = [new Matrix4().makeRotationZ(-Math.PI / 2), new Matrix4().makeRotationX(Math.PI / 2)], stretch = new Matrix4();
  function shine(share) {
    for (let k = 0; k < INNER; k++) [[WALL, tip.z, tip.x - WALL], [tip.x, BACK, tip.z - BACK]].forEach(([x, z, long], r) => rays[r].setMatrixAt(k, spot.makeTranslation(x, up(k), z).multiply(tilt[r]).multiply(stretch.makeScale(1, Math.max(1e-4, long * share), 1))));
    rays.forEach(m => { m.visible = share > .002; m.instanceMatrix.needsUpdate = true; });
  }

  /* ---- the laptop ---- */
  const steps = COURSES.product.steps, computer = laptop(kit, steps.map(step => step.code));
  computer.group.position.set(2.45, 0, .62);
  computer.group.rotation.y = .42;

  /* ---- soft shadow of the plate on the page ---- */
  const dark = {value: .2}, below = new Mesh(new PlaneGeometry(10.5, 6.6).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: {uColor: kit.colour(p => p.dark ? '#02060b' : '#12314e'), uDark: dark}, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vAt; uniform vec3 uColor; uniform float uDark; void main(){ vec2 q = max(abs(vAt) - vec2(3.1, 1.12), 0.); gl_FragColor = vec4(uColor, uDark * pow(max(0., 1. - length(q) / 1.3), 2.2)); ${OUT} }`
  }));
  kit.paint(p => { dark.value = p.dark ? .6 : .2; });
  below.position.y = -.17;
  scene.add(below);

  /* ---- one step: how much of each piece is there, and how far it has fallen ---- */
  let from = null, now = null, state = null, last = 1, share = 0, lit = 0;
  const steady = name => list.map(d => name === 'one' ? [d.one ? 1 : 0, d.one ? 1 : 0] : [1, name === 'sum' ? 1 : 0]);
  function draw(p) {
    last = p;
    const name = state.name;
    computer.type(steps.indexOf(state), part(p, 0, .2));
    now = list.map((d, n) => {
      const [there, down] = from[n];
      if (name === 'one') {
        /* the old piles go, then one row meets one column */
        if (!d.one || p < .24) return [there * (1 - smooth(part(p, .02, .2))), down];
        return [smooth(part(p, .44 + .03 * d.k, .56 + .03 * d.k)), smooth(part(p, .72, .96)) ** 1.5];
      }
      if (name === 'all') { const start = .2 + .5 * (d.i / ROWS * .45 + d.j / COLUMNS * .55);
        /* the pile of the step before goes first */
        if (d.one && down && p < .2) return [there * (1 - smooth(part(p, .02, .18))), down];
        return [Math.max(there * (1 - down), smooth(part(p, start, start + .22))), 0];
      }
      const start = .2 + .035 * (INNER - 1 - d.k) + .3 * d.j / COLUMNS;
      return [1, Math.max(down, part(p, start, start + .3) ** 2)];
    });
    list.forEach((d, n) => {
      const [there, down] = now[n], shown = d.v ? there : 0, wide = Math.max(1e-4, smooth(Math.min(1, shown)));
      pieces.setMatrixAt(n, spot.makeScale(wide, Math.max(1e-4, d.v * UNIT * wide), wide).setPosition(across(d.j), mix(up(d.k), d.rest, down), deep(d.i)));
      /* neighbours in a pile have two shades, so the parts of the sum stay visible */
      pieces.setColorAt(n, tone.copy(full).lerp(light, d.k % 2 ? .75 : 0));
    });
    pieces.instanceMatrix.needsUpdate = pieces.instanceColor.needsUpdate = true;
    /* the light of the step before goes out first */
    const rest = lit * (1 - smooth(part(p, 0, .16))), glow = name === 'one' ? Math.max(rest, smooth(part(p, .2, .34))) : rest;
    share = name === 'one' ? Math.max(rest, smooth(part(p, .26, .46))) : rest;
    left(i => i === ONE.i ? .35 * glow : 0);
    back((k, j) => j === ONE.j ? .35 * glow : 0);
    shine(share);
    kit.shadows();
  }
  return {
    time: 2700,
    begin(next) { state = steps.find(s => s.name === next.name); from = now ?? steady(state.name); lit = share; },
    pose: draw,
    dress() { if (state) draw(last); }
  };
}
