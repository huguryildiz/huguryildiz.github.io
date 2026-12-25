/* Two entangled photons: each one is a clear ball with a bright core and two orbits, and a bundle of fine twisted
   threads runs between them. The orbits of a pair turn against each other, in step. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, NormalBlending, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { OUT } from './kit.js';

const PARTS = 72, THREADS = 9;                               /* pieces along a thread, and fine threads around the core */

/* flat strips that turn towards the reader; strip 0 is the soft light, strip 1 the core, the others are the threads */
const STRIPS = (() => {
  const at = [], index = [];
  for (let s = 0; s < THREADS + 2; s++) for (let k = 0; k <= PARTS; k++) {
    const n = at.length / 3;
    at.push(k / PARTS, -1, s, k / PARTS, 1, s);
    if (k < PARTS) index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  return {at: new Float32Array(at), index};
})();

const VERTEX = `
  uniform vec3 uFrom, uTo;
  uniform float uTime, uWide, uThick, uWaist, uTwist;
  varying float vT, vSide, vStrip;
  /* a thread is wide near the two balls and thin in the middle */
  vec3 thread(float t, float s, vec3 a, vec3 b){
    vec3 p = mix(uFrom, uTo, t);
    if (s < 1.5) return p;
    float n = s - 2., open = pow(abs(2. * t - 1.), 1.7), turn = n * 2.399 + (mod(n, 2.) < .5 ? 1. : -1.) * (t * uTwist * (5. + n * .7) + uTime * (.9 + .13 * n));
    float r = uWide * mix(uWaist, 1., open) * (.55 + .45 * sin(n * 1.7 + t * uTwist * 9. - uTime * 1.6));
    return p + (a * cos(turn) + b * sin(turn)) * r;
  }
  void main(){
    float t = position.x, s = position.z;
    vec3 axis = normalize(uTo - uFrom), a = normalize(cross(axis, vec3(.13, 1., .21))), b = cross(axis, a);
    vec3 p = thread(t, s, a, b), way = normalize(thread(t + .01, s, a, b) - thread(t - .01, s, a, b));
    vec3 side = normalize(cross(way, cameraPosition - p));
    float open = abs(2. * t - 1.), half_ = s < .5 ? uThick * (4.2 + 3. * open) : s < 1.5 ? uThick * (1.15 - .4 * open) : uThick * .5;
    vT = t; vSide = position.y; vStrip = s;
    gl_Position = projectionMatrix * viewMatrix * vec4(p + side * position.y * half_, 1.);
  }`;
const FRAGMENT = `
  uniform vec3 uEnd, uMiddle, uCore;
  uniform float uTime, uShow, uGrow, uSoft;
  varying float vT, vSide, vStrip;
  void main(){
    float open = abs(2. * vT - 1.), edge = 1. - abs(vSide);
    /* the light leaves both balls and meets in the middle */
    float lit = smoothstep(1. - uGrow - .04, 1. - uGrow + .02, open + .001);
    vec3 c = mix(uMiddle, uEnd, smoothstep(.1, .95, open));
    float a;
    if (vStrip < .5) a = uSoft * edge * edge * edge;
    else if (vStrip < 1.5) { a = smoothstep(0., .7, edge); c = mix(uCore, c, smoothstep(.25, 1., open)); }
    else a = smoothstep(0., .8, edge) * (.5 + .5 * pow(.5 + .5 * sin(vT * 34. + vStrip * 2.1 - uTime * 7. * (mod(vStrip, 2.) < .5 ? 1. : -1.)), 3.));
    gl_FragColor = vec4(c, a * lit * uShow); ${OUT}
  }`;

export function photons(kit) {
  const {scene, shared} = kit;
  const end = kit.colour(p => p.dark ? '#5fd0e6' : '#2c7fa8'), middle = kit.colour(p => p.dark ? '#b08cff' : '#6a3fb5'), core = kit.colour(p => p.dark ? '#d5c4ff' : '#4a1f9c');
  const soft = {value: .3}, ball = new SphereGeometry(1, 36, 26), orbit = new TorusGeometry(.8, .022, 6, 64), dot = new SphereGeometry(.12, 14, 10);
  const strips = new BufferGeometry().setAttribute('position', new BufferAttribute(STRIPS.at, 3));
  strips.setIndex(STRIPS.index);
  kit.paint(p => { soft.value = p.dark ? .26 : .3; });
  const light = m => { kit.paint(p => { m.blending = p.dark ? AdditiveBlending : NormalBlending; }); return m; };

  return {
    /* the bundle of threads between two places; `waist` is its width in the middle, as a share of the width at the ends,
       and `twist` tells how tightly the threads turn */
    ray(wide, thick, waist = .1, twist = 1) {
      const own = {uFrom: {value: new Vector3()}, uTo: {value: new Vector3()}, uWide: {value: wide}, uThick: {value: thick}, uWaist: {value: waist}, uTwist: {value: twist}, uShow: {value: 0}, uGrow: {value: 1}};
      const mesh = new Mesh(strips, light(new ShaderMaterial({
        uniforms: {uTime: shared.uTime, uEnd: end, uMiddle: middle, uCore: core, uSoft: soft, ...own},
        vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: DoubleSide
      })));
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
      scene.add(mesh);
      return {set(from, to, show, grow = 1) { mesh.visible = show > .01 && grow > .01; own.uFrom.value.copy(from); own.uTo.value.copy(to); own.uShow.value = show; own.uGrow.value = grow; }};
    },
    /* one photon; `hand` is the sense in which its orbits turn */
    ball(hand = 1) {
      const group = new Group(), show = {value: 1};
      const skin = light(new ShaderMaterial({
        uniforms: {uEnd: end, uMiddle: middle, uCore: core, uShow: show}, transparent: true, depthWrite: false,
        vertexShader: 'varying vec3 vN, vV; void main(){ vec4 v = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -v.xyz; gl_Position = projectionMatrix * v; }',
        fragmentShader: `varying vec3 vN, vV; uniform vec3 uEnd, uMiddle, uCore; uniform float uShow;
          void main(){
            float face = abs(dot(normalize(vN), normalize(vV))), rim = pow(1. - face, 2.2), heart = smoothstep(.88, .985, face);
            vec3 c = mix(mix(uEnd, uMiddle, smoothstep(.55, .95, face)), uCore, heart);
            gl_FragColor = vec4(c, uShow * max(.16 + .6 * rim, .95 * heart)); ${OUT}
          }`
      }));
      const line = light(new MeshBasicMaterial({transparent: true, depthWrite: false}));
      kit.paint(p => line.color.set(p.dark ? '#a5ecf5' : '#1f6d92'));
      const shell = new Mesh(ball, skin), rings = [[1.15, 0], [-.75, .9]].map(([x, z]) => {
        const ring = new Group(), path = new Mesh(orbit, line), spot = new Mesh(dot, line);
        spot.position.x = .8;
        ring.add(path, spot);
        ring.rotation.set(x, 0, z);
        path.renderOrder = spot.renderOrder = 6;
        group.add(ring);
        return ring;
      });
      shell.renderOrder = 6;
      group.add(shell);
      scene.add(group);
      return {
        set(at, size, seen = 1) {
          group.visible = size > .01 && seen > .01;
          group.position.copy(at);
          group.scale.setScalar(size);
          show.value = seen;
          line.opacity = .85 * seen;
          rings.forEach((ring, k) => { ring.rotation.z = (k ? .9 : 0) + hand * shared.uTime.value * (k ? -1.7 : 2.1); });
        }
      };
    }
  };
}
