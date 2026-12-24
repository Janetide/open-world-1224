// GOLDHOLLOW — weather and time: the day clock, dusk, and the storm gauge.
// Pure logic (no DOM), so the autopilot can import it in Node.

import { DAY, CAUSEWAY, clamp } from './config.js';

export function makeWeather() {
  return {
    hour: DAY.startHour, // 08:00 at dawn of the game day
    storm: 0, // 0..100; the river floods at 100
    flooded: false,
    floodTimer: 0, // seconds the causeway stays open once flooded
    rain: 0, // 0..1 intensity, follows the storm
  };
}

export function isDusk(weather) {
  return weather.hour >= DAY.duskHour;
}

export function clockString(weather) {
  const h = Math.floor(weather.hour);
  const m = Math.floor((weather.hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// One time step. The storm rises with the day and falls after it breaks.
export function stepWeather(weather, dt) {
  weather.hour += dt / DAY.secondsPerHour;
  if (weather.hour > DAY.endHour) weather.hour = DAY.endHour;
  // The storm builds through the afternoon and breaks at dusk.
  const target = weather.hour < 12 ? weather.hour * 4 : weather.hour < 18 ? 48 + (weather.hour - 12) * 8 : 100;
  weather.storm = clamp(weather.storm + (target - weather.storm) * dt * 0.02, 0, 100);
  weather.rain = clamp(weather.storm / 120, 0, 0.85);
  if (weather.storm >= 99 && !weather.flooded) {
    weather.flooded = true;
    weather.floodTimer = CAUSEWAY.openSeconds;
  }
  if (weather.flooded) {
    weather.floodTimer -= dt;
    if (weather.floodTimer <= 0) {
      weather.flooded = false;
      weather.storm = 55; // the storm passes; the river falls
    }
  }
  return weather;
}

// Dusk warmth 0 (morning) to 1 (deep dusk): drives the renderer's palette.
export function duskAmount(weather) {
  return clamp((weather.hour - 15) / 7, 0, 1);
}
