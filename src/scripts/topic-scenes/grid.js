/* A power station feeds a city over a long line. With more load the voltage at the city falls and its lamps get dim.
   The glass shows the nose curve: power to the right, voltage upwards. A load on the right of the nose has no steady
   voltage, so the ball runs around the nose and the city goes dark. Capacitors move the nose to the right. */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, LatheGeometry, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector2, Vector3
} from 'three';
import { LAG, limit, phasor, power, tip, voltage } from '../../lib/course-models/grid.js';
import { OUT, clamp, mix, part, smooth } from './kit.js';
import { houses } from './houses.js';
import { bars, wire } from './wire.js';

const LEFT = -3.25, RIGHT = 3.2, DEPTH = 1.15, DOWN = 0;                       /* the plate; DOWN: voltage in the blackout, so no power flows */
const GLASS = {x: -1.45, y: .3, z: -.86, wide: 2.75, tall: 1.4, power: 1.4, volt: 1.1};     /* lower left corner and size; the ends of its two axes */

export function build(kit) {
  const {scene} = kit, num = v => v.toFixed(5), at = (x, y, z) => new Vector3(x, y, z);
  Object.assign(kit.view, {turn: -.3, tilt: .36, y: .42, wide: 3.4, high: 1.72});
  const put = (geometry, material, x = 0, y = 0, z = 0) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const block = (x, y, z, w, h, d, material) => put(new BoxGeometry(w, h, d), material, x, y + h / 2, z);
  const steel = kit.solid(p => p.dark ? '#dfe9f2' : '#12314e', {roughness: .4, metalness: .1});
  const walls = ['#e6dfd0', '#dfe4e6', '#ece6da', '#d5dde2'], night = ['#34485e', '#3b5168', '#304357', '#40566d'], plaster = walls.map((c, i) => kit.solid(p => p.dark ? night[i] : c, {roughness: .9}));
  block(0, -.16, 0, RIGHT - LEFT, .16, 2 * DEPTH, kit.solid(p => p.dark ? '#25364a' : '#efe9dc', {roughness: .95}));

  /* ---- the station: two cooling towers, a hall and a chimney ---- */
  const shell = Array.from({length: 25}, (_, i) => { const t = i / 24; return new Vector2(.2 * Math.sqrt(1 + ((t - .72) / .62) ** 2), t * .82); });
  for (const [x, z] of [[-2.8, -.62], [-2.28, -.72]]) put(new LatheGeometry(shell, 48), kit.solid(p => p.dark ? '#4a6178' : '#e3ded2', {roughness: .85, side: DoubleSide}), x, 0, z);
  block(-2.62, 0, .12, .72, .36, .5, plaster[1]);
  block(-2.62, .36, .12, .5, .07, .34, plaster[0]);
  put(new CylinderGeometry(.035, .05, .95, 20), plaster[3], -2.95, .475, .52);
  put(new CylinderGeometry(.037, .037, .07, 20), kit.solid(p => p.dark ? '#dfe9f2' : '#12314e', {roughness: .6}), -2.95, .86, .52);

  /* ---- pylons, and the frames at both ends of the line ---- */
  const TOPS = [-1.35, -.4, .55, 1.5].map(x => ({x, high: 1})), rows = [], WIRES = [[.86, -.32], [.86, .32], [1.08, .2]];
  TOPS.forEach(({x}) => {
    const levels = 6, corner = (l, k) => { const t = l / levels, h = mix(.13, .022, t ** .8); return at(x + h * [1, 1, -1, -1][k], 1.24 * t, h * [1, -1, -1, 1][k]); };
    for (let k = 0; k < 4; k++) for (let l = 0; l < levels; l++) rows.push([corner(l, k), corner(l + 1, k), .0085], [corner(l, k), corner(l + 1, (k + 1) % 4), .005]);
    /* arms, and the insulators that hold the wires */
    for (const [y, z] of WIRES) rows.push([at(x, y + .1, 0), at(x, y + .07, z), .008], [at(x, y + .16, 0), at(x, y + .07, z), .005], [at(x, y + .07, z), at(x, y, z), .011]);
  });
  const ENDS = [{x: -2.1, y: .5}, {x: 1.98, y: .5}];
  ENDS.forEach(({x}) => { for (const z of [-.36, .36]) rows.push([at(x, 0, z), at(x, .58, z), .014]); rows.push([at(x, .58, -.36), at(x, .58, .36), .014]); });
  scene.add(bars(rows, steel));

  /* ---- three wires with energy that runs to the city ---- */
  const flow = {uRun: {value: 0}, uRate: {value: 0}, uFar: {value: new Vector2(1, 0)}, uInk: kit.colour(p => p.dark ? '#7fb2da' : '#2f6ea5'), uLight: kit.colour(p => p.dark ? '#f2f9ff' : '#0f355a'), uRust: kit.colour(p => p.accent)};
  const cable = new ShaderMaterial({
    uniforms: flow, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `attribute vec3 aWay; attribute vec2 aKind; uniform float uRun, uRate; uniform vec2 uFar; varying float vSide, vPulse, vLow;
      void main(){
        /* the voltage changes in a straight line, as a complex number, from the station to this place */
        vLow = 1. - smoothstep(.55, .92, length(mix(vec2(1., 0.), uFar, aKind.y)));
        vPulse = pow(fract(uRun - aKind.y * 17.), 5.) * min(1., uRate * 1.6);
        vSide = aKind.x;
        vec3 side = normalize(cross(aWay, cameraPosition - position));
        gl_Position = projectionMatrix * viewMatrix * vec4(position + side * aKind.x * mix(.0085, .024, vPulse), 1.);
      }`,
    fragmentShader: `uniform vec3 uInk, uLight, uRust; varying float vSide, vPulse, vLow;
      void main(){ gl_FragColor = vec4(mix(mix(uInk, uLight, vPulse), uRust, vLow), mix(.75, 1., vPulse) * (1. - smoothstep(.5, 1., abs(vSide)))); ${OUT} }`
  });
  WIRES.forEach(([y, z], k) => {
    const stops = [at(ENDS[0].x, ENDS[0].y, [-.24, .24, 0][k]), ...TOPS.map(t => at(t.x, y, z)), at(ENDS[1].x, ENDS[1].y, [-.24, .24, 0][k])], line = [], n = 60;
    for (let s = 1; s < stops.length; s++) for (let i = s > 1 ? 1 : 0; i <= n; i++) { const t = i / n, p = stops[s - 1].clone().lerp(stops[s], t); p.y -= .5 * t * (1 - t); line.push(p); }
    const place = [], way = [], kind = [], index = [], first = stops[0].x, long = stops.at(-1).x - first;
    line.forEach((p, i) => {
      const d = line[Math.min(line.length - 1, i + 1)].clone().sub(line[Math.max(0, i - 1)]);
      for (const side of [-1, 1]) { place.push(p.x, p.y, p.z); way.push(d.x, d.y, d.z); kind.push(side, (p.x - first) / long); }
      if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
    });
    const g = new BufferGeometry();
    [['position', place, 3], ['aWay', way, 3], ['aKind', kind, 2]].forEach(([name, list, size]) => g.setAttribute(name, new BufferAttribute(new Float32Array(list), size)));
    g.setIndex(index);
    const mesh = new Mesh(g, cable);
    mesh.renderOrder = 6;
    scene.add(mesh);
  });

  /* ---- the city ---- */
  const city = houses(kit, [[2.36, -.86, .34, .74, .34], [2.78, -.84, .36, 1.02, .38], [2.3, -.42, .3, .5, .32], [2.72, -.38, .34, .68, .32], [3.0, -.4, .16, .4, .3], [2.4, .02, .34, .84, .32], [2.84, .04, .36, .56, .34],
    [2.3, .44, .28, .42, .3], [2.7, .46, .36, .72, .3], [3.02, .5, .18, .5, .3], [2.42, .86, .36, .5, .3], [2.86, .88, .36, .38, .32]], plaster);

  /* ---- the capacitors: three racks beside the end of the line ---- */
  const cans = kit.solid(p => p.dark ? '#5d7c97' : '#a9b9c6', {roughness: .5}), live = new Color(), idle = new Color();
  kit.paint(p => { idle.set(p.dark ? '#5d7c97' : '#a9b9c6'); live.set(p.life); });
  const rack = [];
  for (const x of [1.3, 1.52, 1.74]) {
    for (const [a, c] of [[-.07, -.12], [.07, -.12], [-.07, .12], [.07, .12]]) rack.push([at(x + a, 0, .84 + c), at(x + a, .4, .84 + c), .008]);
    for (const y of [.12, .28]) { rack.push([at(x - .07, y - .055, .72), at(x - .07, y - .055, .96), .007], [at(x + .07, y - .055, .72), at(x + .07, y - .055, .96), .007]); for (const c of [-.075, 0, .075]) block(x, y - .05, .84 + c, .12, .11, .05, cans); }
    rack.push([at(x, .4, .84), at(x, .47, .84), .006]);
  }
  rack.push([at(1.3, .47, .84), at(1.98, .47, .84), .007], [at(1.98, .47, .84), at(1.98, .58, .36), .007]);
  scene.add(bars(rack, steel));

  /* ---- the glass with the nose curve ---- */
  const G = GLASS, X = v => G.x + G.wide * v / G.power, Y = v => G.y + G.tall * v / G.volt;
  const pane = new Mesh(new PlaneGeometry(G.wide, G.tall), new ShaderMaterial({
    uniforms: {uGlass: kit.colour(p => p.dark ? '#7fb2da' : '#8fb6d4'), uLine: kit.colour(p => p.dark ? '#dfe9f2' : '#12314e')}, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: 'varying vec2 vAt; void main(){ vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uGlass, uLine; varying vec2 vAt;
      void main(){
        /* a fine rule at each fifth of the normal voltage and of the unit of power */
        vec2 q = vAt * vec2(${num(G.power / .2)}, ${num(G.volt / .2)}), w = fwidth(q), on = 1. - smoothstep(w * .5, w * 1.4, abs(fract(q + .5) - .5));
        float line = max(on.x, on.y) * .13;
        gl_FragColor = vec4(mix(uGlass, uLine, line * 2.), .17 + line); ${OUT}
      }`
  }));
  pane.position.set(G.x + G.wide / 2, G.y + G.tall / 2, G.z);
  pane.renderOrder = 2;
  scene.add(pane);
  const frame = (x, y, w, h) => block(x, y, G.z, w, h, .045, steel), mid = G.x + G.wide / 2;
  frame(mid, G.y - .016, G.wide + .032, .032);
  frame(mid, G.y + G.tall - .016, G.wide + .032, .032);
  for (const x of [G.x, G.x + G.wide]) { frame(x, G.y, .032, G.tall); }
  for (const x of [G.x + .3, G.x + G.wide - .3]) { frame(x, 0, .032, G.y); block(x, 0, G.z, .09, .025, .28, steel); }
  const STEPS = 150, FRONT = G.z + .012, dark = p => p.dark ? '#eef7ff' : '#0f355a';
  const upper = wire(kit, STEPS, {thick: .017, pick: dark, order: 3}), lower = wire(kit, STEPS, {thick: .011, pick: p => p.accent, order: 3, strength: .8});
  const demand = wire(kit, 2, {thick: .009, pick: p => p.dark ? '#a9d3f2' : '#2f6ea5', order: 3});
  const ball = put(new SphereGeometry(.048, 28, 20), kit.solid(p => p.dark ? '#ffffff' : '#12314e', {roughness: .3}));

  /* ---- soft shadow of the plate on the page ---- */
  const deep = {value: .2}, shade = new Mesh(new PlaneGeometry(10.5, 6).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: {uColor: kit.colour(p => p.dark ? '#02060b' : '#12314e'), uDark: deep}, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vAt; uniform vec3 uColor; uniform float uDark; void main(){ vec2 q = max(abs(vAt) - vec2(3., .95), 0.); gl_FragColor = vec4(uColor, uDark * pow(max(0., 1. - length(q) / 1.3), 2.2)); ${OUT} }`
  }));
  kit.paint(p => { deep.value = p.dark ? .6 : .2; });
  shade.position.y = -.17;
  scene.add(shade);

  const now = {load: .85, volt: voltage(.85, LAG), lag: LAG};
  let from = null, goal = null;
  function draw() {
    const peak = tip(now.lag), real = power(now.volt, now.lag);
    for (let i = 0; i <= STEPS; i++) {
      /* small steps near the nose and near the normal voltage, where the curve is steep */
      const t = i / STEPS, a = mix(peak, 1, Math.sin(t * Math.PI / 2)), b = mix(peak, 0, t);
      upper.put(i, X(power(a, now.lag)), Y(a), FRONT);
      lower.put(i, X(power(b, now.lag)), Y(b), FRONT);
    }
    upper.done();
    lower.done();
    /* the load that the city asks for; it is rust when the line cannot carry it */
    const over = smooth(part(now.load, limit(now.lag) - .01, limit(now.lag) + .03));
    for (let i = 0; i < 3; i++) demand.put(i, X(now.load), mix(G.y, G.y + G.tall, i / 2), FRONT, over);
    demand.done();
    ball.position.set(X(real), Y(now.volt), FRONT + .03);
    flow.uFar.value.set(...phasor(now.volt, now.lag));
    flow.uRate.value = real;
    /* more load means more lit windows; less voltage means weaker lamps */
    city.light(now.load * .82, clamp((now.volt - .35) / .6, 0, 1));
    cans.color.copy(live).lerp(idle, now.lag / LAG);
    kit.shadows();
  }
  return {
    time: 1700,
    begin(state) { from = {...now}; goal = {load: state.load, lag: state.capacitors ? 0 : LAG}; goal.volt = voltage(goal.load, goal.lag) ?? DOWN; },
    pose(p) {
      const t = smooth(p), falls = goal.volt === DOWN, rises = from.volt < .001;
      now.load = mix(from.load, goal.load, smooth(part(p, 0, falls ? .4 : 1)));
      /* capacitors first, then the lamps come back */
      now.lag = mix(from.lag, goal.lag, smooth(part(p, 0, rises ? .5 : 1)));
      if (falls) {
        /* up to the nose the voltage follows the load, then it runs away */
        now.volt = p < .35 ? voltage(now.load, now.lag) ?? tip(now.lag) : mix(tip(LAG), DOWN, part(p, .35, 1) ** 2);
      } else if (rises || from.lag !== goal.lag) now.volt = mix(from.volt, goal.volt, smooth(part(p, rises ? .3 : 0, 1)));
      else now.volt = voltage(now.load, now.lag) ?? mix(from.volt, goal.volt, t);
      draw();
    },
    tick(dt) { if (dt) flow.uRun.value = (flow.uRun.value + dt * (.15 + 1.5 * flow.uRate.value) * Math.min(1, flow.uRate.value * 4)) % 1; },
    dress() { draw(); }
  };
}
