// The match: two fighters, one fixed 1/60 step, rounds, timer, projectiles,
// hitstop, screen shake and particles. Nothing here touches the DOM or the
// canvas; the renderer reads the public fields each frame.
import {
  FIGHTER_H, FLOOR_Y, GRAVITY, JUMP_SPEED,
  ROUND_SECONDS, ROUNDS_TO_WIN, STAGE_LEFT, STAGE_RIGHT, VIEW_W, WALK_SPEED,
} from './config.js';
import { Fighter, STATE } from './fighter.js';
import { moveTotal } from './moves.js';
import { sfx } from './audio.js';
import { mulberry32 } from './random.js';

export { mulberry32 };

const INTRO_FRAMES = 75;
const END_FRAMES = 145;
const KO_SLOW_FRAMES = 42;
const KO_SLOW_SCALE = 0.25;
const GETUP_FRAMES = 16;
const CHIP = { jab: 0, heavy: 1, sweep: 1, special: 1, air: 0 };
const HITSTOP = { jab: 4, heavy: 8, sweep: 7, special: 7, air: 5 };
const HIT_SHAKE = { jab: 4, heavy: 14, sweep: 11, special: 9, air: 5 };
const HIT_SPARKS = { jab: 12, heavy: 24, sweep: 18, special: 20, air: 14 };
const HIT_POWER = { jab: 1, heavy: 1.35, sweep: 1.15, special: 1.3, air: 1.05 };

export class Match {
  constructor(charP1, charP2, seed, stageId = 'rooftop') {
    this.rng = mulberry32(seed ?? 12345);
    this.stageId = stageId;
    this.p1 = new Fighter(charP1, 300, 1);
    this.p2 = new Fighter(charP2, VIEW_W - 300, -1);
    this.projectiles = [];
    this.particles = [];
    this.round = 1;
    this.phase = 'intro'; // intro | fight | end | done
    this.phaseT = 0;
    this.timer = ROUND_SECONDS * 60;
    this.hitstop = 0;
    this.shake = 0;
    this.koSlowT = 0;
    this.totalSteps = 0;
    this.winner = null;
    this.announce = 'ROUND 1';
    this.announceT = INTRO_FRAMES;
    this.timeUp = false;
  }

  resetRound() {
    this.p1.reset(300, 1);
    this.p2.reset(VIEW_W - 300, -1);
    this.projectiles = [];
    this.particles = [];
    this.timer = ROUND_SECONDS * 60;
    this.hitstop = 0;
    this.shake = 0;
    this.koSlowT = 0;
    this.timeUp = false;
    this.phase = 'intro';
    this.phaseT = 0;
    this.announce = `ROUND ${this.round}`;
    this.announceT = INTRO_FRAMES;
  }

  resetMatch() {
    this.p1.fullReset(300, 1);
    this.p2.fullReset(VIEW_W - 300, -1);
    this.round = 1;
    this.winner = null;
    this.resetRound();
  }

  get timerSeconds() {
    return Math.max(0, Math.ceil(this.timer / 60));
  }

