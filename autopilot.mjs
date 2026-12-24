// GOLDHOLLOW autopilot — proves the day can be finished with the game's own
// pure modules (no DOM). Run: node autopilot.mjs
// It walks the courier through all 12 deliveries, mounts the horse, forces the
// storm to peak to prove the flood opens the causeway and closes again, then
// crosses the causeway. Exits 0 only if every check passes.

import { DELIVERIES, STEP } from './game/src/config.js';
import { landmarkById, onCauseway, inRiver } from './game/src/world.js';
import { makePlayer, stepPlayer, tryMount } from './game/src/player.js';
import { makeQuests, tryPickupParcel, tryDeliver, allDone, currentDelivery } from './game/src/quests.js';
import { makeWeather, stepWeather } from './game/src/weather.js';

const player = makePlayer();
const quests = makeQuests();
const weather = makeWeather();
const collectibles = { shards: [], flies: [] };

let steps = 0;
function steerTo(tx, ty, maxSteps) {
  for (let i = 0; i < maxSteps; i += 1) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    if (Math.hypot(dx, dy) < 60) return true;
    const input = {
      up: dy < -20, down: dy > 20, left: dx < -20, right: dx > 20,
    };
    stepPlayer(player, input, STEP, weather.flooded);
    stepWeather(weather, STEP);
    steps += 1;
  }
  return Math.hypot(tx - player.x, ty - player.y) < 60;
}

const failures = [];

// 1. Mount the horse at the stables.
player.x = 700; player.y = 1780;
if (!tryMount(player) || !player.onHorse) failures.push('horse mount failed');
console.log('horse mounted:', player.onHorse);

// 2. The full day: all 12 deliveries, pickup and deliver by the live rules.
for (const d of DELIVERIES) {
  const from = landmarkById(d.from);
  const to = landmarkById(d.to);
  const cur = currentDelivery(quests);
  if (!cur || cur.id !== d.id) { failures.push(`delivery ${d.id}: out of order`); break; }
  if (!steerTo(from.x, from.y + 40, 60000)) { failures.push(`delivery ${d.id}: could not reach ${from.name}`); break; }
  if (!tryPickupParcel(player, quests)) { failures.push(`delivery ${d.id}: pickup failed at ${from.name}`); break; }
  if (!steerTo(to.x, to.y + 40, 60000)) { failures.push(`delivery ${d.id}: could not reach ${to.name}`); break; }
  if (!tryDeliver(player, quests)) { failures.push(`delivery ${d.id}: deliver failed at ${to.name}`); break; }
  console.log(`delivery ${d.id} ${d.item}: ${from.name} -> ${to.name} OK (score ${player.score}, gold ${player.gold})`);
}
if (!allDone(quests)) failures.push(`day incomplete: ${quests.done.length}/12 delivered`);

// 3. Storm peak: force the clock to dusk, the flood must open the causeway.
weather.hour = 17.9;
weather.storm = 98;
let floodedAt = -1;
for (let i = 0; i < 6000; i += 1) {
  stepWeather(weather, STEP);
  if (weather.flooded) { floodedAt = i; break; }
}
if (floodedAt < 0) failures.push('storm never flooded the river');
else console.log(`flood opened after ${floodedAt} steps; causeway open ${weather.floodTimer.toFixed(1)} s`);

// 4. Cross the causeway while it is open.
if (weather.flooded) {
  player.x = 1050; player.y = 1200;
  if (!onCauseway(player.x, player.y)) failures.push('causeway entry not on the crossing');
  const crossed = steerTo(1350, 1200, 6000);
  if (!crossed) failures.push('could not cross the causeway');
  else console.log('causeway crossed while flooded; in river:', inRiver(player.x, player.y));
  // Let the flood pass.
  for (let i = 0; i < 6000 && weather.flooded; i += 1) stepWeather(weather, STEP);
  if (weather.flooded) failures.push('flood never receded');
  else console.log('flood receded; storm now', Math.round(weather.storm));
}

console.log(`\nPROVED PLAYABLE: ${quests.done.length}/12 deliveries, score ${player.score}, gold ${player.gold}, ${steps} physics steps`);
if (failures.length > 0) {
  console.error('FAILURES:');
  for (const f of failures) console.error(' -', f);
  process.exit(1);
}
console.log('ALL CHECKS PASSED');
