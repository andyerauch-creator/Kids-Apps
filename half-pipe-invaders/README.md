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

A squad of invaders marches left and right along the top of the screen
(they never descend) and periodically drops missiles. Catch a falling
missile anywhere on the pipe's curve and it rolls along the surface from
the side it entered, across the fixed bottom, and launches off the
*opposite* wall — now yours (shown in cyan instead of amber) — with an
arc shaped by how steep the pipe was at launch. Steer it into an invader
to make it explode. Missiles trail a bit of smoke and a fading contrail
as they fly.

## Running it

Static site (`index.html`, `style.css`, `script.js`), no build step.

- **On your computer:** open `index.html` directly, or serve the folder
  (`python3 -m http.server 8080`) and visit it.
- **On your phone:** host the folder and open it in the browser; "Add to
  Home Screen" to launch it like an app.

Controls are built on pointer events, so mouse, touch, and stylus all work.
