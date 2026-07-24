(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const hint = document.getElementById('hint');

  let cssWidth = 0;
  let cssHeight = 0;

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    cssWidth = rect.width;
    cssHeight = rect.height;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    player.x = clamp(player.x, bounds().min, bounds().max);
  }

  // --- Player / half-pipe state -------------------------------------------

  const PLAYER_WIDTH = 46;
  const PLAYER_HEIGHT = 22;
  const PIPE_HALF_WIDTH = 55;
  const PIPE_DEPTH_MIN = 6;
  const PIPE_DEPTH_MAX = 95;
  const GROUND_MARGIN = 34;
  const SIDE_MARGIN = 12;

  const player = {
    x: 0,
    depth: (PIPE_DEPTH_MIN + PIPE_DEPTH_MAX) / 2,
  };

  function bounds() {
    const half = PIPE_HALF_WIDTH + SIDE_MARGIN;
    return { min: half, max: Math.max(half, cssWidth - half) };
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  // --- Drag controls --------------------------------------------------------
  // One finger/pointer drag drives both axes at once: horizontal delta slides
  // the ship left/right, vertical delta reshapes the pipe (up = flatten,
  // down = steepen), tracked incrementally so the ship never jumps to the
  // touch point.

  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  function onPointerDown(e) {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    const b = bounds();
    player.x = clamp(player.x + dx, b.min, b.max);
    player.depth = clamp(player.depth + dy, PIPE_DEPTH_MIN, PIPE_DEPTH_MAX);
  }

  function onPointerUp(e) {
    dragging = false;
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  // Keyboard fallback for desktop testing without a touch/drag input.
  const keys = new Set();
  window.addEventListener('keydown', (e) => keys.add(e.key));
  window.addEventListener('keyup', (e) => keys.delete(e.key));

  function applyKeyboard(dt) {
    const moveSpeed = 260; // px/sec
    const depthSpeed = 90; // px/sec
    const b = bounds();
    if (keys.has('ArrowLeft')) player.x = clamp(player.x - moveSpeed * dt, b.min, b.max);
    if (keys.has('ArrowRight')) player.x = clamp(player.x + moveSpeed * dt, b.min, b.max);
    if (keys.has('ArrowUp')) player.depth = clamp(player.depth - depthSpeed * dt, PIPE_DEPTH_MIN, PIPE_DEPTH_MAX);
    if (keys.has('ArrowDown')) player.depth = clamp(player.depth + depthSpeed * dt, PIPE_DEPTH_MIN, PIPE_DEPTH_MAX);
  }

  // --- Starfield background --------------------------------------------------

  const stars = Array.from({ length: 90 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: Math.random() * 1.6 + 0.4,
    phase: Math.random() * Math.PI * 2,
  }));

  function drawBackground(t) {
    ctx.fillStyle = '#05050c';
    ctx.fillRect(0, 0, cssWidth, cssHeight);
    for (const s of stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(t * 0.002 + s.phase);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = '#cfe8ff';
      ctx.beginPath();
      ctx.arc(s.x * cssWidth, s.y * cssHeight, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // --- Ship + half-pipe rendering --------------------------------------------

  function drawGround() {
    const groundY = cssHeight - GROUND_MARGIN + PLAYER_HEIGHT / 2 + 6;
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(cssWidth, groundY);
    ctx.stroke();
  }

  function drawShip(cx, groundY) {
    const w = PLAYER_WIDTH;
    const h = PLAYER_HEIGHT;
    const top = groundY - h;

    ctx.save();
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#1fd6ff';
    ctx.beginPath();
    ctx.moveTo(cx, top);
    ctx.lineTo(cx + w / 2, groundY);
    ctx.lineTo(cx - w / 2, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHalfPipe(cx, groundY, depth) {
    // The bottom-center point stays anchored just above the ship; only the
    // two side walls rise (steeper) or drop (flatter) with depth.
    const shipTop = groundY - PLAYER_HEIGHT;
    const bottomY = shipTop - 10;
    const half = PIPE_HALF_WIDTH;
    const sideY = bottomY - depth;
    const controlY = bottomY + depth;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx - half, sideY);
    ctx.quadraticCurveTo(cx, controlY, cx + half, sideY);
    ctx.stroke();
    ctx.restore();

    // End posts so the pipe reads as a rim rather than a floating line.
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - half, sideY);
    ctx.lineTo(cx - half, sideY + 8);
    ctx.moveTo(cx + half, sideY);
    ctx.lineTo(cx + half, sideY + 8);
    ctx.stroke();
  }

  // --- Main loop --------------------------------------------------------------

  let lastTime = 0;

  function frame(t) {
    if (!lastTime) lastTime = t;
    const dt = Math.min(0.05, (t - lastTime) / 1000);
    lastTime = t;

    applyKeyboard(dt);
    drawBackground(t);
    drawGround();

    const groundY = cssHeight - GROUND_MARGIN;
    drawShip(player.x, groundY);
    drawHalfPipe(player.x, groundY, player.depth);

    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);

  resize();
  player.x = cssWidth / 2;
  requestAnimationFrame(frame);
})();
