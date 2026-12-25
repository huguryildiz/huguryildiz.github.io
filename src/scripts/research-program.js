/* The living part of the research program on the home page: drones, radio and sound waves, photons, molecules and a
   swimming cell are drawn on top of the three pictures. */
(() => {
  const root = document.getElementById('research-program');
  if (!root || !window.IntersectionObserver) return;
  /* places in the pictures, from 0 to 1 of their width and height; a new picture needs new places */
  const marks = {
    networks: { mast: [0.174, 0.125], buoy: [0.682, 0.36], hull: [0.681, 0.486], modem: [0.681, 0.628], sink: [0.681, 0.642],
      s0: [0.514, 0.679], s1: [0.606, 0.686], s2: [0.835, 0.648], s3: [0.936, 0.703], s4: [0.741, 0.786],
      /* rows of the sea, and the box of the buoy */
      sea: [0.3241, 0.5808], raft: [0.6239, 0.33, 0.7372, 0.4983] },
    quantum: { h0: [0.453, 0.706], h1: [0.547, 0.706], u0: [0.24, 0.709], u1: [0.834, 0.675], u2: [0.655, 0.677],
      sea: [0.3199, 0.5749], raft: [0.5982, 0.2407, 0.7175, 0.4495] },
    /* each cell of the colony: x, y and radius */
    molecular: { colony: [[0.154, 0.671, 0.032], [0.234, 0.749, 0.045], [0.357, 0.691, 0.036], [0.144, 0.772, 0.028], [0.293, 0.825, 0.038], [0.185, 0.861, 0.031]],
      top: 0.592, floor: 0.925, pool: [0.765, 0.762] },
  };
  const model = root.querySelector('.rp-model'), button = root.querySelector('.rp-pause');
  const blocks = [...root.querySelectorAll('.rp-block')], slabs = [...root.querySelectorAll('.rp-slab')];
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const TAU = Math.PI * 2, clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* ---- the model comes together once, when it enters the window; on a narrow page it is one long column ---- */
  if (!still.matches && matchMedia('(min-width:900px)').matches) {
    model.classList.add('is-apart');
    new IntersectionObserver((entries, watch) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      watch.disconnect();
      model.classList.add('is-landing');
      model.classList.remove('is-apart');
      setTimeout(() => model.classList.remove('is-landing'), 1700);
    }, { threshold: 0.35 }).observe(blocks[0]);
  }

  /* ---- a domain and the methods below it answer to each other ---- */
  const light = (on, of) => {
    model.classList.toggle('is-asked', on);
    slabs.forEach((s) => s.classList.toggle('is-lit', on && of.includes(s.dataset.method)));
  };
  blocks.forEach((block) => {
    block.addEventListener('pointerenter', () => { block.classList.add('is-up'); light(true, block.dataset.rests.split(' ')); });
    block.addEventListener('pointerleave', () => { block.classList.remove('is-up'); light(false, []); });
  });
  slabs.forEach((slab) => {
    const carried = blocks.filter((b) => b.dataset.rests.split(' ').includes(slab.dataset.method));
    slab.addEventListener('pointerenter', () => { carried.forEach((b) => b.classList.add('is-up')); light(true, [slab.dataset.method]); });
    slab.addEventListener('pointerleave', () => { carried.forEach((b) => b.classList.remove('is-up')); light(false, []); });
  });

  /* ---- drawing ---- */
  const SEA = '#A9ECF7', LIGHT = '#35E0C8', CORE = '#E9FFFA';
  let AIR = '#8FB8DC', BLADE = '';
  const readTheme = () => {
    const style = getComputedStyle(root);
    AIR = style.getPropertyValue('--cc-net').trim() || AIR;
    BLADE = style.getPropertyValue('--blade').trim() || '#E4ECF2';
  };
  /* sound in water: slow pressure fronts, round about their source, that widen on the way */
  function sound(c, a, b, time) {
    const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy), turn = Math.atan2(dy, dx), gap = 11;
    c.strokeStyle = SEA;
    c.lineCap = 'round';
    for (let r = (time * 13) % gap; r < far; r += gap) {
      const t = r / far, shown = ease(0.02, 0.16, t) * (1 - ease(0.8, 0.97, t)), half = Math.asin(Math.min(0.95, (2.4 + 5.4 * t) / Math.max(r, 2)));
      if (shown < 0.02) continue;
      c.beginPath();
      c.arc(a[0], a[1], Math.max(r, 2), turn - half, turn + half);
      for (const [width, alpha] of [[3.4, 0.22], [1.2, 0.9]]) {
        c.lineWidth = width;
        c.globalAlpha = alpha * shown;
        c.stroke();
      }
    }
    c.globalAlpha = 1;
  }
  /* radio in air: short trains of a sine wave, much faster than the sound */
  function radio(c, a, b, time) {
    const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy), ux = dx / far, uy = dy / far, gap = 44, long = 14;
    c.strokeStyle = AIR;
    c.lineCap = c.lineJoin = 'round';
    c.lineWidth = 1.25;
    for (let s = (time * 92) % gap; s < far; s += gap) {
      const t = s / far;
      c.globalAlpha = ease(0, 0.18, t) * (1 - ease(0.82, 1, t));
      c.beginPath();
      for (let d = -long; d <= long; d += 0.7) {
        const q = Math.min(far, Math.max(0, s + d)), off = 3.7 * Math.exp(-((d / 7) ** 2)) * Math.sin(d * 0.98);
        c.lineTo(a[0] + ux * q - uy * off, a[1] + uy * q + ux * off);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  /* a soft round light; each colour is drawn once and then copied, because a scene holds hundreds of them */
  const lights = {};
  function glow(c, x, y, r, colour, alpha) {
    if (alpha < 0.01) return;
    if (!lights[colour]) {
      const spot = lights[colour] = document.createElement('canvas'), s = spot.getContext('2d');
      spot.width = spot.height = 64;
      const g = s.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, colour);
      g.addColorStop(1, colour + '00');
      s.fillStyle = g;
      s.fillRect(0, 0, 64, 64);
    }
    c.globalAlpha = alpha;
    c.drawImage(lights[colour], x - r, y - r, 2 * r, 2 * r);
    c.globalAlpha = 1;
  }

  const picture = (name) => Object.assign(new Image(), { src: `/assets/images/program/${name}.webp` });
  const drone = picture('drone'), body = picture('cell');
  const ready = (image) => image.complete && image.naturalWidth > 0;
  const rafts = { networks: picture('networks-buoy'), quantum: picture('quantum-buoy') };

  /* moving water: the photograph of the sea flows towards the reader in two turns that fade into each other, while its
     large shades stay in place. One WebGL canvas serves both scenes, and it is made when they first come into view.
     Without WebGL 2 the sea stands still */
  const water = { awake: false, gl: null, tried: false, seas: {} };
  function startWater() {
    water.tried = true;
    const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: false, depth: false });
    if (!gl) return;
    const program = gl.createProgram();
    const add = (kind, text) => { const x = gl.createShader(kind); gl.shaderSource(x, text); gl.compileShader(x); gl.attachShader(program, x); };
    add(gl.VERTEX_SHADER, `#version 300 es
      out vec2 p;
      void main() {
        vec2 a = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
        p = vec2(a.x, 1. - a.y);
        gl_Position = vec4(a * 2. - 1., 0., 1.);
      }`);
    add(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      in vec2 p; out vec4 colour;
      uniform sampler2D sea, mask; uniform float t;
      const float T = 3.4;
      vec3 ripples(vec2 q) { return texture(sea, q, -.7).rgb - textureLod(sea, q, 4.).rgb; }
      void main() {
        float near = mix(.4, 1., p.y);
        float bend = .9 * sin(p.x * 9. + t * .21) + .4 * sin(p.x * 23. - t * .17);
        float swell = sin(19. * sqrt(p.y + .12) - 1.5 * t + bend);
        vec2 q = p + near * vec2(.0016 * sin(p.y * 60. - t * 1.9 + p.x * 14.), .012 * swell);
        vec2 way = near * vec2(-.011, .075);
        float turn = t / T + .08 * sin(p.x * 6.), other = turn + .5;
        float a = fract(turn), b = fract(other), f = 1. - abs(2. * a - 1.);
        vec3 one = ripples(q - way * T * (a - .5) + vec2(fract(floor(turn) * .381), 0.));
        vec3 two = ripples(q - way * T * (b - .5) + vec2(fract(floor(other) * .381 + .5), 0.));
        vec3 detail = (f * one + (1. - f) * two) / sqrt(f * f + (1. - f) * (1. - f));
        vec3 body = textureLod(sea, p, 4.5).rgb * (1. + .11 * swell * near);
        float m = texture(mask, p).r;
        colour = vec4(clamp(body + detail * (1.05 + .35 * swell), 0., 1.) * m, m);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.uniform1i(gl.getUniformLocation(program, 'mask'), 1);
    canvas.addEventListener('webglcontextlost', () => { water.gl = null; });
    Object.assign(water, { gl, canvas, time: gl.getUniformLocation(program, 't') });
    for (const name of Object.keys(rafts)) {
      const image = picture(`${name}-sea`);
      image.addEventListener('load', () => {
        if (!water.gl) return;
        /* the file holds the sea above its mask */
        const half = document.createElement('canvas'), h = half.getContext('2d');
        half.width = image.naturalWidth;
        half.height = image.naturalHeight / 2;
        water.seas[name] = [0, 1].map((k) => {
          h.drawImage(image, 0, -k * half.height);
          const texture = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, half);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.MIRRORED_REPEAT);
          return texture;
        });
        stages.forEach(paint);
      });
    }
  }
  function flow(c, name, t, w, h) {
    if (water.awake && !water.tried) startWater();
    const { gl, canvas } = water, textures = water.seas[name], [top, foot] = marks[name].sea;
    if (!gl || !textures) return;
    const scale = c.getTransform().a, wide = Math.round(w * scale), high = Math.round((foot - top) * h * scale);
    if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
    gl.viewport(0, 0, wide, high);
    textures.forEach((texture, k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, texture); });
    gl.uniform1f(water.time, t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    c.drawImage(canvas, 0, top * h, w, (foot - top) * h);
  }
  /* the buoy rides on the swell above its broken reflection; the result is the way that its lamp has moved */
  function raft(c, name, t, w, h) {
    const image = rafts[name], [x0, y0, x1, y1] = marks[name].raft;
    const wide = (x1 - x0) * w, high = (y1 - y0) * h, x = (x0 + x1) / 2 * w, foot = (y1 - 0.012) * h;
    const dip = 0.0042 * h * Math.sin(t * 1.25), lean = 0.036 * Math.sin(t * 0.93 + 1);
    if (!ready(image)) return [0, 0];
    const rows = 16, row = image.naturalHeight / rows;
    for (let k = 0; k < rows; k++) {
      c.globalAlpha = 0.26 * (1 - k / rows);
      c.drawImage(image, 0, image.naturalHeight - (k + 1) * row, image.naturalWidth, row,
        x - wide / 2 + w * 0.0026 * (1 + k * 0.14) * Math.sin(k * 1.9 - t * 2.6), foot + dip + k * high * 0.6 / rows, wide, high * 0.6 / rows + 0.5);
    }
    c.globalAlpha = 1;
    c.save();
    c.translate(x, foot + dip);
    c.rotate(lean);
    c.drawImage(image, -wide / 2, 0.012 * h - high, wide, high);
    c.restore();
    return [lean * high * 0.8, dip];
  }
  /* two blades with a short trail on each rotor; neighbours turn in opposite directions */
  const rotors = [[0.183, 0.189, 1], [0.798, 0.189, -1], [0.182, 0.709, -1], [0.816, 0.709, 1]];
  function fly(c, x, y, size, t) {
    const high = size * drone.naturalHeight / drone.naturalWidth, left = x - size / 2, top = y - size * 0.22;
    c.drawImage(drone, left, top, size, high);
    c.fillStyle = BLADE;
    for (const [rx, ry, way] of rotors) {
      c.save();
      c.translate(left + rx * size, top + ry * high);
      c.scale(size * 0.18, high * 0.184);
      c.rotate(way * (t * 13 + rx * 5));
      for (let blade = 0; blade < 2; blade++) {
        for (let k = 0; k < 5; k++) {
          c.globalAlpha = 0.62 * (1 - k / 5) ** 1.4;
          c.beginPath();
          c.moveTo(0, 0);
          c.arc(0, 0, 1, blade * Math.PI - way * (k + 1) * 0.17, blade * Math.PI - way * k * 0.17, way < 0);
          c.fill();
        }
      }
      c.restore();
    }
    c.globalAlpha = 1;
  }

  const scenes = {
    /* drones and a mast on land talk by radio; sensors pass their data up to a buoy by sound */
    networks(at, m) {
      const home = [[0.45, 0.2], [0.66, 0.1], [0.875, 0.205]];
      return (c, t, w, h) => {
        flow(c, 'networks', t, w, h);
        const [sway, dip] = raft(c, 'networks', t, w, h), lamp = at(m.buoy);
        const spots = home.map(([x, y], k) => [(x + 0.012 * Math.sin(t * 0.7 + k * 2.1)) * w, (y + 0.013 * Math.sin(t * 1.1 + k * 1.7)) * h]);
        radio(c, at(m.mast), spots[0], t);
        radio(c, spots[0], spots[1], t + 0.13);
        radio(c, spots[1], spots[2], t + 0.29);
        radio(c, [lamp[0] + sway, lamp[1] + dip], spots[2], t + 0.4);
        for (const [a, b] of [['s0', 's1'], ['s4', 's1'], ['s3', 's2'], ['s1', 'sink'], ['s2', 'sink']]) sound(c, at(m[a]), at(m[b]), t + a.charCodeAt(1) * 0.37);
        /* the modem hangs on a real cable, so its data climb to the buoy as pulses and not as sound */
        const low = at(m.modem), high = at(m.hull);
        c.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 4; k++) {
          const s = (t * 0.34 + k / 4) % 1, y = low[1] + (high[1] - low[1]) * s, shown = ease(0, 0.12, s) * (1 - ease(0.86, 1, s));
          glow(c, low[0], y, w * 0.026, '#5FD8F0', 0.75 * shown);
          glow(c, low[0], y, w * 0.009, '#FFFFFF', shown);
        }
        c.globalCompositeOperation = 'source-over';
        if (ready(drone)) spots.forEach(([x, y], k) => fly(c, x, y, w * 0.135, t + k * 0.21));
      };
    },
    /* the hub sends one photon to each of two users; then a bundle of light marks the entangled pair.
       Blue-green light travels farthest in sea water */
    quantum(at, m) {
      const pairs = [['u0', 'u1'], ['u2', 'u1'], ['u0', 'u2']], round = 5.2;
      return (c, t, w, h) => {
        const pair = pairs[Math.floor(t / round) % pairs.length], p = t % round;
        flow(c, 'quantum', t, w, h);
        raft(c, 'quantum', t, w, h);
        c.globalCompositeOperation = 'lighter';
        for (const id of ['h0', 'h1', 'u0', 'u1', 'u2']) glow(c, ...at(m[id]), w * 0.012, LIGHT, 0.75);
        pair.forEach((id, k) => {
          const from = at(m[k ? 'h1' : 'h0']), to = at(m[id]);
          glow(c, ...from, w * 0.045, LIGHT, 0.6 * (1 - ease(0.2, 0.9, p)));
          for (let j = 0; j < 12 && p < 1.9; j++) {
            const s = ease(0.25, 1.55, p - j * 0.03);
            if (s > 0 && s < 1) glow(c, from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s, w * (0.016 - j * 0.0009), j ? LIGHT : CORE, 1 - j / 12);
          }
          glow(c, ...to, w * 0.045, LIGHT, 0.7 * ease(1.45, 1.75, p) * (1 - ease(4.3, 5, p)));
        });
        const show = ease(1.6, 2.1, p) * (1 - ease(4.2, 4.9, p));
        if (show > 0.01) {
          const a = at(m[pair[0]]), b = at(m[pair[1]]), dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy);
          for (let k = 0; k < 6; k++) {
            c.beginPath();
            for (let i = 0; i <= 60; i++) {
              const s = i / 60, off = Math.sin(Math.PI * s) * w * 0.018 * Math.sin(s * (9 + k) + k * 1.05 + t * (1.7 + k * 0.21));
              const x = a[0] + dx * s - dy / far * off, y = a[1] + dy * s + dx / far * off;
              if (i) c.lineTo(x, y); else c.moveTo(x, y);
            }
            c.strokeStyle = k % 2 ? '#9FF5E6' : '#8FD6FF';
            c.lineWidth = k ? 0.7 : 1.3;
            c.globalAlpha = show * (k ? 0.42 : 0.7);
            c.stroke();
          }
        }
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
      };
    },
    /* a colony releases two kinds of molecules; they spread by random steps in a weak flow. A cell takes them up, and
       above a threshold it swims faster, as in the quorum-sensing model of the Research page */
    molecular(at, m) {
      const life = 10, all = [], long = 0.135;
      let last = 0, due = 0, signal = 0, seed = 7, turn = 0, beat = 0;
      const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const cell = () => [m.pool[0] + 0.125 * Math.cos(turn), m.pool[1] + 0.066 * Math.sin(turn)];
      const step = (dt, time) => {
        due += dt * (Math.sin(time * 0.62) > -0.1 ? 30 : 3);
        for (; due > 1; due--) {
          const [x, y, r] = m.colony[Math.floor(random() * m.colony.length)], a = random() * TAU;
          all.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, age: 0, kind: random() < 0.5 });
        }
        const reach = Math.sqrt(dt) * 0.085, [cx, cy] = cell();
        for (let k = all.length; k--;) {
          const p = all[k];
          p.age += dt;
          p.x = Math.min(0.985, Math.max(0.015, p.x + (random() + random() - 1) * reach * 1.6 + dt * 0.034));
          p.y = Math.min(m.floor, Math.max(m.top, p.y + (random() + random() - 1) * reach));
          if (Math.hypot(p.x - cx, p.y - cy) < long * 0.42) { signal = Math.min(1, signal + 0.15); all.splice(k, 1); }
          else if (p.age > life) all.splice(k, 1);
        }
        signal *= Math.exp(-dt * 0.55);
        const pace = ease(0.3, 0.6, signal);
        turn += dt * (0.22 + 0.95 * pace);
        beat += dt * (6 + 15 * pace);
      };
      const swim = (c, w, h) => {
        const [x, y] = cell(), size = long * w, high = size * body.naturalHeight / body.naturalWidth;
        c.save();
        c.translate(x * w, y * h);
        /* the picture of the cell points to the left */
        c.rotate(Math.atan2(0.066 * Math.cos(turn) * h, -0.125 * Math.sin(turn) * w) + Math.PI);
        c.strokeStyle = '#D5E6DF';
        c.lineWidth = Math.max(0.6, w * 0.0019);
        c.globalAlpha = 0.72;
        for (const side of [-1, 1]) {
          let px = -size * 0.49, py = 0;
          c.beginPath();
          c.moveTo(px, py);
          for (let k = 0; k < 24; k++) {
            const bend = 0.55 + 0.5 * Math.sin(beat) + (1.75 + 0.75 * Math.cos(beat + 0.5)) * k / 24;
            px -= Math.cos(bend) * size * 0.037;
            py += side * Math.sin(bend) * size * 0.037;
            c.lineTo(px, py);
          }
          c.stroke();
        }
        c.globalAlpha = 1;
        c.drawImage(body, -size / 2, -high / 2, size, high);
        c.restore();
      };
      return (c, t, w, h) => {
        /* small fixed steps; the first picture already shows a filled channel */
        for (let s = Math.max(last || t - 12, t - 12); s < t; s += 0.05) step(Math.min(0.05, t - s), s);
        last = t;
        if (ready(body)) swim(c, w, h);
        c.globalCompositeOperation = 'lighter';
        for (const p of all) {
          const shown = ease(0, 0.5, p.age) * (1 - ease(life * 0.6, life, p.age));
          glow(c, p.x * w, p.y * h, w * 0.0085, p.kind ? '#FF8FB8' : '#FFC95C', 0.6 * shown);
          glow(c, p.x * w, p.y * h, w * 0.0032, '#FFFFFF', shown);
        }
        c.globalCompositeOperation = 'source-over';
      };
    },
  };

  const stages = [...root.querySelectorAll('.rp-scene')].map((host) => {
    const canvas = document.createElement('canvas'), id = host.dataset.scene;
    canvas.setAttribute('aria-hidden', 'true');
    host.append(canvas);
    const stage = { canvas, c: canvas.getContext('2d'), w: 0, h: 0, seen: false };
    stage.draw = scenes[id]((p) => [p[0] * stage.w, p[1] * stage.h], marks[id]);
    stage.fit = () => {
      const scale = Math.min(2, devicePixelRatio || 1);
      stage.w = host.clientWidth;
      stage.h = host.clientHeight;
      canvas.width = Math.round(stage.w * scale);
      canvas.height = Math.round(stage.h * scale);
      stage.c.setTransform(scale, 0, 0, scale, 0, 0);
    };
    new ResizeObserver(() => { stage.fit(); paint(stage); }).observe(host);
    new IntersectionObserver((e) => { stage.seen = e.at(-1).isIntersecting; if (stage.seen && !water.awake) { water.awake = true; paint(stage); } wake(); }).observe(host);
    return stage;
  });

  /* ---- time stops while the model is paused or out of the window ---- */
  let time = 3, before = 0, frame = 0;
  const paused = () => button.getAttribute('aria-pressed') === 'true';
  function paint(stage) {
    if (!stage.w) return;
    stage.c.clearRect(0, 0, stage.w, stage.h);
    stage.draw(stage.c, time, stage.w, stage.h);
  }
  function tick(now) {
    frame = 0;
    time += Math.min(0.05, (now - before) / 1000);
    before = now;
    stages.forEach((s) => s.seen && paint(s));
    wake();
  }
  function wake() {
    if (frame || paused() || !stages.some((s) => s.seen)) return;
    if (performance.now() - before > 200) before = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function set(on) {
    button.setAttribute('aria-pressed', String(on));
    if (on) { cancelAnimationFrame(frame); frame = 0; }
    wake();
  }
  button.hidden = false;
  button.addEventListener('click', () => set(!paused()));
  still.addEventListener('change', () => set(still.matches));
  for (const image of [drone, body, ...Object.values(rafts)]) image.addEventListener('load', () => stages.forEach(paint));
  new MutationObserver(() => { readTheme(); stages.forEach(paint); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  readTheme();
  set(still.matches);
})();
