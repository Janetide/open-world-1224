// GOLDHOLLOW — the loop: input, modes, the ferry decision, and the day's end.
// Wires the pure modules to the canvas. Keyboard: WASD/arrows walk, E mount,
// 1/2 answer a call, ENTER start, R restart after the day is done.

import { VIEW, STEP, WREN } from './config.js';
import { buildTerrain, buildCollectibles, landmarkById } from './world.js';
import { makePlayer, stepPlayer, tryMount, tryPickup } from './player.js';
import { makeQuests, tryPickupParcel, tryDeliver, allDone, currentDelivery } from './quests.js';
import { makeWeather, stepWeather, isDusk } from './weather.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

export function makeState(seed) {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const state = {
    canvas, ctx,
    seed,
    terrain: buildTerrain(seed),
    collectibles: buildCollectibles(seed),
    player: makePlayer(),
    quests: makeQuests(),
    weather: makeWeather(),
    mode: 'title', // title | play | done
    decision: null, // { countdown } while the ferry call is open
    decisionAsked: false,
    time: 0,
    keys: {},
    log: [],
  };
  return state;
}

function openDecision(state) {
  state.decision = { countdown: 8 };
  state.decisionAsked = true;
}

function answerDecision(state, choice) {
  state.player.route = choice === 1 ? 'ford' : 'ridge';
  state.quests.log.push(
    choice === 1
      ? 'Wren fords the river — fast, and the flood will cost stamina.'
      : 'Wren takes the ridge road — slow, safe, always open.',
  );
  state.decision = null;
}

export function step(state, dt) {
  state.time += dt;
  if (state.mode !== 'play') return;
  stepWeather(state.weather, dt);
  const input = {
    up: !!state.keys['ArrowUp'] || !!state.keys['KeyW'],
    down: !!state.keys['ArrowDown'] || !!state.keys['KeyS'],
    left: !!state.keys['ArrowLeft'] || !!state.keys['KeyA'],
    right: !!state.keys['ArrowRight'] || !!state.keys['KeyD'],
  };
  stepPlayer(state.player, input, dt, state.weather.flooded);
  tryPickupParcel(state.player, state.quests);
  tryDeliver(state.player, state.quests);
  tryPickup(state.player, state.collectibles, isDusk(state.weather));
  // The ferry decision opens the first time Wren reaches the dock.
  if (!state.decisionAsked) {
    const ferry = landmarkById('ferry');
    const dx = state.player.x - ferry.x;
    const dy = state.player.y - ferry.y;
    if (dx * dx + dy * dy < 130 * 130) openDecision(state);
  }
  if (state.decision) {
    state.decision.countdown -= dt;
    if (state.decision.countdown <= 0) answerDecision(state, 2);
  }
  if (allDone(state.quests) && state.weather.hour >= 21) {
    state.mode = 'done';
  }
}

export function onKey(state, code, down) {
  state.keys[code] = down;
  if (!down) return;
  if (state.mode === 'title' && code === 'Enter') {
    state.mode = 'play';
    state.quests.log.push('The day begins. First parcel: seed satchel, village to mill.');
    return;
  }
  if (state.mode === 'done' && code === 'KeyR') {
    const fresh = makeState(state.seed);
    Object.assign(state, fresh, { mode: 'play' });
    return;
  }
  if (state.mode !== 'play') return;
  if (code === 'KeyE') {
    if (tryMount(state.player)) {
      state.quests.log.push(state.player.onHorse ? 'Wren mounts Bracken.' : 'Wren dismounts.');
    }
    return;
  }
  if (state.decision && code === 'Digit1') { answerDecision(state, 1); return; }
  if (state.decision && code === 'Digit2') { answerDecision(state, 2); return; }
}

export function boot() {
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed') || 1);
  const state = makeState(seed);
  const shot = params.get('shot');
  if (shot) {
    applyShot(state, Number(shot));
    render(state);
    return state;
  }
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    onKey(state, e.code, true);
  });
  window.addEventListener('keyup', (e) => onKey(state, e.code, false));
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(state, dt);
    render(state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return state;
}
