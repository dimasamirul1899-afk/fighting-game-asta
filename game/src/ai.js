// Pattern-based CPU autopilot: cycles across three distinct behaviours mid-round
// (aggressive, defensive, counter) while playing through the real input shape.
import { STAGE_LEFT, STAGE_RIGHT } from './config.js';
import { moveFor } from './moves.js';

export const CPU_MODES = ['aggressive', 'defensive', 'counter'];

export function makePilot(reactionFrames) {
  return {
    cool: 0,
    guardT: 0,
    mode: 'aggressive',
    modeT: 160,
    modeIndex: 0,
    reaction: reactionFrames ?? 14,
  };
}

export function resetPilot(pilot) {
  pilot.cool = 0;
  pilot.guardT = 0;
  pilot.mode = 'aggressive';
  pilot.modeT = 160;
  pilot.modeIndex = 0;
}

function emptyInput() {
  return {
    left: false, right: false, jump: false, block: false, crouch: false,
    jab: false, heavy: false, sweep: false, special: false,
  };
}

function setSweep(input) {
  input.crouch = true;
  input.block = true;
  input.heavy = true;
  input.sweep = true;
}

function maybeSwitchMode(pilot, me, foe, rng) {
  pilot.modeT -= 1;
  if (pilot.modeT > 0) return;
  // Cycle through all 3 modes with deterministic variety so every round shows distinct styles.
  const shift = rng() < 0.72 ? 1 : 2;
  pilot.modeIndex = (pilot.modeIndex + shift) % CPU_MODES.length;
  // Bias toward defensive/counter when low on health, aggressive when ahead.
  if (me.health < 35 && foe.health > me.health + 15 && rng() < 0.5) {
    pilot.mode = rng() < 0.5 ? 'counter' : 'defensive';
    pilot.modeIndex = CPU_MODES.indexOf(pilot.mode);
  } else {
    pilot.mode = CPU_MODES[pilot.modeIndex];
  }
  pilot.modeT = 150 + Math.floor(rng() * 110);
}

function stepAggressive(pilot, ctx, rng) {
  const { input, me, foe, gap, toward, sweepRange, cornered } = ctx;
  if (foe.state === 'attack' && gap < 120 && rng() < 0.18) {
    pilot.guardT = 10;
    input.crouch = true;
    input.block = true;
    return;
  }
  if (me.meter >= 50 && gap > 220 && rng() < 0.45) {
    input.special = true;
    pilot.cool = 32;
    return;
  }
  if (gap > sweepRange) {
    input[toward] = true;
    if (gap > 140 && gap < 260 && rng() < 0.06) input.jump = true;
    return;
  }
  const roll = rng();
  if (roll < 0.36) setSweep(input);
  else if (roll < 0.66) input.jab = true;
  else if (roll < 0.9 || cornered) input.heavy = true;
  else input[toward] = true;
  pilot.cool = Math.max(6, Math.floor(pilot.reaction * 0.65) + Math.floor(rng() * 8));
}

function stepDefensive(pilot, ctx, rng) {
  const { input, me, foe, gap, toward, away, sweepRange } = ctx;
  if (foe.state === 'attack' && gap < 140 && rng() < 0.78) {
    pilot.guardT = 14;
    input[away] = true;
    input.block = true;
    input.crouch = true;
    return;
  }
  if (me.meter >= 50 && gap > 180 && rng() < 0.65) {
    input.special = true;
    pilot.cool = 36;
    return;
  }
  if (gap < 78 && foe.state !== 'knockdown' && rng() < 0.45) {
    if (rng() < 0.55) {
      setSweep(input);
      pilot.cool = pilot.reaction + 10;
    } else {
      input[away] = true;
      pilot.cool = 8;
    }
    return;
  }
  if (gap <= sweepRange && (foe.state === 'getup' || foe.state === 'walk' || rng() < 0.4)) {
    if (rng() < 0.55) setSweep(input);
    else input.jab = true;
    pilot.cool = pilot.reaction + Math.floor(rng() * 10);
    return;
  }
  if (gap > 200) input[toward] = true;
  else if (gap < 110 && me.x > STAGE_LEFT + 60 && me.x < STAGE_RIGHT - 60) input[away] = true;
}

function stepCounter(pilot, ctx, rng) {
  const { input, me, foe, gap, toward, away, sweepRange, heavyRange, jabRange } = ctx;
  const foeRecovering = (foe.state === 'attack' && foe.stateT >= 10) || foe.state === 'hit' || foe.state === 'blockstun';
  if (foeRecovering && gap <= heavyRange) {
    if (gap <= sweepRange && rng() < 0.55) setSweep(input);
    else input.heavy = true;
    pilot.cool = Math.max(8, Math.floor(pilot.reaction * 0.8));
    return;
  }
  if (foe.state === 'attack' && gap < 145 && rng() < 0.85) {
    pilot.guardT = 12;
    input[away] = true;
    input.block = true;
    input.crouch = true;
    return;
  }
  if (me.meter >= 50 && gap > 200 && (foe.state === 'attack' || rng() < 0.45)) {
    input.special = true;
    pilot.cool = 34;
    return;
  }
  if (gap > 125) {
    input[toward] = true;
    return;
  }
  if (gap <= jabRange && rng() < 0.65) {
    if (rng() < 0.5) setSweep(input);
    else input.jab = true;
    pilot.cool = pilot.reaction + Math.floor(rng() * 8);
    return;
  }
  if (rng() < 0.4) input[away] = true;
}

const PATTERN_HANDLERS = {
  aggressive: stepAggressive,
  defensive: stepDefensive,
  counter: stepCounter,
};

/** One frame of input for `me` against `foe`. Deterministic given the same seed. */
export function pilotInput(pilot, me, foe, rng) {
  const input = emptyInput();
  if (me.health <= 0) return input;
  maybeSwitchMode(pilot, me, foe, rng);

  const gap = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 'right' : 'left';
  const away = foe.x > me.x ? 'left' : 'right';
  const sweepRange = moveFor(me.charId, 'sweep').range + 18;
  const heavyRange = moveFor(me.charId, 'heavy').range + 16;
  const jabRange = moveFor(me.charId, 'jab').range + 14;
  const cornered = foe.x < STAGE_LEFT + 35 || foe.x > STAGE_RIGHT - 35;

  // Air follow-up: throw an air kick when jumping in range.
  if (!me.onGround) {
    if (gap < 95 && !me.airAttackUsed && me.state === 'jump') input.jab = true;
    else if (gap > 60) input[toward] = true;
    return input;
  }

  if (me.busy) return input;

  if (pilot.guardT > 0) {
    pilot.guardT -= 1;
    input[away] = true;
    input.block = true;
    input.crouch = true;
    if (pilot.mode === 'counter' && foe.state !== 'attack' && gap <= sweepRange) {
      pilot.guardT = 0;
    } else {
      return input;
    }
  }

  if (pilot.cool > 0) {
    pilot.cool -= 1;
    if (pilot.mode === 'aggressive' && gap > sweepRange) input[toward] = true;
    return input;
  }

  const handler = PATTERN_HANDLERS[pilot.mode] ?? stepAggressive;
  handler(pilot, { input, me, foe, gap, toward, away, sweepRange, heavyRange, jabRange, cornered }, rng);
  return input;
}
