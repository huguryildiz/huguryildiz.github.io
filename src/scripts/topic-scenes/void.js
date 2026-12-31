/* An underwater sensor network around a void region. One unit is 100 m; the instruments are enlarged. */
import {
  Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, Quaternion, ShaderMaterial,
  SphereGeometry, TorusGeometry, Vector2, Vector3
} from 'three';
import { displace, sinkGrid } from '../../lib/research-models/void.js';
import { HALF, OUT, mix, part, segments, smooth, swell } from './kit.js';

const place = ([x, y, z]) => new Vector3(x / 100 - HALF, z / 100 + HALF, y / 100 - HALF);
/* relief of the seabed, always below the cube */
const relief = (x, z) => -2.78 + .15 * Math.sin(x * 1.15 + .8) * Math.cos(z * .95) + .09 * Math.sin(x * 2.1 - z * 1.5) + .05 * Math.cos(z * 3.1 + x);

/* a hydrophone from its outline, as [radius, height]: a round case, a metal collar, and the dark rubber tip that hears the sound */
const turned = outline => new LatheGeometry(outline.map(([r, y]) => new Vector2(r, y)), 28);
const CASE = [[0, -2.75], [.22, -2.75], [.26, -2.4], [.62, -2.25], [.9, -1.95], [.92, -1.8], [.92, .2], [.84, .42], [.5, .5]];
const COLLAR = [[.5, .42], [1.04, .42], [1.08, .5], [1.08, .72], [1.02, .8], [.5, .8]];
const TIP = [[.6, .8], [.8, .92], [.82, 1.25], [.68, 1.33], [.82, 1.41], [.82, 1.74], [.68, 1.82], [.82, 1.9], [.78, 2.25], [.5, 2.55], [0, 2.68]];

