# Bigger is Better

Roll a ball. Everything it touches sticks to it, stays visible, and complains. Get big enough and you can roll up the thing blocking the way to the next level.

## Run it

    npm install
    npm run dev      # play while editing (also on your phone, over the local network)
    npm run build    # one self-contained dist/index.html
    npm test         # headless physics and clock regression tests
    npm run bench    # seeded broad-phase correctness and timing benchmark

Drag anywhere to roll and tap to hop, or use arrows/WASD and space. A second person can tap anything on screen to fling it at the ball.

## How it fits together

- `src/levels/` - level data only: what goes where, how big the exit gate is. One file per level.
- `src/props.js` - every object, with `need` (ball radius in metres before it sticks) and `gain` (how much it adds).
- `src/main.js` - selects the level and starts the engine.
- `src/engine/game.js` - game orchestration, growth, reactions, camera, HUD.
- `src/engine/physics.js` - mass, impulses, sliding, chain reactions and attachment load.
- `src/engine/clock.js`, `src/engine/spatial.js` - fixed 60 Hz ticks and broad phase.
- `src/levels/beach-level.js` - beach gate, authored pickups, boundary behaviour, environmental rules and camera.
- `src/bricks.js` - buildings made of individually supported bricks that collapse when undermined.
- `src/people.js` - builds, hats, faces, poses.
- `src/cloth.js` - towels and washing: points joined by springs, blown by wind and dragged by the ball.
- `src/materials.js`, `src/fire.js` - what burns, how easily and for how long (rules adapted from Havoc), and the flames. The sea puts it out.
- `src/look.js` - lighting, the one material everything shares, and post-processing. Adapts effects, shadow resolution, anti-aliasing and render resolution to sustained frame load and recovers after sustained fast frames.
- `src/engine/bodies.js` - the shared physics world ([Rapier](https://rapier.rs), Apache 2.0): props, people, bricks, sand, water and the ball.
- `src/engine/powers.js`, `src/engine/rewards.js` - power-ups, chains and fever.
- `src/fonts/` - Lilita One and Nunito (SIL Open Font License, included alongside).
- `src/models.js`, `src/models/` - the prop, character and building models, packed small. Most props come from `tools/6-sculpt-toys.mjs`, which sculpts them from rounded shapes.
- `src/ground.js` - sand you can dent: a 10 cm height grid that gets ploughed, piles up, slumps, ripples and is smoothed by the tide. Objects read it to sink, lean and slide.
- `src/water.js` - water that really flows: a shallow-water simulation over the same sand, so waves run up the beach and drain back, and anything dug deep enough fills itself. `npm test` checks it.
- `src/engine/gags.js` - how things go up: people cling on or form a chain, dogs hang by their teeth, umbrellas lift the ball, carts spill ice cream, the toilet stays occupied.
- `src/engine/show.js` - the surprises (whale, tidal wave, gull, giant crab, ducks and so on) and the Chaos Minute.
- Reactions live in `game.js` under "Everybody notices" (heads follow the ball, gawkers gather, gulls take off, palms drop bananas).
- `src/levels/beach-town.js` - the high street and the hill behind it: houses, signs, nosy residents, traffic, crops, animals, windmill. Its `jolt` makes the town hop when something heavy lands.
- `src/levels/town-smash.js` - the ending: houses, lamps, cars and livestock torn up and carried off on the ball, and the sea coming in after you. The timer and the hill finale are in `beach-level.js`.
- `src/levels/beach-world.js` - the sea, the boulders and the dune grass. `effects.js` holds the sun and particles every level shares; `town-kit.js` and `rules.js` hold the town and the order of events.
- `src/levels/snow.js`, `snow-level.js`, `snow-world.js`, `snow-town.js` - the mountain run: a kilometre of hill that stocks itself ahead of you in twelve-metre stretches, what each object turns into in the cold, and the village at the bottom. `src/snowball.js` is you, `src/rink.js` is the ice that cracks and trickles.
- `src/levels/snow-rules.js` - how the snow level goes: downhill, through the village, then off into the mountains. `src/levels/range.js` is the mountains, every one of which can be rolled up.
- `src/hill.js` - the slope. Everything is simulated flat and straight; the hill lifts and bends the picture and hands gravity the gradient. Its shape is the `SLOPES` list in `snow.js`. `src/ground.js` keeps a window of soft snow that travels down with you.
- Add `?level=snow` to the address to go straight there.
- `src/audio.js` - synthesised sound. Stuck people are muffled under the ball and clear on top.

Physics is custom rather than a general rigid-body engine. Ordinary loose props use horizontal mass-based impulses, vertical gravity/bounce and ground friction; fast pickups can kick props briefly before collection. Attachment mass and local centre-of-mass offsets affect acceleration and rolling. Fixed structures and authored scenes retain their existing rules. The fixed clock runs 60 simulation ticks per second with a maximum of five catch-up ticks per rendered frame; excessive backlog is discarded. Rendering remains decoupled from simulation ticks.

For profiling, `window.game.physicsStats` exposes current broad-phase candidate counts and cumulative impacts/chain hits; `window.game.simClock` reports ticks and dropped simulation seconds. The benchmark uses a seeded copy of the beach layout; it checks exact query results against brute force and compares static and moving workloads, including full sync and incremental updates. It measures broad-phase CPU time, not graphical frame rate.

### Real-device rendering benchmark

Open the deployed game with `?benchmark=1` (or serve the built `dist/index.html` over HTTP with that query). Press **Run benchmark**; the ball drives a fixed route for a three-second warm-up and 20 seconds of measurement. Keep the tab visible and do not resize or rotate the device. Save the JSON report. It includes RAF FPS and frame-time percentiles, CPU simulation and render submission times, draw calls, triangles, GPU renderer if available, quality tiers, and lost simulation time. A software renderer is flagged and is not representative of GPU hardware. Compare desktop and phone on the same build; mobile quality starts lower by design. No telemetry is sent. The benchmark is opt-in and regular gameplay controls remain unchanged.

A level supplies `layout(rng)`, `createWorld(scene, layout, renderer)`, planted prop types, a gate type and `createRules(api)`. Its rules control authored pickups, gate progression, boundaries, cinematic framing and environmental predicates. The existing terrain/cloth/crowd/building systems remain shared and still assume a ground plane and beach-style environment; a new type of terrain will need an adapter. See BACKLOG.md.

## Credits

Surface textures and the sky are from [Poly Haven](https://polyhaven.com) (CC0, free for any use). Voices were generated with ElevenLabs; check its plan terms before selling the game.

## Scenes

Each level has little scenes listed under `scenes` in its level file. Wreck one and it is logged as a complaint.

## Levels

Levels stand alone; they do not have to connect. The beach and the snow resort are playable; both are open from the title screen while they are being polished. Ideas so far: ocean as a fish, town, space.

## Characters

The beachgoers, dog, seagull and crab were made with [Tripo](https://www.tripo3d.ai), including their skeletons and the running and looking-around moves. `tools/4-pack-characters.mjs` shrinks them for the browser and recolours their outfits. `src/actors.js` animates the whole crowd and works out the flailing, sitting and swimming itself. Check the Tripo plan's licence before selling anything made with them.
