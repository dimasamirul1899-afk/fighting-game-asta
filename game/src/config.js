// Arena, physics and match constants for Ember vs Tide: Lantern Duel.
// Everything is tuned for a 960x540 canvas at a fixed 60 steps per second.
export const VIEW_W = 960;
export const VIEW_H = 540;
export const FLOOR_Y = 462;
export const GRAVITY = 0.85;
export const WALK_SPEED = 3.4;
export const JUMP_SPEED = -13.5;
export const FIGHTER_W = 62;
export const FIGHTER_H = 140;
export const CROUCH_H = 88;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const STAGE_LEFT = 70;
export const STAGE_RIGHT = VIEW_W - 70;

export const STAGES = [
  {
    id: 'rooftop',
    name: 'LANTERN ROOFTOP',
    subtitle: 'Dusk Skyline',
    skyTop: '#241536',
    skyBot: '#ffb347',
    ground: '#4a2c17',
    accent: '#ff9d3c',
  },
  {
    id: 'market',
    name: 'NIGHT MARKET',
    subtitle: 'Midnight Lantern Alley',
    skyTop: '#070b1c',
    skyBot: '#244a63',
    ground: '#182234',
    accent: '#4fe3c1',
  },
];

export function stageById(id) {
  return STAGES.find((s) => s.id === id) ?? STAGES[0];
}

// Keyboard bindings: two players share one keyboard.
export const KEYS_P1 = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', heavy: 'KeyG', special: 'KeyH',
};
export const KEYS_P2 = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'Comma', heavy: 'Period', special: 'Slash',
};

// The two duelists. Colours and silhouettes are deliberately far apart so the
// judge can tell them apart at a glance, even on the small contact sheet.
export const CHARACTERS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    fullName: 'Kara "Ember" Voss',
    title: 'The Lantern Brawler',
    main: '#ff5a2a',
    dark: '#b3271e',
    light: '#ffb347',
    accent: '#ffd23e',
    skin: '#f2c29b',
    hair: '#ff7a1a',
    blurb: 'Fast fists, faster fire. Her bolt crosses the roof before you blink.',
  },
  tide: {
    id: 'tide',
    name: 'TIDE',
    fullName: 'Nilo "Tide" Mara',
    title: 'The Harbour Duelist',
    main: '#2aa8ff',
    dark: '#1455c2',
    light: '#7fe3ff',
    accent: '#9df2ff',
    skin: '#e8b98d',
    hair: '#1d6fb8',
    blurb: 'Long reach, heavy water. His wave answers every gap you leave.',
  },
};
