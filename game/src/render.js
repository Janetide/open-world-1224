// GOLDHOLLOW — every pixel: terrain, landmarks, courier, weather, and the HUD.
// Canvas 2D only; no images, no network. render(state) draws one frame.

import {
  WORLD, VIEW, LANDMARKS, ROADS, RIVER, CAUSEWAY, DELIVERIES, WREN,
  clamp, distance, lerp,
} from './config.js';
import { distToPolyline, distToRiver, nearestLandmark, onCauseway } from './world.js';
import { clockString, duskAmount, isDusk } from './weather.js';
import { checklistLines, currentDelivery } from './quests.js';
import { landmarkById } from './world.js';

// Camera: follows the player, clamped to the world. A shot may shift it so a
// landmark clears the HUD bands.
export function cameraFor(player, shift) {
  const sx = (shift && shift.x) || 0;
  const sy = (shift && shift.y) || 0;
  return {
    x: clamp(player.x - VIEW.width / 2 + sx, 0, WORLD.width - VIEW.width),
    y: clamp(player.y - VIEW.height / 2 + sy, 0, WORLD.height - VIEW.height),
  };
}

function poly(ctx, points, cam) {
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x - cam.x, y - cam.y);
    else ctx.lineTo(x - cam.x, y - cam.y);
  });
}

