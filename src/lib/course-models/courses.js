// The short loop that plays on the card of each course. The first step is also the still picture. One round has about
// 14 seconds, and a course with several signals takes the next signal in the next round. The caption changes when the
// model has reached the new step; `cue` sets an earlier moment, as a share of the change, for a caption that explains
// what is going on.
import { errorRate, title } from './constellation.js';
import { life } from './lifetime.js';
import { MARGIN, deepest } from './fading.js';
import { SIGNALS, overshoot } from './fourier.js';
import { left } from './gaussian.js';
import { chance } from './grover.js';
import { LAG, limit, voltage } from './grid.js';
import { ONE, ZEROS, written } from './product.js';
import { quality } from './radio.js';

export const HOLD = 3400;                                          // milliseconds from one step to the next; a course can set its own `hold`
// a large share in percent, a small one as "1 in N" with two digits
const share = v => v > .001 ? percent(v) : `1 in ${Number((1 / v).toPrecision(2)).toLocaleString('en-US')}`;
const percent = v => `${(100 * v).toFixed(1)}%`;

export const COURSES = {
  gaussian: {
    about: 'The joint probability density of two jointly Gaussian random variables X and Y, each with standard deviation 1, cut at a measured value of X. The larger the magnitude of the correlation, the smaller the standard deviation of Y that remains.',
    steps: [{x: 1, r: .8}, {x: 1, r: 0}, {x: 1, r: .5}, {x: -1, r: .8}],
    caption: s => `X = ${s.x < 0 ? '−' : ''}${Math.abs(s.x)}, correlation ${s.r} · standard deviation of Y ${left(s.r).toFixed(2)}`,
  },
  fourier: {
    about: 'Sums of a Fourier series. With more terms the sum comes closer to the signal, but the overshoot beside a jump does not go away: it approaches 9% of the height of the jump.',
    steps: Object.keys(SIGNALS).flatMap(kind => [5, 20, 1, 3].map(n => ({kind, n}))),
    caption: s => `${s.n} ${s.n === 1 ? 'term' : 'terms'} · ${SIGNALS[s.kind].jumps ? `overshoot ${percent(overshoot(s.kind, s.n))}` : 'no jump, no overshoot'}`,
  },
  radio: {
    about: 'A random message is sent many times by AM or FM. Each thread is one reception, and noise pulls the threads apart. The input value compares the received power with the noise power in the band of the message. At 20 dB, FM gives the message back much better than AM, but it breaks down when the noise is too strong.',
    steps: [{kind: 'FM', db: 20}, {kind: 'FM', db: 10}, {kind: 'AM', db: 30}, {kind: 'AM', db: 20}],
    caption: s => `${s.kind} · SNR in the message band: ${s.db} dB in, ${quality(s.kind, s.db).toFixed(0)} dB out`,
  },
  constellation: {
    about: 'Digital symbols cross a noisy channel and land on the decision cells of the receiver. A symbol that lands in the wrong cell is read wrong. With sixteen points and the same energy, QAM makes the fewest errors, PSK makes more and ASK makes the most, because its points stand close together on one line. The symbol error rates (SER) come from theory, and the picture shows 640 symbols.',
    steps: [{kind: 'QAM', m: 16, db: 16}, {kind: 'PSK', m: 16, db: 16}, {kind: 'ASK', m: 16, db: 16}, {kind: 'ASK', m: 4, db: 12}, {kind: 'FSK', m: 2, db: 12}, {kind: 'PSK', m: 8, db: 12}],
    caption: s => `${title(s)}, Es/N₀ ${s.db} dB · theoretical SER ${share(errorRate(s))}`,
  },
  fading: {
    hold: 3800, cue: .2,
    about: 'A car drives through a street, and the radio signal reaches it on several paths, off the houses and off the ground. Where the waves cancel, the signal almost disappears. Two antennas on the car help, because they are seldom in a deep fade at the same moment. Farther down the road the car changes to a second mast when that one is clearly stronger. The wavelength is drawn much longer than a real one.',
    steps: [{paths: 8, antennas: 1}, {paths: 8, antennas: 2}, {paths: 1, antennas: 1}, {paths: 1, antennas: 1, handoff: true}],
    caption: s => s.handoff ? `Handoff · when the new mast is ${MARGIN} dB stronger` : `${s.paths} ${s.paths === 1 ? 'path' : 'paths'}${s.antennas > 1 ? `, ${s.antennas} antennas` : ''} · ${s.paths === 1 ? 'no fading' : `fades up to ${deepest(s).toFixed(0)} dB deep`}`,
  },
  grid: {
    hold: 3700,
    about: 'A power station feeds a city over a long line. With more load the voltage at the city falls and the lamps get dim. Above the limit of the line there is no steady voltage, and the scene shows a blackout. Capacitors near the city raise the limit, and the supply is restored. In this model, they provide all of the reactive power of the load.',
    steps: [{load: .85}, {load: 1.05}, {load: 1.05, capacitors: true}, {load: .4}],
    caption: s => { const lag = s.capacitors ? 0 : LAG, v = voltage(s.load, lag); return `Load ${s.load.toFixed(2)} pu${s.capacitors ? ', capacitors on' : ''} · ${v ? `voltage ${Math.round(100 * v)}%` : `above the ${limit(lag).toFixed(2)} limit, blackout`}`; },
  },
  lifetime: {
    hold: 6800, cue: .15,
    about: 'Radios of a wireless mesh send messages to a base station and pass on those of others, so the links get thicker and carry more packets on the way. The rings are the radio waves of each antenna. Each radio has one message of its own a day, and a full battery can send 48 messages. The energy to receive a message is left out. When one relay gets most of the messages, its battery is empty after 6 days. When three relays share them, each battery lasts at least 12 days, which is the longest possible time in this model.',
    steps: [{kind: 'one', text: 'One busy relay'}, {kind: 'shared', text: 'Shared load'}],
    caption: s => `${s.text} · first battery empty on day ${life(s.kind)}`,
  },
  grover: {
    hold: 3900,
    about: 'Grover search on a quantum computer with three qubits. Eight waves stand for eight candidates, and the height of a wave is its amplitude. In each iteration, the phase oracle turns the wave of the marked candidate upside down, and the diffusion operator makes the waves interfere. The first two iterations make the marked candidate more probable, and the third one makes it less probable. The tubes show the probability to measure each candidate. For the marked one it is 12.5% at the start, 78% after one iteration, 95% after two, and only 33% after three, so more iterations are not better.',
    steps: [{n: 2}, {n: 3}, {n: 0}, {n: 1}],
    caption: s => `${s.n} ${s.n === 1 ? 'iteration' : 'iterations'} · success probability ${s.n ? Math.round(100 * chance(s.n)) : 12.5}%`,
  },
  product: {
    hold: 4500, cue: .25,
    about: 'The matrix product C = A*B in space. A has 5 rows and 5 columns and stands on the left, and B has 5 rows and 9 columns and stands at the back. Where a row of A and a column of B meet, there are five products. Each product that is not zero is a gold piece. They fall and pile up, and the height of the pile is one element of C.',
    steps: [{name: 'all', code: 'A(i, k)*B(k, j)', text: `225 products, ${ZEROS} are zero`, cue: .7}, {name: 'sum', code: 'C = A*B;', text: 'the products above each place add up'}, {name: 'one', code: 'C(2, 3) = A(2, :)*B(:, 3);'}],
    caption: s => s.name === 'one' ? written(ONE) : `${s.code.replace(';', '')} · ${s.text}`,
  },
  prototype: {
    hold: 3900, cue: .3,
    about: 'The way of a design project, from an idea to a working prototype. Dust in the shape of a light bulb flies to the places of a circuit board. The main chip gets solid first, and the other parts grow around it. Then the board runs: signals leave the chip, the lamps blink, and an oscilloscope shows a clean wave. A laptop shows the layout of the same board.',
    steps: [{name: 'test', text: 'Test · the prototype works'}, {name: 'idea', text: 'Idea · it starts as dust'}, {name: 'design', text: 'Design · every part gets its place'}, {name: 'build', text: 'Build · the board takes shape'}],
    caption: s => s.text,
  },
};
