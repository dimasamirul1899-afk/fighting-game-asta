// Keyboard state shared by both players. Keys are tracked by code so layouts
// do not matter, and the page never scrolls on arrows or space.
import { KEYS_P1, KEYS_P2 } from './config.js';

const down = new Set();
const pressed = new Set();

export function installKeyboard() {
  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.code);
    down.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    down.delete(event.code);
  });
  window.addEventListener('blur', () => {
    down.clear();
    pressed.clear();
  });
}

/** Read a binding map into the per-frame input shape, including crouch + heavy sweep. */
function readBindings(map) {
  const crouch = down.has(map.block);
  const heavy = pressed.has(map.heavy);
  return {
    left: down.has(map.left),
    right: down.has(map.right),
    jump: pressed.has(map.jump),
    block: crouch,
    crouch,
    jab: pressed.has(map.jab),
    heavy,
    sweep: crouch && heavy,
    special: pressed.has(map.special),
  };
}

export function readInputs() {
  return { p1: readBindings(KEYS_P1), p2: readBindings(KEYS_P2) };
}

/** Edge-triggered keys are consumed once per frame, after the engine reads them. */
export function endFrame() {
  pressed.clear();
}

export function anyKeyPressed() {
  return pressed.size > 0;
}

export function wasPressed(code) {
  return pressed.has(code);
}
