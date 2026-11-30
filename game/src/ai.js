// A simple autopilot: it plays the second player in VS CPU mode and drives the
// staged screenshot scenes, so both run the real engine with real inputs.
// It walks into range, pokes, sometimes blocks an incoming swing, and throws
// a special when its meter is full. A reaction delay keeps it beatable.
import { STAGE_LEFT, STAGE_RIGHT } from './config.js';

export function makePilot(reactionFrames) {
  return { cool: 0, plan: null, reaction: reactionFrames ?? 14 };
}

function pickCloseAttack(input, toward, cornered, rng) {
  const roll = rng();
  if (roll < 0.45) {
    input.jab = true;
  } else if (roll < 0.65) {
    input.crouch = true;
    input.block = true;
    input.heavy = true;
    input.sweep = true;
  } else if (roll < 0.85 || cornered) {
    input.heavy = true;
  } else {
    input[toward] = true;
  }
}

/** One frame of input for `me` against `foe`. Deterministic given the same seed. */
export function pilotInput(pilot, me, foe, rng) {
  const input = {
    left: false, right: false, jump: false, block: false, crouch: false,
    jab: false, heavy: false, sweep: false, special: false,
  };
  if (me.busy || me.health <= 0) return input;
  const gap = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 'right' : 'left';
  const away = foe.x > me.x ? 'left' : 'right';

  if (pilot.cool > 0) {
    pilot.cool -= 1;
    return input;
  }
  // Foe is mid-swing and close: crouch-guard sometimes so both highs and sweeps are blocked.
  if (foe.state === 'attack' && gap < 130 && rng() < 0.45) {
    input[away] = true;
    input.block = true;
    input.crouch = true;
    pilot.cool = pilot.reaction;
    return input;
  }
  if (me.meter >= 50 && gap > 260 && rng() < 0.5) {
    input.special = true;
    pilot.cool = 40;
    return input;
  }
  if (gap > 95) {
    input[toward] = true;
    if (rng() < 0.03) input.jump = true;
    return input;
  }
  // In range: mix jabs, low sweeps, and heavy launchers.
  const cornered = foe.x < STAGE_LEFT + 30 || foe.x > STAGE_RIGHT - 30;
  pickCloseAttack(input, toward, cornered, rng);
  pilot.cool = pilot.reaction + Math.floor(rng() * 14);
  return input;
}
