// Boot and the screens: title, character select, the fight itself, winner.
// The match runs on a fixed 1/60 step; rendering follows the browser's frames.
// With ?shot=<name> the page stages one frozen scene instead, for screenshots.
import { STAGES, VIEW_H, VIEW_W } from './config.js';
import { Match } from './engine.js';
import { drawScene } from './render.js';
import { endFrame, installKeyboard, readInputs, wasPressed } from './input.js';
import { makePilot, pilotInput, resetPilot } from './ai.js';
import { stageShot } from './shots.js';
import { sfx, toggleMute, unlockAudio } from './audio.js';
import { mulberry32 } from './random.js';

const SCALE = 1280 / VIEW_W;
const STEP_MS = 1000 / 60;
const seedRng = mulberry32(20261129);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = 1280;
canvas.height = 720;

const game = {
  screen: 'title', // title | select | fight | winner
  match: null,
  select: { cursor: [0, 0], locked: [null, null], stage: 0 },
  cpu: false,
  paused: false,
  ghost: { p1: 1, p2: 1 },
  frame: 0,
  pilots: { p1: makePilot(16), p2: makePilot(16) },
};

function startSelect(cpu) {
  game.cpu = cpu;
  game.select = { cursor: [0, 1], locked: [null, null], stage: game.select.stage ?? 0 };
  game.screen = 'select';
  sfx.select();
}

function startFight() {
  const ids = ['ember', 'tide'];
  const c1 = game.select.locked[0] ?? ids[game.select.cursor[0]];
  const c2 = game.select.locked[1] ?? ids[game.select.cursor[1]];
  const stageId = STAGES[game.select.stage ?? 0]?.id ?? 'rooftop';
  game.match = new Match(c1, c2, ((seedRng() * 1e9) | 0) ^ game.frame, stageId);
  game.pilots.p2 = makePilot(16);
  game.ghost = { p1: 1, p2: 1 };
  game.screen = 'fight';
}

function updateTitle() {
  if (wasPressed('Enter')) startSelect(false);
  else if (wasPressed('KeyC')) startSelect(true);
}

function handleStageSelect(select) {
  if (wasPressed('KeyW') || wasPressed('KeyS') || wasPressed('ArrowUp') || wasPressed('ArrowDown') || wasPressed('Tab')) {
    select.stage = (select.stage + 1) % STAGES.length;
    sfx.select();
  }
  if (wasPressed('Digit1')) { select.stage = 0; sfx.select(); }
  if (wasPressed('Digit2')) { select.stage = 1; sfx.select(); }
}

function updateSelect() {
  const ids = ['ember', 'tide'];
  const s = game.select;
  handleStageSelect(s);
  if (s.locked[0] === null) {
    if (wasPressed('KeyA')) { s.cursor[0] = (s.cursor[0] + 1) % 2; sfx.select(); }
    if (wasPressed('KeyD')) { s.cursor[0] = (s.cursor[0] + 1) % 2; sfx.select(); }
    if (wasPressed('KeyF')) { s.locked[0] = ids[s.cursor[0]]; sfx.select(); }
  }
  if (game.cpu) {
    if (s.locked[0] !== null && s.locked[1] === null) {
      s.locked[1] = ids[1 - s.cursor[0]];
      s.cursor[1] = 1 - s.cursor[0];
    }
  } else if (s.locked[1] === null) {
    if (wasPressed('ArrowLeft')) { s.cursor[1] = (s.cursor[1] + 1) % 2; sfx.select(); }
    if (wasPressed('ArrowRight')) { s.cursor[1] = (s.cursor[1] + 1) % 2; sfx.select(); }
    if (wasPressed('Comma')) { s.locked[1] = ids[s.cursor[1]]; sfx.select(); }
  }
  if (wasPressed('Escape')) game.screen = 'title';
  if (s.locked[0] !== null && s.locked[1] !== null) startFight();
}

function updateFight() {
  if (wasPressed('KeyP') || wasPressed('Escape')) {
    game.paused = !game.paused;
    return;
  }
  if (wasPressed('KeyM')) toggleMute();
  if (game.paused) return;
  const inputs = readInputs();
  const p1in = inputs.p1;
  const p2in = game.cpu
    ? pilotInput(game.pilots.p2, game.match.p2, game.match.p1, game.match.rng)
    : inputs.p2;
  game.match.step(p1in, p2in);
  // Health bars drain toward the real value instead of snapping.
  game.ghost.p1 += (game.match.p1.health / 100 - game.ghost.p1) * 0.08;
  game.ghost.p2 += (game.match.p2.health / 100 - game.ghost.p2) * 0.08;
  if (game.match.phase === 'done') game.screen = 'winner';
}

function updateWinner() {
  if (wasPressed('KeyR')) {
    game.match.resetMatch();
    resetPilot(game.pilots.p2);
    game.ghost = { p1: 1, p2: 1 };
    game.screen = 'fight';
  } else if (wasPressed('Escape')) {
    game.screen = 'title';
  }
}

function update() {
  if (game.screen === 'title') updateTitle();
  else if (game.screen === 'select') updateSelect();
  else if (game.screen === 'fight') updateFight();
  else if (game.screen === 'winner') updateWinner();
}

function drawPauseOverlay() {
  ctx.fillStyle = 'rgba(20, 10, 28, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '900 48px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('PAUSED', VIEW_W / 2, 260);
  ctx.font = 'bold 18px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('P / ESC to resume · M to mute', VIEW_W / 2, 296);
  ctx.font = '14px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#e8dcc0';
  ctx.fillText('P1: A/D · W jump · S crouch/block · F jab · G heavy · S+G sweep · H special', VIEW_W / 2, 332);
  ctx.fillText('P2: ←/→ · ↑ jump · ↓ crouch/block · , jab · . heavy · ↓+. sweep · / special', VIEW_W / 2, 354);
}

function render() {
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  drawScene(ctx, game, game.frame);
  if (game.paused && game.screen === 'fight') drawPauseOverlay();
}

installKeyboard();
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  // A frozen staged scene: step the real match, draw once, stop.
  const staged = stageShot(shot, params.get('stage'));
  game.screen = staged.screen;
  game.match = staged.match ?? null;
  game.select = staged.select ?? game.select;
  game.ghost = staged.ghost;
  game.frame = staged.frame ?? (staged.match?.totalSteps ?? 0);
  render();
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  const tick = (now) => {
    acc += now - last;
    last = now;
    let guard = 0;
    while (acc >= STEP_MS && guard < 4) {
      game.frame += 1;
      update();
      acc -= STEP_MS;
      guard += 1;
    }
    render();
    endFrame();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
