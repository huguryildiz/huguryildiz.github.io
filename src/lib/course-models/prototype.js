// The circuit board of the senior design card, as plain data: the 3D board, the dust and the layout on the laptop
// all read it. A place is [right, front] on the board, and its centre is [0, 0].

export const BOARD = {wide: 3.3, deep: 1.96, thick: .07, round: .12};
export const CHIP = {x: -.1, z: 0, size: .86, high: .12, pins: 14, pitch: .054, reach: .5};

// parts around the chip; `kind` selects the shape
export const PARTS = [
  {kind: 'usb', x: -1.5, z: -.12, w: .34, d: .3, h: .13},
  {kind: 'can', x: -1.32, z: -.66, w: .26, d: .26, h: .3},
  {kind: 'can', x: -.98, z: -.66, w: .26, d: .26, h: .3},
  {kind: 'coil', x: -.98, z: -.351, w: .24, d: .24, h: .12},
  {kind: 'memory', x: 1.02, z: -.42, w: .36, d: .54, h: .09},
  {kind: 'radio', x: 1.22, z: .42, w: .5, d: .5, h: .09},
  {kind: 'crystal', x: .68, z: .68, w: .24, d: .1, h: .08},
  {kind: 'socket', x: -.1, z: .86, w: 1.5, d: .11, h: .11, pins: 14},
  {kind: 'socket', x: -.1, z: -.86, w: 1.5, d: .11, h: .11, pins: 14},
  {kind: 'led', x: -1.14, z: .36, w: .09, d: .07, h: .05, n: 0},
  {kind: 'led', x: -1.14, z: .48, w: .09, d: .07, h: .05, n: 1},
  {kind: 'led', x: -1.14, z: .6, w: .09, d: .07, h: .05, n: 2},
  {kind: 'led', x: -1.14, z: .72, w: .09, d: .07, h: .05, n: 3},
  // small resistors and capacitors
  ...[[.56, -.7], [.68, -.7], [.56, -.62], [1.36, -.62], [1.36, -.5], [1.36, -.38], [1.36, -.26], [1.36, -.74], [.84, -.02], [.96, -.02], [1.08, -.02], [1.2, -.02],
    [-1.36, .36], [-1.36, .48], [-1.36, .6], [-1.36, .72], [.92, .74], [1.04, .74], [-.72, -.5], [-.72, -.6]]
    .map(([x, z], n) => ({kind: 'small', n, x, z, w: .075, d: .042, h: .034})),
];

// the test point, where the probe of the oscilloscope stands
export const PROBE = [1.5, .07];

/* tracks leave the chip straight, take a diagonal of 45 degrees, and end straight */
const pin = n => (n - (CHIP.pins - 1) / 2) * CHIP.pitch;
const sideways = (n, sign, x, z, lead) => {
  const x0 = CHIP.x + sign * CHIP.reach, z0 = CHIP.z + pin(n), turn = x0 + sign * lead, step = Math.abs(z - z0);
  return [[x0, z0], [turn, z0], [turn + sign * step, z], [x, z]];
};
const upright = (n, sign) => {
  const x0 = CHIP.x + pin(n), z0 = CHIP.z + sign * CHIP.reach, x = CHIP.x + (n - (CHIP.pins - 1) / 2) * .1, step = Math.abs(x - x0);
  return [[x0, z0], [x, z0 + sign * step], [x, sign * .86]];
};
const row = (count, make) => Array.from({length: count}, (_, n) => make(n));
export const TRACKS = [
  ...row(CHIP.pins, n => upright(n, 1)), ...row(CHIP.pins, n => upright(n, -1)),
  // the bus to the memory, and the one to the radio
  ...row(7, n => sideways(n, 1, .82, -.63 + n * .06, .03 + n * .012)),
  ...row(5, n => sideways(n + 9, 1, .98, .3 + n * .06, .03 + (4 - n) * .03)),
  // USB and the lamps
  ...row(4, n => sideways(n + 3, -1, -1.34, -.2 + n * .054, .3)),
  ...row(4, n => sideways(n + 10, -1, -1.1, .36 + n * .12, .02)),
  // from the radio to the test point
  [[1.22, .2], [1.22, .13], [1.28, .07], PROBE],
  // supply: the wide track, and the one to the first pin on the left
  [[-1.32, -.66], [-.98, -.66], [-.98, -.351]], [[-.98, -.351], [-.6, -.351]],
];

export const long = points => points.slice(1).reduce((sum, [x, z], k) => sum + Math.hypot(x - points[k][0], z - points[k][1]), 0);
// the place at distance s along a track
export function along(points, s) {
  for (let k = 1; k < points.length; k++) {
    const [ax, az] = points[k - 1], [bx, bz] = points[k], size = Math.hypot(bx - ax, bz - az);
    if (s <= size || k === points.length - 1) { const t = size ? Math.min(1, s / size) : 0; return [ax + (bx - ax) * t, az + (bz - az) * t]; }
    s -= size;
  }
}
