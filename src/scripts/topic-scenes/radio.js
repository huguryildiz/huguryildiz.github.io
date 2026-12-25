/* A bundle of threads carries a random message from left to right. A radio tower puts the message on a carrier, by AM
   or FM. On the way noise pulls the threads apart. A dish collects them, and a receiver takes the message back. Each
   thread is one reception with its own noise, so a tight ribbon is a good reception and a frayed one is a bad one. */
import {
  BoxGeometry, BufferAttribute, CylinderGeometry, DataTexture, DoubleSide, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, LatheGeometry, Mesh,
  NearestFilter, PlaneGeometry, RGBAFormat, ShaderMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3
} from 'three';
import { COURSES } from '../../lib/course-models/courses.js';
import { CARRIER, INDEX, PERIOD, SWING, THREADS, TONES, message, receive } from '../../lib/course-models/radio.js';
import { OUT, mix, smooth } from './kit.js';
import { bars, wire } from './wire.js';

const HALF = 3.55, SEND = 1.55, SCALE = 2, WIDE = .85, FLOOR = -1.12, FOCUS = .3, BOWL = .52, START = 6.4, SPEED = .3;    /* SCALE: length of one unit of time. The tower is at -SEND, the focus of the dish at +SEND */
const LOW = .5, HIGH = .4;                                                                     /* heights of the message and of the signal */

