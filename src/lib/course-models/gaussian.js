// Two Gaussian variables X and Y with mean 0, standard deviation 1 and correlation r.

export const density = (x, y, r) => Math.exp(-(x * x - 2 * r * x * y + y * y) / (2 * (1 - r * r))) / (2 * Math.PI * Math.sqrt(1 - r * r));

// With X = x known, Y is Gaussian with mean r x and standard deviation sqrt(1 - r^2)
export const guess = (x, r) => r * x, left = r => Math.sqrt(1 - r * r);