  /** One fixed step. Inputs are the per-frame shapes from input.js or ai.js. */
  step(in1, in2) {
    this.totalSteps += 1;
    this.phaseT += 1;
    if (this.announceT > 0) this.announceT -= 1;

    if (this.phase === 'intro') {
      if (this.shake > 0) this.shake *= 0.86;
      if (this.phaseT >= INTRO_FRAMES) {
        this.phase = 'fight';
        this.announce = 'FIGHT!';
        this.announceT = 45;
        sfx.round();
      }
      this.updateParticles(1);
      return;
    }
    if (this.phase === 'end') {
      this.stepEndPhase();
      return;
    }
    if (this.phase === 'done') {
      if (this.shake > 0) this.shake *= 0.86;
      this.updateParticles(1);
      return;
    }

    // Fight phase.
    if (this.shake > 0) this.shake *= 0.86;
    if (this.timer > 0) {
      this.timer -= 1;
      if (this.timer === 0) this.finishByTimeout();
    }
    if (this.phase !== 'fight') {
      this.updateParticles(1);
      return;
    }
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      this.updateParticles(1);
      return;
    }
    this.faceEachOther();
    this.updateFighter(this.p1, in1, this.p2);
    this.updateFighter(this.p2, in2, this.p1);
    this.separateBodies();
    this.updateProjectiles(1);
    this.updateParticles(1);
    this.decayCombos();
  }

  /** Advance round-end slow-motion, KO fall, and round transition. */
  stepEndPhase() {
    const dt = this.koSlowT > 0 ? KO_SLOW_SCALE : 1;
    if (this.koSlowT > 0) this.koSlowT -= 1;
    if (this.shake > 0) this.shake *= Math.pow(0.86, dt);
    if (this.p1.state === STATE.KO || !this.p1.onGround) this.integrateMotion(this.p1, dt);
    if (this.p2.state === STATE.KO || !this.p2.onGround) this.integrateMotion(this.p2, dt);
    this.updateParticles(dt);
    this.updateProjectiles(dt);
    if (this.phaseT < END_FRAMES) return;
    if (!this.winner) {
      // A draw replays the same round; nobody takes a win.
      this.resetRound();
    } else if (this.winner.wins >= ROUNDS_TO_WIN) {
      this.phase = 'done';
    } else {
      this.round += 1;
      this.resetRound();
    }
  }

  faceEachOther() {
    for (const f of [this.p1, this.p2]) {
      if (f.onGround && !f.busy && f.state !== STATE.BLOCK && f.state !== STATE.CROUCH) {
        const foe = f === this.p1 ? this.p2 : this.p1;
        f.facing = foe.x > f.x ? 1 : -1;
      }
    }
  }

  updateFighter(f, input, foe) {
    f.stateT += 1;
    if (f.comboT > 0) f.comboT -= 1;
    const wantsSweep = Boolean(input.sweep || ((input.crouch || input.block) && input.heavy));

    switch (f.state) {
      case STATE.IDLE:
      case STATE.WALK: {
        f.vx = 0;
        if (input.jump && f.onGround) {
          f.vy = JUMP_SPEED;
          f.setState(STATE.JUMP);
          sfx.jump();
          break;
        }
        if (input.special && f.meter >= 50) {
          f.tryStartMove('special');
          sfx.special();
          break;
        }
        if (wantsSweep) { f.tryStartMove('sweep'); break; }
        if (input.heavy) { f.tryStartMove('heavy'); break; }
        if (input.jab) { f.tryStartMove('jab'); break; }
        if (input.crouch || input.block) { f.setState(STATE.CROUCH); break; }
        if (input.left || input.right) {
          const want = input.left ? -1 : 1;
          if (want !== f.facing) { f.setState(STATE.BLOCK); break; }
          f.vx = want * WALK_SPEED;
          f.setState(STATE.WALK);
        } else {
          f.setState(STATE.IDLE);
        }
        break;
      }
      case STATE.JUMP: {
        if (input.left) f.vx = -WALK_SPEED;
        else if (input.right) f.vx = WALK_SPEED;
        if (input.jab && !f.airAttackUsed) {
          f.airAttackUsed = true;
          f.tryStartMove('air');
        }
        break;
      }
      case STATE.CROUCH: {
        if (wantsSweep) {
          f.tryStartMove('sweep');
          break;
        }
        if (input.special && f.meter >= 50) {
          f.tryStartMove('special');
          sfx.special();
          break;
        }
        if (!input.crouch && !input.block) {
          f.setState(STATE.IDLE);
        }
        break;
      }
      case STATE.BLOCK: {
        if (wantsSweep) {
          f.tryStartMove('sweep');
          break;
        }
        if (!input.block && !input.crouch && !(input.left && f.facing === 1) && !(input.right && f.facing === -1)) {
          f.setState(STATE.IDLE);
        }
        break;
      }
      case STATE.ATTACK: {
        if (f.moveKind === 'special' && f.move && f.stateT === f.move.startup) {
          this.spawnProjectile(f);
        }
        if (f.attackActive && !f.hasHit) this.tryMeleeHit(f, foe);
        if (f.attackDone) {
          f.move = null;
          f.moveKind = null;
          f.setState(f.onGround ? STATE.IDLE : STATE.JUMP);
        }
        break;
      }
      case STATE.HIT:
      case STATE.BLOCKSTUN: {
        f.stunLeft -= 1;
        if (f.stunLeft <= 0) f.setState(STATE.IDLE);
        break;
      }
      case STATE.KNOCKDOWN: {
        if (f.onGround) {
          f.stunLeft -= 1;
          if (f.stunLeft <= 0) {
            f.setState(STATE.GETUP);
            f.stunLeft = GETUP_FRAMES;
          }
        }
        break;
      }
      case STATE.GETUP: {
        f.stunLeft -= 1;
        if (f.stunLeft <= 0) f.setState(STATE.IDLE);
        break;
      }
      default:
        break;
    }

    this.integrateMotion(f, 1);
  }

  integrateMotion(f, dt = 1) {
    // Gravity and floor.
    if (!f.onGround || f.vy !== 0) {
      f.vy += GRAVITY * dt;
      f.y -= f.vy * dt;
      if (f.y <= 0) {
        f.y = 0;
        f.vy = 0;
        if (f.state === STATE.JUMP || f.state === STATE.ATTACK) {
          f.airAttackUsed = false;
          f.move = null;
          f.moveKind = null;
          f.setState(STATE.IDLE);
          this.dust(f.x, FLOOR_Y);
        } else if (f.state === STATE.KNOCKDOWN || f.state === STATE.KO) {
          this.dust(f.x, FLOOR_Y);
        }
      }
    }
    f.x += f.vx * dt;
    const groundedSlide = f.state === STATE.HIT || f.state === STATE.BLOCKSTUN || f.state === STATE.KNOCKDOWN || f.state === STATE.KO;
    const damp = (f.onGround && !groundedSlide) ? 0.6 : 0.88;
    f.vx *= dt === 1 ? damp : Math.pow(damp, dt);
    if (Math.abs(f.vx) < 0.05) f.vx = 0;
    f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
  }

  separateBodies() {
    const a = this.p1;
    const b = this.p2;
    if (!a.onGround || !b.onGround) return;
    const overlap = (a.width / 2 + b.width / 2) - Math.abs(a.x - b.x);
    if (overlap <= 0) return;
    const push = overlap / 2;
    const dir = a.x < b.x ? -1 : 1;
    a.x = Math.max(STAGE_LEFT, a.x + dir * push);
    b.x = Math.min(STAGE_RIGHT, b.x - dir * push);
  }

  /** The live hitbox of an attacking fighter, in screen pixels. */
  attackBox(f) {
    const front = f.x + f.facing * (f.width / 2);
    if (f.moveKind === 'sweep') {
      return {
        x: f.facing === 1 ? front : front - f.move.range,
        y: FLOOR_Y - f.y - 44,
        w: f.move.range,
        h: 40,
      };
    }
    const top = FLOOR_Y - f.y - FIGHTER_H;
    return {
      x: f.facing === 1 ? front : front - f.move.range,
      y: top + 18,
      w: f.move.range,
      h: FIGHTER_H - 30,
    };
  }

  boxesHit(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  tryMeleeHit(att, def) {
    if (def.invulnerable) return;
    const box = this.attackBox(att);
    const hurt = def.hurtbox();
    const hb = { x: hurt.x, y: FLOOR_Y - def.y - def.height, w: hurt.w, h: def.height };
    if (!this.boxesHit(box, hb)) return;
    att.hasHit = true;
    const facingAttacker = def.facing * (att.x - def.x) > 0;
    const blocked = facingAttacker && (att.move.kind === 'sweep' ? def.state === STATE.CROUCH : def.blocking);
    this.applyHit(att, def, att.move, blocked, box.x + (att.facing === 1 ? box.w : 0));
  }

  applyHit(att, def, move, blocked, hitX) {
    const hitY = move.kind === 'sweep' ? FLOOR_Y - def.y - 24 : FLOOR_Y - def.y - def.height * 0.6;
    if (blocked) {
      const chip = CHIP[move.kind] ?? 0;
      def.takeBlock(chip, move.knockback, move.blockstun);
      this.sparks(hitX, hitY, '#9df2ff', 6);
      sfx.block();
      att.addMeter(2);
      def.addMeter(3);
      return;
    }
    def.takeHit(move.damage, att.facing * move.knockback, move.hitstun, move.launch === true, move.knockdown === true);
    att.combo += 1;
    att.comboT = 90;
    att.addMeter(move.meter);
    def.addMeter(4);
    this.hitstop = HITSTOP[move.kind] ?? 4;
    this.shake = HIT_SHAKE[move.kind] ?? 4;
    const sparkColor = att.charId === 'ember' ? '#ffb347' : '#7fe3ff';
    this.sparks(hitX, hitY, sparkColor, HIT_SPARKS[move.kind] ?? 12, HIT_POWER[move.kind] ?? 1);
    if (move.knockdown) this.dust(def.x, FLOOR_Y);
    this.floater(hitX, hitY - 26, `-${move.damage}`, '#ffffff');
    if (att.combo >= 2) this.floater(att.x, FLOOR_Y - FIGHTER_H - 44, `${att.combo} HITS`, '#ffd23e');
    if (move.kind === 'heavy') sfx.heavy();
    else if (move.kind === 'sweep') sfx.sweep();
    else sfx.jab();
    if (def.health <= 0 && this.phase === 'fight') this.finishRound(att, def);
  }

  spawnProjectile(f) {
    const spec = f.move.projectile;
    this.projectiles.push({
      x: f.x + f.facing * (f.width / 2 + spec.radius),
      y: FLOOR_Y - f.y - 78,
      vx: f.facing * spec.speed,
      owner: f,
      damage: spec.damage,
      radius: spec.radius,
      knockback: spec.knockback,
      hitstun: spec.hitstun,
      blockstun: spec.blockstun,
      kind: 'special',
      charId: f.charId,
      dead: false,
    });
  }

  updateProjectiles(dt = 1) {
    for (const p of this.projectiles) {
      p.x += p.vx * dt;
      if (p.x < -40 || p.x > VIEW_W + 40) p.dead = true;
    }
    // Opposing bolts cancel each other in a mid-air clash burst.
    for (let i = 0; i < this.projectiles.length; i += 1) {
      for (let j = i + 1; j < this.projectiles.length; j += 1) {
        const a = this.projectiles[i];
        const b = this.projectiles[j];
        if (a.dead || b.dead || a.owner === b.owner) continue;
        if (Math.abs(a.x - b.x) < a.radius + b.radius && Math.abs(a.y - b.y) < 40) {
          this.resolveProjectileClash(a, b);
        }
      }
    }
    for (const p of this.projectiles) {
      if (p.dead) continue;
      const def = p.owner === this.p1 ? this.p2 : this.p1;
      if (def.invulnerable) continue;
      const hurt = def.hurtbox();
      const hb = { x: hurt.x, y: FLOOR_Y - def.y - def.height, w: hurt.w, h: def.height };
      if (p.x + p.radius > hb.x && p.x - p.radius < hb.x + hb.w && p.y > hb.y && p.y < hb.y + hb.h) {
        p.dead = true;
        const blocked = def.blocking && def.facing * (p.owner.x - def.x) > 0;
        const move = { kind: 'special', damage: p.damage, knockback: p.knockback, hitstun: p.hitstun, blockstun: p.blockstun, meter: 6, launch: false };
        this.applyHit(p.owner, def, move, blocked, p.x);
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  /** Cancel opposing projectiles in mid-air and burst dual-element clash sparks. */
  resolveProjectileClash(a, b) {
    a.dead = true;
    b.dead = true;
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    this.sparks(cx, cy, a.charId === 'ember' ? '#ff8c2a' : '#2aa8ff', 11);
    this.sparks(cx, cy, b.charId === 'ember' ? '#ff8c2a' : '#7fe3ff', 11);
    this.sparks(cx, cy, '#ffffff', 12);
    this.hitstop = 5;
    this.shake = 5;
    sfx.clash();
  }

  finishByTimeout() {
    this.timeUp = true;
    const a = this.p1;
    const b = this.p2;
    if (a.health === b.health) {
      this.announce = 'DRAW — ROUND AGAIN';
      this.announceT = 90;
      this.phase = 'end';
      this.phaseT = 0;
      this.koSlowT = 0;
      this.winner = null;
      return;
    }
    const winner = a.health > b.health ? a : b;
    const loser = winner === a ? b : a;
    this.finishRound(winner, loser, true);
  }

  finishRound(winner, loser, byTimeout = false) {
    loser.setState(STATE.KO);
    loser.move = null;
    loser.moveKind = null;
    if (!byTimeout) {
      this.koSlowT = KO_SLOW_FRAMES;
      loser.vy = Math.min(loser.vy, -4.5);
      if (Math.abs(loser.vx) < 3) loser.vx = (loser.x >= winner.x ? 1 : -1) * 5;
    } else {
      this.koSlowT = 0;
    }
    winner.setState(STATE.WIN);
    winner.wins += 1;
    this.winner = winner;
    this.phase = 'end';
    this.phaseT = 0;
    this.announce = byTimeout ? 'TIME UP' : 'K.O.';
    this.announceT = END_FRAMES;
    this.shake = byTimeout ? 8 : 20;
    this.koBurst(loser.x, FLOOR_Y - 78, winner.charId === 'ember' ? '#ff8c2a' : '#7fe3ff');
    sfx.ko();
  }

  /** Multi-layered particle explosion on round K.O. */
  koBurst(x, y, accentColor) {
    this.sparks(x, y, '#ffd23e', 34, 1.65);
    this.sparks(x, y, accentColor, 20, 1.4);
  }

  decayCombos() {
    for (const f of [this.p1, this.p2]) {
      if (f.comboT <= 0) f.combo = 0;
    }
  }

  sparks(x, y, color, count, power = 1) {
    for (let i = 0; i < count; i += 1) {
      const angle = this.rng() * Math.PI * 2;
      const speed = (2.2 + this.rng() * 7.2) * power;
      this.particles.push({
        kind: 'spark', x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1.1,
        life: 14 + Math.floor(this.rng() * 14), max: 28,
        size: (3 + this.rng() * 4.2) * Math.min(1.4, power), color, grav: 0.14,
      });
      if (i % 3 === 0) {
        this.particles.push({
          kind: 'orb', x, y,
          vx: Math.cos(angle) * speed * 0.65, vy: Math.sin(angle) * speed * 0.65 - 0.8,
          life: 16 + Math.floor(this.rng() * 14), max: 30,
          size: (2.8 + this.rng() * 3.5) * Math.min(1.5, power), color: i % 6 === 0 ? '#ffffff' : color, grav: 0.08,
        });
      }
    }
    // A bright star flash and shockwave rings at the impact point, so hits read at a glance.
    this.particles.push({ kind: 'flash', x, y, vx: 0, vy: 0, life: 10, max: 10, size: 38 * power, color: '#ffffff', grav: 0 });
    this.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 16, max: 16, size: 7 * power, color, grav: 0 });
    if (power > 1.15) {
      this.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 12, max: 12, size: 12 * power, color: '#ffffff', grav: 0 });
    }
  }

  dust(x, y) {
    for (let i = 0; i < 6; i += 1) {
      this.particles.push({
        kind: 'dust', x: x + (this.rng() - 0.5) * 40, y: y - 2,
        vx: (this.rng() - 0.5) * 2, vy: -0.4 - this.rng() * 0.8,
        life: 16 + Math.floor(this.rng() * 8), max: 24,
        size: 3 + this.rng() * 4, color: '#c9b18a', grav: -0.02,
      });
    }
  }

  floater(x, y, text, color) {
    this.particles.push({ kind: 'text', x, y, vx: 0, vy: -1.1, life: 40, max: 40, size: 16, color, grav: 0, text });
  }

  updateParticles(dt = 1) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.grav * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
}
