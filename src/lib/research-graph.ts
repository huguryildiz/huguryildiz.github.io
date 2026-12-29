// The topic web of the Research page. Every small dot is one keyword printed on one paper, and a line joins two keywords of the
// same paper. The dots and the areas stand on a sphere; operations research is the ball in the middle. The topics are not drawn:
// the text beside the globe lists them, and a chosen topic lights its dots.
import { readData } from './site';

type Topic = { id: string; name: string; text: string; match?: RegExp };
type Rule = Topic & { kind: 'core' | 'area' | 'method' };
export type Node = Omit<Rule, 'match'> & { papers: number[]; r: number; at: number[] };

// One rule per ball; a paper belongs to it when one of its keywords matches. The areas keep the order and the questions of the home page
const RULES: Rule[] = [
  { id: 'core', kind: 'core', name: 'Operations Research', text: 'The common method. Each problem becomes a mathematical model: what to decide, what to save, and which limits hold.', match: /integer|linear programming|mathematical programming|goal programming|^optimization$|multi-objective|^mip$|heuristic/i },
  { id: 'air', kind: 'area', name: 'Drone networks', text: 'A drone fails. Which of the others should move, and how far, to keep the network connected?', match: /drone/i },
  { id: 'land', kind: 'area', name: 'Internet of Things', text: 'Wireless sensor networks on the ground. Which routes and which transmission powers keep the whole network alive the longest?', match: /^(linear )?wireless sensor networks$/i },
  { id: 'water', kind: 'area', name: 'Underwater acoustic networks', text: 'Sensors that send their data by sound. How long should each packet be, so that the batteries last?', match: /underwater/i },
  { id: 'quantum', kind: 'area', name: 'Quantum networks', text: 'Exploratory work, no publications yet. Which user should the hub try next, and when should it join two links?' },
  { id: 'molecular', kind: 'area', name: 'Molecular communications', text: 'Exploratory work, no publications yet. When is the signal of the cells strong enough again?' },
  { id: 'ml', kind: 'method', name: 'Machine learning', text: 'Learning gives a fast answer where an exact model takes too long.', match: /neural/i },
];
// The questions that the papers share, by the same rule
const TOPICS: Topic[] = [
  { id: 'lifetime', name: 'Network lifetime', text: 'How long can a network live on its batteries?', match: /network lifetime/i },
  { id: 'energy', name: 'Energy efficiency', text: 'Where does the energy go, and how much of it can be saved?', match: /energy.efficiency/i },
  { id: 'power', name: 'Transmission power', text: 'How strongly should each radio transmit?', match: /transmission power|power control|power levels/i },
  { id: 'packet', name: 'Packet size', text: 'How long should one message be?', match: /packet size/i },
  { id: 'security', name: 'Security', text: 'What does protection cost, and what does an attack destroy?', match: /attack|eavesdrop|secure|key distribution|signature|^dos$|denial|incapacitation/i },
  { id: 'reliability', name: 'Reliability', text: 'Does the network stay connected when nodes are lost?', match: /reliability|k-connectivity|^connectivity$|critical node|cascaded/i },
  { id: 'delay', name: 'Delay', text: 'How fast can data arrive without draining the batteries?', match: /delay|latency/i },
  { id: 'coding', name: 'Error control', text: 'How should lost data be repaired?', match: /error control|fountain|repeat request/i },
  { id: 'sinks', name: 'Sinks and voids', text: 'Where should data be collected, and what happens where no node can listen?', match: /sink arch|void region/i },
  { id: 'harvest', name: 'Energy harvesting', text: 'What changes when nodes can collect energy?', match: /harvesting/i },
  { id: 'sensing', name: 'Compressive sensing', text: 'Can a node send less and still say the same?', match: /compressive/i },
  { id: 'grid', name: 'Smart grid', text: 'How can sensors watch the electricity grid for years?', match: /smart grid/i },
];

// Titles and venues come from the publication list, keywords from their own file
const list = readData<any[]>('publications.yml'), terms = readData<{ url: string; keywords: string[] }[]>('research_keywords.yml');
const record = new Map(list.map((p) => [String(p.doi ?? p.pdf).toLowerCase(), p]));
export const papers = terms.map((t) => {
  const p = record.get(t.url.toLowerCase());
  if (!p) throw new Error(`Topic network: no publication for ${t.url}`);
  return { title: p.title as string, venue: p.venue as string, year: p.year as number, url: t.url };
});
export const total = papers.length;
const papersOf = (r: Topic) => terms.flatMap((t, k) => (r.match && t.keywords.some((w) => r.match!.test(w)) ? [k] : []));
const own = RULES.map(papersOf);
export const topics = TOPICS.map(({ match, ...t }) => ({ ...t, papers: papersOf({ ...t, match }) }));

