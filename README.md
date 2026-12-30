# Bigger is Better

A browser 3D game about rolling around and getting bigger. Start small, roll into things, and grow.

## Run it

Open `index.html` in a browser, or serve the folder with any static server:

    npx serve .

Arrow keys or WASD to roll. Click the scene first so it has focus.

## Status

Prototype. Current scope:
- Ball physics and growth from absorbed bricks
- Four brick buildings to roll into
- Size and brick counter HUD

Planned:
- Beach to snow resort to ocean to town to space, in a fixed order
- Size gates to unlock each level, then free roam
- Buildings that collapse brick by brick
- Reactions from people and objects, with subtle voices
- Stripes on the ball that fade to white as it turns into a snowball

## Stack

Three.js (r128, loaded from cdnjs). No build step.
