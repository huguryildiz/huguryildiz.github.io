/* The stage shared by the 3D models of the research topics: renderer, light, camera, colours, labels and the
   change from one case to the next. A scene adds its own objects and gets one call per change and per frame. */
import {
  BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight,
  InstancedBufferAttribute, InstancedBufferGeometry, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial,
  PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3, WebGLRenderer
} from 'three';

export const HALF = 2.5;                                     /* half of the model */
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = t => t * t * (3 - 2 * t);
export const mix = (a, b, t) => a + (b - a) * t;
export const part = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
export const OUT = '\n#include <colorspace_fragment>\n';
/* fixed random numbers, so a scene looks the same at every visit */
export const random = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

/* line pieces whose ends can move */
export function segments(count, opacity = .5) {
  const lines = new LineSegments(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(count * 6), 3)),
    new LineBasicMaterial({transparent: true, opacity, depthWrite: false}));
  lines.frustumCulled = false;
  lines.put = (i, a, b) => { const p = lines.geometry.attributes.position; p.setXYZ(i * 2, a.x, a.y, a.z); p.setXYZ(i * 2 + 1, b.x, b.y, b.z); p.needsUpdate = true; };
  return lines;
}

/* a cut block of ground: the relief on top, and four walls down to a flat base */
function blockShape(relief, floor) {
  const n = 96, at = [], index = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = (i / n - .5) * 2 * HALF, z = (j / n - .5) * 2 * HALF;
    at.push(x, relief(x, z), z);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
    index.push(a, c, b, b, c, d);
  }
  /* the walls have their own corners, so their edges stay sharp */
  const wall = (from, to) => {
    for (let k = 0; k < n; k++) {
      const s = at.length / 3;
      for (const t of [k / n, (k + 1) / n]) {
        const x = mix(from[0], to[0], t), z = mix(from[1], to[1], t);
        at.push(x, relief(x, z), z, x, floor, z);
      }
      index.push(s, s + 1, s + 2, s + 2, s + 1, s + 3);
    }
  };
  const h = HALF;
  [[-h, h, h, h], [h, h, h, -h], [h, -h, -h, -h], [-h, -h, -h, h]].forEach(w => wall(w.slice(0, 2), w.slice(2)));
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const FLAT = 'varying vec2 vAt; void main(){ vAt = AT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
/* the sea: long waves that run one way, crossed by shorter ones. Each row: direction x and z, speed, height */
const WAVES = [[2.3, 1.1, 1.1, .05], [3.7, .7, 1.5, .026], [3.1, 3.3, 1.7, .018], [6.4, 1.2, 2.3, .008]];
export const swell = (x, z, t) => WAVES.reduce((sum, [a, b, v, h]) => sum + h * Math.sin(a * x + b * z - v * t), 0);
/* the same sum for the graphics card, and its slope along x and z */
const digits = n => n.toFixed(4);
const SEA = `
  float swell(vec2 p, float t){ return ${WAVES.map(([a, b, v, h]) => `${digits(h)} * sin(dot(p, vec2(${digits(a)}, ${digits(b)})) - ${digits(v)} * t)`).join(' + ')}; }
  vec2 slope(vec2 p, float t){ return ${WAVES.map(([a, b, v, h]) => `vec2(${digits(a * h)}, ${digits(b * h)}) * cos(dot(p, vec2(${digits(a)}, ${digits(b)})) - ${digits(v)} * t)`).join(' + ')}; }`;
const CLEAR = `uniform float uNear, uFar;
  float clear(float depth){ return 1. - .72 * smoothstep(uNear, uFar, depth); }`;

