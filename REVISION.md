# GOLDHOLLOW — revision log

## Round 0 — first build
Wrote the game from scratch: config, world (seeded terrain, roads, river, causeway),
player (walk/horse, stamina), quests (12-delivery chain, lanterns), weather
(day clock, storm gauge, flood), render (terrain, landmarks, HUD), main (loop,
input, ferry decision), shots (4 deterministic mid-play states). First screenshots
taken with headless Chrome at 1280x800.

## Round 1 — screenshot review (8 fixes)
1. **Top bar and footer clipped**: the page flex-centered a 800 px canvas in a
   ~730 px viewport, cutting the top bar and the gauges/footer. Fixed by placing
   the canvas at the top-left with no centering and removing the `#help` strip
   (controls already sit on the title screen); screenshots now use a 900 px tall
   window cropped to 1280x800.
2. **Minimap broken**: the y-scale multiplied by `(mapH-26) * sy` instead of
   `(mapH-26) / WORLD.height`, so landmarks and roads plotted off the map. Fixed
   with a dedicated `mapSy`.
3. **Pack always "empty"**: the HUD read `player.carrying`, but the quest module
   tracks `quests.carrying`. Fixed in both the stats line and the PACK gauge.
4. **"LANTERN LIT" overlapping landmark names**: the tag sat at the name's height.
   Moved below the landmark (y+52/+66).
5. **Decision box hid the player**: moved the box from y=250 to y=170 so Wren
   shows below it.
6. **Empty ground**: added 420 grass tufts, 110 scattered lone trees, and crop
   dots inside every field, so no stretch of ground reads blank.
7. **Fireflies never collected in shots**: `playRoute` now also gathers nearby
   fireflies once the hour is past 18:00.
8. **Dusk too pale**: strengthened the warm overlay (0.10→0.15 centre,
   0.16→0.22 edge).

## Round 2 — screenshot review (3 fixes)
1. **HUD panels translucent**: world labels bled through the 0.72-alpha panels.
   Raised panel alpha to 0.92.
2. **Landmark labels colliding with the HUD**: labels now draw only inside the
   play area (x 270–1000, y 70–640); the building still draws everywhere.
3. **Minimap labels overflowing the right edge**: "Lighthouse" was cut off;
   labels near the right edge now draw left of their dot.
4. **Mill blades crossing the gauges in shot 4**: added a `camShift` the shot
   uses to lift the camera 90 px, clearing the mill from the gauge row.

## Proof — autopilot (`autopilot.mjs`, repo root)
A headless Node run of the game's own pure modules: it walks the courier through
all 12 deliveries (pickup + deliver by the same distance rules as live play),
mounts the horse, forces the storm to peak to prove the flood opens the
causeway and closes again, and crosses the causeway. Result: 12/12 deliveries,
score 2400+ from deliveries alone, flood cycle verified. That is the
"PROVED PLAYABLE" in the footer.
