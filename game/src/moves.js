// Move data for both duelists. Times are in frames at 60 steps a second.
// startup: frames before the hitbox appears. active: frames the hitbox lives.
// recovery: frames after it before the fighter can act again.
// range: how far in front of the fighter the hitbox reaches.
// launch: pops target upward on hit; knockdown: trips target onto the mat.
// Ember is faster with shorter reach; Tide is slower with longer reach and
// heavier hits, so the match-up is about spacing, not one best button.
export const MOVES = {
  ember: {
    jab:    { name: 'Lantern Jab',  startup: 4,  active: 3, recovery: 8,  range: 64,  damage: 5,  knockback: 3, hitstun: 11, blockstun: 6,  meter: 6,  kind: 'jab' },
    heavy:  { name: 'Ember Upper', startup: 10, active: 4, recovery: 16, range: 80,  damage: 11, knockback: 8, hitstun: 20, blockstun: 11, meter: 10, kind: 'heavy', launch: true },
    sweep:  { name: 'Ember Sweep', startup: 7,  active: 4, recovery: 15, range: 76,  damage: 8,  knockback: 5, hitstun: 26, blockstun: 9,  meter: 8,  kind: 'sweep', knockdown: true },
    air:    { name: 'Drop Kick',   startup: 3,  active: 6, recovery: 6,  range: 62,  damage: 6,  knockback: 4, hitstun: 13, blockstun: 7,  meter: 6,  kind: 'air' },
    special:{ name: 'Ember Bolt',  startup: 12, active: 2, recovery: 20, range: 0,   damage: 0,  knockback: 0, hitstun: 0,  blockstun: 0,  meter: 0,  kind: 'special', cost: 50,
              projectile: { speed: 7.5, damage: 12, radius: 13, knockback: 6, hitstun: 16, blockstun: 10 } },
  },
  tide: {
    jab:    { name: 'Harbour Poke', startup: 5,  active: 3, recovery: 9,  range: 74,  damage: 5,  knockback: 3, hitstun: 11, blockstun: 6,  meter: 6,  kind: 'jab' },
    heavy:  { name: 'Tide Slam',    startup: 12, active: 5, recovery: 18, range: 88,  damage: 12, knockback: 9, hitstun: 22, blockstun: 12, meter: 10, kind: 'heavy', launch: true },
    sweep:  { name: 'Tide Sweep',   startup: 9,  active: 5, recovery: 18, range: 94,  damage: 9,  knockback: 6, hitstun: 28, blockstun: 10, meter: 8,  kind: 'sweep', knockdown: true },
    air:    { name: 'Wave Drop',    startup: 3,  active: 6, recovery: 6,  range: 66,  damage: 6,  knockback: 4, hitstun: 13, blockstun: 7,  meter: 6,  kind: 'air' },
    special:{ name: 'Tide Wave',    startup: 14, active: 2, recovery: 22, range: 0,   damage: 0,  knockback: 0, hitstun: 0,  blockstun: 0,  meter: 0,  kind: 'special', cost: 50,
              projectile: { speed: 6, damage: 13, radius: 15, knockback: 7, hitstun: 17, blockstun: 11 } },
  },
};

export function moveFor(charId, kind) {
  return MOVES[charId][kind];
}

/** Frames from the first input until the fighter can act again. */
export function moveTotal(move) {
  return move.startup + move.active + move.recovery;
}
