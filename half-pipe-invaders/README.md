# Half-Pipe Invaders

A Space Invaders-style game where the ship carries a half-pipe on top that
can be reshaped on the fly, used to catch and redirect the invaders' own
missiles back at them.

## Controls

One drag does both things at once, tracked incrementally from wherever you
put your finger/cursor down:

- **Drag left / right** — slides the ship along the bottom of the screen.
- **Drag up** — makes the half-pipe taller/steeper.
- **Drag down** — flattens the half-pipe out.

The bottom-center of the pipe stays anchored just above the ship; only the
two side walls rise or drop as you reshape it.

Arrow keys work the same way for testing on desktop without a trackpad drag.

## Gameplay

A squad of invaders marches left and right — the cluster always bounces
off both true screen edges no matter how many are left, since the bounce
uses the actual surviving invaders' positions rather than the original
grid. The first side-to-side pass doesn't drop them down; every bounce
after that steps the whole squad down a notch, same as classic space
invaders.

Invaders periodically drop little green aliens riding skateboards as
missiles (amber glow while still theirs, trailing a bit of smoke and a
fading contrail). Catch one anywhere on the pipe's curve and it rolls
along the surface from the side it entered, across the fixed bottom, and
launches off the *opposite* wall — now yours (glowing cyan instead) —
with an arc shaped by how steep the pipe was at launch. The pipe ranges
from about 25° at its flattest to a near-vertical 80° at its steepest.
Steer a redirected alien into an invader to make it explode.

## Running it

Static site (`index.html`, `style.css`, `script.js`), no build step.

- **On your computer:** open `index.html` directly, or serve the folder
  (`python3 -m http.server 8080`) and visit it.
- **On your phone:** host the folder and open it in the browser; "Add to
  Home Screen" to launch it like an app.

Controls are built on pointer events, so mouse, touch, and stylus all work.
