/* Digital symbols fly like comets through a noisy channel. Each one leaves from its point of the constellation on the
   left, flies towards the reader and leaves a mark on the glass of the receiver. Noise bends its way. The lines on the glass are the
   decision borders: a comet that is outside its own cell is rust, and its symbol is read wrong. From step to step the
   points move, so the same energy is seen as a square (QAM), a circle (PSK), a line (ASK) or two tones (FSK). */
import {
  BoxGeometry, BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector2
} from 'three';
import { BALLS, SYMBOLS, places, spread, symbols, title } from '../../lib/course-models/constellation.js';
import { COURSES } from '../../lib/course-models/courses.js';
import { OUT, mix, smooth } from './kit.js';

const SEND = 2.25, SCALE = .62, WIDE = 1.95, TALL = 1.6, FLOOR = -1.22;     /* the frames are at -SEND and +SEND; SCALE: length of one unit of the signal; WIDE, TALL: half of a frame, in units of the signal */
const ROUND = 5.4, FLY = 1.25, START = 4.6, TAIL = .24;            /* seconds from one flight of a symbol to the next, seconds in the air; TAIL: part of the way */

export function build(kit) {
  const {scene} = kit;
  Object.assign(kit.view, {turn: .9, tilt: .27, y: -.46, wide: 3.2, high: 2.02});
  const spots = () => Array.from({length: BALLS}, () => new Vector2());
  const now = {rough: spread(16), clock: START}, num = v => v.toFixed(5);
  const set = {
    uClock: {value: START}, uRough: {value: 0}, uOld: {value: spots()}, uNew: {value: spots()}, uBlend: {value: 1}, uDark: {value: .1},
    uInk: kit.colour(p => p.dark ? '#a9d3f2' : '#2f6ea5'), uHead: kit.colour(p => p.dark ? '#eef7ff' : '#12406b'), uRust: kit.colour(p => p.accent),
    uLine: kit.colour(p => p.dark ? '#dfe9f2' : '#12314e'), uGlass: kit.colour(p => p.dark ? '#7fb2da' : '#8fb6d4'), uShade: kit.colour(p => p.dark ? '#02060b' : '#3b4a5a')
  };
  kit.paint(p => { set.uDark.value = p.dark ? .22 : .12; });

  /* ---- one row of numbers for each symbol ---- */
  const list = symbols(), row = (name, n, pick) => [name, new InstancedBufferAttribute(new Float32Array(list.flatMap(pick)), n)];
  const rows = [row('aPick', 2, s => [s.ball, s.at]), row('aNoise', 2, s => s.noise), row('aBendY', 3, s => s.bend.slice(0, 3)), row('aBendZ', 3, s => s.bend.slice(3))];
  const many = (at, index) => {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    g.setIndex(index);
    rows.forEach(([name, a]) => g.setAttribute(name, a));
    g.instanceCount = SYMBOLS;
    return g;
  };
  const SIGNAL = `
    attribute vec3 aBendY, aBendZ; attribute vec2 aNoise, aPick;         /* aPick: the ball, and the moment of the start */
    uniform vec2 uOld[${BALLS}], uNew[${BALLS}]; uniform float uClock, uRough, uBlend;
    /* the noise adds up on the way, so the path is a random walk that ends at the received value */
    vec2 drift(float w){
      vec3 s = sin(3.14159265 * w * vec3(1., 2., 3.)) * vec3(.45016, .22508, .15005);
      return uRough * (aNoise * w + vec2(dot(aBendY, s), dot(aBendZ, s)));
    }
    /* 1 when another point is nearer than the own one */
    float lost(vec2 at[${BALLS}], vec2 off){
      vec2 own = at[int(aPick.x + .5)] + off;
      float wrong = 0., d = dot(off, off) - 1e-5;
      for (int i = 0; i < ${BALLS}; i++) { vec2 q = own - at[i]; wrong = max(wrong, step(dot(q, q), d)); }
      return wrong;
    }
    float astray(float w){ vec2 off = drift(w); return mix(lost(uOld, off), lost(uNew, off), uBlend); }
    float age(){ return mod(uClock - aPick.y * ${num(ROUND)}, ${num(ROUND)}); }
    vec3 place(float w){
      int own = int(aPick.x + .5);
      vec2 edge = vec2(${num(WIDE - .05)}, ${num(TALL - .05)}), v = clamp(mix(uOld[own], uNew[own], uBlend) + drift(w), -edge, edge) * ${num(SCALE)};
      return vec3(mix(-${num(SEND)}, ${num(SEND)}, w), v.y, -v.x);
    }`;
  const flat = (extra, vertex, fragment) => new ShaderMaterial({defines: extra, uniforms: set, transparent: true, depthWrite: false, side: DoubleSide, vertexShader: vertex, fragmentShader: fragment});
  const add = (geometry, material, order) => { const m = new Mesh(geometry, material); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };

  /* ---- the comets: a band that gets thin towards its end; drawn again on the plate as a shadow ---- */
  const STEPS = 26, band = [], index = [], QUAD = [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], TWO = [0, 1, 2, 2, 1, 3];
  for (let i = 0; i <= STEPS; i++) { band.push(i / STEPS, -1, 0, i / STEPS, 1, 0); if (i < STEPS) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3); }
  const trail = many(band, index), comet = shadow => flat(shadow ? {SHADOW: ''} : {}, `${SIGNAL}
    varying float vSide, vAlong, vLost;
    void main(){
      float head = age() / ${num(FLY)}, w = clamp(head - ${num(TAIL)} * (1. - position.x), 0., 1.), d = .004;
      vec3 p = place(w), way = normalize(place(min(1., w + d)) - place(max(0., w - d)) + vec3(1e-5, 0., 0.));
      vSide = position.y; vAlong = position.x; vLost = 0.;
      vec3 side = normalize(cross(way, cameraPosition - p));
      float wide = .017 * mix(.25, 1., position.x);
      #ifdef SHADOW
        p = vec3(p.x + (p.y - ${num(FLOOR)}) * .3, ${num(FLOOR + .006)}, p.z - (p.y - ${num(FLOOR)}) * .3); side = vec3(0., 0., 1.4);
        /* no shadow beyond the plate */
        vLost = step(abs(p.x), ${num(SEND + .43)});
      #endif
      /* after the hit the rest of the tail runs into the glass */
      if (head - ${num(TAIL)} > 1.) wide = 0.;
      gl_Position = projectionMatrix * viewMatrix * vec4(p + side * position.y * wide, 1.);
    }`, `uniform vec3 uInk, uHead, uRust, uShade; uniform float uDark; varying float vSide, vAlong, vLost;
    void main(){
      float soft = (1. - smoothstep(.35, 1., abs(vSide))) * vAlong * vAlong;
      #ifdef SHADOW
        gl_FragColor = vec4(uShade, uDark * soft * vLost);
      #else
        gl_FragColor = vec4(mix(mix(uInk, uHead, vAlong * vAlong), uRust, vLost), .85 * soft);
      #endif
      ${OUT}
    }`);
  add(trail, comet(true), 1);
  add(trail, comet(false), 5);

  /* ---- the head of a comet, drawn as a small ball ---- */
  add(many(QUAD, TWO), flat({}, `${SIGNAL}
    varying vec2 vAt; varying float vLost;
    void main(){
      float head = age() / ${num(FLY)}, w = min(head, 1.);
      vAt = position.xy; vLost = 0.;
      vec4 view = viewMatrix * vec4(place(w), 1.);
      view.xy += position.xy * .03 * smoothstep(0., .06, head) * step(head, 1.);
      gl_Position = projectionMatrix * view;
    }`, `uniform vec3 uHead, uRust; varying vec2 vAt; varying float vLost;
    void main(){
      float r = length(vAt), edge = fwidth(r);
      /* light from the upper left */
      float light = .8 + .45 * max(0., dot(vec3(vAt, sqrt(max(0., 1. - r * r))), normalize(vec3(-.5, .7, .6))));
      gl_FragColor = vec4(mix(uHead, uRust, vLost) * light, 1. - smoothstep(1. - 1.5 * edge, 1., r));
      ${OUT}
    }`), 6);

  /* ---- the marks on the glass, with a ring that opens at the moment of the hit ---- */
  add(many(QUAD, TWO), flat({}, `${SIGNAL}
    varying vec2 vAt; varying float vLost, vOpen, vStay;
    void main(){
      float since = age() - ${num(FLY)}, left = ${num(ROUND - FLY)} - since;
      vOpen = clamp(since / .45, 0., 1.); vStay = step(0., since) * smoothstep(0., .8, left); vLost = astray(1.); vAt = position.xy * 3.4;
      vec3 p = place(1.) + vec3(.012, position.y * .022 * 3.4, position.x * .022 * 3.4) * vec3(1., step(0., since), step(0., since));
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    }`, `uniform vec3 uInk, uHead, uRust; varying vec2 vAt; varying float vLost, vOpen, vStay;
    void main(){
      float r = length(vAt), edge = fwidth(r), dot = 1. - smoothstep(1. - edge, 1. + edge, r);
      float ring = (1. - vOpen) * (1. - smoothstep(.12, .32 + edge, abs(r - mix(.6, 3., vOpen))));
      /* a wrong symbol is a cross, so colour is not its only sign */
      vec2 arm = abs(vec2(vAt.x + vAt.y, vAt.x - vAt.y)) * .7071;
      float cross = (1. - smoothstep(.34, .34 + edge, min(arm.x, arm.y))) * (1. - smoothstep(2.1, 2.1 + edge, r));
      gl_FragColor = vec4(mix(mix(uHead, uInk, .6), uRust, vLost), vStay * max(mix(dot * .92, cross, vLost), ring * .8));
      if (gl_FragColor.a < .01) discard;
      ${OUT}
    }`), 8);

  /* ---- the two panes; the right one carries the decision borders ---- */
  const pane = borders => flat(borders ? {BORDERS: ''} : {}, 'varying vec2 vAt; void main(){ vAt = vec2(-position.z, position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `
    uniform vec3 uGlass, uLine; uniform float uBlend; uniform vec2 uOld[${BALLS}], uNew[${BALLS}]; varying vec2 vAt;
    /* a border lies where two points are equally near */
    float rule(vec2 v, vec2 at[${BALLS}], float w){
      vec2 best = at[0];
      for (int i = 1; i < ${BALLS}; i++) if (distance(v, at[i]) < distance(v, best)) best = at[i];
      float gap = 9.;
      for (int i = 0; i < ${BALLS}; i++) { vec2 way = at[i] - best; float far = length(way); if (far > .01) gap = min(gap, dot(.5 * (at[i] + best) - v, way) / far); }
      return 1. - smoothstep(w * .5, w * 1.3, gap);
    }
    void main(){
      vec2 v = vAt / ${num(SCALE)};
      float line = 0.;
      #ifdef BORDERS
        float thin = max(length(fwidth(v)), .006);
        line = mix(rule(v, uOld, thin), rule(v, uNew, thin), uBlend) * .6;
      #else
        /* the two axes of the signal */
        vec2 w = fwidth(v), on = 1. - smoothstep(w * .7, w * 1.7, abs(v)); line = max(on.x, on.y) * .4;
      #endif
      gl_FragColor = vec4(mix(uGlass, uLine, line), max(.2, line));
      ${OUT}
    }`);
  const size = TALL * SCALE, half = WIDE * SCALE, sheet = new PlaneGeometry(2 * half, 2 * size).rotateY(Math.PI / 2);
  for (const side of [-1, 1]) add(sheet, pane(side > 0), side > 0 ? 7 : 2).position.x = side * SEND;

  /* ---- frames, feet and plate ---- */
  const steel = kit.solid(p => p.dark ? '#dfe9f2' : '#12314e', {roughness: .4, metalness: .1}), one = new BoxGeometry(1, 1, 1);
  const block = (x, y, z, w, h, d, ink = steel) => { const m = new Mesh(one, ink); m.position.set(x, y, z); m.scale.set(w, h, d); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  for (const x of [-SEND, SEND]) for (const s of [-1, 1]) {
    block(x, s * size, 0, .05, .036, 2 * half + .036);
    block(x, 0, s * half, .05, 2 * size, .036);
    block(x, (FLOOR - size) / 2, s * half * .72, .036, -size - FLOOR, .036);
    block(x, FLOOR + .015, s * half * .72, .34, .03, .1);
  }
  const plate = block(0, FLOOR - .08, 0, 2 * SEND + .9, .16, 2.85, kit.solid(p => p.dark ? '#25364a' : '#efe9dc', {roughness: .95}));
  plate.castShadow = false;
  const dark = {value: .2}, shade = add(new PlaneGeometry(9, 6).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: {uColor: kit.colour(p => p.dark ? '#02060b' : '#12314e'), uDark: dark}, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vAt; uniform vec3 uColor; uniform float uDark; void main(){ vec2 q = max(abs(vAt) - vec2(2.45, 1.2), 0.); gl_FragColor = vec4(uColor, uDark * pow(max(0., 1. - length(q) / 1.3), 2.2)); ${OUT} }`
  }), 0);
  kit.paint(p => { dark.value = p.dark ? .6 : .2; });
  shade.position.y = FLOOR - .17;

  /* ---- the points of the constellation on the left pane; with few points, several balls share one ---- */
  const {steps} = COURSES.constellation, all = places(steps), thick = s => .044 + .03 * (1 - Math.log2(s.m) / 4);
  const balls = new InstancedMesh(new SphereGeometry(1, 24, 16), steel, BALLS), matrix = new Matrix4();
  balls.castShadow = true;
  balls.frustumCulled = false;
  scene.add(balls);
  let from = null, goal = null, last = null;
  function points(t) {
    const r = mix(thick(from.state), thick(goal.state), t);
    for (let i = 0; i < BALLS; i++) {
      const a = set.uOld.value[i], b = set.uNew.value[i];
      balls.setMatrixAt(i, matrix.makeScale(r, r, r).setPosition(-SEND, mix(a.y, b.y, t) * SCALE, -mix(a.x, b.x, t) * SCALE));
    }
    balls.instanceMatrix.needsUpdate = true;
  }
  const put = (list, state) => all[steps.findIndex(s => title(s) === title(state))].forEach((p, i) => list[i].set(...p));
  return {
    time: 1300,
    begin(state) {
      from = {rough: now.rough, state: last ?? state};
      goal = {rough: spread(state.db), state};
      put(set.uOld.value, from.state);
      put(set.uNew.value, state);
      last = state;
      if (kit.resting()) set.uClock.value = now.clock = START;
    },
    pose(p) {
      const t = smooth(p);
      set.uBlend.value = t;
      set.uRough.value = now.rough = mix(from.rough, goal.rough, t);
      points(t);
      kit.shadows();
    },
    tick(dt) { if (dt) set.uClock.value = now.clock = (now.clock + dt) % ROUND; }
  };
}
