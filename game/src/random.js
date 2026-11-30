// Deterministic seeded pseudo-random number generator (Mulberry32).
// Used across simulation, audio noise synthesis, and stage ambience so
// every match and staged screenshot reproduces identically.

/** Return a deterministic PRNG yielding floats in [0, 1) from a 32-bit seed. */
export function mulberry32(seed) {
  let state = seed >>> 0;
  return function nextFloat() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
