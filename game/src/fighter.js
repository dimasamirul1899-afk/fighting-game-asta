// One duelist: position, state and the numbers the engine reads.
// The fighter never decides anything here; the engine drives it each step
// from the player's (or autopilot's) input, and the renderer draws it.
import { CROUCH_H, FIGHTER_H, FIGHTER_W, MAX_HEALTH, MAX_METER } from './config.js';
import { moveFor, moveTotal } from './moves.js';

export const STATE = {
  IDLE: 'idle', WALK: 'walk', JUMP: 'jump', CROUCH: 'crouch',
  BLOCK: 'block', ATTACK: 'attack', HIT: 'hit', BLOCKSTUN: 'blockstun',
  KNOCKDOWN: 'knockdown', GETUP: 'getup', KO: 'ko', WIN: 'win',
};

const BUSY_STATES = new Set([
  STATE.ATTACK, STATE.HIT, STATE.BLOCKSTUN,
  STATE.KNOCKDOWN, STATE.GETUP, STATE.KO, STATE.WIN,
]);
const INVULNERABLE_STATES = new Set([STATE.KNOCKDOWN, STATE.GETUP, STATE.KO]);

let nextId = 1;

export class Fighter {
  constructor(charId, x, facing) {
    this.id = nextId;
    nextId += 1;
    this.charId = charId;
    this.x = x;
    this.y = 0; // height above the floor; 0 means standing on it
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 faces right, -1 faces left
    this.state = STATE.IDLE;
    this.stateT = 0; // frames spent in the current state
    this.health = MAX_HEALTH;
    this.meter = 0;
    this.wins = 0;
    this.move = null; // active move definition, while attacking
    this.moveKind = null;
    this.hasHit = false; // this swing already connected once
    this.combo = 0; // consecutive hits landed by this fighter
    this.comboT = 0; // frames since the last combo hit
    this.airAttackUsed = false;
  }

  get width() { return FIGHTER_W; }
  get height() {
    if (this.state === STATE.CROUCH) return CROUCH_H;
    if (this.state === STATE.ATTACK && this.moveKind === 'sweep') return CROUCH_H;
    return FIGHTER_H;
  }

  /** The body box the opponent's hitboxes test against. */
  hurtbox() {
    return { x: this.x - this.width / 2, y: this.y, w: this.width, h: this.height };
  }

  get onGround() { return this.y <= 0; }
  get busy() { return BUSY_STATES.has(this.state); }
  get blocking() { return this.state === STATE.BLOCK || this.state === STATE.CROUCH; }
  /** Knocked-down, getting-up, and KO'd fighters cannot be struck again. */
  get invulnerable() { return INVULNERABLE_STATES.has(this.state); }

  setState(state) {
    this.state = state;
    this.stateT = 0;
  }

  reset(x, facing) {
    this.x = x;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.move = null;
    this.moveKind = null;
    this.hasHit = false;
    this.combo = 0;
    this.comboT = 0;
    this.airAttackUsed = false;
    this.setState(STATE.IDLE);
  }

  fullReset(x, facing) {
    this.reset(x, facing);
    this.health = MAX_HEALTH;
    this.meter = 0;
    this.wins = 0;
  }

  tryStartMove(kind) {
    const move = moveFor(this.charId, kind);
    if (kind === 'special' && this.meter < move.cost) return false;
    if (kind === 'special') this.meter -= move.cost;
    this.move = move;
    this.moveKind = kind;
    this.hasHit = false;
    this.setState(STATE.ATTACK);
    return true;
  }

  /** True while the current swing's hitbox is live. */
  get attackActive() {
    if (this.state !== STATE.ATTACK || !this.move) return false;
    return this.stateT >= this.move.startup && this.stateT < this.move.startup + this.move.active;
  }

  get attackDone() {
    return this.state === STATE.ATTACK && this.move && this.stateT >= moveTotal(this.move);
  }

  addMeter(amount) {
    this.meter = Math.max(0, Math.min(MAX_METER, this.meter + amount));
  }

  /** Apply a landed hit: stun, launch, or trip into knockdown (or KO at 0 HP). */
  takeHit(damage, knockback, stun, launched, knockdown = false) {
    this.health = Math.max(0, this.health - damage);
    this.vx = knockback;
    if (launched) this.vy = -6.5;
    else if (knockdown) this.vy = -3.8;
    this.move = null;
    this.moveKind = null;
    if (this.health <= 0) {
      this.setState(STATE.KO);
    } else if (knockdown) {
      this.setState(STATE.KNOCKDOWN);
    } else {
      this.setState(STATE.HIT);
    }
    this.stunLeft = stun;
  }

  takeBlock(damage, knockback, stun) {
    this.health = Math.max(0, this.health - damage);
    this.vx = knockback * 0.6;
    this.move = null;
    this.moveKind = null;
    this.setState(this.health <= 0 ? STATE.KO : STATE.BLOCKSTUN);
    this.stunLeft = stun;
  }
}
