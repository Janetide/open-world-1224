// GOLDHOLLOW — the day's work: the 12-delivery chain, lanterns, the log.
// Pure logic (no DOM), so the autopilot can import it in Node.

import { DELIVERIES, LANDMARKS } from './config.js';
import { landmarkById } from './world.js';
import { distance } from './config.js';

export function makeQuests() {
  return {
    index: 0, // next delivery to pick up
    carrying: null, // delivery object or null
    done: [], // finished delivery ids
    lanterns: {}, // landmark id -> true when its lantern is lit
    log: ['Day begins at Hollow Village. Wren takes the post bag.'],
  };
}

export function currentDelivery(quests) {
  return quests.index < DELIVERIES.length ? DELIVERIES[quests.index] : null;
}

export function deliveryStatus(quests) {
  return { done: quests.done.length, total: DELIVERIES.length, carrying: quests.carrying };
}

// Pick up the next parcel when standing at its start landmark.
export function tryPickupParcel(player, quests) {
  const d = currentDelivery(quests);
  if (!d || quests.carrying) return null;
  const from = landmarkById(d.from);
  if (distance(player.x, player.y, from.x, from.y) < 110) {
    quests.carrying = d;
    quests.log.push(`Picked up ${d.item} at ${from.name}. Carry it to ${landmarkById(d.to).name}.`);
    return d;
  }
  return null;
}

// Deliver when standing at the destination with the parcel.
export function tryDeliver(player, quests) {
  const d = quests.carrying;
  if (!d) return null;
  const to = landmarkById(d.to);
  if (distance(player.x, player.y, to.x, to.y) < 110) {
    quests.done.push(d.id);
    quests.lanterns[d.to] = true;
    player.score += 200;
    player.gold += d.gold;
    player.deliveriesDone += 1;
    quests.carrying = null;
    quests.index += 1;
    quests.log.push(`Delivered ${d.item} to ${to.name}. +200 score, +${d.gold} gold. Lantern lit.`);
    return d;
  }
  return null;
}

export function allDone(quests) {
  return quests.index >= DELIVERIES.length;
}

// Checklist lines for the HUD: done deliveries ticked, current one marked.
export function checklistLines(quests) {
  const lines = [];
  for (const d of DELIVERIES) {
    const done = quests.done.includes(d.id);
    const current = quests.carrying && quests.carrying.id === d.id;
    const next = !quests.carrying && currentDelivery(quests) && currentDelivery(quests).id === d.id;
    lines.push({
      id: d.id,
      text: `${d.item} → ${landmarkById(d.to).short}`,
      state: done ? 'done' : current ? 'carrying' : next ? 'next' : 'todo',
    });
  }
  return lines;
}

export function landmarkNames() {
  return LANDMARKS.map((l) => l.name);
}
