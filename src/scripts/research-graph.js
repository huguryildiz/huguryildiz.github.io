/* The topic globe of the Research page in 3D. Places and links come from src/lib/research-graph.ts: every small dot is a keyword
   printed on one paper, a fibre joins two keywords of the same paper, and the porcelain balls are the areas around the method.
   The topics are buttons in the text beside the globe. The names are HTML buttons that follow the balls, so they work with the keyboard and screen readers. */
import {
  BufferAttribute, BufferGeometry, Color, CustomBlending, DirectionalLight, DynamicDrawUsage, Fog, Group, InstancedMesh, Line,
  LineDashedMaterial, LineSegments, Matrix4, Mesh, MeshPhysicalMaterial, NeutralToneMapping, PMREMGenerator, PerspectiveCamera, Quaternion, Scene, ShaderMaterial,
  SphereGeometry, TorusGeometry, Vector3, WebGLRenderer
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - (1 - clamp(t)) ** 3;
const AREAS = ['air', 'land', 'water', 'quantum', 'molecular'];
const REST = { link: .5, spoke: .24 };          /* strength of the fibres when nothing is chosen */
const DONE = 5;                                 /* end of the opening in seconds */
const SPIN = .09, LIMIT = .75, DRIFT = .035;     /* turn in radians a second, largest tilt, how far a dot wanders */

export function start(root) {
  const data = JSON.parse(root.querySelector('#topics-data').textContent), { nodes, topics, dots, papers, strands, plans } = data, N = nodes.length;
  const stage = root.querySelector('.topics-stage'), canvas = root.querySelector('.topics-canvas'), pause = root.querySelector('.topics-pause'), tip = root.querySelector('.topics-tip');
  const items = [...root.querySelectorAll('.topics-names li')], buttons = items.map((li) => li.firstElementChild);
  const card = root.querySelector('.topics-card'), rest = root.querySelector('.topics-rest');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  /* chosen and over: a ball is its number, a dot is N plus its number, nothing is -1 */
  let chosen = -1, over = -1, topic = -1, wake = () => {}, face = () => {};
  const papersOf = (i) => (i < 0 ? [] : i >= N ? [dots[i - N].p] : nodes[i].papers);
  /* the papers that light up: those of the chosen topic only, when there is one */
  const lit = (i) => papersOf(i).filter((k) => topic < 0 || topics[topic].papers.includes(k));

  /* ---- words: they work without the 3D scene too ---- */
  const make = (tag, text) => { const e = document.createElement(tag); if (text) e.textContent = text; return e; };
  /* the balls or the topics that share papers with a ball or with the paper of a dot, the most common first */
  const near = (i, list) => list.map((n, j) => ({ i: j, n: n.papers.filter((k) => papersOf(i).includes(k)).length })).filter((o) => o.n).sort((a, b) => b.n - a.n);
  const link = (text, href) => Object.assign(make('a', text), { href }), out = (p) => Object.assign(link(p.title, p.url), { target: '_blank', rel: 'noopener' });
  function tell(i) {
    card.hidden = i < 0; rest.hidden = i >= 0;
    if (i < 0) return;
    const paper = i >= N && papers[dots[i - N].p], box = card.querySelector('.topics-near'), name = card.querySelector('.topics-name'), themes = near(i, topics);
    name.replaceChildren(paper ? out(paper) : nodes[i].name); name.classList.toggle('is-paper', !!paper);
    card.querySelector('.topics-text').textContent = paper ? `${paper.venue}, ${paper.year}` : nodes[i].text;
    const chip = (text, act) => { const li = make('li'), b = make('button', text); b.type = 'button'; b.addEventListener('click', act); li.append(b); return li; };
    box.hidden = !themes.length && !paper; box.firstElementChild.textContent = paper ? 'Its areas and topics' : 'Topics of its papers';
    /* a topic of a paper opens the area of the paper with that topic */
    box.lastElementChild.replaceChildren(...(paper ? near(i, nodes).map((o) => chip(nodes[o.i].name, () => pick(o.i))) : []), ...themes.map((o) => {
      const li = chip(topics[o.i].name, () => (paper ? pick(Math.max(0, paper.area), o.i) : ask(o.i === topic ? -1 : o.i)));
      if (!paper) { li.firstChild.dataset.topic = o.i; li.firstChild.append(' ', make('span', o.n)); }
      return li;
    }));
  }
  /* one topic of the chosen ball, or -1 for the whole ball: its papers in the text and its dots on the globe */
  function ask(t) {
    topic = t;
    card.querySelectorAll('[data-topic]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.topic === t)));
    const line = card.querySelector('.topics-ask'); line.hidden = t < 0; line.textContent = t < 0 ? '' : topics[t].text;
    const all = chosen < 0 || chosen >= N ? [] : lit(chosen).map((k) => papers[k]).sort((a, b) => b.year - a.year), rows = all.slice(0, 2).map((p) => {
      const li = make('li'); li.append(out(p), make('span', `${p.venue}, ${p.year}`)); return li;
    });
    if (all.length > 2) { const li = make('li'); li.append(link('See the publications page for the rest', '/publications/')); rows.push(li); }
    card.querySelector('.topics-papers').replaceChildren(...rows); light();
  }
  function pick(i, t = -1) {
    chosen = i === chosen && t < 0 ? -1 : i;
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === chosen)));
    tell(chosen); face(chosen); ask(t);
  }
  const point = (b, i) => {
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { over = i; light(); } });
    b.addEventListener('pointerleave', () => { over = -1; light(); });
  };
  buttons.forEach((b, i) => { point(b, i); b.addEventListener('click', () => pick(i)); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) face(i); wake(); }); });
  root.querySelectorAll('[data-go]').forEach((b) => { const i = +b.dataset.go; b.addEventListener('click', () => { pick(i); buttons[i].focus({ preventScroll: true }); }); point(b, i); });
  root.querySelector('.topics-back').addEventListener('click', () => { const b = buttons[chosen]; pick(-1); b?.focus({ preventScroll: true }); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && chosen >= 0 && !document.querySelector('#primaryNav.open')) pick(-1); });

  /* What is lit, from 1 for the chosen ball and the lines of its papers to -1 for the rest; 0 when nothing is chosen */
  const zeros = (n) => Array(n).fill(0), goalN = zeros(N + dots.length), nowN = zeros(N + dots.length), goalS = zeros(strands.length), nowS = zeros(strands.length), shares = zeros(N);
  function light() {
    const at = over >= 0 && chosen < 0 ? over : chosen, mine = new Set(lit(at)), friends = new Set([at]);
    const hot = (i) => i >= N && topic >= 0 && dots[i - N].t === topic;
    strands.forEach((s, j) => {
      const ours = (i) => i === at || (i >= N && dots[i - N].n === at), direct = topic >= 0 ? hot(s.a) || hot(s.b) : at >= N || ours(s.a) || ours(s.b);
      goalS[j] = at < 0 ? 0 : mine.has(s.p) ? (direct ? (topic < 0 ? 1 : .5) : .22) : -1;
      if (goalS[j] > 0) friends.add(s.a).add(s.b);
    });
    plans.forEach((n) => { if (n === at || (!at && topic < 0)) friends.add(n).add(0); });
    goalN.forEach((_, i) => { goalN[i] = at < 0 ? 0 : !friends.has(i) ? -1 : topic < 0 || i < N || hot(i) ? 1 : -.5; }); /* with a topic, the other keywords of its papers stay dim */
    items.forEach((li, i) => li.classList.toggle('is-self', i === at));
    shares.fill(0); if (at >= 0) near(at, nodes).forEach((o) => { shares[o.i] = o.n; });
    wake();
  }

  /* ---- the scene ---- */
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); } catch { return; }
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene(), tilt = new Group(), turn = new Group(), camera = new PerspectiveCamera(30, 1, .1, 40);
  const room = new PMREMGenerator(renderer); scene.environment = room.fromScene(new RoomEnvironment(), .04).texture; room.dispose();
  const key = new DirectionalLight(0xffffff, 2); key.position.set(-3.2, 5.5, 5); scene.add(key, tilt); tilt.add(turn);

  /* Glazed porcelain. The glaze gathers a little of the page's ink at the edge, so a white ball stands out on a light page too */
  const rim = { uRim: { value: new Color() }, uRimPower: { value: .4 } };
  const porcelain = (ghost) => {
    const m = new MeshPhysicalMaterial({ roughness: .34, clearcoat: 1, clearcoatRoughness: .1, transparent: ghost, opacity: ghost ? .42 : 1, depthWrite: !ghost });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, rim);
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uRim; uniform float uRimPower;\nvoid main() {')
        .replace('#include <opaque_fragment>', 'float edge = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6);\noutgoingLight = mix(outgoingLight, uRim, edge * uRimPower);\n#include <opaque_fragment>');
    };
    return m;
  };
  /* Every area wears a fine painted ring in its own colour; the rings of the two methods are copper */
  const sphere = new SphereGeometry(1, 64, 44), ring = new TorusGeometry(1.004, .03, 18, 110);
  const balls = nodes.map((n, i) => {
    const m = new Mesh(sphere, porcelain(n.kind === 'area' && !n.papers.length));
    const o = new Mesh(ring, new MeshPhysicalMaterial({ roughness: .3, clearcoat: 1, clearcoatRoughness: .1 })); o.rotation.set(1.2 + (i % 3) * .1, .28 * (i % 2 ? 1 : -1), 0); m.add(o);
    return m;
  });
  balls[0].material.fog = balls[0].children[0].material.fog = false;
  turn.add(...balls);
  /* The keywords: small beads */
  const beads = new InstancedMesh(new SphereGeometry(1, 14, 10), new MeshPhysicalMaterial({ roughness: .4, clearcoat: .6 }), dots.length);
  beads.instanceMatrix.setUsage(DynamicDrawUsage); beads.frustumCulled = false; turn.add(beads);
  /* The glass of the globe shows only at its edge. It is drawn first, so everything on the globe lies over it */
  const glass = new Mesh(new SphereGeometry(1, 96, 64), new ShaderMaterial({
    blending: CustomBlending, depthTest: false, depthWrite: false, uniforms: { uInk: { value: new Color() }, uPower: { value: .3 }, uShow: { value: 0 } },
    vertexShader: 'varying float vEdge; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vEdge = 1. - abs(dot(normalize(normalMatrix * normal), normalize(p.xyz))); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 uInk; uniform float uPower, uShow; varying float vEdge; void main(){ gl_FragColor = vec4(uInk, pow(vEdge, 3.2) * uPower * uShow);\n#include <colorspace_fragment>\n}'
  }));
  glass.renderOrder = -1; tilt.add(glass);

  /* The fibres are straight: two ends each. aBorn is the second a fibre starts to grow; the web opens from the middle outwards */
  const size = strands.length * 2, attr = (n) => new BufferAttribute(new Float32Array(size * n), n);
  const place = attr(3), aAlong = attr(1), aBorn = attr(1), aRest = attr(1), aLit = attr(1), aHue = attr(1), aSeed = attr(1);
  place.setUsage(DynamicDrawUsage); aLit.setUsage(DynamicDrawUsage);
  const point3 = (i) => (i < N ? nodes[i] : dots[i - N]).at, far = (i) => (i ? .35 + .65 * Math.acos(clamp(point3(i)[2], -1, 1)) / Math.PI : 0);
  strands.forEach((s, j) => {
    const area = papers[s.p].area < 0 ? -1 : AREAS.indexOf(nodes[papers[s.p].area].id), seed = (Math.sin(s.p * 91.7 + j * .37) + 1) * 7.3 % 1;
    /* a fibre grows from its inner end */
    if (far(s.a) > far(s.b)) [s.a, s.b] = [s.b, s.a];
    for (const v of [j * 2, j * 2 + 1]) { aAlong.array[v] = v % 2; aRest.array[v] = REST[s.kind]; aHue.array[v] = area; aSeed.array[v] = seed; aBorn.array[v] = (s.a ? 1.1 + far(s.a) * 2.2 : .8 + far(s.b) * 1.4) + seed * .4; }
  });
  const net = new BufferGeometry();
  Object.entries({ position: place, aAlong, aBorn, aRest, aLit, aHue, aSeed }).forEach(([k, a]) => net.setAttribute(k, a));
  const copper = new Color(), fibre = new Color(), bead = new Color(), hues = AREAS.map(() => new Color());
  const look = { uTime: { value: DONE }, uFlow: { value: 0 }, uCopper: { value: copper }, uFibre: { value: fibre }, uHues: { value: hues }, uFar: { value: data.eye }, uSpan: { value: 1.6 }, uStrong: { value: 1 } };
  const web = new LineSegments(net, new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: look,
    vertexShader: `
      attribute float aAlong, aBorn, aRest, aLit, aHue, aSeed;
      uniform vec3 uCopper, uFibre, uHues[${AREAS.length}]; uniform float uFar, uSpan;
      varying vec3 vInk; varying float vAlong, vBorn, vRest, vLit, vNear, vSeed;
      void main(){
        vec4 p = modelViewMatrix * vec4(position, 1.);
        vec3 hue = aHue < -.5 ? uCopper : uHues[int(aHue + .5)];
        vInk = mix(uFibre, hue, .1 + .9 * max(aLit, 0.));
        vAlong = aAlong; vBorn = aBorn; vRest = aRest; vLit = aLit; vSeed = aSeed; vNear = smoothstep(-.8, .75, (p.z + uFar) / uSpan);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform float uTime, uFlow, uStrong; uniform vec3 uCopper;
      varying vec3 vInk; varying float vAlong, vBorn, vRest, vLit, vNear, vSeed;
      void main(){
        float grown = 1. - pow(1. - clamp((uTime - vBorn) / .9, 0., 1.), 2.4);
        if (vAlong > grown || grown <= 0.) discard;
        float base = vRest * uStrong, a = (vLit > 0. ? mix(base, .95, vLit) : mix(base, .035, -vLit)) * mix(.16, 1., vNear);
        /* a bright head while a fibre grows, then now and then a soft light that runs along it */
        float head = exp(-(grown - vAlong) * 7.) * (1. - smoothstep(.85, 1., grown));
        float walk = fract(uFlow * .07 + vSeed) * 9. - .3, light = exp(-pow((vAlong - walk) / .14, 2.)) * smoothstep(${(DONE - .6).toFixed(1)}, ${DONE.toFixed(1)}, uTime) * (1. + min(vLit, 0.)) * step(.3, vRest) * vNear;
        gl_FragColor = vec4(mix(vInk, uCopper, max(head, light)), min(1., a + (head + light) * .6));
        #include <colorspace_fragment>
      }`
  }));
  web.frustumCulled = false; turn.add(web);
  const dashes = plans.map(() => { const l = new Line(new BufferGeometry(), new LineDashedMaterial({ dashSize: .05, gapSize: .045, transparent: true, opacity: .8, fog: false })); turn.add(l); return l; });

  /* ---- places ---- */
  let shape = '', size1 = 1, R = 1, width = 1, height = 1, boxes = [];
  const spots = nodes.map(() => new Vector3()), home = dots.map(() => new Vector3()), here = dots.map(() => new Vector3()), P = new Vector3();
  const spot = (i) => (i < N ? spots[i] : here[i - N]);
  /* the dots wander a little, and the fibres follow them */
  function wander(t) {
    home.forEach((h, k) => here[k].set(h.x + DRIFT * Math.sin(t * .5 + k * 2.1), h.y + DRIFT * Math.sin(t * .43 + k * 3.7), h.z + DRIFT * Math.sin(t * .37 + k * 5.3)).normalize().multiplyScalar(R));
    strands.forEach((s, j) => { spot(s.a).toArray(place.array, j * 6); spot(s.b).toArray(place.array, j * 6 + 3); });
    place.needsUpdate = true;
  }
  function measure() {
    width = stage.clientWidth; height = stage.clientHeight;
    const next = getComputedStyle(stage).getPropertyValue('--shape').trim() || 'wide';
    if (next !== shape) {
      shape = next; size1 = data.size[shape]; R = data.globe[shape]; look.uSpan.value = R; glass.scale.setScalar(R);
      nodes.forEach((n, i) => { spots[i].set(...n.at).multiplyScalar(R); balls[i].position.copy(spots[i]); });
      dots.forEach((d, k) => home[k].set(...d.at).normalize());
      dashes.forEach((d, i) => { d.geometry.setFromPoints([spots[0], spots[plans[i]]]); d.computeLineDistances(); }); wander(clock);
      scene.fog = new Fog(ground, data.eye - R * .3, data.eye + R * 1.8);
    }
    camera.aspect = width / height; camera.fov = 2 * Math.atan(data.view[shape][1] / 2 / data.eye) * 180 / Math.PI; camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(width, height, false);
    boxes = buttons.map((b) => [b.offsetWidth, b.offsetHeight]); wake();
  }

  /* Colours follow the theme of the page */
  const ground = new Color(), inks = nodes.map(() => new Color()), beadHue = dots.map(() => new Color()), tint = new Color();
  function dress() {
    const css = getComputedStyle(root), read = (k) => css.getPropertyValue(k).trim(), dark = new Color(read('--bg')).getHSL({}).l < .4;
    ground.set(read('--bg')); copper.set(read('--gem')); fibre.set(read('--fiber')); bead.set(read('--bead')); AREAS.forEach((k, i) => hues[i].set(read(`--a-${k}`))); rim.uRim.value.set(read('--rim'));
    nodes.forEach((n, i) => {
      inks[i].set(read('--clay'));
      balls[i].children[0].material.color.copy(n.kind === 'area' ? hues[AREAS.indexOf(n.id)] : copper);
    });
    dots.forEach((d, k) => { const area = papers[d.p].area; beadHue[k].copy(area < 0 ? copper : hues[AREAS.indexOf(nodes[area].id)]); });
    dashes.forEach((d) => d.material.color.copy(copper)); glass.material.uniforms.uInk.value.copy(fibre); glass.material.uniforms.uPower.value = dark ? .2 : .26; look.uStrong.value = dark ? 1 : 1.15;
    rim.uRimPower.value = dark ? .5 : .62; scene.environmentIntensity = dark ? .42 : .72; key.intensity = dark ? 2 : 2.1; painted = false; wake();
  }

  /* ---- movement ---- */
  let yaw = 0, pitch = data.pitch, spin = 0, goal = null, clock = 0, sway = 1, time = calm.matches ? DONE : 0, still = calm.matches, seen = false, frameId = 0, last = 0, drag = null, painted = false;
  face = (i) => {
    if (i <= 0) { goal = i ? { yaw: null, pitch: data.pitch } : null; return; }
    const { x, y, z } = spot(i), front = Math.atan2(-x, z) + .62; /* beside the method, not in front of it */
    goal = { yaw: yaw + Math.atan2(Math.sin(front - yaw), Math.cos(front - yaw)), pitch: clamp(Math.asin(clamp(y / R, -1, 1)) * .8, -LIMIT, LIMIT) }; spin = 0;
  };
  const born = (i) => 1.5 + i * .16, shown = zeros(N), turnTo = new Quaternion(), put = new Matrix4();
  function draw(now) {
    frameId = 0;
    const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now;
    if (time < DONE) time = Math.min(DONE, time + dt);
    const quick = calm.matches ? 1 : 1 - Math.exp(-dt * 7), slow = calm.matches ? 1 : 1 - Math.exp(-dt * 3.2);
    /* the globe rests while something is chosen or under the pointer, during a drag, while a name has the keyboard, and after Pause */
    const held = buttons.includes(document.activeElement) && document.activeElement.matches(':focus-visible'), moving = !still && chosen < 0 && over < 0 && !drag && !held;
    if (over >= 0) spin = 0;
    sway = mix(sway, moving ? 1 : 0, 1 - Math.exp(-dt * (over >= 0 ? 12 : 2))); clock += dt * sway;
    if (goal) { if (goal.yaw !== null) yaw += (goal.yaw - yaw) * slow; pitch += (goal.pitch - pitch) * slow; if (goal.yaw === null && Math.abs(goal.pitch - pitch) < 1e-3) goal = null; }
    if (!drag) { yaw += (spin + (goal && goal.yaw !== null ? 0 : SPIN * sway * clamp((time - 2.5) / 2))) * dt; spin *= Math.exp(-dt * 2.4); }
    turn.rotation.y = yaw; tilt.rotation.x = pitch;
    camera.position.z = data.eye * (1 - .16 * (1 - ease(time / 4.2)));
    look.uTime.value = time; if (!still) look.uFlow.value += dt * Math.max(sway, chosen >= 0 ? .8 : 0);
    let busy = time < DONE || sway > .01 || moving || !!goal && (Math.abs((goal.yaw ?? yaw) - yaw) > 1e-3 || Math.abs(goal.pitch - pitch) > 1e-3) || Math.abs(spin) > .002 || !!drag || (chosen >= 0 && !still);
    const slide = (a, g, i) => { const was = a[i]; a[i] = Math.abs(g[i] - a[i]) < .004 ? g[i] : a[i] + (g[i] - a[i]) * quick; if (a[i] !== g[i]) busy = true; return a[i] !== was; };
    glass.material.uniforms.uShow.value = ease((time - 1) / 1.8);
    if (sway > .001 || !painted) wander(clock);
    nodes.forEach((n, i) => {
      slide(nowN, goalN, i);
      const m = balls[i], open = i ? ease((time - born(i)) / .7) : ease(time / .9);
      m.scale.setScalar(Math.max(1e-4, n.r * size1 * (1 - .5 * Math.max(0, -nowN[i])) * open * (1 + .1 * (i === chosen || i === over ? Math.max(0, nowN[i]) : 0))));
      m.material.color.copy(inks[i]).lerp(ground, .6 * Math.max(0, -nowN[i]));
    });
    let repaint = !painted;
    dots.forEach((d, k) => {
      if (slide(nowN, goalN, N + k)) repaint = true;
      const lit = nowN[N + k], self = over === N + k || (chosen >= N && dots[chosen - N].p === d.p);
      put.compose(here[k], turnTo, P.setScalar(Math.max(1e-4, size1 * (self ? .038 : .0175 + .007 * Math.max(0, lit)) * (1 - .4 * Math.max(0, -lit)) * ease((time - 1 - far(N + k) * 2.2) / .6)))); beads.setMatrixAt(k, put);
      if (repaint) beads.setColorAt(k, tint.copy(bead).lerp(beadHue[k], Math.max(0, lit)).lerp(ground, .8 * Math.max(0, -lit)));
    });
    beads.instanceMatrix.needsUpdate = true; if (repaint) beads.instanceColor.needsUpdate = true; painted = true;
    let changed = false;
    strands.forEach((_, j) => { if (slide(nowS, goalS, j)) { changed = true; aLit.array[j * 2] = aLit.array[j * 2 + 1] = nowS[j]; } });
    if (changed) aLit.needsUpdate = true;
    dashes.forEach((d, i) => { d.material.opacity = .8 * ease((time - 1.4) / 1.2) * (1 - .9 * Math.max(0, -nowN[plans[i]])); });
    renderer.render(scene, camera);
    if (names(quick)) busy = true;
    if (busy && seen && !document.hidden) frameId = requestAnimationFrame(draw); else last = 0;
  }

  /* The names follow the balls on the near side. A name sits below its ball, or above it when that place is taken;
     where two of them still meet, the one in front stays. The name of the method always keeps its place */
  const side = zeros(N), lean = zeros(N), screen = nodes.concat(dots).map(() => ({ x: 0, y: 0, r: 0, z: 0 }));
  const score = (i) => (buttons[i] === document.activeElement ? 90 : 0) + (i === chosen || i === over ? 60 : 0) + (goalN[i] > 0 ? 20 + shares[i] : 0) + (i ? 0 : 200) + (nodes[i].kind === 'area' ? 6 : 0) + screen[i].z + nodes[i].r * 4;
  function names(quick) {
    let busy = false;
    const scale = height / data.view[shape][1];
    screen.forEach((s, i) => {
      P.copy(spot(i)).applyMatrix4(turn.matrixWorld); const k = data.eye / (camera.position.z - P.z);
      s.z = P.z; s.r = (i < N ? nodes[i].r * size1 * (1 - .5 * Math.max(0, -nowN[i])) : .022) * k * scale; s.x = width / 2 + P.x * k * scale; s.y = height / 2 - P.y * k * scale;
    });
    const taken = [];
    for (const i of nodes.map((_, i) => i).sort((a, b) => score(b) - score(a))) {
      const s = screen[i], [w, h] = boxes[i], x = clamp(s.x, w / 2 + 2, width - w / 2 - 2), low = Math.min(s.y + s.r + 2, height - h), high = Math.max(0, s.y - s.r - h - 2);
      const box = (up) => { const y = up ? high : low; return [x - w / 2 + 5, y + 3, x + w / 2 - 5, y + h - 3]; }, clear = (b) => !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
      const mine = i === over || buttons[i] === document.activeElement || i === chosen, quiet = !mine && (goalN[i] < 0 || (i && s.z < 0));
      const covers = (b) => screen.some((o, j) => j < N && j !== i && o.z > -.2 && Math.abs(o.x - clamp(o.x, b[0], b[2])) < o.r - 2 && Math.abs(o.y - clamp(o.y, b[1], b[3])) < o.r - 2);
      let free = !quiet && clear(box(side[i]));
      /* under the pointer a name does not jump */
      if (i !== over && !quiet && i && (!free || covers(box(side[i]))) && clear(box(1 - side[i])) && (!free || !covers(box(1 - side[i])))) { side[i] = 1 - side[i]; free = true; }
      if (free) taken.push(box(side[i]));
      lean[i] = Math.abs(side[i] - lean[i]) < .01 || shown[i] < .05 ? side[i] : lean[i] + (side[i] - lean[i]) * quick; if (lean[i] !== side[i]) busy = true;
      const y = mix(low, high, lean[i]), want = !free || time < (i ? born(i) + .35 : .8) ? 0 : 1;
      shown[i] = Math.abs(want - shown[i]) < .01 ? want : shown[i] + (want - shown[i]) * quick; if (shown[i] !== want) busy = true;
      items[i].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translateX(-50%)`;
      items[i].style.opacity = (shown[i] * (i ? mix(.5, 1, clamp((s.z / R + .1) / .6)) : 1)).toFixed(3);
      items[i].style.zIndex = String(50 + Math.round(s.z * 20)); items[i].style.pointerEvents = shown[i] > .4 ? '' : 'none';
    }
    const p = over >= N ? screen[over] : null; tip.classList.toggle('is-on', !!p);
    if (p) { const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.transform = `translate(${clamp(p.x - w / 2, 0, width - w).toFixed(1)}px,${(p.y > h + 16 ? p.y - h - 12 : p.y + 14).toFixed(1)}px)`; }
    return busy;
  }
  wake = () => { if (!frameId && seen && !document.hidden) frameId = requestAnimationFrame(draw); };

  /* ---- hand ---- */
  const hit = (e) => {
    const b = stage.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, touch = e.pointerType === 'touch'; let best = -1, close = 1;
    screen.forEach((s, i) => { const d = Math.hypot(s.x - x, s.y - y) / (s.r + (i < N ? (touch ? 10 : 4) : touch ? 9 : 6)) - (i < N ? 0 : .15); if (d < close && (s.z > -R * .05 || !i)) { best = i; close = d; } });
    return best;
  };
  stage.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button')) return;
    drag = { x: e.clientX, y: e.clientY, far: 0, t: performance.now() }; spin = 0; canvas.setPointerCapture?.(e.pointerId); wake();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) {
      if (e.pointerType !== 'mouse' || e.target.closest('button')) return;
      const i = hit(e); if (i === over) return;
      over = i; stage.classList.toggle('is-over', i >= 0); if (i >= N) { const d = dots[i - N], p = papers[d.p]; tip.replaceChildren(make('b', d.word), make('span', `${p.title}, ${p.year}`)); } light(); return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now(); drag.far += Math.abs(dx) + Math.abs(dy);
    if (drag.far > 5) { goal = null; if (over >= 0) { over = -1; light(); } stage.classList.add('is-held'); yaw += dx * .0058; if (e.pointerType === 'mouse') pitch = clamp(pitch + dy * .0045, -LIMIT, LIMIT); spin = clamp(dx * .0058 / Math.max(.008, (now - drag.t) / 1000), -3, 3); }
    Object.assign(drag, { x: e.clientX, y: e.clientY, t: now }); wake();
  });
  const drop = (e) => {
    if (!drag) return;
    const tap = drag.far <= 5 && e.type === 'pointerup', idle = performance.now() - drag.t > 90; drag = null; stage.classList.remove('is-held');
    if (idle || calm.matches) spin = 0;
    if (tap) { const i = hit(e); if (i >= 0) pick(i); else if (chosen >= 0) pick(-1); } wake();
  };
  stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop);
  stage.addEventListener('pointerleave', () => { if (over >= 0 && !drag) { over = -1; stage.classList.remove('is-over'); light(); } });
  pause.hidden = calm.matches;
  pause.addEventListener('click', () => { still = !still; pause.textContent = still ? 'Play' : 'Pause'; wake(); });

  /* ---- start ---- */
  dress(); measure(); root.classList.add('is-live'); measure();
  new ResizeObserver(measure).observe(stage); document.fonts?.ready.then(measure);
  new MutationObserver(dress).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', dress);
  calm.addEventListener('change', () => { still = calm.matches; pause.hidden = calm.matches; time = DONE; wake(); });
  document.addEventListener('visibilitychange', wake);
  new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; wake(); }, { threshold: .12 }).observe(stage);
}
