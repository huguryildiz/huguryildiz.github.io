/* A car drives down a road, and the radio signal of the mast reaches it on many paths: directly, from the houses and
   from the ground. Each path is a thin wave with its own length, so the waves arrive in step or against each other.
   The curtain on the road shows the power at each place: it is rust where the waves cancel. A second
   mast stands at the other end. It is silent until the last step, where the car changes to it on the way (handoff). */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, PlaneGeometry,
  ShaderMaterial, SphereGeometry, Vector3
} from 'three';
import { CITY, COLUMNS, OTHER, PATHS, average, change, corners, levels, share } from '../../lib/course-models/fading.js';
import { OUT, mix, part, smooth } from './kit.js';
import { bars } from './wire.js';

const LOW = -45, HIGH = 10, TALL = .92, LINKS = 32, STEPS = 90;            /* the curtain covers LOW to HIGH dB; LINKS: straight pieces of all paths */
const LEFT = -2.75, FRONT = 1.3, DEEP = .62;                                             /* the plate, and the depth of the houses */

export function build(kit) {
  const {scene} = kit, num = v => v.toFixed(5);
  Object.assign(kit.view, {turn: -.5, tilt: .42, y: .16, wide: 3.3, high: 1.66});
  const put = (geometry, material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const box = (from, to, material) => put(new BoxGeometry(...to.map((v, i) => v - from[i])), material, ...to.map((v, i) => (v + from[i]) / 2));

  /* ---- plate, road and houses. The faces towards the road are flat, as in the model ---- */
  const right = CITY.end + DEEP, rear = CITY.wall - DEEP;
  box([LEFT, -.16, rear - .06], [right + .06, 0, FRONT], kit.solid(p => p.dark ? '#25364a' : '#efe9dc', {roughness: .95}));
  const tar = kit.solid(p => p.dark ? '#1a2736' : '#d8d3c7', {roughness: .95}), paint = kit.solid(p => p.dark ? '#8fa6bb' : '#fbfaf6', {roughness: .9});
  box([LEFT, 0, CITY.road - .3], [CITY.end - .12, .006, CITY.road + .3], tar);
  for (let x = LEFT + .12; x < CITY.end - .35; x += .3) box([x, .006, CITY.road - .19], [x + .15, .009, CITY.road - .175], paint);
  const walls = ['#e6dfd0', '#dfe4e6', '#ece6da', '#d5dde2'], night = ['#34485e', '#3b5168', '#304357', '#40566d'];
  const plaster = walls.map((c, i) => kit.solid(p => p.dark ? night[i] : c, {roughness: .9})), panes = [];
  const house = (from, to, k, face) => {
    box(from, to, plaster[k]);
    /* a flat roof with a low edge */
    box([from[0] + .05, to[1], from[2] + .05], [to[0] - .05, to[1] + .035, to[2] - .05], plaster[(k + 2) % 4]);
    const along = face === 'z' ? 0 : 2, wide = to[along] - from[along], n = Math.max(2, Math.round(wide / .19)), rows = Math.floor((to[1] - .16) / .2);
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      const a = from[along] + wide * (i + .5) / n, y = .19 + r * .2;
      panes.push(face === 'z' ? [a, y, to[2], 0] : [from[0], y, a, 1]);
    }
  };
  let x = LEFT + .08;
  [[.72, .98, 0], [.62, .8, 1], [.8, 1.18, 2], [.66, .88, 3], [.7, 1.08, 0], [.62, .8, 1], [9, 1.2, 3]].forEach(([w, h, k]) => {
    const end = Math.min(x + w, right);
    house([x, 0, rear], [end, h, CITY.wall], k, 'z');
    x = end;
  });
  [[CITY.wall + .02, -.2, .98, 2], [-.2, .45, .82, 0], [.45, 1.12, 1.02, 1]].forEach(([a, b, h, k]) => house([CITY.end, 0, a], [right, h, b], k, 'x'));
  const glass = new InstancedMesh(new BoxGeometry(.085, .115, .012), kit.solid(p => p.dark ? '#9db7cc' : '#7f9db4', {roughness: .35}), panes.length), matrix = new Matrix4();
  panes.forEach(([a, b, c, side], i) => glass.setMatrixAt(i, matrix.makeRotationY(side ? Math.PI / 2 : 0).setPosition(a, b, c)));
  scene.add(glass);

  /* ---- the masts: a thin lattice with an antenna on top ---- */
  const steel = kit.solid(p => p.dark ? '#dfe9f2' : '#12314e', {roughness: .4, metalness: .1}), green = kit.solid(p => p.life, {roughness: .4});
  const mast = ([mx, my, mz], head) => {
    const group = new Group(), rows = [], levels = 8, corner = (l, k) => { const h = mix(.13, .025, l / levels); return new Vector3(h * [1, 1, -1, -1][k], mix(0, my - .08, l / levels), h * [1, -1, -1, 1][k]); };
    for (let k = 0; k < 4; k++) for (let l = 0; l < levels; l++) rows.push([corner(l, k), corner(l + 1, k), .009], [corner(l, k), corner(l + 1, (k + 1) % 4), .005], [corner(l + 1, k), corner(l + 1, (k + 1) % 4), .006]);
    rows.push([new Vector3(0, my - .08, 0), new Vector3(0, my + .16, 0), .009]);
    const ball = new Mesh(new SphereGeometry(.05, 24, 16), head);
    ball.position.y = my;
    ball.castShadow = true;
    group.add(bars(rows, steel), ball);
    group.position.set(mx, 0, mz);
    scene.add(group);
  };
  mast(CITY.mast, steel);
  mast(OTHER, green);
  /* a small post marks the place of the handoff */
  const post = put(new CylinderGeometry(.006, .006, 1, 8).translate(0, .5, 0), steel, change, 0, CITY.road), knob = put(new SphereGeometry(.026, 20, 14), green, change, 0, CITY.road);

  /* ---- the car ---- */
  const body = kit.solid(p => p.dark ? '#f2f7fb' : '#1d4a75', {roughness: .35, metalness: .15}), cabin = kit.solid(p => p.dark ? '#5d7c97' : '#a9c4d9', {roughness: .25}), wheel = kit.solid(p => p.dark ? '#0b1118' : '#22303d', {roughness: .8});
  const car = [], ride = (geometry, material, a, y, c) => { const m = put(geometry, material, 0, y, CITY.road + c); car.push([m, a]); return m; };
  /* the front antenna is at the place where the signal is measured */
  ride(new BoxGeometry(.42, .062, .17), body, -.1, .068, 0);
  ride(new BoxGeometry(.24, .055, .145), cabin, -.11, .126, 0);
  ride(new BoxGeometry(.2, .012, .135), body, -.11, .158, 0);
  for (const a of [-.23, .03]) for (const c of [-.078, .078]) ride(new CylinderGeometry(.036, .036, .022, 20).rotateX(Math.PI / 2), wheel, a, .037, c);
  const pin = a => [ride(new CylinderGeometry(.0045, .0045, 1, 8), steel, a, 0, 0), ride(new SphereGeometry(.018, 16, 12), steel, a, 0, 0)], first = pin(0), second = pin(-CITY.apart);
  const raise = ([rod, tip], up) => { const top = mix(.15, CITY.roof, up); rod.scale.y = Math.max(.01, top - .14); rod.position.y = (top + .14) / 2; tip.position.y = top; tip.scale.setScalar(Math.max(.01, up)); rod.visible = tip.visible = up > .01; };
  raise(first, 1);

  /* ---- the paths, drawn as waves that run to the car ---- */
  const wave = new InstancedBufferGeometry(), at = [], index = [];
  for (let i = 0; i <= STEPS; i++) { at.push(i / STEPS, -1, 0, i / STEPS, 1, 0); if (i < STEPS) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3); }
  wave.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  wave.setIndex(index);
  const live = (name, n) => { const a = new InstancedBufferAttribute(new Float32Array(LINKS * n), n); a.setUsage(DynamicDrawUsage); wave.setAttribute(name, a); return a; };
  const from = live('aFrom', 3), to = live('aTo', 3), mark = live('aMark', 4);            /* aMark: way before this piece, strength (below 0: turned over by the faces), visibility, 1 for the second mast */
  const flow = {uRun: {value: 0}, uInk: kit.colour(p => p.dark ? '#a9d3f2' : '#2f6ea5'), uDirect: kit.colour(p => p.dark ? '#ffffff' : '#0f355a'), uOther: kit.colour(p => p.life)};
  const waves = new Mesh(wave, new ShaderMaterial({
    uniforms: flow, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `attribute vec3 aFrom, aTo; attribute vec4 aMark; uniform float uRun; varying float vSide, vShow, vPlain, vOther;
      void main(){
        vec3 way = aTo - aFrom;
        float size = max(length(way), 1e-4), s = position.x * size;
        way /= size;
        vec3 p = aFrom + way * s, side = normalize(cross(way, cameraPosition - p));
        /* the phase follows from the length of the whole way */
        p += side * sin(6.2831853 * ((aMark.x + s) / ${num(CITY.wave)} - uRun)) * .034 * aMark.y;
        vSide = position.y; vShow = aMark.z; vOther = aMark.w; vPlain = step(.99, aMark.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(p + side * position.y * mix(.0075, .011, vPlain), 1.);
      }`,
    fragmentShader: `uniform vec3 uInk, uDirect, uOther; varying float vSide, vShow, vPlain, vOther;
      void main(){ gl_FragColor = vec4(mix(mix(uInk, uDirect, vPlain), uOther, vOther), vShow * mix(.85, 1., vPlain) * (1. - smoothstep(.4, 1., abs(vSide)))); ${OUT} }`
  }));
  waves.frustumCulled = false;
  waves.renderOrder = 6;
  scene.add(waves);

  /* ---- the curtain: the new measurement behind the car, the old one still ahead of it ---- */
  const cloth = new BufferGeometry(), cells = [], rows = [], strip = () => new BufferAttribute(new Float32Array((COLUMNS + 1) * 2), 1);
  const place = i => mix(CITY.from, CITY.to, i / COLUMNS);
  for (let i = 0; i <= COLUMNS; i++) { cells.push(place(i), 0, 0, place(i), 1, 0); if (i < COLUMNS) rows.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3); }
  cloth.setAttribute('position', new BufferAttribute(new Float32Array(cells), 3));
  cloth.setAttribute('aOld', strip());
  cloth.setAttribute('aNew', strip());
  const tones = [strip(), strip()];
  cloth.setAttribute('aOldTone', tones[0]);
  cloth.setAttribute('aNewTone', tones[1]);
  cloth.setIndex(rows);
  const set = {uCar: {value: CITY.from}, uAhead: {value: 0}, uInk: kit.colour(p => p.dark ? '#7fb2da' : '#3f7fb5'), uTop: kit.colour(p => p.dark ? '#eef7ff' : '#0f355a'), uRust: kit.colour(p => p.accent), uOther: flow.uOther, uLines: {value: [0, 0]}};
  const hang = extra => new ShaderMaterial({
    defines: extra, uniforms: set, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `attribute float aOld, aNew, aOldTone, aNewTone; uniform float uCar; varying float vHigh, vUp, vX, vTone;
      void main(){
        vHigh = position.x <= uCar ? aNew : aOld; vTone = position.x <= uCar ? aNewTone : aOldTone; vUp = position.y; vX = position.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, .012 + vHigh * position.y, 0., 1.);
      }`,
    fragmentShader: `uniform float uCar, uAhead, uLines[2]; uniform vec3 uInk, uTop, uRust, uOther; varying float vHigh, vUp, vX, vTone;
      void main(){
        float y = vHigh * vUp, db = mix(${num(LOW)}, ${num(HIGH)}, vHigh / ${num(TALL)});
        /* threads of the cloth, and a clear line on top */
        float q = vX / .0236, w = fwidth(q), thread = mix(.5 + .5 * cos(6.2831853 * q), .5, smoothstep(.25, .6, w));
        float edge = max(fwidth(y), .001), line = 1. - smoothstep(.011, .011 + 1.5 * edge, vHigh - y);
        float lost = (1. - smoothstep(-11., -7., db)) * (1. - mix(uLines[1], uLines[0], step(uCar, vX)));
        vec3 ink = mix(mix(mix(uInk, uTop, line), uOther, vTone), uRust, lost);
        float cover = mix(.2 + .32 * thread, .95, line);
        #ifdef LINE
          /* the level of the mast that is not in use, as a dashed line */
          gl_FragColor = vec4(mix(uInk, uOther, vTone), line * .9 * step(.4, fract(vX / .07)) * mix(uLines[1], uLines[0] * uAhead, step(uCar, vX)));
        #else
        gl_FragColor = vec4(ink, max(cover, lost * .8) * mix(1., uAhead, step(uCar, vX)));
        #endif
        ${OUT}
      }`
  });
  const curtain = new Mesh(cloth, hang({}));
  curtain.position.z = CITY.road;
  curtain.frustumCulled = false;
  curtain.renderOrder = 5;
  scene.add(curtain);
  /* the same strip again for the mast that is not in use */
  const spare = cloth.clone(), quiet = new Mesh(spare, hang({LINE: ''}));
  quiet.position.z = CITY.road;
  quiet.frustumCulled = false;
  quiet.renderOrder = 5;
  scene.add(quiet);
  const tall = (db, low = LOW) => TALL * Math.min(1, Math.max(.012, (db - low) / (HIGH - low))), calm = db => tall(db, -12);     /* calm: the handoff has no deep fades, so its scale is larger */
  const fill = (strip, name, high) => { const a = strip.getAttribute(name); for (let i = 0; i <= COLUMNS; i++) { const v = high(place(i), i); a.setX(2 * i, v); a.setX(2 * i + 1, v); } a.needsUpdate = true; };
  /* age: 'aOld' or 'aNew' */
  function measure(age, state) {
    const second = x => state.handoff && x >= change, row = state.handoff ? null : levels(state);
    fill(cloth, age, (x, i) => state.handoff ? calm(average(x, second(x) ? OTHER : CITY.mast)) : tall(row[i]));
    fill(cloth, `${age}Tone`, x => second(x) ? 1 : 0);
    fill(spare, age, x => calm(average(x, second(x) ? CITY.mast : OTHER)));
    fill(spare, `${age}Tone`, x => second(x) ? 0 : 1);
    set.uLines.value[age === 'aNew' ? 1 : 0] = state.handoff ? 1 : 0;
  }

  /* ---- soft shadow of the plate on the page ---- */
  const dark = {value: .2}, shade = new Mesh(new PlaneGeometry(10, 7).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: {uColor: kit.colour(p => p.dark ? '#02060b' : '#12314e'), uDark: dark}, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vAt; uniform vec3 uColor; uniform float uDark; void main(){ vec2 q = max(abs(vAt) - vec2(2.75, 1.25), 0.); gl_FragColor = vec4(uColor, uDark * pow(max(0., 1. - length(q) / 1.3), 2.2)); ${OUT} }`
  }));
  kit.paint(p => { dark.value = p.dark ? .6 : .2; });
  shade.position.set((LEFT + right) / 2, -.17, (rear + FRONT) / 2);
  scene.add(shade);

  const now = {show: PATHS.map(() => 0), two: 0, hand: 0};
  let before = null, last = null;
  /* the car is at x, and every path ends at its antenna */
  function drive(x) {
    car.forEach(([m, a]) => { m.position.x = x + a; });
    let n = 0;
    const past = now.hand > 0 && last.handoff && x >= change;
    PATHS.forEach((_, k) => {
      const c = corners(k, x), power = Math.abs(share(k)), size = k || !past ? share(k) : .8;
      for (let j = 1, way = 0; j < c.length; j++, n++) {
        from.setXYZ(n, ...c[j - 1]);
        to.setXYZ(n, ...c[j]);
        mark.setXYZW(n, way, size, now.show[k] * mix(.4, 1, power) * (past ? 1 - .45 * now.hand : 1), 0);
        way += Math.hypot(...c[j].map((v, i) => v - c[j - 1][i]));
      }
    });
    /* the wave of the second mast is strong once the car uses it */
    if (now.hand > 0) {
      from.setXYZ(n, ...OTHER);
      to.setXYZ(n, x, CITY.roof, CITY.road);
      mark.setXYZW(n++, 0, past ? 1 : .8, now.hand * (past ? 1 : .55), 1);
    }
    post.visible = knob.visible = past;
    const top = calm(average(change, OTHER)) + .13;
    post.scale.y = top;
    knob.position.y = top;
    wave.instanceCount = n;
    from.needsUpdate = to.needsUpdate = mark.needsUpdate = true;
    set.uCar.value = x;
    kit.shadows();
  }
  return {
    time: 3000,
    begin(state) {
      before = {show: [...now.show], two: now.two, hand: now.hand, first: !last};
      measure('aOld', last ?? state);
      measure('aNew', state);
      last = state;
    },
    pose(p) {
      /* first the paths change, and the car drives all the time */
      const t = smooth(part(p, 0, .16));
      now.show = PATHS.map((_, k) => mix(before.show[k], k < last.paths ? 1 : 0, t));
      now.two = mix(before.two, last.antennas > 1 ? 1 : 0, t);
      now.hand = mix(before.hand, last.handoff ? 1 : 0, t);
      raise(second, now.two);
      set.uAhead.value = before.first ? 0 : .38 * (1 - part(p, .8, 1));
      drive(mix(CITY.from, CITY.to, smooth(p) * .35 + p * .65));
    },
    tick(dt) { if (dt) flow.uRun.value = (flow.uRun.value + dt * 1.1) % 1; }
  };
}