export function build(kit) {
  const {scene} = kit;
  Object.assign(kit.view, {turn: -.5, tilt: .36, y: -.36, wide: 3.7, high: 1.85});
  const now = {fm: 1, clock: START};

  /* ---- what the receivers give back and the noise that they got: one row for each thread; a change blends two tables ---- */
  const size = receive('FM', 20, 1).output.length, table = () => { const t = new DataTexture(new Float32Array(4 * size * THREADS), size, THREADS, RGBAFormat, FloatType); t.minFilter = t.magFilter = NearestFilter; return t; };
  const tables = [table(), table()], blend = {value: 1};
  const fill = (t, state) => { for (let i = 0; i < THREADS; i++) { const {output, noise} = receive(state.kind, state.db, i + 1); for (let s = 0; s < size; s++) t.image.data.set([output[s], noise[2 * s], noise[2 * s + 1], 0], 4 * (i * size + s)); } t.needsUpdate = true; };

  /* ---- the threads: one copy of a thin band for each, placed by the graphics card ---- */
  const STEPS = 1300, shape = new InstancedBufferGeometry(), at = new Float32Array((STEPS + 1) * 6), index = [], place = new Float32Array(THREADS);
  for (let i = 0; i <= STEPS; i++) { at.set([i / STEPS, -1, 0, i / STEPS, 1, 0], i * 6); if (i < STEPS) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3); }
  for (let i = 0; i < THREADS; i++) place[i] = i;
  shape.setIndex(index);
  shape.setAttribute('position', new BufferAttribute(at, 3));
  shape.setAttribute('aThread', new InstancedBufferAttribute(place, 1));
  const num = v => v.toFixed(5), tones = f => TONES.map(f).join(' + '), angle = w => `${num(2 * Math.PI * w.k / PERIOD)} * t + ${num(w.p)}`;
  const set = {uClock: {value: START}, uFm: {value: 1}, uOld: {value: tables[0]}, uNew: {value: tables[1]}, uBlend: blend,
    uDeep: kit.colour(p => p.dark ? '#5f9fd0' : '#1c4f80'), uPale: kit.colour(p => p.dark ? '#dff0ff' : '#86b3d6'), uRust: kit.colour(p => p.accent), uShade: kit.colour(p => p.dark ? '#02060b' : '#3b4a5a'), uDark: {value: .1}};
  kit.paint(p => { set.uDark.value = p.dark ? .16 : .085; });
  /* the same threads are drawn twice: in the air, and pressed on the plate as their shadow */
  const bundle = shadow => new ShaderMaterial({
    defines: shadow ? {SHADOW: ''} : {}, uniforms: set, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `attribute float aThread; uniform float uClock, uFm, uBlend; uniform highp sampler2D uOld, uNew;
      varying float vSide, vLost, vTone;
      float message(float t){ return ${tones(w => `${num(w.a)} * cos(${angle(w)})`)}; }
      float swing(float t){ return ${tones(w => `${num(SWING * w.a * PERIOD / w.k)} * sin(${angle(w)})`)}; }
      /* the output of the receiver and the two parts of its noise */
      vec3 read(highp sampler2D from, float t){
        float q = fract(t / ${num(PERIOD)}) * ${num(size)}, k = floor(q);
        int row = int(aThread + .5);
        return mix(texelFetch(from, ivec2(int(k), row), 0).rgb, texelFetch(from, ivec2(int(mod(k + 1., ${num(size)})), row), 0).rgb, q - k);
      }
      float gap(float x){ return x > ${num(SEND)} ? max(0., x - ${num(SEND + FOCUS)}) : abs(abs(x) - ${num(SEND)}); }
      /* height of a thread at place x, and how far it is from where it should be */
      vec2 height(float x){
        float t = mod(uClock - x / ${num(SCALE)}, ${num(PERIOD)}), m = message(t);
        /* the threads meet on the tower and in the focus, and leave behind the dish */
        float tie = smoothstep(.03, .55, gap(x));
        if (abs(x) > ${num(SEND)}) {
          float got = x < 0. ? m : clamp(mix(read(uOld, t).x, read(uNew, t).x, uBlend), -1.7, 1.7);
          return vec2(got * ${num(LOW)}, abs(got - m)) * tie;
        }
        float a = 6.2831853 * ${num(CARRIER)} * t, way = (x + ${num(SEND)}) / ${num(2 * SEND)};
        /* the noise adds up on the way to the dish */
        vec2 part = mix(read(uOld, t).yz, read(uNew, t).yz, uBlend);
        float n = (part.x * cos(a) - part.y * sin(a)) * mix(.66, 1., uFm) * way;
        return vec2((mix((1. + ${num(INDEX)} * m) * .66 * cos(a), cos(a + swing(t)), uFm) + n) * ${num(HIGH)}, abs(n) * .8) * tie;
      }
      void main(){
        float x = (position.x * 2. - 1.) * ${num(HALF)}, d = .004;
        vec2 h = height(x);
        float near = gap(x), wide = mix(.13, 1., smoothstep(0., .8, near));
        float lane = aThread / ${num(THREADS - 1)} - .5;
        vec3 p = vec3(x, h.x, lane * ${num(WIDE)} * wide), way = normalize(vec3(d, height(x + d).x - h.x, 0.));
        vec3 side = normalize(cross(way, cameraPosition - p));
        vSide = position.y; vLost = h.y; vTone = .5 + lane;
        #ifdef SHADOW
          p = vec3(p.x + (p.y - ${num(FLOOR)}) * .32, ${num(FLOOR + .006)}, p.z - (p.y - ${num(FLOOR)}) * .3); side = vec3(0., 0., 1.6);
          way = vec3(1., 0., 0.);
        #endif
        gl_Position = projectionMatrix * viewMatrix * vec4(p + side * position.y * .0125, 1.);
      }`,
    fragmentShader: `uniform vec3 uDeep, uPale, uRust, uShade; uniform float uDark; varying float vSide, vLost, vTone;
      void main(){
        #ifdef SHADOW
          gl_FragColor = vec4(uShade, uDark * (1. - smoothstep(.2, 1., abs(vSide))));
        #else
        vec3 ink = mix(uPale, uDeep, vTone);
        ink = mix(ink, uRust, smoothstep(.16, .75, vLost));
        gl_FragColor = vec4(ink * mix(.78, 1.08, sqrt(max(0., 1. - vSide * vSide))), .82 * (1. - smoothstep(.6, 1., abs(vSide))));
        #endif
        ${OUT}
      }`
  });
  for (const shadow of [true, false]) {
    const threads = new Mesh(shape, bundle(shadow));
    threads.frustumCulled = false;
    threads.renderOrder = shadow ? 1 : 3;
    scene.add(threads);
  }

  /* the message that was sent, as one dark line in front of the output */
  const TRUE = 220, sent = wire(kit, TRUE, {thick: .02, pick: p => p.dark ? '#f2f7fb' : '#0f2a44', order: 5});

  const steel = kit.solid(p => p.dark ? '#dfe9f2' : '#12314e', {roughness: .4, metalness: .1});
  const solid = (geometry, material, x, y = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, 0); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };

  /* ---- the radio tower: four legs, five levels, two crossed bars on each side ---- */
  const LEVELS = 6, tower = [], corner = (level, k) => { const t = level / LEVELS, half = mix(.27, .035, t ** .8), y = mix(FLOOR, -.06, t); return new Vector3(-SEND + half * [1, 1, -1, -1][k], y, half * [1, -1, -1, 1][k]); };
  for (let k = 0; k < 4; k++) for (let l = 0; l < LEVELS; l++) {
    const next = (k + 1) % 4;
    tower.push([corner(l, k), corner(l + 1, k), .014], [corner(l, k), corner(l + 1, next), .0075], [corner(l, next), corner(l + 1, k), .0075], [corner(l + 1, k), corner(l + 1, next), .009]);
  }
  tower.push([new Vector3(-SEND, -.06, 0), new Vector3(-SEND, .42, 0), .013]);
  scene.add(bars(tower, steel));
  solid(new SphereGeometry(.065, 28, 20), steel, -SEND);
  solid(new SphereGeometry(.028, 20, 14), steel, -SEND, .42);

  /* ---- the dish: a true parabola, with its feed in the focus ---- */
  const back = SEND + FOCUS, deep = r => r * r / (4 * FOCUS), profile = Array.from({length: 33}, (_, i) => new Vector2(BOWL * i / 32, deep(BOWL * i / 32)));
  const bowl = solid(new LatheGeometry(profile, 72).rotateZ(Math.PI / 2), kit.solid(p => p.dark ? '#8fa6bb' : '#dbe4ec', {roughness: .45, metalness: .15, side: DoubleSide}), back);
  bowl.receiveShadow = false;
  solid(new TorusGeometry(BOWL, .016, 12, 96).rotateY(Math.PI / 2), steel, back - deep(BOWL));
  solid(new CylinderGeometry(.05, .035, .1, 24).rotateZ(Math.PI / 2), steel, SEND);
  const rim = q => new Vector3(back - deep(BOWL), BOWL * Math.sin(q), BOWL * Math.cos(q)), feed = new Vector3(SEND, 0, 0), hold = new Vector3(back + .07, -.2, 0);
  scene.add(bars([...[.5, 1.17, 1.83].map(q => [feed, rim(q * Math.PI), .009]), [new Vector3(back + .07, FLOOR, 0), hold, .035], [hold, new Vector3(back + .01, -.06, 0), .03]], steel));
  solid(new CylinderGeometry(.15, .17, .05, 40), steel, back + .07, FLOOR + .025);
  const plate = new Mesh(new BoxGeometry(2 * HALF + .1, .16, 1.9).translate(0, FLOOR - .08, 0), kit.solid(p => p.dark ? '#25364a' : '#efe9dc', {roughness: .95}));
  plate.receiveShadow = true;
  const dark = {value: .2}, shade = new Mesh(new PlaneGeometry(11, 6).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: {uColor: kit.colour(p => p.dark ? '#02060b' : '#12314e'), uDark: dark}, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vAt; uniform vec3 uColor; uniform float uDark; void main(){ vec2 q = max(abs(vAt) - vec2(3.3, .7), 0.); gl_FragColor = vec4(uColor, uDark * pow(max(0., 1. - length(q) / 1.3), 2.2)); ${OUT} }`
  }));
  kit.paint(p => { dark.value = p.dark ? .6 : .2; });
  shade.position.y = FLOOR - .17;
  scene.add(plate, shade);

  /* the receivers of the coming steps run ahead of time, one in each frame */
  const ahead = COURSES.radio.steps.flatMap(s => Array.from({length: THREADS}, (_, i) => () => receive(s.kind, s.db, i + 1)));
  let from = null, goal = null, last = null;
  function flow() {
    set.uClock.value = now.clock;
    for (let i = 0; i <= TRUE; i++) {
      const x = mix(SEND + FOCUS, HALF, i / TRUE), gap = x - SEND - FOCUS, tie = smooth(Math.min(1, Math.max(0, (gap - .03) / .52)));
      sent.put(i, x, LOW * message(now.clock - x / SCALE) * tie, WIDE / 2 * mix(.13, 1, smooth(Math.min(1, gap / .8))) + .03);
    }
    sent.done();
  }
  return {
    time: 1300,
    begin(state) {
      from = {fm: now.fm};
      goal = {fm: state.kind === 'FM' ? 1 : 0};
      /* the table on show becomes the old one */
      [set.uOld.value, set.uNew.value] = [set.uNew.value, set.uOld.value];
      fill(set.uNew.value, state);
      if (!last) fill(set.uOld.value, state);
      last = state;
      if (kit.resting()) now.clock = START;
    },
    pose(p) {
      blend.value = smooth(p);
      now.fm = mix(from.fm, goal.fm, blend.value);
      set.uFm.value = now.fm;
      flow();
      kit.shadows();
    },
    tick(dt) { ahead.shift()?.(); if (dt) { now.clock = (now.clock + dt * SPEED) % PERIOD; flow(); } },
    dress() { flow(); }
  };
}
