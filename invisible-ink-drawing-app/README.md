# Invisible Ink Drawing

A simple finger-drawing app for phones with two screens:

1. **Drawing** — draw with a thick black pen.
2. **Invisible Ink** — draw with a very thick purple marker. Anywhere you
   drew on the black screen, the purple pen won't leave a mark there — it
   stays white, so your first drawing "resists" the purple ink.

Buttons at the bottom:
- **Erase** — clears only the screen you're currently on (black drawing or
  purple ink), leaving the other screen untouched.
- **Invisible Ink** / **Back to Drawing** — switches between the two screens.

## Running it

It's a static site (`index.html`, `style.css`, `script.js`) — no build step.

- **On your computer:** open `index.html` directly in a browser, or serve
  the folder (e.g. `python3 -m http.server 8080`) and visit it.
- **On your phone:** host the folder (GitHub Pages, or any static host) and
  open the URL in your phone's browser. In Safari/Chrome you can then use
  "Add to Home Screen" to make it launch like an app.

Drawing is done with pointer events, so it works with touch, mouse, or stylus.
