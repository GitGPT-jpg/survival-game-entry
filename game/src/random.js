// Emberfall Vale — tiny seeded random number generator (mulberry32) so a shot
// scene with a fixed seed always grows the same vale.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from `rand`. */
export function int(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

/** Float in [min, max) from `rand`. */
export function range(rand, min, max) {
  return min + rand() * (max - min);
}

/** Pick one element of `list` from `rand`. */
export function pick(rand, list) {
  return list[Math.floor(rand() * list.length)];
}
