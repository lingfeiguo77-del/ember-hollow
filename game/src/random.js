// Ember Hollow — seeded random numbers (mulberry32). One seed drives the whole
// world: node scatter, wolf spawns, decorative tufts. Same seed, same world.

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

// A small helper bundle around one mulberry32 stream.
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // Float in [a, b).
    range(a, b) {
      return a + (b - a) * next();
    },
    // Integer in [a, b] inclusive.
    int(a, b) {
      return a + Math.floor(next() * (b - a + 1));
    },
    // Angle in [0, 2π).
    angle() {
      return next() * Math.PI * 2;
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
  };
}
