// Grover search with three qubits: 8 candidates, and one of them is marked. All unmarked candidates always have the
// same amplitude, so two numbers describe the state.

export const CANDIDATES = 8, MARKED = 5, MOST = 3;                  // the marked candidate is |101>, and MOST is the largest number of iterations

// [amplitude of the marked candidate, amplitude of each other one] at the start and after each half of an iteration.
// The phase oracle turns the sign of the marked candidate, and the diffusion operator mirrors each amplitude about the mean.
export function amplitudes(iterations) {
  const even = 1 / Math.sqrt(CANDIDATES), states = [[even, even]];
  for (let k = 0; k < iterations; k++) {
    const [a, b] = states.at(-1), mean = (-a + (CANDIDATES - 1) * b) / CANDIDATES;
    states.push([-a, b], [2 * mean + a, 2 * mean - b]);
  }
  return states;
}
// success probability: a measurement gives the marked candidate
export const chance = iterations => amplitudes(iterations).at(-1)[0] ** 2;
