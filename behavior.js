export function advance(x, direction, left, right, distance) {
  if (right <= left) return { x: left, direction: 1 };
  const next = x + direction * distance;
  if (next >= right) return { x: right, direction: -1 };
  if (next <= left) return { x: left, direction: 1 };
  return { x: next, direction };
}

export function nextAnimation(mode, random = Math.random, parca = false) {
  const choices = {
    walk: ['supermanDown', 'stretch'],
    supermanDown: ['supermanTail'],
    supermanTail: parca ? ['supermanUpWalk', 'supermanUpSleep'] : ['supermanPant', 'supermanUpWalk', 'supermanUpSleep'],
    supermanPant: ['supermanTail'],
    supermanUpWalk: ['walk'],
    supermanUpSleep: ['sleep'],
    stretch: ['walk', 'sleep'],
    sleep: ['walk'],
  }[mode];
  return choices[Math.floor(random() * choices.length)];
}