export function build(kit, data) {
  const {scene} = kit, count = data.sensors.length;
  kit.ground(relief, -3.35);
  kit.box(-HALF, HALF);
  const links = kit.links();

  /* ---- void region ---- */
  const radius = {value: 0}, hole = new Mesh(new SphereGeometry(1, 72, 48), new ShaderMaterial({
    uniforms: {uColor: kit.colour(p => p.accent), uRadius: radius}, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `varying vec3 vOut, vEye; varying float vHigh; uniform float uRadius;
      void main(){
        vec4 at = modelMatrix * vec4(position, 1.);
        vHigh = position.y * uRadius; vOut = normalize(position); vEye = cameraPosition - at.xyz;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `varying vec3 vOut, vEye; varying float vHigh; uniform vec3 uColor;
      void main(){
        float facing = abs(dot(normalize(vOut), normalize(vEye))), level = vHigh / .2, w = fwidth(level);
        float line = 1. - smoothstep(w * .5, w * 1.5, abs(fract(level + .5) - .5));
        gl_FragColor = vec4(uColor, (gl_FrontFacing ? 1. : .35) * (.05 + .5 * pow(1. - facing, 3.) + .3 * line)); ${OUT}
      }`
  }));
  hole.renderOrder = 2;
  scene.add(hole);

  /* ---- sensors: hydrophones that stand on a cable; the case shows the load by its size and tone ---- */
  const cases = new InstancedMesh(turned(CASE), kit.solid(() => '#fff', {roughness: .42}), count);
  const collars = new InstancedMesh(turned(COLLAR), kit.solid(p => p.dark ? '#dfe9f1' : '#f4f1e8', {roughness: .35}), count);
  const tips = new InstancedMesh(turned(TIP), kit.solid(p => p.dark ? '#4a5f74' : '#17222d', {roughness: .7}), count);
  const parts = [cases, collars, tips];
  parts.forEach(mesh => { mesh.castShadow = true; mesh.frustumCulled = false; });
  const strings = segments(count, .7);
  kit.paint(p => strings.material.color.set(p.soft));
  scene.add(...parts, strings);

  /* ---- sinks: buoys on the surface ---- */
  const body = kit.solid(p => p.dark ? '#e6e2d9' : '#fffdf8'), mark = kit.solid(p => p.accent);
  const buoys = Array.from({length: 9}, () => {
    const group = new Group();
    [[new CylinderGeometry(.2, .15, .13, 32), body, .02], [new TorusGeometry(.19, .028, 8, 36).rotateX(Math.PI / 2), mark, .06],
      [new CylinderGeometry(.018, .026, .34, 10), body, .24], [new ConeGeometry(.085, .13, 4), mark, .47]].forEach(([g, m, y]) => {
      const mesh = new Mesh(g, m);
      mesh.position.y = y;
      mesh.castShadow = true;
      group.add(mesh);
    });
    scene.add(group);
    return {group, size: 0, at: new Vector3()};
  });

  /* the scale stands at the left edge of the block, the name of the void at its side */
  const edge = new Vector3(), probe = new Vector3();
  kit.name('500 m', () => {
    let left = Infinity;
    for (const x of [-HALF, HALF]) for (const z of [-HALF, HALF]) {
      const s = probe.set(x, 0, z).project(kit.camera).x;
      if (s < left) { left = s; edge.set(x, 0, z); }
    }
    return edge;
  }, 'tm-left');
  const side = new Vector3();
  kit.name('Void region', () => now.radius < 30 ? null
    : {at: side.set(Math.cos(kit.view.turn), 0, -Math.sin(kit.view.turn)).multiplyScalar(now.radius / 100), show: part(now.radius, 60, 90)}, 'tm-mark');

  const now = {radius: 0, load: Array(count).fill(.5), spots: data.sensors.map(place)};
  const matrix = new Matrix4(), flat = new Quaternion(), size = new Vector3(), tone = new Color(), light = new Color(), deep = new Color(), a = new Vector3(), b = new Vector3();
  let from = null, goal = null, drawn = null;

  function layout() {
    now.spots.forEach((p, i) => {
      const r = .07 + .034 * now.load[i];
      matrix.compose(p, flat, size.setScalar(r));
      parts.forEach(mesh => mesh.setMatrixAt(i, matrix));
      cases.setColorAt(i, tone.lerpColors(light, deep, now.load[i] ** 1.5));
      strings.put(i, a.set(p.x, p.y - 2.7 * r, p.z), b.set(p.x, Math.max(p.y - 2.7 * r - .45, relief(p.x, p.z)), p.z));
    });
    parts.forEach(mesh => { mesh.instanceMatrix.needsUpdate = true; });
    cases.instanceColor.needsUpdate = true;
    const r = radius.value = now.radius / 100;
    hole.visible = r > .02;
    hole.scale.setScalar(Math.max(r, .001));
    buoys.forEach(q => {
      q.group.visible = q.size > .01;
      q.group.scale.setScalar(Math.max(q.size, .001));
    });
    ride();
    kit.shadows();
  }
  /* the buoys rise, fall and lean with the water */
  function ride() {
    const t = kit.shared.uTime.value, d = .25, lean = (from, to) => .55 * (to - from) / (2 * d);
    buoys.forEach(({group, at: {x, y, z}}) => {
      group.position.set(x, y + swell(x, z, t), z);
      group.rotation.set(lean(swell(x, z + d, t), swell(x, z - d, t)), 0, lean(swell(x - d, z, t), swell(x + d, z, t)));
    });
  }
  /* routes of the current case, between the places the instruments have now */
  function connect() {
    /* a link with less than one packet in a hundred rounds is not drawn */
    const ends = [...now.spots, ...sinkGrid(goal.sinks).map(place)], rows = goal.flows.filter(f => f[2] * 100 >= goal.rounds), top = Math.max(...rows.map(f => f[2]));
    links.set(rows.map(([i, j, f]) => ({a: ends[i], b: ends[j], w: Math.sqrt(f / top)})));
    drawn = goal;
  }

  return {
    begin(state) {
      goal = state;
      from = {radius: now.radius, load: [...now.load], spots: now.spots, goal: displace(data.sensors, state.radius).map(place), show: links.show.value};
      const at = sinkGrid(state.sinks).map(place);
      buoys.forEach((q, i) => {
        q.from = q.size;
        q.goal = at[i] ? 1 : 0;
        q.start = q.size > .01 ? q.at.clone() : (at[i] ?? q.at).clone();
        q.end = (at[i] ?? q.at).clone();
      });
    },
    /* the old routes fade, the instruments move, the new routes appear */
    pose(p) {
      const move = smooth(part(p, .12, .67));
      now.radius = mix(from.radius, goal.radius, move);
      now.spots = from.spots.map((q, i) => q.clone().lerp(from.goal[i], move));
      now.load = from.load.map((v, i) => mix(v, goal.load[i], move));
      buoys.forEach(q => { q.size = mix(q.from, q.goal, move); q.at.lerpVectors(q.start, q.end, move); });
      layout();
      if (p < .68) links.show.value = from.show * (1 - part(p, 0, .12));
      else {
        if (drawn !== goal) connect();
        links.show.value = smooth(part(p, .68, 1));
      }
    },
    tick() { ride(); },
    dress(p) {
      light.set(p.dark ? '#6f93b5' : '#dbe5ec');
      deep.set(p.dark ? '#f2f7fb' : '#3a76a8');
      layout();
    }
  };
}
