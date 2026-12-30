# Bigger is Better

Roll a ball. Everything it touches sticks to it, stays visible, and complains. Get big enough and you can roll up the thing blocking the way to the next level.

## Run it

    npm install
    npm run dev      # play while editing (also on your phone, over the local network)
    npm run build    # one self-contained dist/index.html

Drag anywhere to roll and tap to hop, or use arrows/WASD and space.

## How it fits together

- `src/levels/` - level data only: what goes where, how big the exit gate is. One file per level.
- `src/props.js` - every object, with `need` (ball radius in metres before it sticks) and `gain` (how much it adds).
- `src/main.js` - ball, sticking, growing, reactions, camera, HUD.
- `src/bricks.js` - buildings made of individually supported bricks that collapse when undermined.
- `src/people.js` - builds, hats, faces, poses.
- `src/cloth.js` - towels and washing: points joined by springs, blown by wind and dragged by the ball.
- `src/materials.js`, `src/fire.js` - what burns, how easily and for how long (rules adapted from Havoc), and the flames. The sea puts it out.
- `src/look.js` - lighting, the one material everything shares, and post-processing. Steps quality down by itself if frames are slow.
- `src/models.js`, `src/models/` - scanned objects and sculpted body parts, packed small.
- `src/ground.js` - sand you can dent: a 10 cm height grid that gets ploughed, piles up, slumps, ripples and is smoothed by the tide. Objects read it to sink, lean and slide.
- `src/world.js` - light, sky, sea, sand trails, particles. Beach-specific for now.
- `src/audio.js` - synthesised sound. Stuck people are muffled under the ball and clear on top.

Physics is custom rather than a general engine: a rolling ball, sticking and stacked bricks are simple enough to do directly, and cheap enough for a phone.

## Credits

Scanned objects, surface textures and the sky are from [Poly Haven](https://polyhaven.com) (CC0, free for any use). Voices were generated with ElevenLabs; check its plan terms before selling the game.

## Scenes

Each level has little scenes listed under `scenes` in its level file. Wreck one and it is logged as a complaint.

## Levels

Levels stand alone; they do not have to connect. The beach is playable. Ideas so far: snow resort, ocean as a fish, town, space.

## Characters

The beachgoers, dog, seagull and crab were made with [Tripo](https://www.tripo3d.ai), including their skeletons and the running and looking-around moves. `tools/4-pack-characters.mjs` shrinks them for the browser and recolours their outfits. `src/actors.js` animates the whole crowd and works out the flailing, sitting and swimming itself. Check the Tripo plan's licence before selling anything made with them.
