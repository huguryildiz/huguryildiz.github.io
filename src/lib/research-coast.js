/* The coast of the research map: the ground, the place of every paper and the arcs of the citations.
   The build uses it for the plain drawing and the page uses it for the moving one, so both agree.
   Units: x to the right, y up, z towards the reader; the sea level is y = 0. */

export const FIRST = 2013, STEP = .2;                        /* the sea level is the end of 2013, and one year is one step up or down */
export const lift = year => (year - FIRST) * STEP;
export const DEEP = 4.6, FRONT = 1.9;                        /* the ground reaches from z = -DEEP to z = FRONT */

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
/* fixed random numbers, so the coast looks the same at every visit */
export const random = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

/* ---- noise ---- */
const cell = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  return mix(mix(cell(i, j), cell(i + 1, j), u), mix(cell(i, j + 1), cell(i + 1, j + 1), u), v) * 2 - 1;
}
/* rolling ground, and sharp crests */
function rolling(x, y, turns = 5) {
  let sum = 0, size = .5;
  for (let k = 0; k < turns; k++) { sum += size * noise(x, y); [x, y] = [1.62 * x - 1.21 * y + 7.3, 1.21 * x + 1.62 * y - 3.1]; size *= .5; }
  return sum;
}
function crests(x, y, turns = 5) {
  let sum = 0, size = .55, keep = 1;
  for (let k = 0; k < turns; k++) {
    const r = (1 - Math.abs(noise(x, y))) ** 2;
    sum += size * r * keep; keep = clamp(r * 1.6); size *= .5;
    [x, y] = [1.62 * x - 1.21 * y + 5.1, 1.21 * x + 1.62 * y + 9.2];
  }
  return sum;
}

/* ---- the ground: sea on the left, land on the right, and one islet far out ---- */
export const ISLET = [-4.55, -2.5];
const shore = z => .55 + .5 * noise(z * .5 + 3.7, 1.3) + .16 * noise(z * 1.9, 8.1);
export function ground(x, z) {
  const u = x - shore(z), away = clamp(Math.abs(u) / .7);
  if (u > 0) {
    const rise = 2.62 * (1 - Math.exp(-((u / 2.7) ** 1.3))), back = mix(1.06, .52, smooth(clamp((z + 2.2) / 3.9)));
    const y = back * rise * mix(1, .2 + 1.28 * crests(x * .62 + 2.2, z * .66 + 1.4), away) + .09 * away * rolling(x * 2.4, z * 2.4);
    return y < 1.9 ? y : 1.9 + (y - 1.9) * .52;                /* the summits stay inside the picture */
  }
  const bed = -2.95 * (1 - Math.exp(-((-u / 1.75) ** 1.2)));
  const r = Math.hypot((x - ISLET[0]) / 1.5, (z - ISLET[1]) / 1.15);
  const rock = 4.55 * Math.exp(-(r ** 1.5) * 1.55) * (.62 + .42 * crests(x * .8 + 1.7, z * .8 + .6));
  return Math.min(-.03 * away, bed + away * (.42 * crests(x * .5 + 9, z * .6) - .14 + .1 * rolling(x * 1.8, z * 1.8))) * (1 - clamp(rock / 9)) + rock;
}

/* ---- the picture at rest ---- */
/* wide: across the page. tall: a narrow screen, where the coast is pressed together from the sides */
export const VIEWS = {
  wide: {squeeze: 1, half: 7.1, up: 3.55, down: 3.55},
  tall: {squeeze: .43, half: 3.05, up: 3.1, down: 3.1},
};
export const FOV = 20, TILT = .15, AIM = [0, -.42, -1];
/* the camera stands so far away that the whole coast fits */
export function reach(view, aspect) {
  const {half, up, down} = VIEWS[view], t = Math.tan(FOV * Math.PI / 360);
  return Math.max((up + down) / 2 / t, half / t / aspect);
}
export function project([x, y, z], far) {
  const s = Math.sin(TILT), c = Math.cos(TILT), dx = x - AIM[0], dy = y - AIM[1], dz = z - AIM[2];
  const depth = far - (dy * s + dz * c), k = 1 / (Math.tan(FOV * Math.PI / 360) * depth);
  return [dx * k, (dy * c - dz * s) * k, depth];               /* x and y in halves of the picture's height */
}