// The area of a paper; one paper lies outside the five areas
const isArea = (i: number) => RULES[i].kind === 'area';
const areaOf = papers.map((_, k) => RULES.findIndex((r, i) => isArea(i) && own[i].includes(k)));

// One dot per printed keyword. n is the ball it belongs to and t its topic; -1 means none
type Dot = { p: number; n: number; t: number; word: string };
const words: Dot[] = terms.flatMap((t, p) => t.keywords.map((word) => {
  const n = RULES.findIndex((r) => r.match?.test(word));
  return { p, n, t: n < 0 ? TOPICS.findIndex((r) => r.match!.test(word)) : -1, word };
}));
// link: two keywords of one paper, spoke: a keyword and its ball. a and b count the balls first and then the dots
export type Strand = { kind: 'link' | 'spoke'; p: number; a: number; b: number };
const N = RULES.length;
export const strands: Strand[] = [
  ...words.flatMap((a, i) => words.flatMap((b, j) => (j > i && a.p === b.p ? [{ kind: 'link' as const, p: a.p, a: N + i, b: N + j }] : []))),
  ...words.flatMap((d, i) => (d.n < 0 ? [] : [{ kind: 'spoke' as const, p: d.p, a: d.n, b: N + i }])),
];
// Areas without papers hang on the method with one dashed line
export const plans = RULES.flatMap((r, i) => (isArea(i) && !own[i].length ? [i] : []));

// Visible part of the space at the depth of the centre, the radius of the sphere, and the camera of both the drawing and the 3D scene
export const VIEW = { wide: [4.7, 3.9], tall: [3.3, 3.6] } as const;
export const GLOBE = { wide: 1.62, tall: 1.38 } as const, SIZE = { wide: 1, tall: .84 } as const;
export const EYE = 9, PITCH = .16;
export function project([x, y, z]: number[]) {
  const c = Math.cos(PITCH), s = Math.sin(PITCH), Y = y * c - z * s, Z = y * s + z * c, k = EYE / (EYE - Z);
  return [x * k, Y * k, Z, k];
}

// The areas and the method are nodes of the web, only a little larger than the keywords; a node grows with its papers
const radius = (r: Rule, i: number) => (r.kind === 'core' ? .078 : r.kind === 'area' && own[i].length ? .03 + .009 * Math.cbrt(own[i].length) : .036);

// Places on the sphere. The balls are fixed; the keywords settle where their links pull them, and push each other apart
const FIXED: Record<string, number[]> = { air: [.1, .93, .36], land: [-.62, .2, .76], water: [.7, -.14, .7], quantum: [-.42, -.84, .34], molecular: [.36, -.9, -.24], ml: [.25, .3, -.92] };
const unit = (v: number[]) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
function settle() {
  const all = N + words.length;
  // The keywords start on an even spiral, those of a paper side by side
  const P = Array.from({ length: all }, (_, i) => { const t = (i - N + .5) / words.length, y = 1 - 2 * t, a = i * 2.39996, r = Math.sqrt(1 - y * y); return i < N ? unit(FIXED[RULES[i].id] ?? [0, 0, 0]) : [Math.cos(a) * r, y, Math.sin(a) * r]; });
  for (let step = 0; step < 700; step++) {
    const F = P.map(() => [0, 0, 0]), heat = .07 * (1 - step / 700) + .002;
    for (let i = 1; i < all; i++) for (let j = Math.max(i + 1, N); j < all; j++) {
      const x = P[i][0] - P[j][0], y = P[i][1] - P[j][1], z = P[i][2] - P[j][2], q = x * x + y * y + z * z + .003;
      // a push that fades fast keeps the dots evenly apart; dots keep out of the balls
      const f = (i < N ? .012 : .0022) / (q * q);
      F[i][0] += x * f; F[i][1] += y * f; F[i][2] += z * f; F[j][0] -= x * f; F[j][1] -= y * f; F[j][2] -= z * f;
    }
    for (const s of strands) if (s.a) { const w = s.kind === 'spoke' ? .5 : .24; for (let k = 0; k < 3; k++) { const d = P[s.b][k] - P[s.a][k]; F[s.a][k] += d * w; F[s.b][k] -= d * w; } }
    for (let i = N; i < all; i++) {
      const l = Math.hypot(...F[i]) || 1, m = Math.min(l * .04, heat) / l;
      P[i] = unit(P[i].map((v, k) => v + F[i][k] * m));
    }
  }
  return P.map((p) => p.map((v) => Math.round(v * 1e3) / 1e3));
}
const spots = settle();
export const nodes: Node[] = RULES.map(({ match, ...r }, i) => ({ ...r, papers: own[i], r: Math.round(radius(r, i) * 1e3) / 1e3, at: spots[i] }));
export const dots = words.map((d, i) => ({ ...d, at: spots[N + i] }));
export const list3d = papers.map((p, k) => ({ ...p, area: areaOf[k] }));