/* flat marks that lie along a link and turn towards the reader. In a mark, x runs along the link */
const LINK_VERTEX = `
  attribute vec3 from, to;
  attribute vec3 mark;                 /* strength, place in the row, visibility */
  uniform float uTime, uSpeed;
  varying float vAlpha;
  ${CLEAR}
  void main(){
    vec3 way = to - from;
    float size = max(length(way), 1e-4);
    way /= size;
    #ifdef WAVE
      /* a wave front leaves the sender and fades in and out near the two instruments */
      float s = fract(mark.y + uTime * uSpeed / size);
      vec3 p = from + way * s * size;
      vec3 side = normalize(cross(way, cameraPosition - p));
      p += (way * position.x + side * position.y) * mix(.05, .135, mark.x);
      vAlpha = smoothstep(.06, .2, s) * (1. - smoothstep(.82, .95, s)) * mix(.62, 1., mark.x);
    #else
      vec3 p = from + way * position.x * size;
      vec3 side = normalize(cross(way, cameraPosition - p));
      p += side * position.y * mix(.006, .02, mark.x);
      vAlpha = .34;
    #endif
    vec4 view = viewMatrix * vec4(p, 1.);
    vAlpha *= clear(-view.z) * mark.z;
    gl_Position = projectionMatrix * view;
  }`;
const LINK_FRAGMENT = `uniform vec3 uColor; uniform float uShow; varying float vAlpha;
  void main(){ gl_FragColor = vec4(uColor, vAlpha * uShow); ${OUT} }`;
const BAND = {at: [0, -.5, 0, 0, .5, 0, 1, -.5, 0, 1, .5, 0], index: [0, 1, 2, 2, 1, 3]};
/* one arc of a wave, drawn as a flat band */
const FRONT = (() => {
  const at = [], index = [], n = 14;
  for (let i = 0; i <= n; i++) {
    const a = (i / n - .5) * 1.9, thin = .055 + .075 * Math.cos(a * 1.5);
    for (const r of [1 - thin, 1 + thin]) at.push(Math.cos(a) * r - 1, Math.sin(a) * r, 0);
    if (i < n) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3);
  }
  return {at, index};
})();

