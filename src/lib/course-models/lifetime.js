// Battery life in a small wireless mesh. Each radio sends one message a day to the base station, which is the last node,
// and passes on the messages of others. A message costs the same energy on each link, and the energy to receive it is
// left out. A place is [right, front] on the plate.

export const NODES = [[-2.75, .05], [-1.95, -.85], [-1.7, .1], [-1.9, .95], [-.95, -.5], [-.8, .6], [-.1, -1.02], [.08, .02], [.2, 1.02], [1.15, -.88], [1.2, -.02], [1.05, .72], [2.45, -.05]];
export const LINKS = [
  [0, 1], [0, 2], [0, 3], [1, 2], [1, 4], [2, 3], [2, 4], [2, 5], [3, 5], [4, 5], [4, 6], [4, 7], [5, 7],
  [5, 8], [6, 7], [6, 9], [7, 8], [7, 9], [7, 10], [7, 11], [8, 11], [9, 10], [9, 12], [10, 11], [10, 12], [11, 12]
];
// messages that a full battery can send
export const BATTERY = 48;

// messages a day on each link that is in use: [from, to, messages]
export const ROUTES = {
  /* in both cases each message takes a way with the fewest links; here one relay gets most of them */
  one: [[0, 2, 1], [1, 4, 1], [2, 4, 2], [3, 5, 1], [4, 7, 4], [5, 7, 2], [6, 9, 1], [7, 10, 7], [8, 11, 1], [9, 12, 2], [10, 12, 8], [11, 12, 2]],
  /* the longest life: three radios reach the base station, so one of them must send at least 12 / 3 messages */
  shared: [[0, 1, 1], [1, 4, 2], [2, 5, 1], [3, 5, 1], [4, 6, 2], [4, 7, 1], [5, 7, 1], [5, 8, 2], [6, 9, 3], [7, 10, 3], [8, 11, 3], [9, 12, 4], [10, 12, 4], [11, 12, 4]]
};

// messages a day on each link of LINKS, positive from its first node to its second one
export const flow = kind => LINKS.map(([a, b]) => ROUTES[kind].reduce((sum, [x, y, n]) => sum + (x === a && y === b ? n : x === b && y === a ? -n : 0), 0));
// messages a day that each radio sends: its own and those it passes on
export const load = kind => NODES.slice(0, -1).map((_, v) => ROUTES[kind].reduce((sum, [x, , n]) => sum + (x === v ? n : 0), 0));
// days until the first battery is empty
export const life = kind => BATTERY / Math.max(...load(kind));
