// GOLDHOLLOW — the courier: movement on foot and on horseback, stamina, pickups.
// Pure logic (no DOM), so the autopilot can import it in Node.

import { WORLD, WREN, HORSE, clamp, distance } from './config.js';
import { inRiver, onCauseway, onFloodedRoad, onRoad } from './world.js';

export function makePlayer() {
  return {
    x: 600, y: 1760, angle: -Math.PI / 2,
    speed: 0,
    onHorse: false,
    stamina: WREN.staminaMax,
    horseX: HORSE.x, horseY: HORSE.y,
    score: 0, gold: 0,
    shards: 0, fireflies: 0,
    deliveriesDone: 0,
    carrying: null, // delivery id or null
    route: 'ridge', // 'ford' or 'ridge': the choice made at the ferry decision
    moving: false,
  };
}

// Speed for the ground under the player's feet.
export function groundSpeed(player, flooded) {
  const base = player.onHorse ? WREN.horseSpeed : WREN.walkSpeed;
  let mult = 1;
  if (onRoad(player.x, player.y)) mult = 1.25;
  if (inRiver(player.x, player.y)) mult = 0.25; // wading is slow
  if (onCauseway(player.x, player.y)) mult = 1.1;
  if (onFloodedRoad(player.x, player.y, flooded)) mult = 0.35; // drowned road
  if (player.onHorse && player.stamina < 20) mult *= 0.8; // tired horse
  return base * mult;
}

// One physics step. input: {up,down,left,right} booleans. Returns events.
export function stepPlayer(player, input, dt, flooded) {
  const events = [];
  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(dx, dy);
  player.moving = len > 0;
  if (len > 0) {
    dx /= len; dy /= len;
    const sp = groundSpeed(player, flooded);
    player.x = clamp(player.x + dx * sp * dt, 24, WORLD.width - 24);
    player.y = clamp(player.y + dy * sp * dt, 24, WORLD.height - 24);
    player.angle = Math.atan2(dy, dx);
    player.speed = sp;
    // Stamina: running on horseback drains it, walking restores it.
    if (player.onHorse) player.stamina = clamp(player.stamina - 6 * dt, 0, WREN.staminaMax);
    else player.stamina = clamp(player.stamina + 4 * dt, 0, WREN.staminaMax);
    // Wading the flooded river drains stamina fast.
    if (inRiver(player.x, player.y)) player.stamina = clamp(player.stamina - 12 * dt, 0, WREN.staminaMax);
  } else {
    player.speed = 0;
    player.stamina = clamp(player.stamina + 6 * dt, 0, WREN.staminaMax);
  }
  if (!player.onHorse) { player.horseX = player.x; player.horseY = player.y + 26; }
  return events;
}

// Mount or dismount when near the horse. Returns true if the state changed.
export function tryMount(player) {
  const d = distance(player.x, player.y, player.horseX, player.horseY);
  if (d > 70) return false;
  player.onHorse = !player.onHorse;
  if (player.onHorse) { player.horseX = player.x; player.horseY = player.y; }
  return true;
}

// Pick up a sunshard or firefly within reach. Returns what was taken or null.
export function tryPickup(player, collectibles, isDusk) {
  for (const s of collectibles.shards) {
    if (!s.taken && distance(player.x, player.y, s.x, s.y) < 42) {
      s.taken = true; player.shards += 1; player.score += 10;
      return { kind: 'shard', x: s.x, y: s.y };
    }
  }
  if (isDusk) {
    for (const f of collectibles.flies) {
      if (!f.taken && distance(player.x, player.y, f.x, f.y) < 42) {
        f.taken = true; player.fireflies += 1; player.score += 15;
        return { kind: 'firefly', x: f.x, y: f.y };
      }
    }
  }
  return null;
}
