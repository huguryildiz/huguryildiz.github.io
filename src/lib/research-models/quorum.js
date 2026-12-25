// Quorum sensing between a colony of algae and one cell, after Akyildiz et al., "The Internet of Algae", IEEE TMBMC 2026
// (doi 10.1109/TMBMC.2026.3711050), Section IV. The colony grows, its molecules spread in water and are lost with time,
// and the cell swims faster when the signal is above a threshold. Same solver as the Internet of Algae Lab.
export const D = 1.8;                                        // diffusion, 5e-10 m²/s (mm²/h)
export const LOSS = 2;                                       // mean life of a molecule (h)
export const GROWTH = .1;                                    // growth rate of the colony (1/h)
export const THRESHOLD = 1, SATURATION = 1;                  // of the receiving cell; the middle values of Figs. 7 and 8
const REST = 15, GAIN = 40;                                  // swimming speed without a signal, and the most it can gain (µm/s)
// The paper does not report these two; the lab found them from Figs. 5 to 8
export const START = .003224;                                // first size of the colony, as a share of the largest one
const WEIGHT = 1.47;                                         // weight of the source in the first cell of the grid
const RELEASE = 2e-12 * 2e7 * 3600 * 1e3;                    // molecules from a full colony (a.u. mm/h)

// Size of the colony after t hours, as a share of the largest one
export const colony = t => t < 0 ? 0 : 1 / (1 + (1 / START - 1) * Math.exp(-GROWTH * t));
// Swimming speed (µm/s) for a signal at the cell
export const speed = c => REST + (c < THRESHOLD ? 0 : GAIN * (c - THRESHOLD) / (SATURATION + c));

// Signal along the water, solved on a grid from the colony at 0 mm. Returns rows of {t, level}: one row every `every` hours
export function solve(hours, every = 1, length = 12, cells = 120) {
  const dx = length / cells, per = Math.ceil(every / Math.min(.35 * dx * dx / D, 20 / 3600)), dt = every / per, r = D * dt / (dx * dx);
  const rows = [{t: 0, level: new Float64Array(cells + 1)}];
  let size = START, c = new Float64Array(cells + 1);
  for (let row = 1; row <= hours / every; row++) {
    for (let s = 0; s < per; s++) {
      const next = new Float64Array(cells + 1);
      size += dt * GROWTH * size * (1 - size);
      for (let i = 1; i < cells; i++) next[i] = c[i] + r * (c[i + 1] - 2 * c[i] + c[i - 1]) - dt / LOSS * c[i];
      next[0] = c[0] + 2 * r * (c[1] - c[0]) - dt / LOSS * c[0] + WEIGHT * RELEASE * size * dt / dx;
      next[cells] = next[cells - 1];
      c = next;
    }
    rows.push({t: row * every, level: c});
  }
  return {dx, rows};
}
