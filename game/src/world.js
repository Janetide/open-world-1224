// GOLDHOLLOW — the vale itself: seeded terrain, roads, river, collectibles.
// Pure logic (no DOM), so the autopilot can import it in Node and prove the day.

import {
  WORLD, LANDMARKS, ROADS, RIVER, CAUSEWAY, SUNSHARD_COUNT, FIREFLY_COUNT,
  clamp, distance, makeRng,
} from './config.js';

export function landmarkById(id) {
  return LANDMARKS.find((l) => l.id === id);
}

// Distance from a point to a polyline segment, and the nearest point on it.
export function distToPolyline(x, y, points) {
  let best = Infinity;
  let bestPoint = points[0];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((x - ax) * dx + (y - ay) * dy) / len2;
    t = clamp(t, 0, 1);
    const px = ax + dx * t;
    const py = ay + dy * t;
    const d = distance(x, y, px, py);
    if (d < best) { best = d; bestPoint = [px, py]; }
  }
  return { dist: best, point: bestPoint };
}

export function distToRiver(x, y) {
  return distToPolyline(x, y, RIVER.points).dist;
}

export function onRoad(x, y) {
  let best = null;
  for (const road of ROADS) {
    const d = distToPolyline(x, y, road.points);
    if (d.dist < 46) {
      if (!best || d.dist < best.dist) best = { road, dist: d.dist };
    }
  }
  return best;
}

export function onCauseway(x, y) {
  const d = distToPolyline(x, y, [CAUSEWAY.from, CAUSEWAY.to]);
  return d.dist < 40;
}

// Is this point in the river (and not on the causeway crossing)?
export function inRiver(x, y) {
  if (onCauseway(x, y)) return false;
  return distToRiver(x, y) < RIVER.halfWidth;
}

// Is this point on the floodable low road while the river is flooded?
export function onFloodedRoad(x, y, flooded) {
  if (!flooded) return false;
  const low = ROADS.find((r) => r.id === 'low');
  return distToPolyline(x, y, low.points).dist < 46;
}

// Seeded terrain dressing: trees, rocks, flowers, field patches. Deterministic.
export function buildTerrain(seed) {
  const rng = makeRng(seed);
  const trees = [];
  const rocks = [];
  const flowers = [];
  const fields = [];
  // Forest belts: west hills, north woods, south-east grove.
  const forests = [
    { x: 300, y: 700, rx: 320, ry: 420, n: 90 },
    { x: 2000, y: 300, rx: 420, ry: 260, n: 80 },
    { x: 3200, y: 1900, rx: 300, ry: 280, n: 70 },
    { x: 1700, y: 2200, rx: 380, ry: 160, n: 50 },
  ];
  for (const f of forests) {
    for (let i = 0; i < f.n; i += 1) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng());
      const x = f.x + Math.cos(a) * r * f.rx;
      const y = f.y + Math.sin(a) * r * f.ry;
      if (x < 40 || x > WORLD.width - 40 || y < 40 || y > WORLD.height - 40) continue;
      if (distToRiver(x, y) < 90) continue;
      if (LANDMARKS.some((l) => distance(x, y, l.x, l.y) < 130)) continue;
      trees.push({ x, y, s: 0.8 + rng() * 0.7, kind: rng() < 0.3 ? 'pine' : 'oak' });
    }
  }
  for (let i = 0; i < 60; i += 1) {
    const x = 80 + rng() * (WORLD.width - 160);
    const y = 80 + rng() * (WORLD.height - 160);
    if (distToRiver(x, y) < 80) continue;
    if (LANDMARKS.some((l) => distance(x, y, l.x, l.y) < 120)) continue;
    rocks.push({ x, y, s: 0.6 + rng() * 0.9 });
  }
  for (let i = 0; i < 260; i += 1) {
    const x = 80 + rng() * (WORLD.width - 160);
    const y = 80 + rng() * (WORLD.height - 160);
    if (distToRiver(x, y) < 70) continue;
    flowers.push({ x, y, c: ['#ffd76a', '#ff9d5c', '#e88bb0', '#fff3c4'][Math.floor(rng() * 4)] });
  }
  // Grass tufts scattered across the vale, so no stretch of ground reads empty.
  const tufts = [];
  for (let i = 0; i < 420; i += 1) {
    const x = 60 + rng() * (WORLD.width - 120);
    const y = 60 + rng() * (WORLD.height - 120);
    if (distToRiver(x, y) < 70) continue;
    if (LANDMARKS.some((l) => distance(x, y, l.x, l.y) < 110)) continue;
    tufts.push({ x, y, c: ['#8a9a3e', '#a8a24b', '#7a8a30'][Math.floor(rng() * 3)] });
  }
  // Scattered lone trees outside the forest belts.
  for (let i = 0; i < 110; i += 1) {
    const x = 80 + rng() * (WORLD.width - 160);
    const y = 80 + rng() * (WORLD.height - 160);
    if (distToRiver(x, y) < 90) continue;
    if (LANDMARKS.some((l) => distance(x, y, l.x, l.y) < 130)) continue;
    trees.push({ x, y, s: 0.7 + rng() * 0.6, kind: rng() < 0.5 ? 'pine' : 'oak' });
  }
  // Patchwork fields around the village and mill.
  const fieldSpots = [[850, 2000, 260, 150], [1200, 1750, 240, 140], [1750, 1350, 280, 160], [2600, 1900, 260, 150]];
  for (const [fx, fy, fw, fh] of fieldSpots) {
    fields.push({ x: fx, y: fy, w: fw, h: fh, c: ['#c9a24b', '#b98f3e', '#d4af5e', '#a8853a'][Math.floor(rng() * 4)] });
  }
  return { trees, rocks, flowers, fields, tufts };
}

// Collectibles: sunshards glow by day, fireflies only at dusk. Placed along routes.
export function buildCollectibles(seed) {
  const rng = makeRng(seed + 7);
  const shards = [];
  const flies = [];
  const spots = [];
  for (const road of ROADS) {
    for (let t = 0.08; t < 0.95; t += 0.11) {
      const seg = Math.min(road.points.length - 2, Math.floor(t * (road.points.length - 1)));
      const [ax, ay] = road.points[seg];
      const [bx, by] = road.points[seg + 1];
      const f = (t * (road.points.length - 1)) - seg;
      spots.push([ax + (bx - ax) * f + (rng() - 0.5) * 90, ay + (by - ay) * f + (rng() - 0.5) * 90]);
    }
  }
  for (let i = 0; i < SUNSHARD_COUNT && i < spots.length; i += 1) {
    shards.push({ x: spots[i][0], y: spots[i][1], taken: false });
  }
  for (let i = 0; i < FIREFLY_COUNT; i += 1) {
    const s = spots[(i * 2 + 3) % spots.length];
    flies.push({ x: s[0] + (rng() - 0.5) * 120, y: s[1] + (rng() - 0.5) * 120, taken: false, phase: rng() * Math.PI * 2 });
  }
  return { shards, flies };
}

// Nearest landmark within range, for the "you are here" label.
export function nearestLandmark(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const l of LANDMARKS) {
    const d = distance(x, y, l.x, l.y);
    if (d < bestD) { bestD = d; best = l; }
  }
  return { landmark: best, dist: bestD };
}