/* ---- places ---- */
/* Each paper stands at the height of its year. Along that height it takes the free place farthest from its neighbours. */
export function settle(areas, view) {
  const {squeeze} = VIEWS[view], shape = view === 'wide' ? 1.9 : .82, far = reach(view, shape), rnd = random(view === 'wide' ? 77 : 31);
  const at = (x, z) => ground(x / squeeze, z);
  const sink = [shore(.7) * squeeze - .1 * squeeze, 0, .7], hub = [-5.1 * squeeze, 0, -.1], algae = [(view === 'wide' ? -1.75 : -1.05) * squeeze, -.42, 1.05];
  hub[1] = at(hub[0], hub[2]);
  const drone = [(view === 'wide' ? -.35 : -1.15) * squeeze, lift(2025), -.6], islet = [ISLET[0] * squeeze, 0, ISLET[1]];
  /* instruments and names keep their own room */
  const busy = [[sink, .3], [hub, .42], [algae, .42], [drone, .3]].map(([p, r]) => ({p: project(p, far), r}));
  const lines = view === 'wide' ? [[-1.55, -.17, -.8, .19], [-1.25, -.62, -.62, .13], [-.65, -.2, .1, .19]] : [[-.8, -.78, -.35, .15], [-.22, -.34, .1, .2]];
  for (const [from, y, to, r] of lines) for (let q = from; q <= to; q += .12) busy.push({p: [q, y], r});
  const papers = [], room = p => {
    let least = 9;
    for (const q of papers) least = Math.min(least, Math.hypot(p[0] - q.seen[0], (p[1] - q.seen[1]) * 1.25));
    for (const b of busy) least = Math.min(least, Math.hypot(p[0] - b.p[0], p[1] - b.p[1]) / b.r * .16);
    return least;
  };
  /* nothing nearer to the reader may hide a paper */
  const hidden = ([x, y, z]) => {
    for (let k = 1; k < 26; k++) { const s = k * .13; if (z + s > FRONT) return false; if (at(x, z + s) > y + s * Math.tan(TILT) + .05) return true; }
    return false;
  };
  const all = areas.flatMap(a => (a.groups ?? []).flatMap(g => g.pubs.map(p => ({area: a.id, group: g.name, ...p})))).sort((a, b) => a.year - b.year);
  for (const paper of all) {
    let best = null, score = -1;
    const sea = paper.area === 'underwater', y = lift(paper.year) * (sea ? -1 : 1);
    if (paper.area === 'aerial') best = drone;
    else if (paper.area === 'ml') {
      /* the first place on the islet with the height of the year, seen from the front */
      for (let z = FRONT; z > -DEEP && !best; z -= .01) if (at(islet[0], z) >= y) best = [islet[0], y + .05, z];
    } else for (let k = 0; k < 3200; k++) {
      const z = mix(-2.6, 1.55, rnd());
      const x = sea ? mix(-6.5, .1, rnd()) * squeeze : mix(.7, 6.55, rnd()) * squeeze, h = at(x, z);
      /* a sensor in the sea hangs above the bed; one on land stands on the ground */
      if (sea ? h > y - .16 : Math.abs(h - y) > .02) continue;
      const p = [x, sea ? y : h + .05, z];
      const seen = project(p, far);
      if (Math.abs(seen[0]) > shape * (view === 'wide' ? .87 : .93) || hidden(p)) continue;
      const free = room(seen);
      if (free > score) { score = free; best = p; }
    }
    if (!best) throw new Error(`No place on the coast for: ${paper.title}`);
    papers.push({...paper, at: best, seen: project(best, far), foot: at(best[0], best[2])});
  }
  return {papers, sink, hub, algae};
}

/* ---- a citation: an arc from the paper that is cited, a, to the one that cites it, b; t runs from 0 to 1 ---- */
export const span = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
export function arc(a, b, t) {
  /* between two papers of the sea the arc stays under the water */
  const depth = -.08 - (a[1] + b[1]) / 2, bow = Math.min(.16 * span(a, b), a[1] < 0 && b[1] < 0 ? Math.max(0, depth) : .6);
  return [mix(a[0], b[0], t), mix(a[1], b[1], t) + bow * 4 * t * (1 - t), mix(a[2], b[2], t)];
}
