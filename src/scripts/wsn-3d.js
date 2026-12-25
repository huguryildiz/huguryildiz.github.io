/* The 3D view of the sensor network. It only draws: wsn.js keeps the network, the solver and the playback.
   The model is planar, so every instrument stands on one flat seabed. One unit is one metre;
   x points east and -z points north. The instruments are enlarged. */
import {
  AmbientLight, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group,
  HemisphereLight, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  OctahedronGeometry, PerspectiveCamera, Plane, PlaneGeometry, Points, PointsMaterial, Quaternion, Raycaster,
  RingGeometry, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer
} from 'three';

const WATER = '#0c4059';
const TAG = 17;                       /* height of the number above the seabed */
const TUBE = 7.4;                     /* length of a full battery column */
const RADIUS = 100;                   /* deployment radius of the model */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* fixed random numbers, so the seabed looks the same at every visit */
function random(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

/* flat where the network stands, low dunes further out */
function ground(x, z) {
  const r = Math.hypot(x, z), t = clamp((r - 112) / 130, 0, 1), rise = t * t * (3 - 2 * t);
  return rise * (9 + 8 * Math.sin(x * .021 + 1.3) * Math.cos(z * .017) + 4 * Math.sin(x * .05 - z * .037));
}

function seabed(uniforms) {
  const geometry = new PlaneGeometry(1100, 1100, 150, 150).rotateX(-Math.PI / 2);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({color: '#36647a', roughness: 1});
  /* sand grain, light from the waves and the range rings are worked out from the position on the seabed */
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSea;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vSea;
        uniform float uTime;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){
          vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        vec2 scatter(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
        /* a net of thin bright lines, as sunlight draws it through small waves: the borders of moving cells */
        float net(vec2 p, float t){
          vec2 i = floor(p), f = fract(p);
          float near = 8., next = 8.;
          for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
            vec2 g = vec2(x, y), o = .5 + .42 * sin(t + 6.283 * scatter(i + g));
            float d = length(g + o - f);
            if (d < near) { next = near; near = d; } else next = min(next, d);
          }
          return pow(1. - smoothstep(0., .36, next - near), 3.);
        }
        float caustic(vec2 p, float t){
          p += 1.5 * vec2(noise(p * .6 + t * .12), noise(p * .6 + 17. - t * .1));
          return net(p, t) * (.12 + 1.05 * smoothstep(.3, .8, noise(p * .7 - t * .25)));
        }
        float ring(float r, float at){ float w = fwidth(r); return 1. - smoothstep(w * .6, w * 1.7, abs(r - at)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float ripple = sin(vSea.y * 1.15 + noise(vSea * .05) * 11. + vSea.x * .2);
        diffuseColor.rgb *= .74 + .1 * ripple * noise(vSea * .03 + 5.) + .34 * noise(vSea * .04) + .16 * noise(vSea * 1.9);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float reach = length(vSea);
        if (reach < 280.) totalEmissiveRadiance += vec3(.10, .21, .22) * caustic(vSea * .085, 1. + uTime * .9) * mix(.55, 1., smoothstep(85., 125., reach)) * (1. - smoothstep(130., 280., reach));
        float turn = atan(vSea.y, vSea.x);
        float marks = 0.;
        for (int i = 1; i < 4; i++) marks += ring(reach, float(i) * 25.) * step(.45, fract(turn * float(i) * 25. / 5.));
        totalEmissiveRadiance += vec3(.5, .8, .86) * (.34 * marks + .72 * ring(reach, ${RADIUS}.));`);
  };
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

/* stones outside the deployment area */
function stones() {
  const next = random(23), n = 90;
  const geometry = new IcosahedronGeometry(1, 1);
  const p = geometry.attributes.position;
  /* equal corners move together, so the stone stays closed */
  for (let i = 0; i < p.count; i++) {
    const k = 1 + .2 * Math.sin(p.getX(i) * 5.1 + p.getY(i) * 3.7) + .14 * Math.cos(p.getZ(i) * 6.3);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .7, p.getZ(i) * k);
  }
  geometry.computeVertexNormals();
  const mesh = new InstancedMesh(geometry, new MeshStandardMaterial({color: '#2f5566', roughness: 1, flatShading: true}), n);
  const place = new Matrix4(), turn = new Quaternion(), up = new Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const a = next() * Math.PI * 2, r = 122 + 210 * next() ** 1.4, s = 1.2 + 6 * next() ** 3;
    const x = r * Math.cos(a), z = r * Math.sin(a);
    turn.setFromAxisAngle(up, next() * 6.3);
    mesh.setMatrixAt(i, place.compose(new Vector3(x, ground(x, z) + s * .15, z), turn, new Vector3(s, s * (.6 + .5 * next()), s)));
  }
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/* small matter floating in the water */
function specks() {
  const next = random(5), n = 260, at = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) at.set([(next() - .5) * 340, 3 + next() * 75, (next() - .5) * 340], i * 3);
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(at, 3));
  return new Points(geometry, new PointsMaterial({color: '#bfe9ee', size: .75, transparent: true, opacity: .38, depthWrite: false}));
}

/* shapes and materials shared by the instruments */
function kit() {
  const shell = new MeshStandardMaterial({color: '#e4eff0', roughness: .42, metalness: .1});
  const dark = new MeshStandardMaterial({color: '#17384a', roughness: .7, metalness: .25});
  const gold = new MeshStandardMaterial({color: '#ffc473', emissive: '#7a4a12', emissiveIntensity: .95, roughness: .38, metalness: .25});
  const glass = new MeshStandardMaterial({color: '#bfeef2', roughness: .15, transparent: true, opacity: .2, depthWrite: false});
  const part = (geometry, material, y, solid = true) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.y = y;
    mesh.castShadow = solid;
    return mesh;
  };
  const foot = new CylinderGeometry(3.1, 3.7, 1.3, 6), rim = new CylinderGeometry(1.85, 1.85, .7, 20);
  const tube = new CylinderGeometry(1.5, 1.5, TUBE, 20, 1, true), cell = new CylinderGeometry(1.12, 1.12, 1, 18).translate(0, .5, 0);
  const float = new SphereGeometry(2.7, 28, 18), belt = new TorusGeometry(2.72, .24, 8, 36).rotateX(Math.PI / 2);
  const halo = new RingGeometry(5.2, 6.3, 48).rotateX(-Math.PI / 2);
  return {
    /* a sensor: weight, battery column and float. The column shows the remaining charge */
    sensor() {
      const group = new Group();
      const charge = part(cell, new MeshBasicMaterial({color: '#62e2ca'}), 2.1);
      const mark = part(halo, new MeshBasicMaterial({color: '#ffc071', transparent: true, opacity: .95, side: DoubleSide, depthWrite: false}), .35, false);
      mark.visible = false;
      group.add(part(foot, dark, .65), part(rim, shell, 1.65), charge, part(tube, glass, 2 + TUBE / 2, false),
        part(rim, shell, 2.3 + TUBE), part(float, shell, 4.4 + TUBE), part(belt, dark, 4.4 + TUBE), mark);
      group.userData = {charge, mark};
      return group;
    },
    /* the base station: a wider platform, a mast and the diamond of the legend */
    base() {
      const group = new Group();
      group.add(part(new CylinderGeometry(6.2, 7.2, 1.8, 6), dark, .9), part(new CylinderGeometry(4.6, 5.2, .9, 6), gold, 2.2),
        part(new CylinderGeometry(.6, .9, 8, 12), shell, 6.4), part(new OctahedronGeometry(4.5), gold, 14));
      return group;
    }
  };
}

/* flat arrows on the seabed; the width shows the relative traffic, as in the 2D view */
function arrows(points, edges, received) {
  const at = [];
  for (const [i, j, flow] of edges) {
    const [ax, ay] = points[i], [bx, by] = points[j], length = Math.hypot(bx - ax, by - ay);
    const ux = (bx - ax) / length, uz = -(by - ay) / length;
    const start = 4.6, end = length - (j ? 5 : 8.4), w = .4 + .9 * Math.sqrt(flow / received), head = 4.4, wide = w + 1.7;
    const corner = (along, side) => at.push(ax + ux * along - uz * side, .3, -ay + uz * along + ux * side);
    const neck = Math.max(start, end - head);
    [[start, -w], [neck, -w], [neck, w], [start, -w], [neck, w], [start, w], [neck, -wide], [end, 0], [neck, wide]].forEach(c => corner(...c));
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
}

/* `host` is the panel, `field` the SVG with the sensor buttons. The buttons stay on top of the scene:
   they carry the numbers, the focus and the keyboard control. */
export function create(host, field, motion) {
  const renderer = new WebGLRenderer({antialias: true, powerPreference: 'low-power'});
  const canvas = renderer.domElement;
  canvas.className = 'wsn-scene';
  canvas.setAttribute('aria-hidden', 'true');
  renderer.outputColorSpace = SRGBColorSpace;
  /* shadows change only when an instrument moves */
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;

  const scene = new Scene();
  scene.background = new Color(WATER);
  scene.fog = new Fog(WATER, 210, 520);
  const uniforms = {uTime: {value: 0}};
  const drift = specks(), shapes = kit(), station = shapes.base();
  scene.add(seabed(uniforms), stones(), drift, station, new HemisphereLight('#c5f3f5', '#0c2a3a', .95), new AmbientLight('#4c98b0', .4));
  const sun = new DirectionalLight('#dffaf6', 1.9);
  sun.position.set(-70, 150, 45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -135, right: 135, top: 135, bottom: -135, near: 20, far: 330});
  sun.shadow.normalBias = .4;
  sun.shadow.radius = 3;
  scene.add(sun);

  const links = new Mesh(new BufferGeometry(), new MeshBasicMaterial({color: '#c9f2ff', transparent: true, opacity: .92, side: DoubleSide, depthWrite: false}));
  /* data on its way: one ball for each link, shown while the simulation runs */
  const packets = new InstancedMesh(new SphereGeometry(1.7, 16, 12), new MeshBasicMaterial({color: '#ffce80'}), 17 * 16);
  links.frustumCulled = packets.frustumCulled = false;
  packets.count = 0;
  scene.add(links, packets);

  const camera = new PerspectiveCamera(32, 1, 5, 900);
  /* narrow panels look down more steeply, which keeps the sensors apart */
  const pose = {turn: -.42, tilt: host.clientWidth < 560 ? 1.02 : .56, zoom: 1};
  let width = 1, height = 1, pending = 0, easing = 0;
  let network = {points: [], edges: []}, sensors = [], selected = 0, live = true;
  const spot = new Vector3(), ray = new Raycaster(), pointer = new Vector2(), level = new Plane(new Vector3(0, 1, 0), -TAG);
  const matrix = new Matrix4();

  function aim() {
    /* the whole circle stays in view for every shape of the panel */
    const half = Math.tan(camera.fov * Math.PI / 360), far = Math.max(118 / (half * camera.aspect), 104 / half) * 1.02 / pose.zoom;
    const flat = far * Math.cos(pose.tilt);
    camera.position.set(flat * Math.sin(pose.turn), far * Math.sin(pose.tilt), flat * Math.cos(pose.turn));
    camera.lookAt(0, 0, 0);
    /* the fog follows the camera, so the network stays clear on narrow screens */
    scene.fog.near = far * .85;
    scene.fog.far = far + 330;
    camera.far = far + 620;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /* metres on the seabed to pixels from the middle of the panel */
  function project([x, y], up) {
    spot.set(x, up, -y).project(camera);
    return [spot.x * width / 2, -spot.y * height / 2];
  }

  function label(i, point) {
    const node = field.querySelector(`[data-sensor="${i}"]`);
    if (!node) return;
    const top = project(point, TAG), foot = project(point, 0);
    node.setAttribute('transform', `translate(${top[0].toFixed(1)} ${top[1].toFixed(1)})`);
    /* the button covers the instrument under its number */
    node.querySelector('.wsn-hit').setAttribute('height', Math.max(28, foot[1] - top[1] + 18).toFixed(1));
  }

  function paint() {
    pending = 0;
    if (!live) return;
    aim();
    field.setAttribute('viewBox', `${-width / 2} ${-height / 2} ${width} ${height}`);
    network.points.forEach((point, i) => { if (i) label(i, point); });
    renderer.render(scene, camera);
  }
  function request() {
    if (live && !pending) pending = requestAnimationFrame(paint);
  }

  const watcher = new ResizeObserver(() => {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    /* a resize empties the canvas, so it is drawn again at once */
    cancelAnimationFrame(pending);
    paint();
  });

  function show(i) {
    selected = i;
    sensors.forEach((group, k) => { group.userData.mark.visible = k + 1 === selected; });
    request();
  }

  function turnTo(change) {
    cancelAnimationFrame(easing);
    const from = {...pose};
    const to = {turn: pose.turn + (change.turn ?? 0), tilt: pose.tilt, zoom: clamp(pose.zoom * (change.zoom ?? 1), .8, 2.2)};
    const started = performance.now();
    const step = now => {
      const t = motion.matches ? 1 : clamp((now - started) / 320, 0, 1), k = t * (2 - t);
      for (const key in to) pose[key] = from[key] + (to[key] - from[key]) * k;
      request();
      if (t < 1 && live) easing = requestAnimationFrame(step);
    };
    step(started);
  }

  host.prepend(canvas);
  watcher.observe(host);

  return {
    canvas,
    /* new positions, routes or number of sensors */
    update({points, edges, received}) {
      network = {points, edges};
      while (sensors.length < points.length - 1) {
        const group = shapes.sensor();
        sensors.push(group);
        scene.add(group);
      }
      sensors.forEach((group, k) => {
        const point = points[k + 1];
        group.visible = Boolean(point);
        if (point) group.position.set(point[0], 0, -point[1]);
      });
      links.geometry.dispose();
      links.geometry = arrows(points, edges, received);
      packets.count = 0;
      renderer.shadowMap.needsUpdate = true;
      show(selected);
    },
    /* charge: remaining share of each battery; phase: seconds of playback */
    play(charge, phase, running) {
      charge.forEach((left, k) => {
        const {charge: cell} = sensors[k].userData;
        cell.visible = left > 0;
        cell.scale.y = Math.max(.001, left * TUBE);
        cell.material.color.set(left < .2 ? '#ffab79' : '#62e2ca');
      });
      const moving = running && !motion.matches;
      packets.count = moving ? network.edges.length : 0;
      if (moving) {
        uniforms.uTime.value = phase;
        drift.position.y = 2 * Math.sin(phase * .22);
        drift.rotation.y = phase * .006;
        network.edges.forEach(([i, j], k) => {
          const [ax, ay] = network.points[i], [bx, by] = network.points[j], length = Math.hypot(bx - ax, by - ay);
          const at = (5 + (length - (j ? 10 : 13.5)) * ((phase + k * .37) % 1)) / length;
          packets.setMatrixAt(k, matrix.makeTranslation(ax + (bx - ax) * at, 1.7, -(ay + (by - ay) * at)));
        });
        packets.instanceMatrix.needsUpdate = true;
      }
      request();
    },
    /* a sensor under the pointer, before the new layout is accepted */
    move(i, point) {
      network.points = network.points.map((old, k) => k === i ? point : old);
      sensors[i - 1].position.set(point[0], 0, -point[1]);
      label(i, point);
      renderer.shadowMap.needsUpdate = true;
      request();
    },
    select: show,
    /* the point in metres below the pointer, at the height of the numbers */
    locate(event) {
      const box = canvas.getBoundingClientRect();
      pointer.set((event.clientX - box.left) / box.width * 2 - 1, 1 - (event.clientY - box.top) / box.height * 2);
      ray.setFromCamera(pointer, camera);
      return ray.ray.intersectPlane(level, spot) && [spot.x, -spot.z];
    },
    /* pixels of a drag to a turn of the camera */
    orbit(dx, dy) {
      cancelAnimationFrame(easing);
      pose.turn -= dx * .006;
      pose.tilt = clamp(pose.tilt + dy * .005, .38, 1.45);
      request();
    },
    nudge: turnTo,
    /* a fixed camera while a sensor is dragged */
    hold() {
      cancelAnimationFrame(easing);
      aim();
    },
    /* a sensor that takes the focus outside the picture brings the whole network back */
    reveal(i) {
      const [x, y] = project(network.points[i], TAG);
      if (Math.abs(x) > width / 2 - 24 || Math.abs(y) > height / 2 - 24) turnTo({zoom: 1 / pose.zoom});
    },
    /* arrow keys follow the screen: the nearest quarter turn of the camera */
    heading([x, y]) {
      const quarter = Math.round(pose.turn / (Math.PI / 2)) * Math.PI / 2, c = Math.round(Math.cos(quarter)), s = Math.round(Math.sin(quarter));
      return [x * c - y * s, x * s + y * c];
    },
    dispose() {
      live = false;
      cancelAnimationFrame(pending);
      cancelAnimationFrame(easing);
      watcher.disconnect();
      scene.traverse(({geometry, material}) => {
        geometry?.dispose();
        material?.dispose();
      });
      renderer.dispose();
      /* browsers allow only a few graphics contexts, so this one is given back at once */
      renderer.forceContextLoss();
      canvas.remove();
    }
  };
}