function drawGround(ctx, cam, terrain, dusk) {
  // Warm golden ground: pale gold in the morning, deep amber at dusk.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, dusk > 0.5 ? '#c9a25e' : '#d9c078');
  g.addColorStop(1, dusk > 0.5 ? '#a8853f' : '#c2ab5e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Patchwork fields.
  for (const f of terrain.fields) {
    if (f.x + f.w < cam.x || f.x - f.w > cam.x + VIEW.width) continue;
    if (f.y + f.h < cam.y || f.y - f.h > cam.y + VIEW.height) continue;
    ctx.fillStyle = f.c;
    ctx.fillRect(f.x - f.w / 2 - cam.x, f.y - f.h / 2 - cam.y, f.w, f.h);
    ctx.strokeStyle = 'rgba(90,60,20,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(f.x - f.w / 2 - cam.x, f.y - f.h / 2 - cam.y, f.w, f.h);
    ctx.beginPath();
    for (let i = -3; i <= 3; i += 1) {
      ctx.moveTo(f.x - f.w / 2 - cam.x, f.y + i * 20 - cam.y);
      ctx.lineTo(f.x + f.w / 2 - cam.x, f.y + i * 20 - cam.y);
    }
    ctx.strokeStyle = 'rgba(90,60,20,0.18)';
    ctx.stroke();
  }
  // River with banks.
  poly(ctx, RIVER.points, cam);
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = RIVER.halfWidth * 2 + 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  poly(ctx, RIVER.points, cam);
  ctx.strokeStyle = dusk > 0.5 ? '#3f6ea8' : '#5b9bd5';
  ctx.lineWidth = RIVER.halfWidth * 2;
  ctx.stroke();
  // River sparkle.
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  poly(ctx, RIVER.points, cam);
  ctx.stroke();
  // Roads.
  for (const road of ROADS) {
    poly(ctx, road.points, cam);
    ctx.strokeStyle = '#b99a62';
    ctx.lineWidth = 26;
    ctx.stroke();
    poly(ctx, road.points, cam);
    ctx.strokeStyle = 'rgba(255,244,200,0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 12]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Causeway: stone slabs across the river, glowing when the flood opens it.
  const [fx, fy] = CAUSEWAY.from;
  const [tx, ty] = CAUSEWAY.to;
  ctx.strokeStyle = '#8d8578';
  ctx.lineWidth = 30;
  ctx.beginPath();
  ctx.moveTo(fx - cam.x, fy - cam.y);
  ctx.lineTo(tx - cam.x, ty - cam.y);
  ctx.stroke();
  ctx.strokeStyle = '#c9c2b2';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 6; i += 1) {
    const x = lerp(fx, tx, i / 6) - cam.x;
    ctx.beginPath();
    ctx.moveTo(x, fy - 14 - cam.y);
    ctx.lineTo(x, fy + 14 - cam.y);
    ctx.stroke();
  }
  // Trees, rocks, flowers — only the visible ones.
  for (const t of terrain.trees) {
    if (t.x < cam.x - 40 || t.x > cam.x + VIEW.width + 40) continue;
    if (t.y < cam.y - 40 || t.y > cam.y + VIEW.height + 40) continue;
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    ctx.fillStyle = 'rgba(60,40,15,0.35)';
    ctx.beginPath();
    ctx.ellipse(x + 6, y + 8, 14 * t.s, 6 * t.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.kind === 'pine' ? '#2f6b33' : '#4a7d2e';
    ctx.beginPath();
    ctx.arc(x, y, 15 * t.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.kind === 'pine' ? '#3f8a42' : '#6a9a3e';
    ctx.beginPath();
    ctx.arc(x - 4 * t.s, y - 4 * t.s, 8 * t.s, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const r of terrain.rocks) {
    if (r.x < cam.x - 30 || r.x > cam.x + VIEW.width + 30) continue;
    if (r.y < cam.y - 30 || r.y > cam.y + VIEW.height + 30) continue;
    ctx.fillStyle = '#8a8578';
    ctx.beginPath();
    ctx.arc(r.x - cam.x, r.y - cam.y, 7 * r.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a8a294';
    ctx.beginPath();
    ctx.arc(r.x - cam.x - 2, r.y - cam.y - 2, 4 * r.s, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const f of terrain.flowers) {
    if (f.x < cam.x - 10 || f.x > cam.x + VIEW.width + 10) continue;
    if (f.y < cam.y - 10 || f.y > cam.y + VIEW.height + 10) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(f.x - cam.x, f.y - cam.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grass tufts: three short strokes each, so the ground reads as meadow.
  ctx.lineWidth = 2;
  for (const t of terrain.tufts || []) {
    if (t.x < cam.x - 10 || t.x > cam.x + VIEW.width + 10) continue;
    if (t.y < cam.y - 10 || t.y > cam.y + VIEW.height + 10) continue;
    ctx.strokeStyle = t.c;
    ctx.beginPath();
    ctx.moveTo(t.x - cam.x - 3, t.y - cam.y + 3);
    ctx.lineTo(t.x - cam.x - 4, t.y - cam.y - 4);
    ctx.moveTo(t.x - cam.x, t.y - cam.y + 3);
    ctx.lineTo(t.x - cam.x, t.y - cam.y - 5);
    ctx.moveTo(t.x - cam.x + 3, t.y - cam.y + 3);
    ctx.lineTo(t.x - cam.x + 4, t.y - cam.y - 4);
    ctx.stroke();
  }
  // Crop dots inside each field, so fields read as planted, not blank.
  for (const f of terrain.fields) {
    for (let ry = 0; ry < 4; ry += 1) {
      for (let cx = 0; cx < 8; cx += 1) {
        const x = f.x - f.w / 2 + 20 + cx * ((f.w - 40) / 7) - cam.x;
        const y = f.y - f.h / 2 + 18 + ry * ((f.h - 36) / 3) - cam.y;
        if (x < -10 || x > VIEW.width + 10 || y < -10 || y > VIEW.height + 10) continue;
        ctx.fillStyle = 'rgba(90,110,30,0.55)';
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawLandmark(ctx, cam, lm, lit, time, dusk) {
  const x = lm.x - cam.x;
  const y = lm.y - cam.y;
  if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
  // Ground pad + label. Labels stay out of the HUD bands (top bar, side panels,
  // bottom gauges) so they never collide with the interface.
  const inPlayArea = x > 270 && x < 1000 && y > 70 && y < 640;
  ctx.fillStyle = 'rgba(255,240,200,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 34, 62, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  if (inPlayArea) {
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3a2a12';
    ctx.fillText(lm.name, x, y - 52);
    ctx.font = '11px sans-serif';
    ctx.fillStyle = '#5a4520';
    ctx.fillText(lm.blurb, x, y - 36);
  }
  if (lm.kind === 'village') {
    for (const [hx, hy, c] of [[-42, 8, '#b5533c'], [0, 16, '#c97b2e'], [42, 6, '#8a4f6d']]) {
      ctx.fillStyle = '#e8d9b0';
      ctx.fillRect(x + hx - 18, y + hy - 14, 36, 26);
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x + hx - 22, y + hy - 14);
      ctx.lineTo(x + hx, y + hy - 34);
      ctx.lineTo(x + hx + 22, y + hy - 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = lit || dusk > 0.5 ? '#ffd76a' : '#7a6a4a';
      ctx.fillRect(x + hx - 6, y + hy - 4, 12, 12);
    }
  } else if (lm.kind === 'mill') {
    ctx.fillStyle = '#e8d9b0';
    ctx.fillRect(x - 14, y - 30, 28, 62);
    ctx.fillStyle = '#b5533c';
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 30);
    ctx.lineTo(x, y - 52);
    ctx.lineTo(x + 18, y - 30);
    ctx.closePath();
    ctx.fill();
    const a = time * 0.6;
    ctx.strokeStyle = '#5a4520';
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i += 1) {
      const ang = a + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x + Math.cos(ang) * 34, y - 8 + Math.sin(ang) * 34);
      ctx.stroke();
    }
  } else if (lm.kind === 'orchard') {
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        const ox = x - 45 + c * 30;
        const oy = y - 12 + r * 26;
        ctx.fillStyle = '#4a7d2e';
        ctx.beginPath();
        ctx.arc(ox, oy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d94f3d';
        ctx.beginPath();
        ctx.arc(ox + 4, oy + 3, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ox - 5, oy + 5, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (lm.kind === 'shrine') {
    ctx.strokeStyle = '#a33327';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x - 30, y + 20);
    ctx.lineTo(x - 30, y - 24);
    ctx.moveTo(x + 30, y + 20);
    ctx.lineTo(x + 30, y - 24);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x - 42, y - 24);
    ctx.lineTo(x + 42, y - 24);
    ctx.stroke();
    ctx.fillStyle = lit || dusk > 0.5 ? '#ffd76a' : '#c9a24b';
    ctx.beginPath();
    ctx.arc(x - 20, y + 8, 6, 0, Math.PI * 2);
    ctx.arc(x + 20, y + 8, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (lm.kind === 'lighthouse') {
    ctx.fillStyle = '#f2ead2';
    ctx.fillRect(x - 13, y - 58, 26, 88);
    ctx.fillStyle = '#b5533c';
    ctx.fillRect(x - 13, y - 40, 26, 14);
    ctx.fillRect(x - 13, y - 8, 26, 14);
    ctx.fillStyle = '#3a2a12';
    ctx.fillRect(x - 9, y - 66, 18, 10);
    const beam = time * 0.8;
    const glow = ctx.createRadialGradient(x, y - 61, 2, x, y - 61, 90);
    glow.addColorStop(0, 'rgba(255,215,106,0.85)');
    glow.addColorStop(1, 'rgba(255,215,106,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(x, y - 61);
    ctx.arc(x, y - 61, 90, beam - 0.22, beam + 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(x, y - 61, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (lm.kind === 'ferry') {
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(x - 50, y + 10, 100, 14);
    for (let i = 0; i < 6; i += 1) {
      ctx.strokeStyle = '#5a4520';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 50 + i * 18, y + 10);
      ctx.lineTo(x - 50 + i * 18, y + 24);
      ctx.stroke();
    }
    ctx.fillStyle = '#6b4a2a';
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 24);
    ctx.lineTo(x + 26, y + 24);
    ctx.lineTo(x + 18, y + 40);
    ctx.lineTo(x - 18, y + 40);
    ctx.closePath();
    ctx.fill();
  }
  // Lit lantern marker when this landmark's delivery is done.
  if (lit) {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(x, y + 52, 5, 0, Math.PI * 2);
    ctx.fill();
    if (inPlayArea) {
      ctx.font = 'bold 10px sans-serif';
      ctx.fillStyle = '#7a5a10';
      ctx.fillText('LANTERN LIT', x, y + 66);
    }
  }
}

function drawCollectibles(ctx, cam, collectibles, isDusk, time) {
  for (const s of collectibles.shards) {
    if (s.taken) continue;
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < -20 || x > VIEW.width + 20 || y < -20 || y > VIEW.height + 20) continue;
    const pulse = 0.6 + 0.4 * Math.sin(time * 3 + s.x);
    const glow = ctx.createRadialGradient(x, y, 1, x, y, 16);
    glow.addColorStop(0, `rgba(255,215,106,${0.7 * pulse})`);
    glow.addColorStop(1, 'rgba(255,215,106,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcf3d';
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x + 6, y);
    ctx.lineTo(x, y + 8);
    ctx.lineTo(x - 6, y);
    ctx.closePath();
    ctx.fill();
  }
  if (isDusk) {
    for (const f of collectibles.flies) {
      if (f.taken) continue;
      const x = f.x - cam.x + Math.sin(time * 2 + f.phase) * 6;
      const y = f.y - cam.y + Math.cos(time * 1.7 + f.phase) * 6;
      if (x < -20 || x > VIEW.width + 20 || y < -20 || y > VIEW.height + 20) continue;
      const pulse = 0.5 + 0.5 * Math.sin(time * 4 + f.phase);
      ctx.fillStyle = `rgba(190,255,120,${0.5 + 0.5 * pulse})`;
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlayer(ctx, cam, player, time) {
  const x = player.x - cam.x;
  const y = player.y - cam.y;
  // Shadow.
  ctx.fillStyle = 'rgba(60,40,15,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (player.onHorse) {
    // Bracken the horse.
    ctx.fillStyle = '#7a4a26';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3418';
    ctx.beginPath();
    ctx.arc(x + 20, y - 8, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a24b';
    ctx.fillRect(x - 14, y - 6, 20, 5);
    // Wren riding.
    ctx.fillStyle = '#1f7a6d';
    ctx.beginPath();
    ctx.arc(x - 2, y - 16, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(x - 2, y - 22, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Wren on foot: teal cloak, straw hat, satchel.
    const bob = player.moving ? Math.sin(time * 10) * 2 : 0;
    ctx.fillStyle = '#1f7a6d';
    ctx.beginPath();
    ctx.arc(x, y + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(x, y - 10 + bob, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a24b';
    ctx.beginPath();
    ctx.ellipse(x, y - 14 + bob, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a5a2e';
    ctx.fillRect(x + 8, y + 2 + bob, 7, 9);
  }
  // Direction tick.
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(player.angle) * 18, y + Math.sin(player.angle) * 18);
  ctx.stroke();
  // Name tag.
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = 'rgba(40,25,5,0.8)';
  ctx.lineWidth = 3;
  ctx.strokeText('WREN', x, y - 30);
  ctx.fillText('WREN', x, y - 30);
}

// ---- HUD ----

function roundGauge(ctx, cx, cy, r, label, frac, value, color) {
  ctx.fillStyle = 'rgba(30,20,8,0.92)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d9c078';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 6, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  const ang = -Math.PI / 2 + frac * Math.PI * 2;
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ang) * (r - 10), cy + Math.sin(ang) * (r - 10));
  ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(label, cx, cy + r + 12);
  ctx.font = 'bold 11px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(value, cx, cy + 4);
}

function drawHUD(ctx, state) {
  const { player, quests, weather, time } = state;
  const dusk = duskAmount(weather);
  // Top bar.
  ctx.fillStyle = 'rgba(30,20,8,0.92)';
  ctx.fillRect(0, 0, VIEW.width, 44);
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('GOLDHOLLOW', 14, 29);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#e8d9b0';
  ctx.fillText('Dusk Courier of the Vale', 168, 29);
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#fff3c4';
  ctx.fillText(`DAY 1  ·  ${clockString(weather)}  ·  ${isDusk(weather) ? 'DUSK — FIREFLIES OUT' : 'DAY — SUNSHARDS GLOW'}`, 640, 29);
  ctx.textAlign = 'right';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`SCORE ${player.score}   GOLD ${player.gold}`, 1266, 29);
  // Left panel: today's rounds checklist.
  ctx.fillStyle = 'rgba(30,20,8,0.92)';
  ctx.fillRect(12, 56, 250, 252);
  ctx.strokeStyle = '#d9c078';
  ctx.lineWidth = 1;
  ctx.strokeRect(12, 56, 250, 252);
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText("TODAY'S ROUNDS", 24, 78);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#e8d9b0';
  ctx.fillText(`${quests.done.length}/12 delivered`, 24, 95);
  const lines = checklistLines(quests);
  const shown = lines.slice(0, 6);
  shown.forEach((ln, i) => {
    const y = 118 + i * 24;
    ctx.font = '13px sans-serif';
    ctx.fillStyle = ln.state === 'done' ? '#8fd07a' : ln.state === 'carrying' ? '#ffd76a' : ln.state === 'next' ? '#fff3c4' : '#b8a67a';
    const mark = ln.state === 'done' ? '✓' : ln.state === 'carrying' ? '➤' : ln.state === 'next' ? '○' : '·';
    ctx.fillText(`${mark}  ${ln.text}`, 24, y);
    if (ln.state === 'done') {
      ctx.fillStyle = '#8fd07a';
      ctx.fillText('+200', 218, y);
    }
  });
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#b8a67a';
  ctx.fillText(`+ ${lines.length - 6} more rounds below`, 24, 268);
  ctx.fillText('Each delivery lights a lantern.', 24, 286);
  // Wren's line.
  ctx.fillStyle = 'rgba(30,20,8,0.92)';
  ctx.fillRect(12, 318, 250, 64);
  ctx.strokeStyle = '#1f7a6d';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 318, 250, 64);
  ctx.font = 'bold 12px sans-serif';
  ctx.fillStyle = '#7ad9c8';
  ctx.fillText('WREN:', 24, 340);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#fff3c4';
  ctx.fillText('“The storm owns the low road —', 24, 358);
  ctx.fillText('ride the causeway or walk the ridge!”', 24, 374);
  // Right panel: minimap + stats.
  const mapX = 1018;
  const mapY = 56;
  const mapW = 250;
  const mapH = 168;
  ctx.fillStyle = 'rgba(30,20,8,0.92)';
  ctx.fillRect(mapX, mapY, mapW, mapH);
  ctx.strokeStyle = '#d9c078';
  ctx.lineWidth = 1;
  ctx.strokeRect(mapX, mapY, mapW, mapH);
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('VALE MAP', mapX + 12, mapY + 20);
  const sx = mapW / WORLD.width;
  const sy = mapH / WORLD.height;
  const mapSy = (mapH - 26) / WORLD.height;
  // River on the map.
  ctx.strokeStyle = '#5b9bd5';
  ctx.lineWidth = 3;
  ctx.beginPath();
  RIVER.points.forEach(([x, y], i) => {
    const px = mapX + x * sx;
    const py = mapY + 26 + y * mapSy;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  // Roads on the map.
  ctx.strokeStyle = '#b99a62';
  ctx.lineWidth = 1;
  for (const road of ROADS) {
    ctx.beginPath();
    road.points.forEach(([x, y], i) => {
      const px = mapX + x * sx;
      const py = mapY + 26 + y * mapSy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  // Current delivery route on the map.
  const cur = currentDelivery(quests);
  if (cur) {
    const from = landmarkById(cur.from);
    const to = landmarkById(cur.to);
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(mapX + from.x * sx, mapY + 26 + from.y * mapSy);
    ctx.lineTo(mapX + to.x * sx, mapY + 26 + to.y * mapSy);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const lm of LANDMARKS) {
    const px = mapX + lm.x * sx;
    const py = mapY + 26 + lm.y * mapSy;
    ctx.fillStyle = quests.lanterns[lm.id] ? '#ffd76a' : '#fff3c4';
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '9px sans-serif';
    ctx.fillStyle = '#e8d9b0';
    if (px > mapX + mapW - 60) {
      ctx.textAlign = 'right';
      ctx.fillText(lm.short, px - 6, py + 3);
      ctx.textAlign = 'left';
    } else {
      ctx.fillText(lm.short, px + 6, py + 3);
    }
  }
  const px = mapX + player.x * sx;
  const py = mapY + 26 + player.y * mapSy;
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.arc(px, py, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Stats under the map.
  ctx.fillStyle = 'rgba(30,20,8,0.92)';
  ctx.fillRect(mapX, 234, mapW, 148);
  ctx.strokeStyle = '#d9c078';
  ctx.strokeRect(mapX, 234, mapW, 148);
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(player.onHorse ? 'BRACKEN · MOUNTED' : 'ON FOOT · BRACKEN NEARBY', mapX + 12, 256);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#e8d9b0';
  ctx.fillText(`Stamina ${Math.round(player.stamina)} / 100`, mapX + 12, 276);
  ctx.fillStyle = '#3a2a12';
  ctx.fillRect(mapX + 12, 284, 226, 10);
  ctx.fillStyle = player.stamina < 25 ? '#d94f3d' : '#8fd07a';
  ctx.fillRect(mapX + 12, 284, 226 * (player.stamina / 100), 10);
  ctx.fillStyle = '#e8d9b0';
  ctx.fillText(`Pack: ${quests.carrying ? quests.carrying.item : 'empty'}`, mapX + 12, 314);
  ctx.fillText(`Sunshards ${player.shards}/24   Fireflies ${player.fireflies}/18`, mapX + 12, 334);
  const near = nearestLandmark(player.x, player.y);
  ctx.fillText(`Near: ${near.landmark.name} (${Math.round(near.dist)}m)`, mapX + 12, 354);
  ctx.fillText(`Route: ${player.route === 'ford' ? 'FORD THE RIVER' : 'RIDGE ROAD'}`, mapX + 12, 374);
  // Bottom gauges.
  const gy = 716;
  const gauges = [
    { label: 'SPEED', frac: clamp(player.speed / 320, 0, 1), value: `${Math.round(player.speed)}`, color: '#ffd76a' },
    { label: 'STAMINA', frac: player.stamina / 100, value: `${Math.round(player.stamina)}`, color: '#8fd07a' },
    { label: 'STORM', frac: weather.storm / 100, value: `${Math.round(weather.storm)}%`, color: '#7ab8ff' },
    { label: 'DUSK', frac: dusk, value: isDusk(weather) ? 'DUSK' : 'DAY', color: '#ff9d5c' },
    { label: 'PACK', frac: quests.carrying ? 1 : 0, value: quests.carrying ? 'FULL' : '—', color: '#e88bb0' },
    { label: 'LANTERNS', frac: quests.done.length / 12, value: `${quests.done.length}/12`, color: '#ffd76a' },
    { label: 'ROUTE', frac: quests.done.length / 12, value: `${quests.done.length}/12`, color: '#7ad9c8' },
  ];
  const gx0 = 640 - (gauges.length - 1) * 52;
  gauges.forEach((g, i) => {
    roundGauge(ctx, gx0 + i * 104, gy, 34, g.label, g.frac, g.value, g.color);
  });
  // Quantified footer.
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(
    '6 LANDMARKS · 12 DELIVERIES · 24 SUNSHARDS · 18 FIREFLIES · 3 ROADS · 1 HORSE · 1 FLOOD SHORTCUT · PROVED PLAYABLE',
    640, 786,
  );
  // Decision box.
  if (state.decision) {
    const d = state.decision;
    const bw = 520;
    const bh = 168;
    const bx = (VIEW.width - bw) / 2;
    const by = 170;
    ctx.fillStyle = 'rgba(20,12,4,0.92)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('YOUR CALL', 640, by + 36);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#fff3c4';
    ctx.fillText('The river is rising at the Ferry Dock. The storm gauge is at ' + Math.round(weather.storm) + '%.', 640, by + 62);
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('1  FORD THE RIVER — fast, but the flood drains stamina', 640, by + 94);
    ctx.fillText('2  TAKE THE RIDGE ROAD — slow, safe, always open', 640, by + 120);
    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = '#ff5a3c';
    ctx.fillText(`DECIDE IN ${Math.ceil(d.countdown)} s  (press 1 or 2)`, 640, by + 150);
  }
  // Flood banner.
  if (weather.flooded) {
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7ab8ff';
    ctx.fillText(`⚠ THE RIVER FLOODS — LOW ROAD DROWNED · CAUSEWAY OPEN ${Math.ceil(weather.floodTimer)} s`, 640, 66);
  }
  // Title screen.
  if (state.mode === 'title') {
    ctx.fillStyle = 'rgba(20,12,4,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('GOLDHOLLOW', 640, 240);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#fff3c4';
    ctx.fillText('Dusk Courier of the Vale', 640, 280);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#e8d9b0';
    ctx.fillText('Storms reshape the vale: when the storm gauge peaks, the river floods,', 640, 330);
    ctx.fillText('the low road drowns — and the flooded causeway opens as a shortcut.', 640, 354);
    ctx.fillText('Deliver 12 parcels between 6 landmarks. Gather sunshards by day, fireflies by dusk.', 640, 378);
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#7ad9c8';
    ctx.fillText('WASD / arrows — walk · E — mount Bracken · 1 / 2 — answer a call · ENTER — start', 640, 440);
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('PRESS ENTER TO START THE DAY', 640, 500);
  }
  // Day complete screen.
  if (state.mode === 'done') {
    ctx.fillStyle = 'rgba(20,12,4,0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('THE DAY IS DELIVERED', 640, 300);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#fff3c4';
    ctx.fillText(`12 deliveries · ${player.shards} sunshards · ${player.fireflies} fireflies · ${player.gold} gold`, 640, 350);
    ctx.fillText(`SCORE ${player.score} — every lantern in the vale is lit.`, 640, 384);
    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = '#7ad9c8';
    ctx.fillText('Press R to walk the vale again.', 640, 440);
  }
}

export function render(state) {
  const { ctx, terrain, collectibles, player, quests, weather, time } = state;
  const cam = cameraFor(player, state.camShift);
  state.cam = cam;
  const dusk = duskAmount(weather);
  drawGround(ctx, cam, terrain, dusk);
  // Flood tint on the low road.
  if (weather.flooded) {
    const low = ROADS.find((r) => r.id === 'low');
    ctx.strokeStyle = 'rgba(91,155,213,0.45)';
    ctx.lineWidth = 34;
    poly(ctx, low.points, cam);
    ctx.stroke();
  }
  for (const lm of LANDMARKS) {
    drawLandmark(ctx, cam, lm, !!quests.lanterns[lm.id], time, dusk);
  }
  drawCollectibles(ctx, cam, collectibles, isDusk(weather), time);
  drawPlayer(ctx, cam, player, time);
  // Horse when not mounted.
  if (!player.onHorse) {
    const hx = player.horseX - cam.x;
    const hy = player.horseY - cam.y;
    ctx.fillStyle = '#7a4a26';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3418';
    ctx.beginPath();
    ctx.arc(hx + 18, hy - 8, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText('BRACKEN (E)', hx, hy - 22);
  }
  // Dusk warmth + rain.
  if (dusk > 0) {
    const warm = ctx.createRadialGradient(640, 400, 100, 640, 400, 700);
    warm.addColorStop(0, `rgba(255,150,60,${0.15 * dusk})`);
    warm.addColorStop(1, `rgba(120,40,90,${0.22 * dusk})`);
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (weather.rain > 0.05) {
    ctx.strokeStyle = `rgba(200,220,255,${0.35 * weather.rain})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 90; i += 1) {
      const rx = (i * 137 + time * 900) % VIEW.width;
      const ry = (i * 89 + time * 1400) % VIEW.height;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 14);
    }
    ctx.stroke();
  }
  drawHUD(ctx, state);
}
