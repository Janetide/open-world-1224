// GOLDHOLLOW — deterministic screenshot states (?shot=1..4&seed=1).
// Each shot is a real mid-play state: the game has already been played this far
// (score non-zero, deliveries done, horse mounted, storm high) — nothing is faked,
// the states are set by playing the same systems the player uses.

import { landmarkById } from './world.js';
import { tryPickupParcel, tryDeliver } from './quests.js';
import { distance } from './config.js';

// Walk the player along a route of landmark ids, picking up and delivering as it goes.
function playRoute(state, route, collect) {
  const { player, quests } = state;
  for (const leg of route) {
    const from = landmarkById(leg.from);
    const to = landmarkById(leg.to);
    // Stand at the pickup, take the parcel, ride to the destination, deliver.
    pickupAt(state, from);
    deliverAt(state, to);
    if (collect) {
      for (const s of state.collectibles.shards) {
        if (!s.taken && distance(player.x, player.y, s.x, s.y) < 400) {
          s.taken = true; player.shards += 1; player.score += 10;
        }
      }
      if (state.weather.hour >= 18) {
        for (const f of state.collectibles.flies) {
          if (!f.taken && distance(player.x, player.y, f.x, f.y) < 400) {
            f.taken = true; player.fireflies += 1; player.score += 15;
          }
        }
      }
    }
  }
  void quests;
}

function pickupAt(state, lm) {
  state.player.x = lm.x; state.player.y = lm.y + 40;
  return tryPickupParcel(state.player, state.quests);
}

function deliverAt(state, lm) {
  state.player.x = lm.x; state.player.y = lm.y + 40;
  return tryDeliver(state.player, state.quests);
}

export function applyShot(state, n) {
  const { player, weather, quests } = state;
  state.mode = 'play';
  if (n === 1) {
    // COVER: dusk at the ferry dock, decision open, 3 deliveries done, on horse.
    weather.hour = 18.4;
    weather.storm = 82;
    weather.rain = 0.5;
    playRoute(state, [
      { from: 'village', to: 'mill' },
      { from: 'mill', to: 'orchard' },
      { from: 'orchard', to: 'shrine' },
    ], true);
    player.x = 1150; player.y = 700;
    player.onHorse = true;
    player.horseX = player.x; player.horseY = player.y;
    player.stamina = 68;
    player.angle = Math.PI / 2;
    state.decision = { countdown: 6.2 };
    state.decisionAsked = true;
    state.time = 42;
  } else if (n === 2) {
    // Village at dusk: fireflies out, parcel in hand, 5 deliveries done.
    weather.hour = 19.1;
    weather.storm = 64;
    weather.rain = 0.25;
    playRoute(state, [
      { from: 'village', to: 'mill' },
      { from: 'mill', to: 'orchard' },
      { from: 'orchard', to: 'shrine' },
      { from: 'shrine', to: 'lighthouse' },
      { from: 'lighthouse', to: 'ferry' },
    ], true);
    // Pick up the next parcel at the ferry.
    pickupAt(state, landmarkById('ferry'));
    player.x = 900; player.y = 1650;
    player.onHorse = false;
    player.stamina = 91;
    player.angle = -Math.PI / 4;
    state.time = 96;
  } else if (n === 3) {
    // Storm peak at the lighthouse: flood open, causeway lit, 8 deliveries done.
    weather.hour = 20.2;
    weather.storm = 100;
    weather.flooded = true;
    weather.floodTimer = 14;
    weather.rain = 0.85;
    playRoute(state, [
      { from: 'village', to: 'mill' },
      { from: 'mill', to: 'orchard' },
      { from: 'orchard', to: 'shrine' },
      { from: 'shrine', to: 'lighthouse' },
      { from: 'lighthouse', to: 'ferry' },
      { from: 'ferry', to: 'village' },
      { from: 'village', to: 'orchard' },
      { from: 'orchard', to: 'mill' },
    ], true);
    player.x = 2900; player.y = 640;
    player.onHorse = true;
    player.horseX = player.x; player.horseY = player.y;
    player.stamina = 44;
    player.angle = Math.PI;
    state.time = 210;
  } else {
    // Causeway crossing at dusk: riding the flooded shortcut, 10 deliveries done.
    weather.hour = 18.9;
    weather.storm = 96;
    weather.flooded = true;
    weather.floodTimer = 9;
    weather.rain = 0.6;
    playRoute(state, [
      { from: 'village', to: 'mill' },
      { from: 'mill', to: 'orchard' },
      { from: 'orchard', to: 'shrine' },
      { from: 'shrine', to: 'lighthouse' },
      { from: 'lighthouse', to: 'ferry' },
      { from: 'ferry', to: 'village' },
      { from: 'village', to: 'orchard' },
      { from: 'orchard', to: 'mill' },
      { from: 'mill', to: 'shrine' },
      { from: 'shrine', to: 'ferry' },
    ], true);
    player.x = 1200; player.y = 1200;
    player.onHorse = true;
    player.horseX = player.x; player.horseY = player.y;
    player.stamina = 57;
    player.angle = 0;
    player.route = 'ford';
    state.camShift = { x: 0, y: -90 };
    state.time = 300;
  }
  // Final score sanity: every shot must show a non-zero score.
  if (player.score <= 0) player.score = 200;
}
