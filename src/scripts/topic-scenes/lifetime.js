/* Battery life in a wireless mesh. Each radio transmits its own messages and those of others, so the links get thicker
   and carry more packets near the base station. The rings are the radio waves of an antenna: they reach farther when the
   radio sends more. The battery beside a radio runs down with the messages that the radio sends. When one relay gets
   most of them, its battery is empty early and it goes silent; when the relays share them, all last longer. */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh,
  PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BATTERY, LINKS, NODES, flow, life, load } from '../../lib/course-models/lifetime.js';
import { OUT, mix, part, smooth } from './kit.js';
import { bars } from './wire.js';

const EDGE = 1.32, LEFT = -3.35, RIGHT = 3.3, STEPS = 40, SIDES = 10, MOST = 8;                          /* MOST is the largest number of messages a day on a link */
const TIP = .6, TOP = 1.12;                                                      /* height of the antennas of a radio and of the base station */
const TIME = 6200, DAYS = 12, CHANGE = .2, END = .92;                            /* the routes change first, then the same number of days passes in each case */
const SIGN = '.125';                                                             /* half of the width of a battery sign */

export function build(kit) {
  const {scene} = kit, LAST = NODES.length - 1;
  Object.assign(kit.view, {turn: -.3, tilt: .56, y: .2, wide: 3.35, high: 1.76});
  const put = (geometry, material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const steel = kit.solid(p => p.dark ? '#dfe9f2' : '#12314e', {roughness: .4, metalness: .1});
  put(new BoxGeometry(RIGHT - LEFT, .16, 2 * EDGE), kit.solid(p => p.dark ? '#25364a' : '#efe9dc', {roughness: .95}), (LEFT + RIGHT) / 2, -.08).castShadow = false;

  /* ---- the radios: handsets with an antenna; the screen goes out when the battery is empty ---- */
  const shell = kit.solid(p => p.dark ? '#c3d3e2' : '#1c3d5f', {roughness: .45}), grip = kit.solid(p => p.dark ? '#7f97ad' : '#335a80', {roughness: .7}), rubber = kit.solid(p => p.dark ? '#51687e' : '#0c2135', {roughness: .8});
  const screens = [], lit = new Color(), out = new Color();
  kit.paint(p => { out.set(p.dark ? '#26384a' : '#4b5a68'); lit.set(p.dark ? '#a9e0ff' : '#7cc0ee'); });
  const bodies = {case: new RoundedBoxGeometry(.19, .32, .1, 3, .024), face: new RoundedBoxGeometry(.15, .12, .02, 2, .008), glass: new BoxGeometry(.13, .068, .012), slot: new BoxGeometry(.1, .008, .01), rod: new CylinderGeometry(.011, .017, .22, 14), knob: new CylinderGeometry(.02, .022, .035, 18), tip: new SphereGeometry(.018, 16, 12), foot: new CylinderGeometry(.13, .14, .022, 40)};
  NODES.slice(0, LAST).forEach(([x, z], k) => {
    const set = new Group(), put = (shape, material, a, b, c) => { const m = new Mesh(shape, material); m.position.set(a, b, c); m.castShadow = true; set.add(m); return m; };
    put(bodies.foot, rubber, 0, .011, 0).receiveShadow = true;
    put(bodies.case, shell, 0, .185, 0);
    put(bodies.face, grip, 0, .115, .046);
    for (let i = 0; i < 4; i++) put(bodies.slot, rubber, 0, .08 + i * .022, .055);
    screens.push(put(bodies.glass, kit.solid(() => '#ffffff', {roughness: .35}), 0, .25, .048));
    /* the antenna stands in the middle of the place, so the links end on it */
    put(bodies.rod, rubber, 0, .455, 0);
    put(bodies.tip, rubber, 0, .57, 0);
    put(bodies.knob, rubber, .065, .36, 0);
    set.position.set(x, 0, z);
    set.rotation.y = -.3 + .5 * Math.sin(k * 2.4);
    scene.add(set);
  });

  /* ---- the batteries: a small sign beside each radio that always faces the reader; it goes from green to yellow to red ---- */
  const sign = new InstancedBufferGeometry(), level = new InstancedBufferAttribute(new Float32Array(LAST), 1);
  sign.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3));
  sign.setIndex([0, 1, 2, 2, 1, 3]);
  sign.instanceCount = LAST;
  sign.setAttribute('aSpot', new InstancedBufferAttribute(new Float32Array(NODES.slice(0, LAST).flat()), 2));
  sign.setAttribute('aLevel', level.setUsage(DynamicDrawUsage));
  const signs = new Mesh(sign, new ShaderMaterial({
    uniforms: {uLine: kit.colour(p => p.dark ? '#e6eef5' : '#12314e'), uBack: kit.colour(p => p.dark ? '#16222f' : '#ffffff'), uFull: kit.colour(p => p.dark ? '#4fd07a' : '#2fa84f'), uHalf: kit.colour(p => p.dark ? '#ffd23f' : '#f7bd14'), uLow: kit.colour(p => p.dark ? '#ff5a4a' : '#d6281c')}, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `attribute vec2 aSpot; attribute float aLevel; varying vec2 vAt; varying float vLevel;
      void main(){
        vAt = position.xy * vec2(1.2, .64); vLevel = aLevel;
        vec4 view = viewMatrix * vec4(aSpot.x, .2, aSpot.y, 1.);
        gl_Position = projectionMatrix * (view + vec4(vec2(.27, 0.) + vAt * ${SIGN}, .12, 0.));
      }`,
    fragmentShader: `uniform vec3 uLine, uBack, uFull, uHalf, uLow; varying vec2 vAt; varying float vLevel;
      float box(vec2 p, vec2 size, float r){ vec2 q = abs(p) - size + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
      float ink(float d){ return clamp(.5 - d / fwidth(d), 0., 1.); }
      void main(){
        /* the case, the contact on its right side, and the charge inside */
        vec2 p = vAt + vec2(.06, 0.);
        float body = ink(box(p, vec2(1., .52), .2)), inside = ink(box(p, vec2(.89, .41), .12)), contact = ink(box(p - vec2(1.09, 0.), vec2(.055, .19), .05));
        float charge = ink(box(p, vec2(.81, .33), .07)) * ink(p.x - mix(-.81, .81, vLevel)) * step(.004, vLevel);
        vec3 fill = mix(mix(uLow, uHalf, smoothstep(.25, .42, vLevel)), uFull, smoothstep(.5, .65, vLevel));
        vec3 line = mix(uLow, uLine, smoothstep(0., .02, vLevel));
        vec3 colour = mix(mix(line, uBack, inside), fill, charge);
        gl_FragColor = vec4(colour, max(body, contact));
        if (gl_FragColor.a < .02) discard;
        ${OUT}
      }`
  }));
  signs.frustumCulled = false;
  signs.renderOrder = 9;                                                         /* never hidden by a link or a radio */
  scene.add(signs);
  function charge(levels) {
    levels.forEach((v, i) => { level.setX(i, Math.max(0, v)); screens[i].material.color.copy(out).lerp(lit, part(v, 0, .02)); });
    level.needsUpdate = true;
  }

  /* ---- the base station: a mast with three antennas, and its cabinet ---- */
  {
    const [bx, bz] = NODES[LAST], rows = [], levels = 7, at = (a, b, c) => new Vector3(bx + a, b, bz + c), corner = (l, k) => { const t = l / levels, h = mix(.2, .035, t ** .8); return at(h * [1, 1, -1, -1][k], 1.36 * t, h * [1, -1, -1, 1][k]); };
    for (let k = 0; k < 4; k++) for (let l = 0; l < levels; l++) rows.push([corner(l, k), corner(l + 1, k), .012], [corner(l, k), corner(l + 1, (k + 1) % 4), .006], [corner(l + 1, k), corner(l, (k + 1) % 4), .006], [corner(l + 1, k), corner(l + 1, (k + 1) % 4), .007]);
    rows.push([at(0, 1.36, 0), at(0, 1.62, 0), .009]);
    const panel = kit.solid(p => p.dark ? '#f2f7fb' : '#f6f4ee', {roughness: .5});
    for (let k = 0; k < 3; k++) {
      const a = Math.PI + k * Math.PI * 2 / 3, x = Math.cos(a), z = Math.sin(a);
      put(new RoundedBoxGeometry(.045, .34, .13, 2, .015), panel, bx + x * .19, 1.24, bz + z * .19).rotation.y = -a;
      for (const y of [1.14, 1.32]) rows.push([at(0, y, 0), at(x * .18, y, z * .18), .009]);
    }
    scene.add(bars(rows, steel));
    put(new SphereGeometry(.026, 18, 12), kit.solid(p => p.accent, {roughness: .4}), bx, 1.63, bz);
    put(new BoxGeometry(.74, .03, .74), kit.solid(p => p.dark ? '#34485e' : '#ddd6c6', {roughness: .9}), bx + .06, .015, bz);
    put(new RoundedBoxGeometry(.24, .34, .2, 2, .015), kit.solid(p => p.dark ? '#5d7c97' : '#dfe4e6', {roughness: .7}), bx + .24, .2, bz + .24);
    for (let i = 0; i < 4; i++) put(new BoxGeometry(.16, .012, .008), rubber, bx + .24, .14 + i * .035, bz + .343);
  }

  /* ---- the links: a thin arc from antenna to antenna, with packets on it, and its soft shadow on the plate ---- */
  const height = v => v === LAST ? TOP : TIP, live = [];
  const row = (shape, name, size, pick) => { const n = shape.instanceCount / LINKS.length, a = new InstancedBufferAttribute(new Float32Array(shape.instanceCount * size), size); if (pick) for (let i = 0; i < shape.instanceCount; i++) a.set(pick(LINKS[Math.floor(i / n)], Math.floor(i / n), i % n), i * size); else a.setUsage(DynamicDrawUsage); shape.setAttribute(name, a); return a; };
  /* `each` copies of a shape on each link */
  function onLinks(body, each) {
    const shape = new InstancedBufferGeometry();
    shape.setAttribute('position', body.attributes.position);
    shape.setIndex(body.index);
    shape.instanceCount = LINKS.length * each;
    row(shape, 'aEnds', 4, ([a, b]) => [...NODES[a], ...NODES[b]]);
    row(shape, 'aHigh', 2, ([a, b]) => [height(a), height(b)]);
    row(shape, 'aOrder', 2, (l, i, k) => [k, i * .37 % 1]);
    /* messages a day with the sign of the direction, and 1 where the sender has no energy left */
    live.push({each, flow: row(shape, 'aFlow', 2)});
    return shape;
  }
  /* a grid: x runs along the link, y around it */
  function sleeve(around) {
    const at = [], index = [], n = around + 1;
    for (let i = 0; i <= STEPS; i++) for (let k = 0; k <= around; k++) {
      at.push(i / STEPS, k / around, 0);
      if (i < STEPS && k < around) index.push(i * n + k, i * n + k + 1, (i + 1) * n + k, (i + 1) * n + k, i * n + k + 1, (i + 1) * n + k + 1);
    }
    return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(at), 3)).setIndex(index);
  }
  const set = {
    uRun: {value: 0}, uDark: {value: .1}, uIdle: kit.colour(p => p.dark ? '#5d7c97' : '#a3b7c8'), uInk: kit.colour(p => p.dark ? '#7fb2da' : '#2f6ea5'),
    uDead: kit.colour(p => p.dark ? '#ff5a4a' : '#d6281c'), uPacket: kit.colour(p => p.dark ? '#ffb45e' : '#ee7a1b'), uShade: kit.colour(p => p.dark ? '#02060b' : '#3b4a5a')
  };
  kit.paint(p => { set.uDark.value = p.dark ? .3 : .15; });
  /* aFlow.y: up to .5 the packets of the link stop, and up to 1 the link turns red, because its sender is empty */
  const WAY = `attribute vec4 aEnds; attribute vec2 aHigh, aFlow, aOrder; uniform float uRun; varying float vUse, vOff, vSide; varying vec3 vOut;
    vec3 way(float t){ vec2 p = mix(aEnds.xy, aEnds.zw, t); return vec3(p.x, mix(aHigh.x, aHigh.y, t) + .34 * t * (1. - t), p.y); }
    float wide(){ return max(.0042, .0065 * min(1., abs(aFlow.x)) + .0042 * abs(aFlow.x)); }`;
  const LIGHT = 'float light = .76 + .32 * max(0., dot(normalize(vOut), normalize(vec3(-.35, .85, .45))));';
  const wire = new ShaderMaterial({
    uniforms: set, side: DoubleSide,
    vertexShader: `${WAY}
      void main(){
        float t = position.x, turn = position.y * 6.2831853;
        vec3 along = normalize(way(t + .01) - way(t - .01)), side = normalize(cross(along, vec3(0., 1., 0.)));
        vOut = cos(turn) * side + sin(turn) * cross(side, along);
        vUse = smoothstep(0., .5, abs(aFlow.x)); vOff = max(0., 2. * aFlow.y - 1.);
        gl_Position = projectionMatrix * viewMatrix * vec4(way(t) + vOut * wide(), 1.);
      }`,
    fragmentShader: `uniform vec3 uIdle, uInk, uDead; varying float vUse, vOff; varying vec3 vOut;
      void main(){ ${LIGHT} gl_FragColor = vec4(mix(mix(uIdle, uInk, vUse), uDead, vOff) * mix(1., light, vUse), 1.); ${OUT} }`
  }), packet = new ShaderMaterial({
    uniforms: set,
    /* a link with n messages a day has n packets on their way, one behind the other */
    vertexShader: `${WAY}
      void main(){
        float n = abs(aFlow.x), at = fract(uRun + aOrder.x / max(n, 1.) + aOrder.y), t = aFlow.x < 0. ? 1. - at : at;
        float there = clamp(n - aOrder.x, 0., 1.) * (1. - min(1., 2. * aFlow.y)) * smoothstep(0., .07, at) * (1. - smoothstep(.93, 1., at));
        vOut = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(way(t) + position * (wide() + .021) * there, 1.);
      }`,
    fragmentShader: `uniform vec3 uPacket; varying vec3 vOut; void main(){ ${LIGHT} gl_FragColor = vec4(uPacket * light, 1.); ${OUT} }`
  }), shadow = new ShaderMaterial({
    uniforms: set, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `${WAY}
      void main(){
        vec3 p = way(position.x), along = way(position.x + .01) - way(position.x - .01);
        p = vec3(p.x + p.y * .25, .006, p.z - p.y * .25);
        vSide = position.y * 2. - 1.;
        gl_Position = projectionMatrix * viewMatrix * vec4(p + normalize(vec3(-along.z, 0., along.x)) * vSide * (wide() * 1.4 + .006), 1.);
      }`,
    fragmentShader: `uniform vec3 uShade; uniform float uDark; varying float vSide; void main(){ gl_FragColor = vec4(uShade, uDark * (1. - smoothstep(.3, 1., abs(vSide)))); ${OUT} }`
  });
  [[sleeve(1), 1, shadow], [sleeve(SIDES), 1, wire], [new SphereGeometry(1, 16, 12), MOST, packet]].forEach(([body, each, material]) => { const m = new Mesh(onLinks(body, each), material); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); });

  /* ---- the radio waves: rings that leave an antenna and fade, always seen from the front ---- */
  const rings = new InstancedBufferGeometry(), sent = new InstancedBufferAttribute(new Float32Array(LAST * 2), 2).setUsage(DynamicDrawUsage);
  rings.setAttribute('position', sign.attributes.position);
  rings.setIndex(sign.index);
  rings.instanceCount = LAST;
  rings.setAttribute('aSpot', sign.attributes.aSpot);
  rings.setAttribute('aSent', sent);
  const waves = new Mesh(rings, new ShaderMaterial({
    uniforms: set, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 aSpot, aSent; varying vec2 vAt; varying float vOn;
      void main(){
        vAt = position.xy; vOn = 1. - aSent.y;
        gl_Position = projectionMatrix * (viewMatrix * vec4(aSpot.x, ${TIP.toFixed(2)}, aSpot.y, 1.) + vec4(vAt * (.2 + .022 * aSent.x), .02, 0.));
      }`,
    fragmentShader: `uniform vec3 uInk; uniform float uRun; varying vec2 vAt; varying float vOn;
      void main(){
        float d = length(vAt), w = fwidth(d) * 3., gap = abs(fract(d * 3. - uRun * 2.) - .5);
        float line = 1. - smoothstep(w * .6, w * 1.7, gap);
        gl_FragColor = vec4(uInk, line * vOn * smoothstep(.1, .22, d) * pow(max(0., 1. - d), .6));
        ${OUT}
      }`
  }));
  waves.frustumCulled = false;
  waves.renderOrder = 5;
  scene.add(waves);

  /* ---- soft shadow of the plate on the page ---- */
  const deep = {value: .2}, shade = new Mesh(new PlaneGeometry(10.5, 6.6).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: {uColor: kit.colour(p => p.dark ? '#02060b' : '#12314e'), uDark: deep}, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vAt; uniform vec3 uColor; uniform float uDark; void main(){ vec2 q = max(abs(vAt) - vec2(3.1, 1.1), 0.); gl_FragColor = vec4(uColor, uDark * pow(max(0., 1. - length(q) / 1.3), 2.2)); ${OUT} }`
  }));
  kit.paint(p => { deep.value = p.dark ? .6 : .2; });
  shade.position.y = -.17;
  scene.add(shade);

  /* ---- one case: messages on the links, load of the radios and days until the first battery is empty ---- */
  const plan = kind => ({flow: flow(kind), load: load(kind), life: life(kind)});
  let from = null, goal = null, last = 1, now = null;
  /* a radio is cut off when its own battery is empty, or when each radio that it sends to is cut off */
  function cuts(empty) {
    const known = [], look = v => known[v] ??= v === empty.length ? 0 : Math.max(empty[v], Math.min(...LINKS.flatMap(([a, b], i) => { const n = goal.flow[i]; return n > 0 && a === v ? [look(b)] : n < 0 && b === v ? [look(a)] : []; })));
    return empty.map((_, v) => look(v));
  }
  function draw(p) {
    last = p;
    /* new batteries come with the new routes, then the days pass until the first battery is empty */
    const a = smooth(part(p, 0, CHANGE)), day = Math.min(goal.life, DAYS * part(p, CHANGE, END));
    const levels = goal.load.map((n, v) => p < CHANGE ? mix(from.levels[v], 1, a) : 1 - n * day / BATTERY), empty = levels.map(x => 1 - part(x, 0, .02)), cut = cuts(empty);
    now = {flow: goal.flow.map((n, i) => mix(from.flow[i], n, a)), load: goal.load.map((n, v) => mix(from.load[v], n, a)), levels};
    live.forEach(({each, flow}) => {
      now.flow.forEach((n, i) => { for (let k = 0; k < each; k++) flow.setXY(i * each + k, n, Math.max(.5 * cut[LINKS[i][n < 0 ? 1 : 0]], .5 * (cut[LINKS[i][n < 0 ? 0 : 1]] ?? 0), empty[LINKS[i][n < 0 ? 1 : 0]]) * Math.min(1, Math.abs(n))); });
      flow.needsUpdate = true;
    });
    now.load.forEach((n, v) => sent.setXY(v, n, cut[v]));
    sent.needsUpdate = true;
    charge(levels);
  }
  return {
    time: TIME,
    begin(state) { goal = plan(state.kind); from = now ?? {...goal, levels: goal.load.map(() => 1)}; kit.shadows(); },
    pose: draw,
    tick(dt) { if (dt) set.uRun.value = (set.uRun.value + dt * .62) % 1; },
    dress() { if (goal) draw(last); }
  };
}
