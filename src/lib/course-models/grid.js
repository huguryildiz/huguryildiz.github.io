// A power station feeds a city over one line. The station holds its voltage at 1, and the line is a reactance.
// All values are per unit. `lag` is the ratio of reactive to active power of the load, and capacitors bring it to 0.

export const LINE = .4, LAG = Math.tan(Math.acos(.95));

// power that reaches the city when its voltage is v; the graph of this is the "nose" curve
export const power = (v, lag) => {
  const w = v * v;
  return Math.max(0, (Math.sqrt(w * w * lag * lag + (1 + lag * lag) * (w - w * w)) - w * lag) / (1 + lag * lag) / LINE);
};
// the largest power that the line can carry
export const limit = lag => (Math.sqrt(1 + lag * lag) - lag) / (2 * LINE);
// the voltage at that largest power
export const tip = lag => Math.sqrt(.5 / (1 + lag / Math.sqrt(1 + lag * lag)));
// the normal voltage for a load, or null when the line cannot carry it
export function voltage(load, lag) {
  const p = load * LINE, q = p * lag, inside = .25 - p * p - q;
  return inside < 0 ? null : Math.sqrt(.5 - q + Math.sqrt(inside));
}
// voltage at a place on the line, as a complex number: s = 0 at the station and s = 1 at the city
export const phasor = (v, lag) => { const p = power(v, lag) * LINE; return [v * v + p * lag, -p]; };
