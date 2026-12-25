/* The way of a senior design project, from an idea to a working prototype. Dust has the shape of a light bulb. It flies
   to the places of a circuit board, the main chip gets solid first, and the other parts grow around it. Then the board
   runs: signals leave the chip, the lamps blink, and the oscilloscope shows a clean wave. */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, ExtrudeGeometry, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshDepthMaterial, OctahedronGeometry, PlaneGeometry, RGBADepthPacking, ShaderMaterial, Shape,
  SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BOARD, CHIP, PARTS, PROBE, TRACKS, along, long } from '../../lib/course-models/prototype.js';
import { OUT, mix, part, random, smooth } from './kit.js';
import { gloss } from './gloss.js';
import { laptop } from './laptop.js';

const LEFT = -3.42, RIGHT = 3.34, EDGE = 1.32, MIDDLE = .1, SIZE = 1.18;              /* the plate, centre and scale of the board */
const DECK = .17, TOP = DECK + BOARD.thick, GRAINS = 14000;                          /* underside and top of the board */
/* what is there in each step: dust in place, main chip, other parts, power */
const STAGES = {test: [1, 1, 1, 1], idea: [0, 0, 0, 0], design: [1, 1, 0, 0], build: [1, 1, 1, 0]};
/* when each of the four changes on the way to a step, as shares of the time */
const TIMES = {
  test: [[0, .4], [0, .4], [0, .6], [.3, 1]], idea: [[.22, 1], [.1, .42], [.02, .42], [0, .1]],
  design: [[0, .78], [.6, 1], [0, .4], [0, .1]], build: [[0, .3], [0, .3], [0, 1], [0, .1]]
};
/* parts near the chip come first */
const order = (x, z) => .5 * Math.min(1, Math.hypot(x - CHIP.x, z - CHIP.z) / 1.75);
const grown = (solid, when) => smooth(part(solid, when + .12, when + .5));

