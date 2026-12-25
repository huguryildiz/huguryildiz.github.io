/* The moving picture of the research map: a coast drawn with fine dots, dark ink on the light page and light on the dark
   page. The papers are its sensors. Places come from src/lib/research-coast.js; the names and buttons are HTML. */
import {
  BufferAttribute, BufferGeometry, Color, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Points, Scene,
  ShaderMaterial, Vector3, WebGLRenderer
} from 'three';
import { AIM, DEEP, FOV, FRONT, STEP, TILT, VIEWS, arc, ground, project, random, reach, span } from '../lib/research-coast.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const SWEEP = 6.2, LAST = 2.75, GONE = 9;                              /* seconds of the first sweep, and the height and depth where it ends */
const GRID = [680, 260];                                     /* samples of the ground across and into the picture */

/* ---- shared pieces of the shaders ---- */
const HEAD = `
  uniform float uPx, uTime, uReach, uDark, uDim;
  varying vec4 vInk;
  /* what the sweep has passed is visible; its front is bright */
  float shown(float y){ return 1. - smoothstep(uReach - .1, uReach, abs(y)); }
  float front(float y){ float d = (abs(y) - uReach + .06) / .07; return exp(-d * d); }`;
const DOT = `
  varying vec4 vInk;
  void main(){
    float d = length(gl_PointCoord - .5) * 2.;
    float a = vInk.a * (1. - smoothstep(.62, 1., d));
    if (a < .01) discard;
    gl_FragColor = vec4(vInk.rgb, a);
    #include <colorspace_fragment>
  }`;

