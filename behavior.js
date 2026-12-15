export function advance(x, direction, left, right, distance) {
  if (right <= left) return { x: left, direction: 1 };
  const next = x + direction * distance;
  if (next >= right) return { x: right, direction: -1 };
  if (next <= left) return { x: left, direction: 1 };
  return { x: next, direction };
}
