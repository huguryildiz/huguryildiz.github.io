// The short loop that plays beside each research topic. One round has about 10 seconds, and the first step is also the
// still picture. A step names a stored case by its row and place in data/research_models.json; `hold` is the time from
// one step to the next in milliseconds, and `about` describes the picture for screen readers. With `event`, the line first
// says what happens, and the caption with the answer follows after `wait` milliseconds, when the picture shows it.
import { exact } from './program.js';

const count = n => Math.round(n).toLocaleString('en-US');
const percent = v => `${Math.round(v * 100)}%`;

export const TOPICS = {
  program: {
    about: 'A small optimization problem with two decisions as a glass body; the height is the value of a solution. The linear program climbs over the corners to the highest one. That corner is not in whole numbers, so the body is cut into two parts, and the highest whole-number solution wins.',
    hold: 3600, steps: [[0, 0], [0, 1], [0, 2]], wait: c => c.step === 'lp' ? 2600 : 1300,
    event: c => ({lp: () => 'LP: climb from corner to corner …', split: () => 'Whole numbers only: this corner is not allowed …', whole: () => `x₂ ≤ ${c.low} reaches ${exact(c.lost)} at most, so it is out …`})[c.step](),
    caption: c => ({lp: () => `LP: highest corner (${c.x.map(exact).join(', ')}) · value ${exact(c.value)}`, split: () => `Branch: x₂ ≤ ${c.low} or x₂ ≥ ${c.low + 1}`,
      whole: () => `IP: best whole-number solution (${c.x.map(exact).join(', ')}) · value ${exact(c.value)}`})[c.step](),
  },
  void: {
    about: 'An underwater sensor network. A growing region without sensors forces the packets to go around it and shortens the network lifetime; more sinks on the surface win a part of it back.',
    hold: 2500, steps: [[0, 0], [0, 2], [0, 5], [1, 5]],
    caption: c => `${c.share ? `Void region ${percent(c.share)}` : 'No void region'} · ${c.sinks} ${c.sinks > 1 ? 'sinks' : 'sink'} · lifetime ${count(c.rounds)} rounds`,
  },
  drones: {
    about: 'A network of ten drones. Some drones fall, and the others move over the shortest total distance until the network can survive one more loss.',
    hold: 4100, steps: [[1, 1], [1, 2], [1, 3]], wait: () => 2700,
    event: c => `${c.lost} ${c.lost === 1 ? 'drone falls' : 'drones fall'} · ${c.whole ? 'one more loss could split it' : 'the network splits'} …`,
    caption: c => `${c.lost} ${c.lost === 1 ? 'drone' : 'drones'} lost · shortest repair ${count(c.total)} m`,
  },
  classifier: {
    about: 'A wireless network of five radios, three relays and a base station, and a neural network in a cloud above it. The traffic of the radios runs forward through the layers to the chance of each relay. Before the training the choice is wrong; the error runs back and changes the weights; after the training the choice is right.',
    hold: 3700, steps: [[0, 0], [0, 1], [0, 2]], wait: c => c.step === 'learn' ? 2300 : 1750,
    event: c => ({after: 'Forward: the same traffic, trained weights …', before: 'Forward: traffic in, untrained weights …', learn: 'Backward: the error changes the weights …'})[c.step],
    caption: c => c.step === 'learn' ? `Backward: right in ${percent(c.from)} → ${percent(c.to)} of new cases` : `${c.step === 'after' ? 'Trained' : 'Untrained'}: relay ${'ABC'[c.pick]} (${percent(c.chance)}) · ${c.pick === c.right ? 'optimal' : `optimal is ${'ABC'[c.right]}`}`,
  },
  hub: {
    about: 'A quantum hub on the seabed. It stores entangled links to three users and joins two of them, and then a bundle of light between two photons marks the entangled pair. Bubbles make the path to one user harder.',
    hold: 10000, steps: [[1, 3]],
    caption: c => `Chance of a link to C ${percent(c.far)} · mean service age ${c.age.toFixed(1)} slots`,
  },
  algae: {
    about: 'Quorum sensing in water. A small colony of algae grows and releases signal molecules. They spread, fade with time, and reach a single cell 3 mm away. When the signal at the cell crosses a threshold, the cell swims faster.',
    hold: 3400, steps: [[0, 2], [0, 0], [0, 1]], wait: () => 2500,
    event: c => ({20: 'A small colony releases few molecules …', 40: 'The colony grows; the signal crosses the threshold …', 80: 'A dense colony, a strong signal …'})[c.hour],
    caption: c => `${c.hour} h · signal ${c.signal < 1 ? 'below' : `${c.signal.toFixed(c.signal < 10 ? 1 : 0)}×`} the threshold · ${Math.round(c.speed)} µm/s`,
  },
};
