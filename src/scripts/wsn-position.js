// Diagram coordinates are in metres, with north pointing up. Keep enough
// space for the sensor markers and arrowheads. This is a UI constraint.
export function position(points, i, x, y) {
  const scale = Math.max(1, Math.hypot(x, y) / 100);
  x /= scale;
  y /= scale;
  if (!i || !Number.isFinite(x + y) || points.some(([u,v], j) =>
    i !== j && Math.hypot(x-u,y-v) < (j ? 18 : 21))) return null;
  return [x,y];
}

// A moved sensor can occupy the original position of a hidden sensor.
// Only relocate the newly added one when it becomes visible.
export function layout(seed, edits, count) {
  const points = [seed[0]];
  for (let i = 1; i <= count; i++) {
    const original = edits[i] ?? seed[i];
    let point = position(points, i, ...original);
    if (!point) {
      const candidates = [];
      for (let x = -96; x <= 96; x += 8) {
        for (let y = -96; y <= 96; y += 8) {
          if (Math.hypot(x,y) <= 100 && position(points,i,x,y)) candidates.push([x,y]);
        }
      }
      const distance = ([x,y]) => Math.hypot(x-original[0],y-original[1]);
      point = candidates.sort((a,b) => distance(a)-distance(b))[0];
    }
    points.push(point);
  }
  return points;
}