export async function createCoast({canvas, stage, places, links, view, still, onFail}) {
  const renderer = new WebGLRenderer({canvas, antialias: false, alpha: true, powerPreference: 'high-performance'});
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 2, 2, 60);
  const {squeeze} = VIEWS[view], wide = view === 'wide', rnd = random(4711);
  renderer.debug.onShaderError = () => onFail();
  canvas.addEventListener('webglcontextlost', onFail);

  const shared = {
    uPx: {value: 1}, uTime: {value: 0}, uReach: {value: GONE}, uDark: {value: 1}, uDim: {value: 0},
    uLand: {value: new Color()}, uSea: {value: new Color()}, uDeep: {value: new Color()}, uFoam: {value: new Color()},
    uOpen: {value: -1}, uPaper: {value: new Color()}, uWet: {value: new Color()}, uAccent: {value: new Color()}, uPage: {value: new Color()},
  };
  const ink = (vertexShader, extra = {}) => new ShaderMaterial({
    uniforms: {...shared, ...extra}, vertexShader: HEAD + vertexShader, fragmentShader: DOT, transparent: true, depthWrite: false,
  });
  function dots(attributes, material, order = 1) {
    const geometry = new BufferGeometry();
    for (const [name, [values, size]] of Object.entries(attributes)) geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = order;
    scene.add(points);
    return points;
  }

  /* ---- the ground, sampled once; long work is cut into short pieces, so the page stays free ---- */
  let since = performance.now(), dead = false;
  const breathe = async () => { if (performance.now() - since > 9) { await new Promise(r => setTimeout(r)); since = performance.now(); } };
  /* a very wide window shows more coast at both sides */
  const seenHalf = () => reach(view, stage.clientWidth / stage.clientHeight) * Math.tan(FOV * Math.PI / 360) * stage.clientWidth / stage.clientHeight * 1.2;
  const room = clamp(seenHalf() / (8.6 * squeeze), 1, 2.4), NX = Math.round(GRID[0] * room), NZ = GRID[1], half = 8.6 * squeeze * room, high = new Float32Array(NX * NZ), lit = new Float32Array(NX * NZ), hide = new Uint8Array(NX * NZ);
  const X = i => (i / (NX - 1) * 2 - 1) * half, Z = j => mix(-DEEP, FRONT, j / (NZ - 1));
  for (let j = 0; j < NZ; j++) { for (let i = 0; i < NX; i++) high[j * NX + i] = ground(X(i) / squeeze, Z(j)); await breathe(); }
  const read = map => (x, z) => {
    const u = clamp((x / half + 1) / 2) * (NX - 1.001), v = clamp((z + DEEP) / (FRONT + DEEP)) * (NZ - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i;
    return mix(mix(map[k], map[k + 1], a), mix(map[k + NX], map[k + NX + 1], a), b);
  };
  const h = read(high), light = read(lit), sin = Math.sin(TILT), cos = Math.cos(TILT);
  /* light from the upper left with cast shadows, and the parts that a crest hides from the reader */
  const sun = new Vector3(-.62, .52, .42).normalize(), e = half / NX * 1.4;
  for (let j = 0; j < NZ; j++) {
    for (let i = 0; i < NX; i++) {
      const x = X(i), z = Z(j), y = high[j * NX + i], sx = (h(x + e, z) - h(x - e, z)) / (2 * e), sz = (h(x, z + e) - h(x, z - e)) / (2 * e);
      let l = Math.max(0, (-sx * sun.x + sun.y - sz * sun.z) / Math.hypot(sx, 1, sz));
      for (let k = 1; k < 18; k++) { const s = k * .1; if (h(x + sun.x * s, z + sun.z * s) > y + sun.y * s + .02) { l *= .22; break; } }
      lit[j * NX + i] = l;
      for (let k = 1; k < 34; k++) { const s = k * .11; if (z + s > FRONT) break; if (h(x, z + s) > y + s * sin / cos + .06) { hide[j * NX + i] = 1; break; } }
    }
    await breathe();
  }
  /* an invisible copy of the ground hides what lies behind a crest */
  const cover = new PlaneGeometry(1, 1, NX - 1, NZ - 1), spots = cover.attributes.position;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) spots.setXYZ(j * NX + i, X(i), high[j * NX + i] - .03, Z(j));
  const mask = new Mesh(cover, new MeshBasicMaterial({colorWrite: false, side: 2}));
  mask.frustumCulled = false;
  scene.add(mask);

  /* Stippling: dots keep a distance that follows the tone, as in an engraving. Ink goes where it is dark, light where it is
     bright, so each theme has its own dots. Distances are in pixels of a picture of the usual size. */
  const earth = `
    uniform vec3 uLand, uSea, uDeep, uAccent;
    vec3 earth(float y){ return mix(mix(uSea, uDeep, clamp(-y / 2.9, 0., 1.)), uLand, smoothstep(-.02, .03, y)); }`;
  const soil = ink(earth + `
    attribute float grain;
    void main(){
      vec4 p = viewMatrix * vec4(position, 1.);
      gl_Position = projectionMatrix * p;
      float y = position.y, far = 1. - smoothstep(-${DEEP.toFixed(2)}, ${FRONT.toFixed(2)}, position.z), edge = front(y);
      vInk = vec4(mix(earth(y), uAccent, edge * .8), max(shown(y) * mix(.95, .55, far) * (1. - .5 * uDim), edge * .8));
      gl_PointSize = uPx * mix(1.75, 1.35, far) * (.85 + .35 * grain) * (1. + edge * .6);
    }`);
  const tall = wide ? 390 : 300, shape = (wide ? 1.9 : .82) * room, more = 1.3, away = reach(view, wide ? 1.9 : .82), least = wide ? 1.9 : 1.75;
  async function stipple(dark) {
    const cols = Math.ceil(tall * 2 * shape / least), lines = Math.ceil(tall * 2 * more / least), grid = new Int32Array(cols * lines).fill(-1), px = [], py = [], at = [], grain = [];
    for (let tries = 0; tries < (wide ? 1500000 : 700000) * room; tries++) {
      if (!(tries & 4095)) { await breathe(); if (dead) return; }
      const x = (rnd() * 2 - 1) * half, z = mix(-DEEP, FRONT, rnd()), y = h(x, z);
      if (rnd() * 1.3 > sin - (h(x, z + e) - h(x, z - e)) / (2 * e) * cos) continue;
      if (hide[Math.round((z + DEEP) / (FRONT + DEEP) * (NZ - 1)) * NX + Math.round((x / half + 1) / 2 * (NX - 1))]) continue;
      const l = light(x, z), far = clamp((FRONT - z) / (FRONT + DEEP)), sunk = y < 0 ? mix(1, dark ? .5 : .8, clamp(-y / 2.9)) : 1;
      const want = (dark ? .03 + 1.15 * l ** 2.1 : .035 + 1.1 * (1 - Math.min(1, l * 1.02)) ** 1.35) * mix(1, .5, far) * sunk;
      if (rnd() > want * 3 + .1) continue;
      const [a, b] = project([x, y, z], away), u = (a + shape) * tall, v = (more - b) * tall, r = least / Math.sqrt(clamp(want, .022));
      const ci = u / least | 0, cj = v / least | 0, n = Math.ceil(r / least);
      if (u < 0 || ci >= cols || v < 0 || cj >= lines) continue;
      let free = true;
      for (let q = Math.max(0, cj - n); free && q <= Math.min(lines - 1, cj + n); q++) for (let o = Math.max(0, ci - n); o <= Math.min(cols - 1, ci + n); o++) {
        const k = grid[q * cols + o];
        if (k >= 0 && (px[k] - u) ** 2 + (py[k] - v) ** 2 < r * r) { free = false; break; }
      }
      if (!free) continue;
      grid[cj * cols + ci] = px.length;
      px.push(u); py.push(v); at.push(x, y, z); grain.push(rnd());
    }
    return dots({position: [at, 3], grain: [grain, 1]}, soil);
  }

  /* a contour line for each year, and the clear edge of the cut at the front with ground that fades out below it */
  const rings = [], strength = [];
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const k = j * NX + i, a = high[k], b = high[k + 1], c = high[k + NX], n = Math.round(a / STEP), y = n * STEP;
    if (!n || Math.abs(n) > 12) continue;
    if ((a - y) * (b - y) < 0) { rings.push(X(i) + (y - a) / (b - a) * (X(i + 1) - X(i)), y, Z(j)); strength.push(.5); }
    if ((a - y) * (c - y) < 0) { rings.push(X(i), y, Z(j) + (y - a) / (c - a) * (Z(j + 1) - Z(j))); strength.push(.5); }
  }
  for (let k = 0, n = (wide ? 5200 : 2600) * room; k < n; k++) { const x = (k / n * 2 - 1) * half; rings.push(x, h(x, FRONT), FRONT + .01); strength.push(1); }
  for (let k = 0, n = (wide ? 9000 : 4500) * room; k < n; k++) {
    const x = (rnd() * 2 - 1) * half, down = -Math.log(1 - rnd()) * .13;
    rings.push(x, h(x, FRONT) - .02 - down, FRONT + .01); strength.push(.55 * Math.exp(-down * 3));
  }
  dots({position: [rings, 3], strength: [strength, 1]}, ink(earth + `
    attribute float strength;
    void main(){
      gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
      float y = position.y, far = 1. - smoothstep(-${DEEP.toFixed(2)}, ${FRONT.toFixed(2)}, position.z), edge = front(y);
      vInk = vec4(mix(earth(y), uAccent, edge * .8), strength * shown(y) * mix(1., .35, far) * (1. - .4 * uDim));
      gl_PointSize = uPx * mix(1.45, 1.05, far);
    }`));

  /* ---- the water: rows of dots that rise and fall ---- */
  const wet = [], foam = [], rows = wide ? 60 : 44;
  for (let j = 0; j <= rows; j++) {
    const z = mix(-DEEP, FRONT, (j / rows) ** .7), step = j === rows ? .009 : .024;
    for (let x = -half; x < 1.7 * squeeze; x += step * mix(.6, 1.4, rnd())) if (h(x, z) < -.015) { wet.push(x, 0, z); foam.push(rnd()); }
  }
  await breathe();
  dots({position: [wet, 3], foam: [foam, 1]}, ink(`
    attribute float foam;
    uniform vec3 uFoam, uAccent;
    void main(){
      float x = position.x / ${squeeze.toFixed(2)}, z = position.z;
      float a = x * 1.1 + z * 3.4 - uTime * .5, b = x * 2.3 - z * 5.1 + uTime * .38, c = x * 5.3 + z * 1.7 - uTime * .7;
      float rise = sin(a) * .5 + sin(b) * .32 + sin(c + sin(a)) * .18;
      gl_Position = projectionMatrix * viewMatrix * vec4(position.x, rise * .03, z, 1.);
      float edge = step(${(FRONT - .02).toFixed(2)}, z), far = 1. - smoothstep(-${DEEP.toFixed(2)}, ${FRONT.toFixed(2)}, z);
      float want = edge > .5 ? 1. : .05 + .8 * smoothstep(.15, .85, rise);
      float on = smoothstep(foam - .1, foam + .1, want);
      vInk = vec4(mix(uFoam, uAccent, front(0.) * .8), on * shown(0.) * mix(.85, .3, far) * (edge > .5 ? 1. : .8) * (1. - .45 * uDim));
      gl_PointSize = uPx * mix(1.55, 1.1, far);
    }`), 2);

  /* ---- citations: dots along the arc from the cited paper to the one that cites it; now and then a light runs along ---- */
  const {papers, sink} = places, V = p => new Vector3(...p), way = [], trail = [];
  links.forEach(([from, to], k) => {
    const a = papers[to].at, b = papers[from].at, size = span(a, b), n = Math.max(6, Math.round(size / (wide ? .021 : .028)));
    for (let i = 1; i < n; i++) {
      way.push(...arc(a, b, i / n));
      trail.push(k, size * (1 - i / n), Math.max(Math.abs(a[1]), Math.abs(b[1])));
    }
  });
  const lines = dots({position: [way, 3], trail: [trail, 3], glow: [new Float32Array(way.length / 3), 1]}, ink(`
    attribute vec3 trail;
    attribute float glow;                  /* 1: what the chosen paper cites, -1: what cites it */
    uniform vec3 uPaper, uWet, uAccent;
    void main(){
      vec4 p = viewMatrix * vec4(position, 1.);
      gl_Position = projectionMatrix * p;
      /* a chosen citation is drawn whole, also behind a crest */
      float lit = abs(glow);
      gl_Position.z = lit > .5 ? -.98 * gl_Position.w : gl_Position.z - .0006 * gl_Position.w;
      /* lights run towards the paper that cites, where the length left is zero */
      float beat = fract(trail.y * .34 + uTime * .16 + trail.x * .37), light = pow(beat, 14.);
      float there = step(trail.z, uReach);
      vec3 color = mix(position.y < -.02 ? uWet : uPaper, uAccent, max(glow, 0.));
      float a = mix(.2 + light * .6, .85 + .15 * light, lit) * mix(1., .16, uDim * (1. - lit));
      /* later papers that cite the chosen one have broken lines */
      if (glow < -.5) a *= step(.42, fract(trail.y / .13));
      vInk = vec4(color, a * there);
      gl_PointSize = uPx * (1.2 + light * 1.5 + lit);
    }`), 4);

  /* ---- a line that holds each sensor of the sea, and the one in the air ---- */
  const stems = [], whose = [];
  papers.forEach((p, k) => {
    if (p.area !== 'underwater' && p.area !== 'aerial') return;
    const [x, y, z] = p.at, end = p.area === 'aerial' ? 0 : p.foot;
    for (let s = y - .07; s > end; s -= p.area === 'aerial' ? .06 : .03) { stems.push(x, s, z); whose.push(Math.abs(y)); }
  });
  dots({position: [stems, 3], when: [whose, 1]}, ink(`
    attribute float when;
    uniform vec3 uWet;
    void main(){
      gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
      vInk = vec4(uWet, .34 * step(when, uReach) * (1. - .7 * uDim));
      gl_PointSize = uPx * 1.2;
    }`), 3);

  /* ---- the two directions without publications: an open ring of light on the bed, and drifting cells ---- */
  const loose = [], kind = [], put = (x, y, z, k) => { loose.push(x, y, z); kind.push(k); };
  for (let k = 0; k < 120; k++) { const a = k / 120 * Math.PI * 2; if (k % 6 < 4) put(Math.cos(a) * .42, .06, Math.sin(a) * .42, 0); }
  for (let k = 0; k < 90; k++) { const t = k / 89, a = t * Math.PI * 5; put(mix(-.42, .42, t), .3 + Math.sin(a) * .07, Math.cos(a) * .07, 0); put(mix(-.42, .42, t), .3 - Math.sin(a) * .07, -Math.cos(a) * .07, 0); }
  for (let k = 0; k < (wide ? 420 : 260); k++) { const a = rnd() * 6.283, r = Math.sqrt(-Math.log(1 - rnd() * .97)) * .27; put(Math.cos(a) * r * 1.5, (rnd() - .5) * .34, Math.sin(a) * r, 1 + rnd()); }
  dots({position: [loose, 3], kind: [kind, 1]}, ink(`
    attribute float kind;
    uniform vec3 uHub, uAlgae, uQuantum, uMolecular;
    uniform float uOpen;
    void main(){
      bool alga = kind > .5;
      vec3 p = position;
      if (alga) p += .035 * vec3(sin(uTime * .5 + kind * 60.), sin(uTime * .7 + kind * 90.), cos(uTime * .4 + kind * 40.));
      p += alga ? uAlgae : uHub;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      float beat = alga ? .5 + .5 * sin(uTime * .9 - length(position) * 9.) : 1.;
      vInk = vec4(alga ? uMolecular : uQuantum, (alga ? .35 + .5 * beat : .9) * step(${(LAST - .1).toFixed(2)}, uReach) * (uOpen == (alga ? 1. : 0.) ? 1. : 1. - .7 * uDim));
      gl_PointSize = uPx * (alga ? 1.5 + fract(kind * 7.) * 1.3 : 1.7);
    }`, {uHub: {value: V(places.hub)}, uAlgae: {value: V(places.algae)}, uQuantum: shared.uQuantum = {value: new Color()}, uMolecular: shared.uMolecular = {value: new Color()}}), 5).material.depthTest = false;

  /* ---- the papers and the station ---- */
  const bulbs = [...papers.map(p => p.at), sink], marks = new Float32Array(bulbs.length * 3);
  papers.forEach((p, k) => marks.set([Math.abs(p.at[1]), p.area === 'underwater' ? 1 : 0, 0], k * 3));
  marks.set([0, 2, 0], papers.length * 3);
  const lamps = dots({position: [bulbs.flat(), 3], mark: [marks, 3]}, new ShaderMaterial({
    uniforms: {...shared, uDots: {value: 1}}, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: HEAD + `
      attribute vec3 mark;                 /* when it appears, kind, choice */
      uniform float uDots;
      uniform vec3 uPaper, uWet, uAccent;
      varying vec2 vMark; varying float vRing, vSize;
      void main(){
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
        float age = uReach - mark.x, born = clamp(age / .16, 0., 1.);
        vRing = mark.y > 1.5 ? 0. : clamp(age / .55, 0., 1.);
        /* 1 is the choice, a half a paper joined to it */
        float picked = step(.9, mark.z);
        vMark = vec2(mark.y, picked);
        vec3 color = mark.y > 1.5 ? uAccent : mix(mark.y > .5 ? uWet : uPaper, uAccent, picked);
        vInk = vec4(color, born * mix(1., .26, uDim * (1. - step(.4, mark.z))));
        vSize = uPx * uDots * 46.;
        gl_PointSize = vSize;
      }`,
    fragmentShader: `
      uniform vec3 uPage; uniform float uDots, uPx, uDark;
      varying vec4 vInk; varying vec2 vMark; varying float vRing, vSize;
      void main(){
        float d = length(gl_PointCoord - .5) * vSize / uPx, r = (vMark.x > 1.5 ? 6.4 : mix(4.1, 6., vMark.y)) * uDots, aa = .8;
        float core = 1. - smoothstep(r - aa, r + aa, d);
        /* the page around a light keeps it clear of the dots of the ground */
        float moat = (1. - smoothstep(r + 1.6, r + 3.6, d)) * .82;
        float halo = exp(-d * d / (r * r * 5.)) * mix(.10, .34, uDark);
        float ping = vRing < 1. ? (1. - vRing) * (1. - smoothstep(.8, 1.8, abs(d - mix(r, 20. * uDots, vRing)))) : 0.;
        float ring = max(vMark.y, step(1.5, vMark.x)) * (1. - smoothstep(.4, 1.3, abs(d - r - 4.6)));
        float bright = max(max(core, ring), max(ping, halo));
        float a = max(bright, moat) * vInk.a;
        if (a < .01) discard;
        gl_FragColor = vec4(mix(uPage, vInk.rgb, clamp(bright / max(max(bright, moat), .001), 0., 1.)), a);
        #include <colorspace_fragment>
      }`,
  }), 6);

  /* ---- camera ---- */
  const aim = V(AIM), pose = {turn: 0, tilt: 0}, goalPose = {turn: 0, tilt: 0};
  let far = 20, W = 1, H = 1;
  function place() {
    const tilt = TILT + pose.tilt;
    camera.position.set(far * Math.cos(tilt) * Math.sin(pose.turn), far * Math.sin(tilt), far * Math.cos(tilt) * Math.cos(pose.turn)).add(aim);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
  }
  function measure() {
    W = stage.clientWidth; H = stage.clientHeight;
    if (!W || !H) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    far = reach(view, W / H);
    shared.uPx.value = ratio * clamp(H / 760, .8, 1.25);
    lamps.material.uniforms.uDots.value = wide ? clamp(W / 1280, .85, 1.15) : .8;
  }
  const spot = new Vector3();
  const onScreen = p => { spot.set(...p).project(camera); return [(spot.x + 1) / 2 * W, (1 - spot.y) / 2 * H]; };

  /* ---- colours ---- */
  function paint() {
    const get = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim(), dark = get('color-scheme') === 'dark' || document.documentElement.dataset.theme === 'dark';
    shared.uDark.value = dark ? 1 : 0;
    const set = {uPage: get('--bg'), uAccent: get('--accent'), uQuantum: get('--cc-q'), uMolecular: get('--cc-mol'),
      ...(dark ? {uLand: '#E6D8BE', uSea: '#8DBBDB', uDeep: '#4D86B2', uFoam: '#CFE4F1', uPaper: '#FFF6E2', uWet: '#BFE0F5'}
        : {uLand: '#12314E', uSea: '#1D5C8A', uDeep: '#123F66', uFoam: '#2B6C9C', uPaper: '#12314E', uWet: '#134A75'})};
    for (const [name, value] of Object.entries(set)) shared[name].value.set(value);
    return dark;
  }
  /* the dots of a theme are made when it is first shown */
  const layers = {};
  async function dress() {
    const dark = paint();
    if (!(dark in layers)) { layers[dark] = null; layers[dark] = await stipple(dark) ?? null; }
    for (const [name, points] of Object.entries(layers)) if (points) points.visible = name === String(shared.uDark.value === 1);
    wake();
  }

  /* ---- time ---- */
  let raf = 0, then = 0, sweep = SWEEP, running = false, paused = false, dim = 0, chosen = null, need = 0;
  const calls = {frame() {}, year() {}, done() {}};
  function draw(dt) {
    /* less motion asked for during the sweep: go to the finished picture. The frames read the setting themselves, because a
       browser may leave out the change event of a setting that is read all the time */
    if (still.matches) finish();
    const move = still.matches || paused || !running ? 0 : dt;
    shared.uTime.value += move;
    if (sweep < SWEEP) {
      sweep = Math.min(SWEEP, sweep + move);
      const t = sweep / SWEEP;
      shared.uReach.value = mix(-.1, LAST, t < .5 ? 2 * t * t * .5 + t * .5 : (1 - 2 * (1 - t) ** 2) * .5 + t * .5);
      calls.year(shared.uReach.value);
      if (sweep >= SWEEP) { shared.uReach.value = GONE; calls.done(); }
    }
    const ease = still.matches ? 1 : 1 - Math.exp(-dt * 9);
    dim += ((chosen ? 1 : 0) - dim) * ease;
    shared.uDim.value = dim;
    const slow = still.matches || paused ? 0 : 1 - Math.exp(-dt * 2.6), t = shared.uTime.value;
    pose.turn += (goalPose.turn + Math.sin(t * .16) * .022 - pose.turn) * slow;
    pose.tilt += (goalPose.tilt + Math.sin(t * .13 + 1) * .006 - pose.tilt) * slow;
    place();
    renderer.render(scene, camera);
    calls.frame(onScreen);
  }
  const frame = now => {
    raf = 0;
    const dt = clamp((now - then) / 1000, 0, .05);
    then = now;
    draw(dt);
    if (running && !paused && !still.matches || need-- > 0) raf = requestAnimationFrame(frame);
  };
  function wake() { need = 40; if (!raf && W > 1) { then = performance.now(); raf = requestAnimationFrame(frame); } }

  function finish() { if (sweep < SWEEP) { sweep = SWEEP; shared.uReach.value = GONE; calls.done(); wake(); } }

  const size = new ResizeObserver(() => { measure(); wake(); }), theme = new MutationObserver(dress);
  measure(); place();
  /* the theme may change while the first dots are made */
  theme.observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
  await dress();
  if (renderer.getContext().isContextLost()) onFail();
  size.observe(stage);

  return {
    calls, wake, onScreen,
    /* false when the window has become wider than the coast */
    fits: () => room >= 2.4 || seenHalf() <= half * 1.02,
    run(on) { running = on; if (on) wake(); },
    pause(on) { paused = on; wake(); },
    /* the sweep starts again at the level of the sea */
    play() { if (still.matches) return; sweep = 0; shared.uReach.value = -.1; wake(); },
    finish,
    lean(x, y) { goalPose.turn = -x * .05; goalPose.tilt = y * .022; },
    /* points along the citations of a paper */
    ways: k => links.filter(l => l.includes(k)).flatMap(([from, to]) => Array.from({length: 9}, (_, i) => arc(papers[to].at, papers[from].at, (i + 1) / 10))),
    /* the chosen papers and their citations stay bright; open names a direction without papers: 0 the ring, 1 the cells */
    light(set, open = -1, one = false) {
      chosen = set ?? null;
      shared.uOpen.value = open;
      /* one paper: what it cites and what cites it. A topic or a field: the citations inside it */
      const near = new Set(), tone = links.map(([from, to]) => {
        if (!one) return chosen?.has(from) && chosen.has(to) ? 1 : 0;
        if (chosen.has(from)) { near.add(to); return 1; }
        if (chosen.has(to)) { near.add(from); return -1; }
        return 0;
      });
      const mark = lamps.geometry.attributes.mark, glow = lines.geometry.attributes.glow, {trail: t} = lines.geometry.attributes;
      for (let k = 0; k < papers.length; k++) mark.setZ(k, chosen?.has(k) ? 1 : near.has(k) ? .5 : 0);
      for (let k = 0; k < glow.count; k++) glow.setX(k, tone[t.getX(k)]);
      mark.needsUpdate = glow.needsUpdate = true;
      wake();
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      size.disconnect(); theme.disconnect();
      canvas.removeEventListener('webglcontextlost', onFail);
      scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
      renderer.dispose();
    },
  };
}
