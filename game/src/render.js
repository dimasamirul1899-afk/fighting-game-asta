// Everything the player sees: the dusk rooftop stage, the two duelists drawn
// from code (no image assets), particles, HUD and every screen. The renderer
// reads the game state and never changes it.
import { CHARACTERS, FIGHTER_H, FLOOR_Y, MAX_HEALTH, MAX_METER, STAGES, stageById, VIEW_H, VIEW_W } from './config.js';
import { STATE } from './fighter.js';
import { mulberry32 } from './random.js';

// Deterministic skyline, rooftops, and ambient particles built from fixed seeds.
function seededBuildings(seed, count, minH, maxH) {
  const next = mulberry32(seed);
  const out = [];
  let x = -20;
  for (let i = 0; i < count; i += 1) {
    const w = 34 + next() * 56;
    const h = minH + next() * (maxH - minH);
    const roof = next() < 0.55 ? 'gable' : 'flat';
    const spire = next() < 0.35;
    out.push({ x, w, h, roof, spire, lit: next() });
    x += w + 4 + next() * 14;
  }
  return out;
}

function seededStageParticles(seed, count, kind) {
  const next = mulberry32(seed);
  const out = [];
  for (let i = 0; i < count; i += 1) {
    out.push({
      x0: next() * VIEW_W,
      y0: kind === 'ember' ? FLOOR_Y - next() * 240 : 120 + next() * (FLOOR_Y - 150),
      vx: kind === 'ember' ? (next() - 0.5) * 0.35 : (next() - 0.5) * 0.5,
      vy: kind === 'ember' ? -(0.35 + next() * 0.55) : (next() - 0.5) * 0.2,
      size: kind === 'ember' ? 1.5 + next() * 2 : 2 + next() * 1.8,
      phase: next() * Math.PI * 2,
      color: kind === 'ember' ? (next() < 0.5 ? '#ff8c2a' : '#ffd23e') : '#d8ff8a',
    });
  }
  return out;
}

const DISTANT_ROOFS = seededBuildings(3, 18, 120, 230);
const SKYLINE_FAR = seededBuildings(7, 16, 60, 150);
const SKYLINE_NEAR = seededBuildings(21, 12, 90, 200);
const STAGE_EMBERS = seededStageParticles(101, 22, 'ember');
const STAGE_FIREFLIES = seededStageParticles(202, 16, 'firefly');
const LANTERNS = [120, 250, 480, 700, 850].map((x, i) => ({ x, len: 46 + (i % 3) * 22, hue: i % 2 ? '#ff9d3c' : '#ff5a5a' }));

function seededStars(seed, count) {
  const next = mulberry32(seed);
  const out = [];
  for (let i = 0; i < count; i += 1) {
    out.push({
      x: next() * VIEW_W,
      y: 18 + next() * 210,
      r: 0.8 + next() * 1.4,
      phase: next() * Math.PI * 2,
    });
  }
  return out;
}