export function build(kit) {
  const {scene, shared} = kit, {lacquer} = gloss(kit, {light: .09, dark: .16});
  Object.assign(kit.view, {turn: -.3, tilt: .5, y: .5, wide: 3.45, high: 2});
  const add = (geometry, material, x = 0, y = 0, z = 0, to = scene) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const plain = (pick, extra) => kit.solid(pick, {fog: false, ...extra}), solid = {value: 0}, chipSolid = {value: 0}, power = {value: 0};

  /* ---- plate and its soft shadow on the page ---- */
  add(new BoxGeometry(RIGHT - LEFT, .16, 2 * EDGE), kit.solid(p => p.dark ? '#25364a' : '#efe9dc', {roughness: .95}), (LEFT + RIGHT) / 2, -.08).castShadow = false;
  const dark = {value: .2}, under = new Mesh(new PlaneGeometry(10.5, 6.6).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: {uColor: kit.colour(p => p.dark ? '#02060b' : '#12314e'), uDark: dark}, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vAt; uniform vec3 uColor; uniform float uDark; void main(){ vec2 q = max(abs(vAt) - vec2(3.1, 1.1), 0.); gl_FragColor = vec4(uColor, uDark * pow(max(0., 1. - length(q) / 1.3), 2.2)); ${OUT} }`
  }));
  kit.paint(p => { dark.value = p.dark ? .6 : .2; });
  under.position.set((LEFT + RIGHT) / 2, -.17, 0);
  scene.add(under);

  /* ---- materials ---- */
  const mask = p => p.dark ? '#14538a' : '#104a7c', gold = p => p.dark ? '#ffd27a' : '#eab54f', coal = p => p.dark ? '#141d27' : '#1c252e', silver = p => p.dark ? '#c9d6e2' : '#c3ccd4';
  const black = lacquer(coal, {roughness: .5, clearcoat: .5}), metal = plain(silver, {roughness: .32, metalness: .55}), brass = plain(gold, {roughness: .35, metalness: .35});
  const matt = plain(p => p.dark ? '#1a242f' : '#28323c', {roughness: .75});

  /* ---- board and tracks: they get solid along a rough edge that runs outwards from the chip ---- */
  const FRONT = `varying vec2 vOn; uniform float uSolid; uniform vec3 uRim;
    float grit(vec2 p){ p = fract(p * vec2(.3183, .3679) + .1); p *= 17.; return fract(p.x * p.y * (p.x + p.y)); }
    float front(){ return uSolid * 1.25 - length(vOn - vec2(${CHIP.x.toFixed(2)}, 0.)) / 1.95 - .12 * grit(floor(vOn * 55.)); }`;
  const rim = kit.colour(p => p.dark ? '#ffd98c' : '#e09a2f');
  const appear = (material, extra) => {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, {uSolid: solid, uRim: rim});
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = position.xz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${FRONT}`)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat ahead = front(); if (ahead < 0.) discard;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uRim * .45 * (1. - smoothstep(0., .05, ahead)) * step(uSolid, .97);');
    };
    material.customProgramCacheKey = () => `appear-${extra}`;
    return material;
  };
  const board = new Group();
  board.position.x = MIDDLE;
  board.scale.setScalar(SIZE);
  scene.add(board);
  const plan = new Shape(), a = BOARD.wide / 2, b = BOARD.deep / 2, r = BOARD.round;
  plan.moveTo(-a + r, -b).lineTo(a - r, -b).quadraticCurveTo(a, -b, a, -b + r).lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b).lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r).lineTo(-a, -b + r).quadraticCurveTo(-a, -b, -a + r, -b);
  const slab = add(new ExtrudeGeometry(plan, {depth: BOARD.thick - .012, bevelThickness: .006, bevelSize: .006, bevelSegments: 2, curveSegments: 8}).rotateX(Math.PI / 2).translate(0, TOP - .006, 0), appear(lacquer(mask, {roughness: .45, clearcoat: .7}), 'board'), 0, 0, 0, board);
  slab.customDepthMaterial = appear(new MeshDepthMaterial({depthPacking: RGBADepthPacking}), 'shade');

  /* a track is a flat band with sharp corners */
  const bands = TRACKS.map((points, n) => {
    const half = n === TRACKS.length - 2 ? .035 : n === TRACKS.length - 1 ? .018 : .0105, at = [], index = [], way = points.slice(1).map(([x, z], k) => { const dx = x - points[k][0], dz = z - points[k][1], s = Math.hypot(dx, dz) || 1; return [dx / s, dz / s]; });
    points.forEach(([x, z], k) => {
      const p = way[Math.max(0, k - 1)], q = way[Math.min(way.length - 1, k)], nx = -(p[1] + q[1]), nz = p[0] + q[0], size = nx * nx + nz * nz || 1, w = 2 * half / size;
      at.push(x + nx * w, TOP + .003, z + nz * w, x - nx * w, TOP + .003, z - nz * w);
      if (k) { const i = 2 * k; index.push(i - 2, i, i - 1, i, i + 1, i - 1); }
    });
    const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(at.map((_, i) => i % 3 === 1 ? 1 : 0)), 3));
    g.setIndex(index);
    return g;
  });
  const copper = appear(plain(gold, {roughness: .4, metalness: .15, side: 2}), 'track');
  add(mergeGeometries(bands), copper, 0, 0, 0, board).castShadow = false;
  /* rings of the four screw holes, and the pad of the test point */
  const rings = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new TorusGeometry(.055, .017, 8, 28).rotateX(Math.PI / 2).scale(1, .4, 1).translate(x * (a - .13), TOP, z * (b - .13)));
  rings.push(new CylinderGeometry(.036, .036, .008, 24).translate(PROBE[0], TOP + .002, PROBE[1]));
  add(mergeGeometries(rings), copper, 0, 0, 0, board).castShadow = false;

  /* ---- parts: each one is a group that grows out of the board ---- */
  const box = (w, h, d, x = 0, y = h / 2, z = 0) => new BoxGeometry(w, h, d).translate(x, y, z), round = (w, h, d, s = .015) => new RoundedBoxGeometry(w, h, d, 3, Math.min(s, h / 2.2)).translate(0, h / 2, 0);
  const grow = [], piece = (x, z, when) => { const g = new Group(); g.position.set(x, TOP, z); board.add(g); grow.push({g, when}); return g; };
  /* bent legs on one side of a chip: a flat foot and an upper part */
  const legs = (count, pitch, reach, high, turn) => Array.from({length: count}, (_, n) => {
    const t = (n - (count - 1) / 2) * pitch;
    return [box(.05, .014, pitch * .5, reach - .02, .009, t), box(.014, high, pitch * .5, reach - .044, high / 2, t), box(.05, .014, pitch * .5, reach - .066, high, t)].map(g => g.rotateY(turn));
  }).flat();

  /* the marking of the main chip */
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), mark = new CanvasTexture(canvas);
  canvas.width = canvas.height = 512;
  mark.colorSpace = SRGBColorSpace;
  mark.anisotropy = 8;
  pen.fillStyle = pen.strokeStyle = '#dfe8ef';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = '700 116px "Source Sans 3", Arial, sans-serif';
  pen.fillText('EE 491', 256, 196);
  pen.fillText('EE 492', 256, 326);
  pen.beginPath(); pen.arc(66, 446, 20, 0, 7); pen.fill();
  const main = piece(CHIP.x, CHIP.z, null), body = CHIP.reach - .06;
  add(new RoundedBoxGeometry(2 * body, CHIP.high, 2 * body, 4, .022).translate(0, CHIP.high / 2 + .022, 0), black, 0, 0, 0, main);
  add(mergeGeometries([0, 1, 2, 3].flatMap(k => legs(CHIP.pins, CHIP.pitch, CHIP.reach + .02, .07, k * Math.PI / 2))), metal, 0, 0, 0, main);
  add(new PlaneGeometry(1.8 * body, 1.8 * body).rotateX(-Math.PI / 2), new MeshBasicMaterial({map: mark, transparent: true, opacity: .92, depthWrite: false, fog: false}), 0, CHIP.high + .0245, 0, main).castShadow = false;

  const lamps = [], sleeve = lacquer(p => p.dark ? '#2f86c4' : '#23608f'), stone = plain(p => p.dark ? '#c9a878' : '#b98f5c', {roughness: .7});
  for (const {kind, x, z, w, d, h, pins, n} of PARTS) {
    const g = piece(x, z, order(x, z));
    if (kind === 'small') { add(box(w * .56, h, d), n % 2 ? stone : matt, 0, 0, 0, g); add(mergeGeometries([box(w * .24, h * 1.06, d * 1.04, -w * .4), box(w * .24, h * 1.06, d * 1.04, w * .4)]), metal, 0, 0, 0, g); }
    if (kind === 'usb') { add(round(w, h, d, .03), metal, 0, 0, 0, g); add(box(.012, h * .5, d * .72, -w / 2, h / 2), matt, 0, 0, 0, g); }
    if (kind === 'can') {
      add(new CylinderGeometry(w / 2, w / 2, h - .03, 36).translate(0, h / 2 + .01, 0), sleeve, 0, 0, 0, g);
      add(new CylinderGeometry(w / 2 - .014, w / 2 - .014, h, 36).translate(0, h / 2 + .01, 0), metal, 0, 0, 0, g);
      add(round(w * 1.04, .035, d * 1.04, .01), matt, 0, 0, 0, g);
    }
    if (kind === 'coil') { add(round(w, h, d, .03), plain(p => p.dark ? '#5a6b7b' : '#6b7681', {roughness: .55}), 0, 0, 0, g); add(new CylinderGeometry(w * .32, w * .32, .006, 32).translate(0, h, 0), matt, 0, 0, 0, g); }
    if (kind === 'memory') { add(round(w * .8, h, d).translate(0, .015, 0), black, 0, 0, 0, g); add(mergeGeometries([0, Math.PI].flatMap(turn => legs(8, .06, w / 2 + .015, .055, turn))), metal, 0, 0, 0, g); }
    if (kind === 'radio') {
      /* a module under a metal lid, with its folded antenna at the edge of the board */
      add(box(w, .02, d), matt, 0, 0, 0, g);
      add(round(w * .66, h, d * .84, .02), metal, -w * .12, .01, 0, g);
      const fold = [];
      for (let k = 0; k < 6; k++) { fold.push(box(.075, .008, .014, w * .36, .024, (k - 2.5) * .076)); if (k < 5) fold.push(box(.014, .008, .09, w * .36 + (k % 2 ? -.032 : .032), .024, (k - 2) * .076)); }
      add(mergeGeometries(fold), brass, 0, 0, 0, g);
    }
    if (kind === 'crystal') add(new RoundedBoxGeometry(w, h, d, 4, .035).translate(0, h / 2, 0), metal, 0, 0, 0, g);
    if (kind === 'socket') {
      add(box(w, h, d), matt, 0, 0, 0, g);
      add(mergeGeometries(Array.from({length: pins}, (_, k) => box(.042, .004, .042, (k - (pins - 1) / 2) * .1, h + .002))), brass, 0, 0, 0, g);
    }
    if (kind === 'led') {
      add(box(w, .02, d), plain(() => '#f2efe6', {roughness: .6}), 0, 0, 0, g);
      const lens = plain(() => '#ffffff', {roughness: .25});
      add(round(w * .66, h, d * .8, .02), lens, 0, 0, 0, g);
      lamps.push({lens, n});
    }
  }
  /* four feet under the board */
  const feet = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => { const m = add(new CylinderGeometry(.045, .045, DECK, 20).translate(0, DECK / 2, 0), brass, x * (a - .13), 0, z * (b - .13), board); return {m, when: order(x * a, z * b)}; });

  /* ---- dust: each grain has a place in the light bulb and a place on the board ---- */
  const next = random(4127), spread = () => next() - .5, pick = list => list[Math.floor(next() * list.length)];
  /* bulb: half width at each height, from the screw base to the top */
  const FOOT = .34, NECK = .72, BULB = 1.27, WIDE = .54, neck = .2;
  const girth = y => {
    if (y >= BULB - .2) return Math.sqrt(Math.max(0, WIDE * WIDE - (y - BULB) ** 2));
    const t = part(y, NECK, BULB - .2);
    return mix(neck, Math.sqrt(WIDE * WIDE - .04), t * t * (3 - 2 * t));
  };
  const inBulb = () => {
    const u = next(), turn = next() * Math.PI * 2, ring = (rr, y) => [rr * Math.cos(turn), y, rr * Math.sin(turn)];
    if (u < .56) {
      /* more grains where the glass is wide, so the shell is even */
      let y; do y = mix(NECK, BULB + WIDE, next()); while (next() > (y > BULB ? 1 : girth(y) / WIDE));
      return [...ring(girth(y), y), 0];
    }
    if (u < .74) {
      /* the screw base has four turns */
      const t = next(), y = mix(FOOT + .06, NECK - .02, t);
      return next() < .12 ? [...ring(.1 * Math.sqrt(next()), FOOT), 1] : [...ring(neck * .93 + .022 * Math.cos((t * 4 + turn / (2 * Math.PI)) * 2 * Math.PI), y), 1];
    }
    if (u < .86) {
      /* filament: two wires and a coil between them */
      const t = next();
      if (t < .4) { const s = next(), side = t < .2 ? -1 : 1; return [side * mix(.05, .2, s), mix(NECK, BULB + .04, s), 0, 2]; }
      const s = next(), w = s * 7 * 2 * Math.PI;
      return [mix(-.2, .2, s), BULB + .04 + .1 * Math.sin(s * Math.PI) + .045 * Math.sin(w), .045 * Math.cos(w), 2];
    }
    if (u < .96) {
      /* short rays around the glass */
      const k = Math.floor(next() * 9), angle = mix(-.35, Math.PI + .35, k / 8), away = mix(.68, .84, next());
      return [away * Math.cos(angle) + spread() * .02, BULB + away * Math.sin(angle) + spread() * .02, spread() * .02, 3];
    }
    const far = mix(.8, 1.5, next());
    return [far * Math.cos(turn), mix(.25, 1.6, next()), far * Math.sin(turn) * .7, 4];
  };
  const lengths = TRACKS.map(long), whole = lengths.reduce((x, y) => x + y, 0), shapes = PARTS.filter(q => q.kind !== 'small'), area = shapes.map(q => (q.w + q.d) * (q.h + .16)), total = area.reduce((x, y) => x + y, 0);
  const weighted = (sizes, sum) => { let u = next() * sum, k = 0; while (k < sizes.length - 1 && (u -= sizes[k]) > 0) k++; return k; };
  const TONE = {usb: 3, can: 0, coil: 3, memory: 2, radio: 3, crystal: 3, socket: 2, led: 1};
  /* a point on a box; most grains sit on its edges, so the shape is easy to read */
  const onBox = ({x, z, w, d, h}) => {
    const p = [spread(), next(), spread()], side = [() => { p[0] = Math.sign(p[0]) / 2; }, () => { p[1] = 1; }, () => { p[2] = Math.sign(p[2]) / 2; }], first = Math.floor(next() * 3);
    side[first]();
    if (next() < .6) side[(first + 1 + Math.floor(next() * 2)) % 3]();
    return [x + p[0] * w, TOP + p[1] * h, z + p[2] * d];
  };
  const inBoard = () => {
    const u = next();
    if (u < .29) { const k = weighted(lengths, whole), [x, z] = along(TRACKS[k], next() * lengths[k]); return [x + spread() * .012, TOP + .006, z + spread() * .012, 1]; }
    if (u < .59) { const q = shapes[weighted(area, total)]; return [...onBox(q), TONE[q.kind]]; }
    if (u < .7) return [...onBox({x: CHIP.x, z: CHIP.z, w: 2 * body, d: 2 * body, h: CHIP.high + .02}), 4];
    if (u < .87) { const [x, z] = next() < BOARD.wide / (BOARD.wide + BOARD.deep) ? [spread() * BOARD.wide, Math.sign(spread()) * b] : [Math.sign(spread()) * a, spread() * BOARD.deep]; return [x, mix(DECK, TOP, next()), z, 0]; }
    return [spread() * BOARD.wide, TOP, spread() * BOARD.deep, 0];
  };
  const grain = new InstancedBufferGeometry(), shape = new OctahedronGeometry(1), rows = {aBulb: [], aHome: [], aKind: []};
  grain.setAttribute('position', shape.attributes.position);
  grain.setAttribute('normal', shape.attributes.normal);
  for (let k = 0; k < GRAINS; k++) {
    const p = inBulb(), q = inBoard();
    rows.aBulb.push(...p);
    rows.aHome.push(q[0] * SIZE, q[1] * SIZE, q[2] * SIZE, q[3]);
    /* order on the board, and a random number */
    rows.aKind.push(q[3] === 4 ? -1 : order(q[0], q[2]), next());
  }
  for (const [name, size] of [['aBulb', 4], ['aHome', 4], ['aKind', 2]]) grain.setAttribute(name, new InstancedBufferAttribute(new Float32Array(rows[name]), size));
  grain.instanceCount = GRAINS;
  const gather = {value: 0}, tones = [p => p.dark ? '#5aa4dc' : '#1b5a8c', p => p.dark ? '#ffd27a' : '#cf8f22', p => p.dark ? '#8ea6bb' : '#33424f', p => p.dark ? '#d5e1ea' : '#8697a5', p => p.dark ? '#a9c0d3' : '#24313c'].map(kit.colour);
  const dust = new Mesh(grain, new ShaderMaterial({
    uniforms: {...shared, uGather: gather, uSolid: solid, uChip: chipSolid, uTone: {value: tones.map(t => t.value)}, uGlass: kit.colour(p => p.dark ? '#ffd27a' : '#dc9a2c'), uFire: kit.colour(p => p.dark ? '#fff3cf' : '#b4501f'), uBase: kit.colour(p => p.dark ? '#b7c8d7' : '#51606d')},
    vertexShader: `attribute vec4 aBulb, aHome; attribute vec2 aKind;
      uniform float uTime, uGather, uSolid, uChip; uniform vec3 uTone[5], uGlass, uFire, uBase; varying vec3 vColor;
      void main(){
        float luck = aKind.y;
        /* grains do not leave together: the top of the bulb goes last */
        float start = .42 * (.35 * luck + .65 * clamp((aBulb.y - ${FOOT.toFixed(2)}) / 1.5, 0., 1.));
        float go = smoothstep(start, start + .58, uGather), fly = sin(go * 3.14159);
        /* the bulb turns slowly, and a grain on its way winds around the middle */
        float turn = uTime * .35 * (aBulb.w > 2.5 && aBulb.w < 3.5 ? 0. : 1.);
        vec3 p = aBulb.xyz;
        p.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p.xz;
        p = mix(p, aHome.xyz, go);
        float wind = fly * (1.1 + 1.5 * luck);
        p.xz = mat2(cos(wind), sin(wind), -sin(wind), cos(wind)) * p.xz * (1. + .35 * fly * luck);
        p.y += fly * (.1 + .3 * fract(luck * 7.3));
        /* a small drift, so dust never stands still */
        p += .008 * mix(1.6, .6, go) * sin(uTime * (1. + luck) + vec3(1., 2.3, 4.1) * luck * 40.);
        p.x += ${MIDDLE.toFixed(2)};
        /* a grain goes when its part gets solid */
        float gone = aKind.x < 0. ? smoothstep(.1, .8, uChip) : smoothstep(aKind.x + .1, aKind.x + .4, uSolid);
        float size = mix(.0085, .014, luck) * mix(aBulb.w > 1.5 && aBulb.w < 3.5 ? 1.15 : 1., .95, go) * (1. - gone);
        vec3 bulb = aBulb.w < .5 ? uGlass : aBulb.w < 1.5 ? uBase : aBulb.w < 2.5 ? uFire : uGlass;
        vec3 n = normalize(normal);
        vColor = mix(bulb, uTone[int(aHome.w + .5)], smoothstep(.35, 1., go)) * (.8 + .3 * n.y + .12 * n.z);
        gl_Position = projectionMatrix * viewMatrix * vec4(p + position * size, 1.);
      }`,
    fragmentShader: `varying vec3 vColor; void main(){ gl_FragColor = vec4(vColor, 1.); ${OUT} }`
  }));
  dust.frustumCulled = false;
  scene.add(dust);
  shape.dispose();

  /* ---- signals: small drops that run along the tracks ---- */
  const DROPS = 54, drops = new InstancedMesh(new SphereGeometry(1, 12, 8), new MeshBasicMaterial({fog: false}), DROPS), spot = new Matrix4();
  kit.paint(p => drops.material.color.set(p.dark ? '#ffffff' : '#fff6dc'));
  drops.frustumCulled = false;
  board.add(drops);
  const runs = Array.from({length: DROPS}, (_, k) => ({track: k % (TRACKS.length - 2), shift: next(), back: next() < .4}));
  function flow() {
    drops.visible = power.value > .02;
    if (!drops.visible) { lamps.forEach(({lens}) => { lens.emissiveIntensity = 0; }); return; }
    runs.forEach(({track, shift, back}, k) => {
      const size = lengths[track], t = (shared.uTime.value * .55 / Math.max(size, .4) + shift) % 1, s = back ? 1 - t : t, [x, z] = along(TRACKS[track], s * size);
      const wide = .024 * power.value * smooth(part(t, 0, .12)) * smooth(part(1 - t, 0, .12));
      drops.setMatrixAt(k, spot.makeScale(wide, wide * .6, wide).setPosition(x, TOP + .012, z));
    });
    drops.instanceMatrix.needsUpdate = true;
    lamps.forEach(({lens, n}) => {
      const on = power.value * (n === 0 ? 1 : .15 + .85 * smooth(.5 + .5 * Math.sin(shared.uTime.value * 3.2 - n * 1.3)));
      lens.emissiveIntensity = .85 * on;
    });
  }
  const lampColours = ['#2fae5f', '#f0a020', '#f0a020', '#f0a020'];
  lamps.forEach(({lens, n}) => { lens.emissive = new Color(lampColours[n]); lens.emissiveIntensity = 0; });
  kit.paint(() => lamps.forEach(({lens, n}) => lens.color.set(lampColours[n]).lerp(new Color('#ffffff'), .25)));

  /* ---- the laptop shows the layout of the same board ---- */
  const computer = laptop(kit, []);
  computer.group.position.set(-2.84, 0, .5);
  computer.group.rotation.y = .14;
  computer.group.scale.setScalar(1.08);
  let glass = null, shown = '';
  computer.group.traverse(o => { if (o.material?.map) glass = o.material.map; });
  const ink = glass.image.getContext('2d');
  function layout(draft, chip, done) {
    const key = [draft, chip, done].map(v => Math.round(v * 40)).join();
    if (key === shown) return;
    shown = key;
    ink.fillStyle = '#0e2236'; ink.fillRect(0, 0, 960, 600);
    ink.fillStyle = '#1b3550'; ink.fillRect(0, 0, 960, 62);
    ['#e2725b', '#e8b34b', '#5fb58f'].forEach((c, i) => { ink.fillStyle = c; ink.beginPath(); ink.arc(38 + i * 38, 31, 11, 0, 7); ink.fill(); });
    ink.save();
    ink.translate(480, 331);
    ink.scale(258, 258);
    ink.lineJoin = ink.lineCap = 'round';
    /* before the design starts, the screen has a sketch of the idea */
    if (draft < 1) {
      ink.globalAlpha = 1 - draft;
      ink.strokeStyle = '#f3c766'; ink.lineWidth = .03;
      ink.beginPath(); ink.arc(0, -.16, .46, .72 * Math.PI, .28 * Math.PI); ink.lineTo(.17, .5); ink.lineTo(-.17, .5); ink.closePath(); ink.stroke();
      ink.beginPath(); ink.moveTo(-.13, .62); ink.lineTo(.13, .62); ink.moveTo(-.08, .73); ink.lineTo(.08, .73); ink.moveTo(-.1, .48); ink.lineTo(-.15, -.05); ink.lineTo(-.05, -.17); ink.lineTo(.05, -.05); ink.lineTo(.15, -.17); ink.lineTo(.1, .48); ink.stroke();
    }
    ink.globalAlpha = draft;
    ink.fillStyle = '#17496f'; ink.strokeStyle = '#7fb8e0'; ink.lineWidth = .014;
    ink.beginPath(); ink.roundRect(-a, -b, 2 * a, 2 * b, r); ink.fill(); ink.stroke();
    ink.strokeStyle = '#efb84f'; ink.lineWidth = .02;
    TRACKS.forEach((points, k) => { const s = part(draft * 1.4, .4 * k / TRACKS.length + .2, .4 * k / TRACKS.length + .8) * lengths[k]; ink.beginPath(); ink.moveTo(...points[0]); let sum = 0; for (let i = 1; i < points.length; i++) { sum += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]); if (sum >= s) break; ink.lineTo(...points[i]); } ink.lineTo(...along(points, s)); ink.stroke(); });
    ink.lineWidth = .014;
    PARTS.forEach(({x, z, w, d}) => { ink.fillStyle = grown(done, order(x, z)) > .5 ? '#dce8f1' : '#0e2236'; ink.strokeStyle = '#dce8f1'; ink.beginPath(); ink.rect(x - w / 2, z - d / 2, w, d); ink.fill(); ink.stroke(); });
    ink.fillStyle = chip > .5 ? '#dce8f1' : '#0e2236';
    ink.beginPath(); ink.rect(CHIP.x - body, -body, 2 * body, 2 * body); ink.fill(); ink.stroke();
    ink.restore();
    glass.needsUpdate = true;
  }

  /* ---- oscilloscope ---- */
  const scope = new Group(), WAVE = [560, 380], tube = document.createElement('canvas'), brush = tube.getContext('2d'), trace = new CanvasTexture(tube);
  [tube.width, tube.height] = WAVE;
  trace.colorSpace = SRGBColorSpace;
  trace.anisotropy = 8;
  scope.position.set(2.8, 0, -.5);
  scope.rotation.y = -.34;
  scene.add(scope);
  const shell = plain(p => p.dark ? '#c3d3e2' : '#aeb9c3', {roughness: .45, metalness: .1});
  add(new RoundedBoxGeometry(1.16, .72, .42, 4, .04).translate(0, .4, 0), shell, 0, 0, 0, scope);
  add(new RoundedBoxGeometry(1.08, .64, .02, 3, .009).translate(0, .4, .212), matt, 0, 0, 0, scope);
  add(new PlaneGeometry(.77, .5225), new MeshBasicMaterial({map: trace, toneMapped: false, fog: false}), -.12, .4, .2235, scope).castShadow = false;
  add(mergeGeometries([-.45, .45].map(x => new CylinderGeometry(.04, .05, .05, 16).translate(x, .025, .1))), matt, 0, 0, 0, scope);
  const knob = (x, y, size) => add(new CylinderGeometry(size, size * 1.08, .05, 24).rotateX(Math.PI / 2), metal, x, y, .24, scope);
  knob(.4, .58, .055); knob(.4, .42, .055); knob(.4, .27, .035); knob(.4, .17, .035);
  let clock = 0, swept = -1;
  function sweep() {
    const [w, h] = WAVE, on = power.value, time = shared.uTime.value;
    brush.fillStyle = '#0b1e2c'; brush.fillRect(0, 0, w, h);
    brush.strokeStyle = 'rgba(150,195,222,.26)'; brush.lineWidth = 2;
    brush.beginPath();
    for (let k = 1; k < 8; k++) { brush.moveTo(k * w / 8, 0); brush.lineTo(k * w / 8, h); }
    for (let k = 1; k < 6; k++) { brush.moveTo(0, k * h / 6); brush.lineTo(w, k * h / 6); }
    brush.stroke();
    brush.strokeStyle = '#ffd05e'; brush.lineWidth = 9; brush.lineJoin = 'round';
    brush.beginPath();
    for (let x = 0; x <= w; x += 4) {
      const hum = 5 * (1 - on) * Math.sin(x * .9 + time * 31) * Math.sin(x * .23 - time * 17), y = h / 2 - on * h * .31 * Math.sin(x / w * 5 * Math.PI - time * 1.6) + hum;
      x ? brush.lineTo(x, y) : brush.moveTo(x, y);
    }
    brush.stroke();
    trace.needsUpdate = true;
  }

  /* ---- cables: USB to the laptop, and the probe of the oscilloscope ---- */
  const cable = (points, thick, material) => add(new TubeGeometry(new CatmullRomCurve3(points.map(v => new Vector3(...v))), 60, thick, 10), material);
  const cord = plain(p => p.dark ? '#5b7086' : '#4a5a69', {roughness: .6}), USB = [MIDDLE - 1.68 * SIZE, (TOP + .065) * SIZE, -.12 * SIZE], TIP = [MIDDLE + PROBE[0] * SIZE, (TOP + .006) * SIZE, PROBE[1] * SIZE];
  /* the probe cable leaves a socket on the front of the oscilloscope */
  const jack = new Vector3(-.44, .11, .24);
  add(new CylinderGeometry(.03, .03, .05, 20).rotateX(Math.PI / 2), brass, ...jack, scope);
  scope.updateMatrixWorld();
  scope.localToWorld(jack);
  /* the cables are plugged in when the board is there */
  const leads = [
    cable([[-2.42, .04, .1], [-2.36, .03, -.08], [-2.24, .08, -.17], [USB[0] - .2, USB[1] - .02, USB[2]], [USB[0] - .1, USB[1], USB[2]]], .022, cord),
    cable([jack.toArray(), [jack.x - .06, .07, jack.z + .2], [2.34, .06, .1], [2.24, .42, .22], [TIP[0] + .16, TIP[1] + .42, TIP[2] + .04], [TIP[0] + .087, TIP[1] + .29, TIP[2]]], .017, cord),
    add(new RoundedBoxGeometry(.17, .085, .16, 3, .02), matt, USB[0] - .06, USB[1], USB[2])
  ];
  const probe = add(mergeGeometries([new CylinderGeometry(.03, .022, .24, 16).translate(0, .2, 0), new CylinderGeometry(.022, .004, .09, 12).translate(0, .045, 0)]), plain(p => p.accent, {roughness: .45}), ...TIP);
  probe.rotation.z = -.3;
  leads.push(probe);

  /* the stage frees shapes and materials; pictures and the shadow material are freed here */
  const free = scene.dispose;
  scene.dispose = () => { free(); [mark, glass, trace, slab.customDepthMaterial].forEach(o => o.dispose()); };

  /* ---- one step ---- */
  let state = null, from = null, now = null, fresh = false, cast = '';
  function draw(p) {
    now = STAGES[state].map((goal, k) => mix(from[k], goal, part(p, ...TIMES[state][k])));
    [gather.value, chipSolid.value, solid.value, power.value] = now;
    const rise = smooth(chipSolid.value);
    grow.forEach(({g, when}) => {
      const t = when === null ? rise : grown(solid.value, when), wide = mix(.55, 1, t);
      g.visible = t > .002;
      g.scale.set(wide, Math.max(.001, t), wide);
    });
    feet.forEach(({m, when}) => { const t = grown(solid.value, when); m.visible = t > .002; m.scale.setScalar(Math.max(.001, t)); });
    slab.visible = solid.value > .001;
    dust.visible = solid.value < .999 || chipSolid.value < .999 || gather.value < .999;
    leads.forEach(m => { m.visible = solid.value > .97; });
    layout(gather.value, chipSolid.value, solid.value);
    fresh = true;
    /* only solid parts cast a shadow */
    const key = `${chipSolid.value} ${solid.value}`;
    if (key !== cast) { cast = key; kit.shadows(); }
  }
  return {
    get time() { return state === 'test' ? 1200 : 2500; },
    begin(next) { state = next.name; from = now ?? STAGES[state]; },
    pose: draw,
    tick(gap) {
      if (!gap && !fresh) return;
      flow();
      /* the screen of the oscilloscope needs fewer pictures than the scene */
      clock += gap;
      if (!gap || clock - swept > .045) { swept = clock; sweep(); }
      fresh = false;
    }
  };
}
