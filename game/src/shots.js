// Staged scenes behind ?shot=select|fight|clash|ko|special-clash|sweep. Each one
// plays the real match forward from a fresh state with scripted inputs, then
// freezes on the frame that shows what the scene is about, so a screenshot of it
// is what a short real game looks like and the same seed always gives the same frame.
import { Match } from './engine.js';
import { STATE } from './fighter.js';
import { makePilot, pilotInput } from './ai.js';

function blankInput() {
  return {
    left: false, right: false, jump: false, block: false, crouch: false,
    jab: false, heavy: false, sweep: false, special: false,
  };
}

function walkToward(me, foe) {
  const input = blankInput();
  if (foe.x > me.x) input.right = true;
  else input.left = true;
  return input;
}

/** Step the match until `stop` sees the frame we want, at most `limit` steps. */
function runUntil(match, limit, plan, stop) {
  for (let step = 0; step < limit; step += 1) {
    const { p1, p2 } = plan(match, step);
    match.step(p1, p2);
    if (stop(match, step)) break;
  }
  match.shake = 0;
  return match;
}

function closeInThen(match, step, p1Move, p2Move) {
  const gap = Math.abs(match.p2.x - match.p1.x);
  const p1 = gap > 90 ? walkToward(match.p1, match.p2) : p1Move(match, step);
  const p2 = gap > 90 ? walkToward(match.p2, match.p1) : p2Move(match, step);
  return { p1, p2 };
}

function stageFight() {
  const match = new Match('ember', 'tide', 99);
  runUntil(match, 600, (m, step) => closeInThen(m, step,
    () => { const i = blankInput(); i.heavy = true; return i; },
    () => { const i = blankInput(); i.jab = true; return i; }),
    (m) => m.particles.some((p) => p.kind === 'spark' && p.life > p.max - 3) && m.hitstop > 0);
  return { screen: 'fight', match, ghost: { p1: match.p1.health / 100, p2: match.p2.health / 100 } };
}

function spar(match, steps) {
  const pilot1 = makePilot(10);
  const pilot2 = makePilot(10);
  for (let i = 0; i < steps; i += 1) {
    match.step(
      pilotInput(pilot1, match.p1, match.p2, match.rng),
      pilotInput(pilot2, match.p2, match.p1, match.rng),
    );
  }
}

function stageClash() {
  const match = new Match('ember', 'tide', 7);
  // Phase 1: let the two spar for a while, so the FIGHT! banner is long gone
  // and the frame reads as a match in progress, not its opening.
  spar(match, 130);
  // Phase 2: both meters full, both fire at once; freeze on the clash.
  match.p1.meter = 50;
  match.p2.meter = 50;
  let fired = false;
  runUntil(match, 300, () => {
    const p1 = blankInput();
    const p2 = blankInput();
    p1.special = true;
    p2.special = true;
    return { p1, p2 };
  }, (m) => {
    if (m.projectiles.length > 0) fired = true;
    return fired && m.projectiles.length === 0 && m.particles.some((p) => p.kind === 'ring');
  });
  return { screen: 'fight', match, ghost: { p1: match.p1.health / 100, p2: match.p2.health / 100 } };
}

function stageKo() {
  const match = new Match('ember', 'tide', 42);
  match.p2.health = 8;
  runUntil(match, 600, (m, step) => closeInThen(m, step,
    () => { const i = blankInput(); i.heavy = true; return i; },
    () => blankInput()),
    (m) => m.phase === 'end' && m.phaseT >= 8);
  return { screen: 'fight', match, ghost: { p1: 1, p2: 0.08 } };
}

function jumpAway(me, foe) {
  const i = blankInput();
  if (me.onGround) i.jump = true;
  if (foe.x > me.x) i.left = true;
  else i.right = true;
  return i;
}

function stageSpecialClash() {
  const match = new Match('ember', 'tide', 17);
  spar(match, 125);
  match.p1.meter = 50;
  match.p2.meter = 50;
  let fired = false;
  runUntil(match, 360, (m) => {
    const gap = Math.abs(m.p2.x - m.p1.x);
    if (!fired && (gap < 240 || !m.p1.onGround || !m.p2.onGround)) {
      return {
        p1: gap < 240 || !m.p1.onGround ? jumpAway(m.p1, m.p2) : blankInput(),
        p2: gap < 240 || !m.p2.onGround ? jumpAway(m.p2, m.p1) : blankInput(),
      };
    }
    const p1 = blankInput();
    const p2 = blankInput();
    p1.special = true;
    p2.special = true;
    return { p1, p2 };
  }, (m) => {
    if (m.projectiles.length >= 2) fired = true;
    return fired && m.projectiles.length === 0 && m.particles.some((p) => p.kind === 'ring');
  });
  return { screen: 'fight', match, ghost: { p1: match.p1.health / 100, p2: match.p2.health / 100 } };
}

function stageSweep() {
  const match = new Match('ember', 'tide', 55);
  spar(match, 125);
  runUntil(match, 300, (m, step) => closeInThen(m, step,
    () => {
      const i = blankInput();
      i.crouch = true;
      i.block = true;
      i.heavy = true;
      i.sweep = true;
      return i;
    },
    () => blankInput()),
    (m) => m.p2.state === STATE.KNOCKDOWN && m.p2.stateT >= 2);
  return { screen: 'fight', match, ghost: { p1: match.p1.health / 100, p2: match.p2.health / 100 } };
}

function stageSelect() {
  return {
    screen: 'select',
    match: null,
    select: { cursor: [0, 1], locked: [null, null] },
    ghost: { p1: 1, p2: 1 },
  };
}

/** Build the frozen game state for a named scene. Unknown names stage the fight. */
export function stageShot(name) {
  if (name === 'select') return stageSelect();
  if (name === 'clash') return stageClash();
  if (name === 'special-clash') return stageSpecialClash();
  if (name === 'sweep') return stageSweep();
  if (name === 'ko') return stageKo();
  return stageFight();
}