const MARKET_STARS = seededStars(404, 42);
const MARKET_MOTES = seededStageParticles(505, 24, 'ember');
const MARKET_STALLS = [
  { x: 40, w: 184, h: 158, awningA: '#b82a3a', awningB: '#f2dfb3', glow: '#ffbe55', label: 'NOODLES' },
  { x: 248, w: 176, h: 146, awningA: '#1c7c7a', awningB: '#e8e4c8', glow: '#66f2d5', label: 'TEA' },
  { x: 526, w: 186, h: 154, awningA: '#c45b22', awningB: '#f5dfb8', glow: '#ffd25a', label: 'LANTERNS' },
  { x: 734, w: 186, h: 162, awningA: '#2c5b8c', awningB: '#dbe8f5', glow: '#84d8ff', label: 'CHARMS' },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawRoofSilhouette(ctx, b, fill) {
  const topY = FLOOR_Y - b.h;
  ctx.fillStyle = fill;
  ctx.fillRect(b.x, topY, b.w, b.h);
  if (b.roof === 'gable') {
    ctx.beginPath();
    ctx.moveTo(b.x - 5, topY + 2);
    ctx.lineTo(b.x + b.w / 2, topY - 16);
    ctx.lineTo(b.x + b.w + 5, topY + 2);
    ctx.closePath();
    ctx.fill();
  }
  if (b.spire) {
    ctx.fillRect(b.x + b.w * 0.5 - 1.5, topY - 26, 3, 14);
  }
}

function drawStageAmbience(ctx, frame) {
  for (const e of STAGE_EMBERS) {
    const span = 260;
    const rawY = ((FLOOR_Y - e.y0) - frame * e.vy) % span;
    const y = FLOOR_Y - ((rawY + span) % span);
    const x = ((e.x0 + frame * e.vx + Math.sin(frame * 0.05 + e.phase) * 10) % VIEW_W + VIEW_W) % VIEW_W;
    const fade = Math.max(0, 1 - (FLOOR_Y - y) / span);
    ctx.globalAlpha = 0.45 + fade * 0.45;
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(x, y, e.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const f of STAGE_FIREFLIES) {
    const x = ((f.x0 + frame * f.vx + Math.sin(frame * 0.03 + f.phase) * 18) % VIEW_W + VIEW_W) % VIEW_W;
    const y = f.y0 + Math.cos(frame * 0.04 + f.phase) * 12;
    const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(frame * 0.09 + f.phase));
    ctx.globalAlpha = pulse * 0.4;
    ctx.fillStyle = '#d8ff8a';
    ctx.beginPath();
    ctx.arc(x, y, f.size * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fff9c4';
    ctx.beginPath();
    ctx.arc(x, y, f.size * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSkyAndCelestials(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, '#241536');
  sky.addColorStop(0.55, '#6e2b4e');
  sky.addColorStop(0.85, '#e2603a');
  sky.addColorStop(1, '#ffb347');
  ctx.fillStyle = sky;
  ctx.fillRect(-30, -30, VIEW_W + 60, FLOOR_Y + 34);
  // Twilight moon high on the left sky.
  const moonGlow = ctx.createRadialGradient(196, 86, 12, 196, 86, 78);
  moonGlow.addColorStop(0, 'rgba(235, 240, 255, 0.55)');
  moonGlow.addColorStop(0.5, 'rgba(200, 210, 248, 0.18)');
  moonGlow.addColorStop(1, 'rgba(180, 190, 240, 0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(196, 86, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eef2ff';
  ctx.beginPath();
  ctx.arc(196, 86, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(130, 140, 180, 0.25)';
  ctx.beginPath();
  ctx.arc(189, 80, 6, 0, Math.PI * 2);
  ctx.arc(204, 93, 4, 0, Math.PI * 2);
  ctx.fill();
  // Low sun on the right horizon.
  const sun = ctx.createRadialGradient(716, 128, 8, 716, 128, 90);
  sun.addColorStop(0, 'rgba(255, 236, 180, 0.95)');
  sun.addColorStop(0.4, 'rgba(255, 190, 90, 0.55)');
  sun.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(600, 20, 240, 220);
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath();
  ctx.arc(716, 128, 34, 0, Math.PI * 2);
  ctx.fill();
}

function drawSkylineLayers(ctx) {
  for (const b of DISTANT_ROOFS) drawRoofSilhouette(ctx, b, '#4b284d');
  ctx.fillStyle = '#3a2140';
  for (const b of SKYLINE_FAR) ctx.fillRect(b.x, FLOOR_Y - b.h, b.w, b.h);
  for (const b of SKYLINE_NEAR) {
    drawRoofSilhouette(ctx, b, '#2a1630');
    ctx.fillStyle = 'rgba(255, 205, 110, 0.75)';
    for (let wy = FLOOR_Y - b.h + 12; wy < FLOOR_Y - 14; wy += 22) {
      if (((wy * 7 + b.x) % 13) < 6) ctx.fillRect(b.x + 6, wy, 5, 7);
    }
  }
}

function drawLanterns(ctx, frame) {
  for (const l of LANTERNS) {
    const sway = Math.sin(frame / 55 + l.x) * 5;
    const flicker = 0.85 + 0.14 * Math.sin(frame * 0.23 + l.x * 0.13) + 0.08 * Math.cos(frame * 0.41 + l.x);
    const topX = l.x + sway * 0.4;
    const botX = l.x + sway;
    ctx.strokeStyle = '#1c1024';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(topX, 0);
    ctx.lineTo(botX, l.len);
    ctx.stroke();
    const glowR = 36 * flicker;
    const glow = ctx.createRadialGradient(botX, l.len + 12, 2, botX, l.len + 12, glowR);
    glow.addColorStop(0, `rgba(255, 188, 90, ${(0.56 * flicker).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255, 170, 70, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(botX, l.len + 12, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = l.hue;
    ctx.beginPath();
    ctx.ellipse(botX, l.len + 12, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a1f1f';
    ctx.fillRect(botX - 11, l.len + 2, 22, 4);
    ctx.fillRect(botX - 11, l.len + 22, 22, 4);
  }
}

function drawRooftopAndTorches(ctx, frame) {
  ctx.fillStyle = '#4a2c17';
  ctx.fillRect(-30, FLOOR_Y, VIEW_W + 60, VIEW_H - FLOOR_Y + 30);
  ctx.fillStyle = '#6b4423';
  for (let x = 0; x < VIEW_W; x += 96) ctx.fillRect(x, FLOOR_Y, 3, VIEW_H - FLOOR_Y);
  ctx.fillStyle = '#8a5a2e';
  ctx.fillRect(-30, FLOOR_Y, VIEW_W + 60, 6);
  ctx.fillStyle = 'rgba(255, 200, 120, 0.16)';
  ctx.fillRect(-30, FLOOR_Y + 6, VIEW_W + 60, 3);
  for (const tx of [46, VIEW_W - 46]) {
    const fl = 12 + Math.sin(frame / 6 + tx) * 3;
    const tGlow = ctx.createRadialGradient(tx, FLOOR_Y - 28, 2, tx, FLOOR_Y - 28, 30 + fl * 0.8);
    tGlow.addColorStop(0, 'rgba(255, 165, 60, 0.45)');
    tGlow.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = tGlow;
    ctx.beginPath();
    ctx.arc(tx, FLOOR_Y - 28, 30 + fl * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2210';
    ctx.fillRect(tx - 4, FLOOR_Y - 26, 8, 26);
    ctx.fillStyle = '#ff8c2a';
    ctx.beginPath();
    ctx.moveTo(tx, FLOOR_Y - 26 - fl);
    ctx.quadraticCurveTo(tx + 9, FLOOR_Y - 30, tx, FLOOR_Y - 18);
    ctx.quadraticCurveTo(tx - 9, FLOOR_Y - 30, tx, FLOOR_Y - 26 - fl);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(tx, FLOOR_Y - 28, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMarketSky(ctx, frame) {
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, '#070b1c');
  sky.addColorStop(0.5, '#10203b');
  sky.addColorStop(0.85, '#183652');
  sky.addColorStop(1, '#244a63');
  ctx.fillStyle = sky;
  ctx.fillRect(-30, -30, VIEW_W + 60, FLOOR_Y + 34);
  for (const s of MARKET_STARS) {
    const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(frame * 0.06 + s.phase));
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#dceaff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Pale silver-cyan crescent moon on the upper right.
  const mx = 770;
  const my = 78;
  const halo = ctx.createRadialGradient(mx, my, 10, mx, my, 74);
  halo.addColorStop(0, 'rgba(170, 235, 255, 0.42)');
  halo.addColorStop(1, 'rgba(100, 180, 220, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(mx, my, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e4f6ff';
  ctx.beginPath();
  ctx.arc(mx, my, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0c1830';
  ctx.beginPath();
  ctx.arc(mx + 9, my - 5, 21, 0, Math.PI * 2);
  ctx.fill();
}

function drawMarketStalls(ctx, frame) {
  // Distant market silhouettes behind the alley.
  ctx.fillStyle = '#0d1a2e';
  for (const b of SKYLINE_FAR) ctx.fillRect(b.x, FLOOR_Y - b.h * 1.3 - 60, b.w + 10, b.h * 1.3 + 60);

  for (const st of MARKET_STALLS) {
    const topY = FLOOR_Y - st.h;
    // Wooden stall interior and warm back-glow.
    ctx.fillStyle = '#141926';
    ctx.fillRect(st.x, topY + 26, st.w, st.h - 26);
    const stallGlow = ctx.createRadialGradient(st.x + st.w / 2, FLOOR_Y - 56, 8, st.x + st.w / 2, FLOOR_Y - 56, st.w * 0.62);
    stallGlow.addColorStop(0, st.glow);
    stallGlow.addColorStop(1, 'rgba(16, 24, 38, 0)');
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = stallGlow;
    ctx.fillRect(st.x, topY + 26, st.w, st.h - 26);
    ctx.globalAlpha = 1;

    // Stall counter and hanging wares silhouettes.
    ctx.fillStyle = '#2d1c16';
    ctx.fillRect(st.x + 8, FLOOR_Y - 46, st.w - 16, 46);
    ctx.fillStyle = '#472c20';
    ctx.fillRect(st.x + 4, FLOOR_Y - 50, st.w - 8, 6);
    ctx.fillStyle = '#261813';
    ctx.fillRect(st.x + 4, topY + 26, 8, st.h - 26);
    ctx.fillRect(st.x + st.w - 12, topY + 26, 8, st.h - 26);

    // Striped slanted awning.
    const stripes = 6;
    const sw = st.w / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? st.awningA : st.awningB;
      ctx.beginPath();
      ctx.moveTo(st.x + i * sw, topY + 26);
      ctx.lineTo(st.x + (i + 1) * sw, topY + 26);
      ctx.lineTo(st.x + (i + 1) * sw + 4, topY);
      ctx.lineTo(st.x + i * sw + 4, topY);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(st.x + (i + 0.5) * sw, topY + 26, sw * 0.5, 0, Math.PI);
      ctx.fill();
    }

    // Small glowing signboard hanging under the eaves.
    const bx = st.x + st.w * 0.5;
    const by = topY + 46 + Math.sin(frame * 0.04 + st.x) * 1.2;
    ctx.fillStyle = '#1b141a';
    roundRect(ctx, bx - 32, by - 10, 64, 18, 4);
    ctx.fill();
    ctx.strokeStyle = st.glow;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = st.glow;
    ctx.font = 'bold 9px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(st.label, bx, by + 2);
  }
}

function drawMarketLanternGarlands(ctx, frame) {
  const strings = [
    { x0: -10, y0: 108, x1: 495, y1: 142, sag: 28, count: 6 },
    { x0: 465, y0: 142, x1: VIEW_W + 10, y1: 108, sag: 28, count: 6 },
  ];
  const palette = ['#ff6b4a', '#ffd23e', '#4fe3c1', '#ff9d3c'];
  for (let sIdx = 0; sIdx < strings.length; sIdx += 1) {
    const s = strings[sIdx];
    ctx.strokeStyle = '#0e1320';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x0, s.y0);
    ctx.quadraticCurveTo((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2 + s.sag, s.x1, s.y1);
    ctx.stroke();
    for (let i = 1; i <= s.count; i += 1) {
      const t = i / (s.count + 1);
      const mt = 1 - t;
      const cx = (s.x0 + s.x1) / 2;
      const cy = (s.y0 + s.y1) / 2 + s.sag;
      const lx = mt * mt * s.x0 + 2 * mt * t * cx + t * t * s.x1;
      const ly = mt * mt * s.y0 + 2 * mt * t * cy + t * t * s.y1 + 14;
      const sway = Math.sin(frame / 48 + i + sIdx * 3) * 3;
      const hue = palette[(i + sIdx) % palette.length];
      const pulse = 0.86 + 0.14 * Math.sin(frame * 0.18 + i * 1.7);
      const glow = ctx.createRadialGradient(lx + sway, ly, 2, lx + sway, ly, 28 * pulse);
      glow.addColorStop(0, hue);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = 0.34 * pulse;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx + sway, ly, 28 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = hue;
      roundRect(ctx, lx + sway - 8, ly - 11, 16, 22, 6);
      ctx.fill();
      ctx.fillStyle = '#1d1424';
      ctx.fillRect(lx + sway - 7, ly - 12, 14, 3);
      ctx.fillRect(lx + sway - 7, ly + 9, 14, 3);
      // Tassel.
      ctx.strokeStyle = hue;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lx + sway, ly + 12);
      ctx.lineTo(lx + sway * 1.3, ly + 20);
      ctx.stroke();
    }
  }
}

function drawMarketCobblesAndPosts(ctx, frame) {
  // Wet stone walkway floor.
  ctx.fillStyle = '#182234';
  ctx.fillRect(-30, FLOOR_Y, VIEW_W + 60, VIEW_H - FLOOR_Y + 30);
  ctx.fillStyle = '#26354d';
  ctx.fillRect(-30, FLOOR_Y, VIEW_W + 60, 7);
  // Subtle wet lantern reflections on the stones.
  const refColors = ['rgba(255, 190, 85, 0.14)', 'rgba(79, 227, 193, 0.14)', 'rgba(255, 107, 74, 0.12)'];
  for (let i = 0; i < 6; i += 1) {
    const rx = 90 + i * 155;
    ctx.fillStyle = refColors[i % refColors.length];
    ctx.beginPath();
    ctx.ellipse(rx, FLOOR_Y + 34, 48, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#0f1624';
  for (let x = 0; x < VIEW_W; x += 64) ctx.fillRect(x, FLOOR_Y + 7, 2, VIEW_H - FLOOR_Y);
  ctx.fillRect(-30, FLOOR_Y + 36, VIEW_W + 60, 2);

  // Market stone lantern posts at stage bounds.
  for (const tx of [46, VIEW_W - 46]) {
    const pulse = 0.85 + 0.15 * Math.sin(frame / 7 + tx);
    const glow = ctx.createRadialGradient(tx, FLOOR_Y - 34, 3, tx, FLOOR_Y - 34, 38 * pulse);
    glow.addColorStop(0, 'rgba(79, 227, 193, 0.45)');
    glow.addColorStop(1, 'rgba(79, 227, 193, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(tx, FLOOR_Y - 34, 38 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c394f';
    ctx.fillRect(tx - 6, FLOOR_Y - 26, 12, 26);
    ctx.fillRect(tx - 10, FLOOR_Y - 46, 20, 20);
    ctx.fillStyle = '#66f2d5';
    ctx.fillRect(tx - 5, FLOOR_Y - 42, 10, 12);
    ctx.fillStyle = '#1b2434';
    ctx.beginPath();
    ctx.moveTo(tx - 15, FLOOR_Y - 46);
    ctx.lineTo(tx, FLOOR_Y - 58);
    ctx.lineTo(tx + 15, FLOOR_Y - 46);
    ctx.closePath();
    ctx.fill();
  }
  // Floating warm & teal night motes.
  for (let i = 0; i < MARKET_MOTES.length; i += 1) {
    const e = MARKET_MOTES[i];
    const span = 240;
    const rawY = ((FLOOR_Y - e.y0) - frame * e.vy) % span;
    const y = FLOOR_Y - ((rawY + span) % span);
    const x = ((e.x0 + frame * e.vx + Math.sin(frame * 0.04 + e.phase) * 12) % VIEW_W + VIEW_W) % VIEW_W;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = i % 2 === 0 ? '#66f2d5' : '#ffd25a';
    ctx.beginPath();
    ctx.arc(x, y, e.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNightMarketStage(ctx, frame) {
  drawMarketSky(ctx, frame);
  drawMarketStalls(ctx, frame);
  drawMarketLanternGarlands(ctx, frame);
  drawMarketCobblesAndPosts(ctx, frame);
}

function drawStage(ctx, frame, stageId = 'rooftop') {
  if (stageId === 'market') {
    drawNightMarketStage(ctx, frame);
    return;
  }
  drawSkyAndCelestials(ctx);
  drawSkylineLayers(ctx);
  drawLanterns(ctx, frame);
  drawRooftopAndTorches(ctx, frame);
  drawStageAmbience(ctx, frame);
}

/** Limb as a thick line with a round cap. */
function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawFlatKoPose(ctx, c) {
  ctx.fillStyle = c.dark;
  roundRect(ctx, -52, -14, 104, 26, 12);
  ctx.fill();
  ctx.fillStyle = c.main;
  roundRect(ctx, -46, -26, 62, 22, 10);
  ctx.fill();
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(34, -16, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.hair;
  ctx.beginPath();
  ctx.arc(30, -22, 10, Math.PI, 0);
  ctx.fill();
}

function drawKnockdownPose(ctx, c, frame) {
  ctx.fillStyle = c.dark;
  limb(ctx, -18, -10, 14, -22, 9, c.dark);
  limb(ctx, 14, -22, 26, -4, 9, c.dark);
  limb(ctx, -18, -10, 18, -8, 9, c.dark);
  ctx.fillStyle = c.main;
  roundRect(ctx, -44, -24, 42, 18, 8);
  ctx.fill();
  ctx.fillStyle = c.skin;
  limb(ctx, -28, -16, -48, -6, 7, c.skin);
  ctx.beginPath();
  ctx.arc(-44, -28, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.hair;
  ctx.beginPath();
  ctx.arc(-46, -33, 9, Math.PI, 0);
  ctx.fill();
  for (let s = 0; s < 2; s += 1) {
    const a = frame * 0.2 + s * Math.PI;
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(-42 + Math.cos(a) * 12, -46 + Math.sin(a) * 4, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFighterLegs(ctx, f, c, frame, hipY, crouched, sweeping) {
  const stepPhase = f.state === STATE.WALK ? Math.sin(frame / 5) * 10 : 0;
  const legSpread = crouched ? 16 : 12;
  ctx.fillStyle = c.dark;
  if (sweeping) {
    const kickReach = f.attackActive ? 54 : 26;
    limb(ctx, -4, hipY, -16, 0, 9, c.dark);
    limb(ctx, 4, hipY, kickReach, -5, 9, c.dark);
    ctx.fillStyle = '#241a12';
    ctx.fillRect(-23, -7, 16, 7);
    ctx.fillRect(kickReach - 6, -10, 15, 7);
    if (f.attackActive) {
      ctx.strokeStyle = f.charId === 'ember' ? 'rgba(255, 179, 71, 0.85)' : 'rgba(127, 227, 255, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(10, -10, 48, -0.25, 0.35);
      ctx.stroke();
    }
    return;
  }
  limb(ctx, 0, hipY, -legSpread + stepPhase, 0, 9, c.dark);
  limb(ctx, 0, hipY, legSpread - stepPhase, 0, 9, c.dark);
  ctx.fillStyle = '#241a12';
  ctx.fillRect(-legSpread + stepPhase - 7, -7, 16, 7);
  ctx.fillRect(legSpread - stepPhase - 7, -7, 16, 7);
}

/** One duelist, drawn facing right in local space; the caller flips for P2. */
function drawFighter(ctx, f, frame) {
  const c = CHARACTERS[f.charId];
  const bob = f.state === STATE.IDLE || f.state === STATE.WALK ? Math.sin((frame + f.id * 13) / 14) * 2 : 0;
  const sweeping = f.state === STATE.ATTACK && f.moveKind === 'sweep';
  const crouched = f.state === STATE.CROUCH || sweeping || f.state === STATE.GETUP;
  const hipY = (crouched ? -36 : -56) + bob * 0.4;
  const shoulderY = hipY - (crouched ? 26 : 36);
  const headY = shoulderY - 20;

  ctx.save();
  ctx.translate(f.x, FLOOR_Y - f.y);
  // The figure is drawn at 112 tall and scaled to the fighter's height.
  const figureScale = FIGHTER_H / 112;
  ctx.scale(f.facing * figureScale, figureScale);

  if (f.state === STATE.KO) {
    if (f.onGround) {
      drawFlatKoPose(ctx, c);
      ctx.restore();
      return;
    }
    ctx.translate(0, -48);
    ctx.rotate(-0.65);
    ctx.translate(0, 48);
  }
  if (f.state === STATE.KNOCKDOWN) {
    drawKnockdownPose(ctx, c, frame);
    ctx.restore();
    return;
  }

  drawFighterLegs(ctx, f, c, frame, hipY, crouched, sweeping);
  // Torso: a gi top with a belt and the fighter's trim.
  ctx.fillStyle = c.main;
  ctx.beginPath();
  ctx.moveTo(-13, hipY);
  ctx.lineTo(13, hipY);
  ctx.lineTo(10, shoulderY + 4);
  ctx.lineTo(-10, shoulderY + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.fillRect(-13, hipY - 6, 26, 5);
  // Sash trailing behind (Ember) / scarf (Tide): a flowing ribbon.
  const wave = Math.sin(frame / 9 + f.id) * 6;
  ctx.fillStyle = c.light;
  ctx.beginPath();
  ctx.moveTo(-10, shoulderY + 8);
  ctx.quadraticCurveTo(-30, shoulderY + 14 + wave, -44, shoulderY + 6 + wave);
  ctx.quadraticCurveTo(-28, shoulderY + 22 + wave, -10, shoulderY + 16);
  ctx.closePath();
  ctx.fill();
  // Head.
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(2, headY, 12, 0, Math.PI * 2);
  ctx.fill();
  // Hair: Ember's spikes, Tide's swept band.
  ctx.fillStyle = c.hair;
  if (f.charId === 'ember') {
    ctx.beginPath();
    ctx.moveTo(-10, headY - 4);
    ctx.lineTo(-16, headY - 18);
    ctx.lineTo(-6, headY - 12);
    ctx.lineTo(-2, headY - 22);
    ctx.lineTo(4, headY - 12);
    ctx.lineTo(12, headY - 18);
    ctx.lineTo(12, headY - 2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(2, headY - 4, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-10, headY - 6, 24, 4);
    ctx.fillStyle = c.accent;
    ctx.fillRect(10, headY - 6, 12, 4);
  }
  // Eyes: a determined slit facing the foe.
  ctx.fillStyle = '#1c1024';
  ctx.fillRect(7, headY - 2, 4, 2);

  // Arms by pose.
  const shX = 2;
  const shY = shoulderY + 6;
  const skin = c.skin;
  if (f.state === STATE.BLOCK || f.state === STATE.CROUCH) {
    limb(ctx, shX, shY, 20, shY + 2, 8, skin);
    limb(ctx, shX, shY + 6, 18, shY + 12, 8, skin);
    ctx.fillStyle = 'rgba(157, 242, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(24, shY + 6, 16, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === STATE.ATTACK && f.move) {
    if (f.moveKind === 'jab' || f.moveKind === 'air') {
      const reach = f.attackActive ? 40 : 18;
      limb(ctx, shX, shY, shX + reach, shY + 2, 9, skin);
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(shX + reach + 5, shY + 2, 6, 0, Math.PI * 2);
      ctx.fill();
      limb(ctx, shX, shY + 8, 6, shY + 20, 8, skin);
    } else if (f.moveKind === 'heavy') {
      const swing = f.attackActive ? -52 : -18;
      limb(ctx, shX, shY, 26, shY + swing, 10, skin);
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(26, shY + swing, 7, 0, Math.PI * 2);
      ctx.fill();
      if (f.attackActive) {
        ctx.strokeStyle = f.charId === 'ember' ? 'rgba(255, 179, 71, 0.8)' : 'rgba(127, 227, 255, 0.8)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(20, shY - 18, 44, -0.4, 1.2);
        ctx.stroke();
      }
      limb(ctx, shX, shY + 8, 4, shY + 22, 8, skin);
    } else if (f.moveKind === 'sweep') {
      // Brace back with one hand while sweeping low.
      limb(ctx, shX, shY, -18, 0, 8, skin);
      limb(ctx, shX, shY + 6, 16, shY + 12, 8, skin);
    } else {
      // Special: both hands forward, charging glow.
      limb(ctx, shX, shY, 26, shY, 9, skin);
      limb(ctx, shX, shY + 8, 24, shY + 10, 9, skin);
      const glowR = 10 + Math.sin(frame / 3) * 3;
      const glow = ctx.createRadialGradient(34, shY + 4, 2, 34, shY + 4, glowR + 12);
      glow.addColorStop(0, c.light);
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(34, shY + 4, glowR + 12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (f.state === STATE.GETUP) {
    limb(ctx, shX, shY, 16, 0, 8, skin);
    limb(ctx, shX, shY + 6, 18, shY + 2, 8, skin);
  } else if (f.state === STATE.HIT || f.state === STATE.KO) {
    limb(ctx, shX, shY, -14, shY - 14, 8, skin);
    limb(ctx, shX, shY + 8, -10, shY + 22, 8, skin);
  } else if (f.state === STATE.WIN) {
    const raise = Math.sin(frame / 8) * 4;
    limb(ctx, shX, shY, 16, shY - 30 + raise, 9, skin);
    limb(ctx, shX, shY + 8, 10, shY + 20, 8, skin);
  } else {
    // Idle / walk / jump guard: fists up, ready.
    const guard = Math.sin((frame + f.id * 7) / 12) * 2;
    limb(ctx, shX, shY, 18, shY - 6 + guard, 8, skin);
    limb(ctx, shX, shY + 8, 14, shY + 8 + guard, 8, skin);
  }
  ctx.restore();
}

function drawProjectile(ctx, p) {
  const c = CHARACTERS[p.charId];
  const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius + 16);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.35, c.light);
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius + 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.main;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(p.x - 3, p.y - 3, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.max);
    if (p.kind === 'spark') {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - p.vx * 2.8, p.y - p.vy * 2.8);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    } else if (p.kind === 'orb') {
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'flash') {
      // An eight-point star at the impact point.
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3;
      const r = p.size * (0.5 + 0.5 * alpha);
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.moveTo(p.x + Math.cos(a) * r * 0.25, p.y + Math.sin(a) * r * 0.25);
        ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
      }
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size + (p.max - p.life) * 4, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'dust') {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.7;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'text') {
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#1c1024';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
  }
  ctx.globalAlpha = 1;
}

function healthBar(ctx, x, y, w, frac, ghostFrac, alignRight, color) {
  ctx.save();
  if (alignRight) {
    ctx.translate(x + w, y);
    ctx.scale(-1, 1);
  } else {
    ctx.translate(x, y);
  }
  ctx.fillStyle = 'rgba(10, 6, 16, 0.85)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w - 12, 0);
  ctx.lineTo(w, 10);
  ctx.lineTo(w, 20);
  ctx.lineTo(12, 20);
  ctx.lineTo(0, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  const gw = Math.max(0, (w - 16) * ghostFrac);
  ctx.fillRect(8, 4, gw, 12);
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = grad;
  const fw = Math.max(0, (w - 16) * frac);
  ctx.fillRect(8, 4, fw, 12);
  ctx.strokeStyle = '#f5ecd7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w - 12, 0);
  ctx.lineTo(w, 10);
  ctx.lineTo(w, 20);
  ctx.lineTo(12, 20);
  ctx.lineTo(0, 10);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawHUD(ctx, match, ghost) {
  const { p1, p2 } = match;
  const c1 = CHARACTERS[p1.charId];
  const c2 = CHARACTERS[p2.charId];
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5ecd7';
  ctx.fillText(`P1 · ${c1.name}`, 24, 24);
  ctx.textAlign = 'right';
  ctx.fillText(`${c2.name} · P2`, VIEW_W - 24, 24);
  healthBar(ctx, 24, 32, 400, p1.health / MAX_HEALTH, ghost.p1, false, c1.main);
  healthBar(ctx, VIEW_W - 24 - 400, 32, 400, p2.health / MAX_HEALTH, ghost.p2, true, c2.main);
  // Round pips.
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < p1.wins ? '#ffd23e' : 'rgba(245, 236, 215, 0.35)';
    ctx.beginPath();
    ctx.arc(34 + i * 22, 66, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < p2.wins ? '#ffd23e' : 'rgba(245, 236, 215, 0.35)';
    ctx.beginPath();
    ctx.arc(VIEW_W - 34 - i * 22, 66, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Timer.
  ctx.fillStyle = 'rgba(10, 6, 16, 0.85)';
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 46, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f5ecd7';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(match.timerSeconds), VIEW_W / 2, 55);
  // Meters.
  ctx.textAlign = 'left';
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.fillStyle = p1.meter >= 50 ? '#ffd23e' : '#f5ecd7';
  ctx.fillText(p1.meter >= 50 ? 'METER READY — H' : 'METER', 24, 84);
  ctx.textAlign = 'right';
  ctx.fillStyle = p2.meter >= 50 ? '#ffd23e' : '#f5ecd7';
  ctx.fillText(p2.meter >= 50 ? 'METER READY — /' : 'METER', VIEW_W - 24, 84);
  ctx.fillStyle = 'rgba(10, 6, 16, 0.7)';
  ctx.fillRect(24, 88, 180, 8);
  ctx.fillRect(VIEW_W - 204, 88, 180, 8);
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(24, 88, 180 * (p1.meter / MAX_METER), 8);
  ctx.fillStyle = '#7fe3ff';
  ctx.fillRect(VIEW_W - 204 + 180 * (1 - p2.meter / MAX_METER), 88, 180 * (p2.meter / MAX_METER), 8);
  // Combo callouts.
  if (p1.combo >= 2) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(`${p1.combo} HITS!`, 24, 130);
  }
  if (p2.combo >= 2) {
    ctx.textAlign = 'right';
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(`${p2.combo} HITS!`, VIEW_W - 24, 130);
  }
}

function banner(ctx, text, sub, frac) {
  const scale = 0.7 + 0.3 * Math.min(1, frac * 3);
  ctx.save();
  ctx.translate(VIEW_W / 2, 210);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.font = '900 64px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#1c1024';
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(text, 0, 0);
  if (sub) {
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(sub, 0, 36);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, 0, 36);
  }
  ctx.restore();
}

function drawTitle(ctx, frame) {
  ctx.fillStyle = 'rgba(20, 10, 28, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '900 72px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#1c1024';
  ctx.strokeText('EMBER vs TIDE', VIEW_W / 2, 150);
  const grad = ctx.createLinearGradient(VIEW_W / 2 - 260, 0, VIEW_W / 2 + 260, 0);
  grad.addColorStop(0, '#ff5a2a');
  grad.addColorStop(0.5, '#ffd23e');
  grad.addColorStop(1, '#2aa8ff');
  ctx.fillStyle = grad;
  ctx.fillText('EMBER vs TIDE', VIEW_W / 2, 150);
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#f5ecd7';
  ctx.fillText('— LANTERN DUEL —', VIEW_W / 2, 190);
  const blink = Math.sin(frame / 18) > -0.2;
  if (blink) {
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('ENTER — 2 Players', VIEW_W / 2, 260);
    ctx.fillText('C — vs CPU', VIEW_W / 2, 292);
  }
  ctx.font = '15px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#e8dcc0';
  ctx.fillText('P1: A/D move · W jump · S crouch/block · F jab · G heavy · S+G sweep · H special (50 meter)', VIEW_W / 2, 350);
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ crouch/block · , jab · . heavy · ↓+. sweep · / special (50 meter)', VIEW_W / 2, 374);
  ctx.fillText('Best of 3 rounds · 60 seconds a round · First to 2 round wins', VIEW_W / 2, 404);
  ctx.fillStyle = '#c9b18a';
  ctx.fillText('An original game — no borrowed characters, art or music.', VIEW_W / 2, 440);
}

function drawPortrait(ctx, charId, x, y, size, selected, locked) {
  const c = CHARACTERS[charId];
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = selected ? c.main : '#241a30';
  ctx.strokeStyle = selected ? '#ffd23e' : '#5a4a6a';
  ctx.lineWidth = selected ? 5 : 3;
  roundRect(ctx, -size / 2, -size / 2, size, size, 14);
  ctx.fill();
  ctx.stroke();
  // Big head + shoulders portrait.
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(0, -size * 0.08, size * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.hair;
  if (charId === 'ember') {
    ctx.beginPath();
    ctx.moveTo(-size * 0.2, -size * 0.1);
    ctx.lineTo(-size * 0.28, -size * 0.34);
    ctx.lineTo(-size * 0.08, -size * 0.24);
    ctx.lineTo(0, -size * 0.38);
    ctx.lineTo(size * 0.1, -size * 0.24);
    ctx.lineTo(size * 0.22, -size * 0.32);
    ctx.lineTo(size * 0.2, -size * 0.08);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, -size * 0.12, size * 0.2, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-size * 0.2, -size * 0.16, size * 0.4, size * 0.05);
  }
  ctx.fillStyle = c.main;
  ctx.beginPath();
  ctx.moveTo(-size * 0.32, size / 2);
  ctx.lineTo(-size * 0.18, size * 0.12);
  ctx.lineTo(size * 0.18, size * 0.12);
  ctx.lineTo(size * 0.32, size / 2);
  ctx.closePath();
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.round(size * 0.14)}px "Trebuchet MS", sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(c.name, 0, size * 0.42);
  if (locked) {
    ctx.font = `bold ${Math.round(size * 0.09)}px "Trebuchet MS", sans-serif`;
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('LOCKED IN', 0, -size * 0.42);
  }
  ctx.restore();
}

function drawSelect(ctx, select) {
  ctx.fillStyle = 'rgba(14, 10, 24, 0.58)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '900 44px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#1c1024';
  ctx.strokeText('CHOOSE YOUR DUELIST', VIEW_W / 2, 74);
  ctx.fillText('CHOOSE YOUR DUELIST', VIEW_W / 2, 74);
  const ids = ['ember', 'tide'];
  for (let side = 0; side < 2; side += 1) {
    const cx = side === 0 ? 250 : VIEW_W - 250;
    const cursor = select.cursor[side];
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#f5ecd7';
    ctx.fillText(side === 0 ? 'PLAYER 1' : 'PLAYER 2', cx, 120);
    for (let i = 0; i < 2; i += 1) {
      const px = cx + (i === 0 ? -95 : 95);
      drawPortrait(ctx, ids[i], px, 224, 144, cursor === i, select.locked[side] === ids[i]);
    }
    const chosen = CHARACTERS[select.locked[side] ?? ids[cursor]];
    ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
    ctx.fillStyle = chosen.accent;
    ctx.fillText(chosen.fullName, cx, 336);
    ctx.font = '14px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#e8dcc0';
    ctx.fillText(chosen.title, cx, 358);
    ctx.fillText(side === 0 ? 'A/D choose · F lock in' : '←/→ choose · , lock in', cx, 382);
  }

  // Stage selector bar.
  const stageIdx = select.stage ?? 0;
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#f5ecd7';
  ctx.fillText('STAGE (W/S, ↑/↓, or 1/2)', VIEW_W / 2, 424);
  for (let i = 0; i < STAGES.length; i += 1) {
    const st = STAGES[i];
    const active = i === stageIdx;
    const bx = VIEW_W / 2 + (i === 0 ? -155 : 155);
    const by = 468;
    const grad = ctx.createLinearGradient(bx - 130, by - 24, bx + 130, by + 24);
    grad.addColorStop(0, st.skyTop);
    grad.addColorStop(1, st.skyBot);
    ctx.fillStyle = grad;
    roundRect(ctx, bx - 130, by - 26, 260, 52, 10);
    ctx.fill();
    ctx.strokeStyle = active ? '#ffd23e' : '#5a4a6a';
    ctx.lineWidth = active ? 4 : 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.fillStyle = active ? '#ffd23e' : '#ffffff';
    ctx.fillText(`${i + 1}. ${st.name}`, bx, by - 2);
    ctx.font = '12px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#e8dcc0';
    ctx.fillText(st.subtitle, bx, by + 16);
  }
}

function drawWinner(ctx, match, frame) {
  const w = match.winner;
  const c = CHARACTERS[w.charId];
  ctx.fillStyle = 'rgba(20, 10, 28, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '900 64px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#1c1024';
  ctx.strokeText(`${c.name} WINS`, VIEW_W / 2, 200);
  ctx.fillStyle = c.light;
  ctx.fillText(`${c.name} WINS`, VIEW_W / 2, 200);
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#f5ecd7';
  ctx.fillText(`${c.fullName} takes the lantern — ${match.p1.wins} : ${match.p2.wins}`, VIEW_W / 2, 250);
  const blink = Math.sin(frame / 18) > -0.2;
  if (blink) {
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('R — Rematch      ESC — Title', VIEW_W / 2, 320);
  }
}

/** Draw one frame of the whole game. `game` is the state object main.js owns. */
export function drawScene(ctx, game, frame) {
  const stage = stageById(game.match?.stageId ?? STAGES[game.select?.stage ?? 0]?.id);
  ctx.fillStyle = stage.skyTop;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  if (game.match && game.match.shake > 0.5) {
    ctx.translate(Math.sin(frame * 1.9) * game.match.shake * 0.85, Math.cos(frame * 2.7) * game.match.shake * 0.85);
  }
  drawStage(ctx, frame, stage.id);
  if (game.screen === 'title') {
    drawTitle(ctx, frame);
  } else if (game.screen === 'select') {
    drawSelect(ctx, game.select);
  } else if (game.screen === 'fight' || game.screen === 'winner') {
    const m = game.match;
    if (m.phase === 'end' && m.koSlowT > 0) {
      ctx.fillStyle = 'rgba(20, 8, 28, 0.24)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    // Soft shadows ground the fighters on the platform.
    for (const f of [m.p1, m.p2]) {
      const h = Math.max(0, f.y);
      ctx.fillStyle = `rgba(10, 5, 14, ${0.35 - Math.min(0.2, h / 600)})`;
      ctx.beginPath();
      ctx.ellipse(f.x, FLOOR_Y + 8, 34 - Math.min(12, h / 12), 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of m.projectiles) drawProjectile(ctx, p);
    drawFighter(ctx, m.p1, frame);
    drawFighter(ctx, m.p2, frame);
    drawParticles(ctx, m.particles);
    drawHUD(ctx, m, game.ghost);
    if (m.announceT > 0 && m.phase !== 'done') {
      const sub = m.phase === 'intro' ? 'First to 2 round wins' : m.phase === 'end' && m.winner ? `${CHARACTERS[m.winner.charId].name} takes the round` : '';
      const koBoost = m.phase === 'end' && m.koSlowT > 0 ? 1.2 : 1;
      ctx.save();
      if (koBoost !== 1) {
        ctx.translate(VIEW_W / 2, 210);
        ctx.scale(koBoost, koBoost);
        ctx.translate(-VIEW_W / 2, -210);
      }
      banner(ctx, m.announce, sub, 1 - m.announceT / 145);
      ctx.restore();
    }
    if (game.screen === 'winner') drawWinner(ctx, m, frame);
  }
  ctx.restore();
}