export function createStage(host, still, build, data) {
  const renderer = new WebGLRenderer({antialias: true, alpha: true, powerPreference: 'low-power'});
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  /* the browser took the graphics context back, so the card must show its still picture again */
  canvas.addEventListener('webglcontextlost', () => { if (live) host.dispatchEvent(new Event('stagelost')); });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  const scene = new Scene(), camera = new PerspectiveCamera(24, 1, 1, 60);
  scene.fog = new Fog('#fff', 10, 20);
  const shared = {uTime: {value: 0}, uNear: {value: 10}, uFar: {value: 20}};
  const paints = [], names = [];

  /* ---- light ---- */
  const sky = new HemisphereLight('#fff', '#fff', 1), sun = new DirectionalLight('#fff', 2);
  sun.position.set(-3.4, 9, 4.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20});
  sun.shadow.radius = 5;
  sun.shadow.normalBias = .02;
  scene.add(sky, sun);

  const view = {turn: -.62, tilt: .3, y: -.7, wide: 3.8, high: 3.95, zoom: 1};
  const kit = {
    scene, camera, view, shared, renderer,
    /* true while the reader wants no motion */
    resting: () => paused,
    /* a colour that follows the theme: `pick` gets the palette of the page */
    paint(pick) { paints.push(pick); },
    colour(pick) { const u = {value: new Color()}; paints.push(p => u.value.set(pick(p))); return u; },
    solid(pick, extra = {}) { const m = new MeshStandardMaterial({roughness: .5, ...extra}); paints.push(p => m.color.set(pick(p))); return m; },
    shadows() { renderer.shadowMap.needsUpdate = true; },
    /* a name in the picture; `where` returns its place, or null while it is hidden */
    name(text, where, kind = '') {
      const el = document.createElement('span');
      el.className = `tm-label ${kind}`;
      el.textContent = text;
      el.setAttribute('aria-hidden', 'true');
      host.append(el);
      names.push({el, where});
      return el;
    },

    /* the ground, with contour lines or with the lines of a grid */
    ground(relief, floor, grid = 0) {
      const ink = kit.colour(p => p.head), plaster = kit.solid(p => p.dark ? '#25364a' : '#efe9dc', {roughness: .95});
      plaster.onBeforeCompile = shader => {
        shader.uniforms.uInk = ink;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nuniform vec3 uInk;')
          .replace('#include <color_fragment>', `#include <color_fragment>
            float level = vAt.y / .045, width = fwidth(level);
            float line = 1. - smoothstep(width * .5, width * 1.5, abs(fract(level + .5) - .5));
            /* every fourth line is stronger, as on a map */
            float ink = line * mix(.2, .48, step(abs(fract(level / 4. + .5) - .5), .13)) * (1. - smoothstep(.45, 1., width));
            #ifdef GRID
              vec2 cell = (vAt.xz + 2.5) / float(GRID), w = fwidth(cell);
              vec2 rule = 1. - smoothstep(w * .5, w * 1.5, abs(fract(cell + .5) - .5));
              if (vAt.y > ${(floor + .3).toFixed(3)}) ink = .3 * max(rule.x, rule.y);
            #endif
            diffuseColor.rgb = mix(diffuseColor.rgb, uInk, ink);`);
      };
      if (grid) plaster.defines = {...plaster.defines, GRID: grid.toFixed(5)};
      const bed = new Mesh(blockShape(relief, floor), plaster);
      bed.receiveShadow = true;
      /* soft shadow of the block on the page */
      const dark = {value: .2}, shade = new Mesh(new PlaneGeometry(10, 10).rotateX(-Math.PI / 2), new ShaderMaterial({
        uniforms: {uColor: kit.colour(p => p.dark ? '#02060b' : '#12314e'), uDark: dark}, transparent: true, depthWrite: false,
        vertexShader: FLAT.replace('AT', 'position.xz'),
        fragmentShader: `varying vec2 vAt; uniform vec3 uColor; uniform float uDark;
          void main(){ vec2 q = max(abs(vAt) - 2.1, 0.); gl_FragColor = vec4(uColor, uDark * pow(max(0., 1. - length(q) / 1.9), 2.2)); ${OUT} }`
      }));
      kit.paint(p => { dark.value = p.dark ? .6 : .2; });
      shade.position.y = floor - .01;
      scene.add(bed, shade);
      return bed;
    },

    /* the edges of a box, and water in it: the far walls carry the tint, so the near side stays clear */
    box(low, high, {water = true, surface = water} = {}) {
      const tall = high - low, middle = (high + low) / 2, h = HALF, n = 64, corner = [];
      for (const a of [-h, h]) for (const b of [-h, h]) corner.push(a, low, b, a, high, b);
      /* the upper edge has many pieces, so it can follow the waves */
      for (const [y, count] of [[low, 1], [high, surface ? n : 1]]) for (const a of [-h, h]) for (let k = 0; k < count; k++) {
        const from = mix(-h, h, k / count), to = mix(-h, h, (k + 1) / count);
        corner.push(from, y, a, to, y, a, a, y, from, a, y, to);
      }
      const lines = new LineBasicMaterial({transparent: true, opacity: .5});
      /* a point at the height of the water moves with it */
      if (surface) lines.onBeforeCompile = shader => {
        shader.uniforms.uTime = shared.uTime;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;${SEA}`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>\nif (position.y > ${digits(high - .001)}) transformed.y += swell(position.xz, uTime);`);
      };
      const edges = new LineSegments(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(corner), 3)), lines);
      edges.frustumCulled = false;
      kit.paint(p => edges.material.color.set(p.net));
      scene.add(edges);
      if (!water) return;
      const uColor = kit.colour(p => p.net), uTint = {value: .2}, walls = new Group();
      kit.paint(p => { uTint.value = p.dark ? .17 : .22; });
      for (let k = 0; k < 4; k++) {
        const wall = new Mesh(new PlaneGeometry(2 * h, tall, surface ? n : 1, 1), new ShaderMaterial({
          uniforms: {...shared, uColor, uTint}, transparent: true, depthWrite: false,
          vertexShader: `varying vec2 vAt; uniform float uTime; ${SEA}
            void main(){
              vAt = uv; vec4 at = modelMatrix * vec4(position, 1.);
              ${surface ? 'at.y += uv.y * swell(at.xz, uTime);' : ''}
              gl_Position = projectionMatrix * viewMatrix * at;
            }`,
          fragmentShader: `varying vec2 vAt; uniform vec3 uColor; uniform float uTint; void main(){ gl_FragColor = vec4(uColor, uTint * mix(1., .28, vAt.y)); ${OUT} }`
        }));
        wall.rotation.y = k * Math.PI / 2;
        wall.position.set(-Math.sin(wall.rotation.y) * h, middle, -Math.cos(wall.rotation.y) * h);
        walls.add(wall);
      }
      scene.add(walls);
      kit.walls = walls;
      if (!surface) return;
      /* the sea: its slopes catch the light, and a thin line runs along each crest */
      const uLight = kit.colour(p => p.dark ? '#c4def2' : '#ffffff'), uDeep = {value: .2};
      kit.paint(p => { uDeep.value = p.dark ? .2 : .26; });
      const top = new Mesh(new PlaneGeometry(2 * h, 2 * h, n, n).rotateX(-Math.PI / 2), new ShaderMaterial({
        uniforms: {...shared, uColor, uLight, uDeep}, transparent: true, depthWrite: false, side: DoubleSide,
        vertexShader: `varying vec2 vAt; varying float vHigh; uniform float uTime; ${SEA}
          void main(){ vAt = position.xz; vHigh = swell(vAt, uTime); gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(0., vHigh, 0.), 1.); }`,
        fragmentShader: `varying vec2 vAt; varying float vHigh; uniform vec3 uColor, uLight; uniform float uTime, uDeep; ${SEA}
          void main(){
            /* the front of a wave is light and its back is deep; the slope along the way it runs is zero on the crest */
            float way = dot(slope(vAt, uTime), vec2(.92, .39)), w = fwidth(way), high = smoothstep(-.09, .09, vHigh);
            float lit = smoothstep(-.16, .2, -way), line = (1. - smoothstep(w * .6, w * 1.8, abs(way))) * smoothstep(0., .06, vHigh);
            gl_FragColor = vec4(mix(uColor, uLight, .7 * lit * high + .2 * line), uDeep * (1.25 - .5 * high) + .24 * lit * high + .16 * line); ${OUT}
          }`
      }));
      top.position.y = high;
      top.renderOrder = 4;
      scene.add(top);
    },

    /* links drawn as travelling waves over a thin guide. A row: {a, b, w: strength, show} */
    links(pick = p => p.dark ? '#a9d3f2' : p.net, speed = .34) {
      const set = {uColor: kit.colour(pick), uShow: {value: 0}, uSpeed: {value: speed}};
      const make = defines => {
        const mesh = new Mesh(new BufferGeometry(), new ShaderMaterial({
          defines, uniforms: {...shared, ...set}, vertexShader: LINK_VERTEX, fragmentShader: LINK_FRAGMENT, transparent: true, depthWrite: false, side: DoubleSide
        }));
        mesh.frustumCulled = false;
        mesh.renderOrder = 3;
        scene.add(mesh);
        return mesh;
      };
      const guides = make({}), waves = make({WAVE: ''});
      const fill = (mesh, shape, rows) => {
        const g = new InstancedBufferGeometry(), put = (name, list, n) => g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(list), n));
        g.setAttribute('position', new BufferAttribute(new Float32Array(shape.at), 3));
        g.setIndex(shape.index);
        put('from', rows.flatMap(r => r.a.toArray()), 3);
        put('to', rows.flatMap(r => r.b.toArray()), 3);
        put('mark', rows.flatMap(r => [r.w, r.k ?? 0, r.show ?? 1]), 3);
        g.instanceCount = rows.length;
        mesh.geometry.dispose();
        mesh.geometry = g;
      };
      return {
        show: set.uShow,
        set(rows) {
          fill(guides, BAND, rows);
          /* the fronts of one link keep an even distance */
          fill(waves, FRONT, rows.flatMap((l, q) => {
            const n = Math.max(2, Math.round(l.a.distanceTo(l.b) / .34));
            return Array.from({length: n}, (_, k) => ({...l, k: (k + (q * .37) % 1) / n}));
          }));
        }
      };
    }
  };

  /* ---- state ---- */
  let width = 1, height = 1, live = true, visible = false, paused = still.matches, frame = 0, last = 0, tween = null, turning = null;
  const model = build(kit, data), spot = new Vector3(), base = view.tilt;

  function aim() {
    /* the whole model stays in view for every shape of the stage */
    const half = Math.tan(camera.fov * Math.PI / 360), far = Math.max(view.wide / (half * camera.aspect), (view.high + 1.4 * Math.max(0, view.tilt - base)) / half) + 1.6;
    const level = far * Math.cos(view.tilt);
    camera.position.set(level * Math.sin(view.turn), far * Math.sin(view.tilt) + view.y, level * Math.cos(view.turn));
    camera.lookAt(0, view.y, 0);
    /* the lens zooms and the camera stays, so the model never reaches it */
    if (camera.zoom !== view.zoom) { camera.zoom = view.zoom; camera.updateProjectionMatrix(); }
    scene.fog.near = shared.uNear.value = far - 2.4;
    scene.fog.far = far + 9;
    shared.uFar.value = far + 4.2;
    /* only the two walls behind the instruments are drawn */
    kit.walls?.children.forEach(w => { w.visible = w.position.x * camera.position.x + w.position.z * camera.position.z < 0; });
    camera.updateMatrixWorld();
  }
  function label() {
    const taken = [];
    names.forEach(({el, where}) => {
      const p = where();
      el.style.opacity = p ? p.show ?? 1 : 0;
      if (!p) return;
      spot.copy(p.at ?? p).project(camera);
      /* a zoomed model can push a point out of the picture, and its name goes with it */
      if (view.zoom > 1 && Math.max(Math.abs(spot.x), Math.abs(spot.y)) > 1) { el.style.opacity = 0; return; }
      /* a name near the edge moves inwards, or to the other side of its point, so no letter is cut off */
      if (el.known !== el.textContent) { el.known = el.textContent; el.wide = el.offsetWidth; }
      const has = kind => el.classList.contains(kind), gap = has('tm-far') ? 16 : 8;
      let x = (spot.x + 1) / 2 * width;
      if (has('tm-centre')) x = clamp(x, el.wide / 2, Math.max(el.wide / 2, width - el.wide / 2));
      else if (!has('tm-left') && x + gap + el.wide > width) x = Math.max(-gap, x - 2 * gap - el.wide);
      let y = (1 - spot.y) / 2 * height;
      /* a name that would cover an earlier one moves up or down */
      const from = has('tm-centre') ? x - el.wide / 2 : x + gap;
      if ((p.show ?? 1) > .1 && el.wide) {
        for (const t of taken) if (from < t.to && from + el.wide > t.from && Math.abs(y - t.y) < 23) y = t.y + (y < t.y ? -23 : 23);
        taken.push({from, to: from + el.wide, y});
      }
      el.style.transform = `translate(${x.toFixed(1)}px,${clamp(y, 12, height - 14).toFixed(1)}px)`;
    });
  }
  function paint(time) {
    frame = 0;
    if (!live) return;
    /* a frame can carry a slightly older time than a resize, so the step is never negative */
    const gap = clamp((time - last) / 1000 || 0, 0, .05), flowing = visible && !paused;
    last = time;
    if (flowing) shared.uTime.value += gap;
    if (tween !== null) {
      const p = still.matches ? 1 : clamp((time - tween) / (model.time ?? 1500), 0, 1);
      if (p >= 1) tween = null;
      model.pose(p);
    }
    if (turning) {
      const t = still.matches ? 1 : clamp((time - turning.began) / 420, 0, 1);
      view.turn = mix(turning.from, turning.to, smooth(t));
      if (t >= 1) turning = null;
    }
    aim();
    model.tick?.(flowing ? gap : 0);
    label();
    renderer.render(scene, camera);
    if (visible && (flowing || tween !== null || turning)) request();
  }
  function request() {
    if (live && !frame) frame = requestAnimationFrame(paint);
  }

  /* colours come from the tokens of the page, so both themes stay in step with it */
  function dress() {
    const style = getComputedStyle(document.documentElement), get = name => style.getPropertyValue(name).trim();
    const p = {dark: document.documentElement.dataset.theme !== 'light', head: get('--head'), net: get('--cc-net'), accent: get('--accent'),
      soft: get('--ink-soft'), faint: get('--ink-faint'), life: get('--cc-ai'), bg: get('--bg')};
    paints.forEach(f => f(p));
    scene.fog.color.set(p.bg);
    sky.color.set(p.dark ? '#cfe2f2' : '#ffffff');
    sky.groundColor.set(p.dark ? '#1b2b3c' : '#cfc7b6');
    sky.intensity = p.dark ? 1.5 : 1.7;
    sun.intensity = p.dark ? 2 : 1.6;
    model.dress?.(p);
    request();
  }
  const resize = new ResizeObserver(() => {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(width < 560 ? 1.75 : 2, devicePixelRatio));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    /* a resize empties the canvas, so it is drawn again at once */
    cancelAnimationFrame(frame);
    paint(performance.now());
  });
  const theme = new MutationObserver(dress);
  theme.observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
  still.addEventListener('change', request);

  /* one finger or the mouse turns and tilts the model; two fingers zoom it */
  const held = new Map();
  let began = null;
  /* the distance between the first two fingers */
  const span = () => { const [a, b] = [...held.values()]; return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)); };
  canvas.addEventListener('pointerdown', e => {
    if (e.button) return;
    held.set(e.pointerId, began = {x: e.clientX, y: e.clientY});
    turning = null;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    const was = held.get(e.pointerId), now = {x: e.clientX, y: e.clientY};
    if (!was) return;
    const wide = held.size > 1 && span();
    held.set(e.pointerId, now);
    if (wide) view.zoom = clamp(view.zoom * span() / wide, 1, 3);
    else {
      const touch = e.pointerType !== 'mouse', rate = touch ? .007 : .004, want = view.tilt + (now.y - was.y) * rate;
      view.turn -= (now.x - was.x) * .007;
      view.tilt = clamp(want, .08, .95);
      /* a model at the end of its tilt hands an upright swipe on to the page, so a finger never gets stuck on a card */
      if (touch && Math.abs(now.y - began.y) > Math.abs(now.x - began.x)) scrollBy({top: (view.tilt - want) / rate, behavior: 'instant'});
    }
    request();
  });
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, e => {
    held.delete(e.pointerId);
    /* the finger that stays starts a new drag */
    began = [...held.values()][0] ?? null;
  });

  dress();
  host.prepend(canvas);
  return {
    /* the next case; `jump` shows it without the change */
    show(state, jump) {
      model.begin(state);
      tween = performance.now();
      if (jump || still.matches) { model.pose(1); tween = null; }
      request();
    },
    start() { resize.observe(host); },
    turn(by) { turning = {from: view.turn, to: (turning?.to ?? view.turn) + by, began: performance.now()}; request(); },
    /* a change on its way ends at once, so nothing moves after a pause */
    pause(value) { paused = value; if (paused && tween !== null) { model.pose(1); tween = null; } request(); },
    see(value) { visible = value; last = performance.now(); request(); },
    dispose() {
      live = false;
      cancelAnimationFrame(frame);
      resize.disconnect();
      theme.disconnect();
      still.removeEventListener('change', request);
      scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); o.dispose?.(); });
      renderer.dispose();
      /* browsers allow only a few graphics contexts, so this one is given back at once */
      renderer.forceContextLoss();
      canvas.remove();
      names.forEach(n => n.el.remove());
    }
  };
}
