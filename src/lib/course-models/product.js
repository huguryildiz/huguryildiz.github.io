// The matrix product C = A*B with small whole numbers. C(i, j) is the sum over k of A(i, k)*B(k, j).

export const A = [[1, 2, 0, 3, 1], [2, 0, 3, 1, 2], [0, 1, 2, 2, 3], [3, 1, 1, 0, 2], [1, 3, 2, 1, 0]];
export const B = [[2, 1, 1, 0, 3, 2, 1, 0, 2], [0, 3, 2, 1, 1, 0, 2, 3, 1], [1, 2, 3, 2, 0, 1, 3, 1, 0], [3, 0, 1, 2, 2, 3, 0, 1, 2], [1, 1, 0, 3, 2, 1, 2, 2, 3]];
export const ROWS = A.length, INNER = B.length, COLUMNS = B[0].length;
// the element that the loop shows first, counted from 0
export const ONE = {i: 1, j: 2};

export const term = (i, j, k) => A[i][k] * B[k][j];
// products that are 0 have no piece in the picture
export const ZEROS = A.flat().reduce((n, a, at) => n + B[at % INNER].filter(b => a * b === 0).length, 0);
export const element = (i, j) => B.reduce((sum, _, k) => sum + term(i, j, k), 0);
// "C(2,3) = 2·1 + 0·2 + ... = 12"
export const written = ({i, j}) => `C(${i + 1},${j + 1}) = ${B.map((row, k) => `${A[i][k]}·${row[j]}`).join(' + ')} = ${element(i, j)}`;
