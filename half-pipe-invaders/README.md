# Half-Pipe Invaders

A Space Invaders-style game where the ship carries a half-pipe on top that
can be reshaped on the fly.

This first pass is just the player controls — getting movement and the
pipe-shaping feel right before adding invaders, bullets, and scoring.

## Controls

One drag does both things at once, tracked incrementally from wherever you
put your finger/cursor down:

- **Drag left / right** — slides the ship along the bottom of the screen.
- **Drag up** — flattens the half-pipe out.
- **Drag down** — makes the half-pipe steeper.

Arrow keys work the same way for testing on desktop without a trackpad drag.

## Running it

Static site (`index.html`, `style.css`, `script.js`), no build step.

- **On your computer:** open `index.html` directly, or serve the folder
  (`python3 -m http.server 8080`) and visit it.
- **On your phone:** host the folder and open it in the browser; "Add to
  Home Screen" to launch it like an app.

Controls are built on pointer events, so mouse, touch, and stylus all work.
