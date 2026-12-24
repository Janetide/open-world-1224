// GOLDHOLLOW — Dusk Courier of the Vale: world constants, landmarks, quests.
// Everything the other modules need to agree on lives here and nowhere else.

export const WORLD = { width: 3600, height: 2400 };
export const VIEW = { width: 1280, height: 800 };
export const STEP = 1 / 60;

// The vale's six landmarks. Each is a place to discover, with a route to it.
export const LANDMARKS = [
  { id: 'village', name: 'HOLLOW VILLAGE', short: 'Village', x: 600, y: 1850, kind: 'village', blurb: 'Home fires, post office, stables' },
  { id: 'mill', name: 'WINDMILL', short: 'Mill', x: 1450, y: 1500, kind: 'mill', blurb: 'Flour, letters, and gossip' },
  { id: 'orchard', name: 'SUN ORCHARD', short: 'Orchard', x: 2350, y: 1750, kind: 'orchard', blurb: 'Apples ripen in the dusk light' },
  { id: 'shrine', name: 'EMBER SHRINE', short: 'Shrine', x: 2900, y: 1150, kind: 'shrine', blurb: 'Lanterns for travellers lost' },
  { id: 'lighthouse', name: 'GULL LIGHT', short: 'Lighthouse', x: 3050, y: 450, kind: 'lighthouse', blurb: 'The last light before the sea' },
  { id: 'ferry', name: 'FERRY DOCK', short: 'Ferry', x: 1150, y: 620, kind: 'ferry', blurb: 'Cross the river — or ride around it' },
];

// Roads join the landmarks: the low road along the river, the ridge road over the hills,
// and the lanes between village, mill and orchard.
export const ROADS = [
  { id: 'low', name: 'Low Road', points: [[600, 1850], [900, 1600], [1150, 1300], [1250, 950], [1150, 620]], floodable: true },
  { id: 'ridge', name: 'Ridge Road', points: [[600, 1850], [1100, 1950], [1700, 2000], [2350, 1750], [2700, 1500], [2900, 1150]], floodable: false },
  { id: 'mill-lane', name: 'Mill Lane', points: [[1450, 1500], [1900, 1650], [2350, 1750]], floodable: false },
  { id: 'shore', name: 'Shore Path', points: [[2900, 1150], [3050, 800], [3050, 450]], floodable: false },
  { id: 'ferry-lane', name: 'Ferry Lane', points: [[1150, 620], [1600, 500], [2200, 480], [3050, 450]], floodable: false },
];

// The river runs north–south through the vale's west side; the causeway crosses it.
export const RIVER = {
  points: [[950, 0], [1000, 400], [900, 800], [1050, 1200], [950, 1600], [1000, 2000], [900, 2400]],
  halfWidth: 55,
};
// Flooded causeway: a stone crossing that only opens when the storm gauge peaks.
export const CAUSEWAY = { from: [1050, 1200], to: [1350, 1200], openSeconds: 20 };

// The 12 deliveries of Wren's day: a parcel, a start, a destination, a reward.
export const DELIVERIES = [
  { id: 1, item: 'Seed satchel', from: 'village', to: 'mill', gold: 12 },
  { id: 2, item: 'Mill letters', from: 'mill', to: 'orchard', gold: 14 },
  { id: 3, item: 'Apple basket', from: 'orchard', to: 'shrine', gold: 16 },
  { id: 4, item: 'Shrine lantern', from: 'shrine', to: 'lighthouse', gold: 18 },
  { id: 5, item: 'Lamp oil', from: 'lighthouse', to: 'ferry', gold: 20 },
  { id: 6, item: 'Ferry manifest', from: 'ferry', to: 'village', gold: 12 },
  { id: 7, item: 'Herb bundle', from: 'village', to: 'orchard', gold: 14 },
  { id: 8, item: 'Orchard cider', from: 'orchard', to: 'mill', gold: 16 },
  { id: 9, item: 'Mill flour', from: 'mill', to: 'shrine', gold: 18 },
  { id: 10, item: 'Shrine candles', from: 'shrine', to: 'ferry', gold: 20 },
  { id: 11, item: 'Ferry rope', from: 'ferry', to: 'lighthouse', gold: 22 },
  { id: 12, item: "Keeper's letter", from: 'lighthouse', to: 'village', gold: 30 },
];

export const SUNSHARD_COUNT = 24;
export const FIREFLY_COUNT = 18;

// Wren, the courier, and Bracken, her horse.
export const WREN = {
  name: 'WREN',
  title: 'Dusk Courier of Goldhollow',
  line: 'The storm owns the low road — ride the causeway or walk the ridge!',
  walkSpeed: 170,
  horseSpeed: 310,
  staminaMax: 100,
};

export const HORSE = { name: 'BRACKEN', x: 700, y: 1780 };

// Day clock: the game day runs 08:00 to 22:00; dusk begins at 18:00.
export const DAY = { startHour: 8, duskHour: 18, endHour: 22, secondsPerHour: 150 };

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function distance(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); }
export function lerp(a, b, t) { return a + (b - a) * t; }

// Deterministic seeded random, so the world is the same every load.
export function makeRng(seed) {
  let s = seed >>> 0;
  return function rng() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
