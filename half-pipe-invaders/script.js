(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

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
    clampFormation();
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  // --- Player / half-pipe state -------------------------------------------

  const PLAYER_WIDTH = 46;
  const PLAYER_HEIGHT = 22;
  const PIPE_HALF_WIDTH = 55;
  const PIPE_DEPTH_MIN = 13; // ~25 degrees off horizontal at the walls, even fully "flattened"
  const PIPE_DEPTH_MAX = 150; // ~80 degrees, a near-vertical wall at full steepness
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

  // The bottom-center of the pipe is anchored just above the ship; only the
  // side walls move as depth changes. Shared by physics and rendering so the
  // ball and the drawn curve always agree on where the surface is.
  function pipeGeometry() {
    const groundY = cssHeight - GROUND_MARGIN;
    const shipTop = groundY - PLAYER_HEIGHT;
    const bottomY = shipTop - 10;
    return { groundY, shipTop, bottomY };
  }

  function pipeSurfaceY(s, depth) {
    const { bottomY } = pipeGeometry();
    return bottomY - depth * s * s;
  }

  // --- Drag controls --------------------------------------------------------
  // One finger/pointer drag drives both axes at once: horizontal delta slides
  // the ship left/right, vertical delta reshapes the pipe (swipe up = taller/
  // steeper, swipe down = flatter), tracked incrementally so the ship never
  // jumps to the touch point. Pointer events cover touch, mouse, and stylus.

  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  function onPointerDown(e) {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    const b = bounds();
    player.x = clamp(player.x + dx, b.min, b.max);
    player.depth = clamp(player.depth - dy, PIPE_DEPTH_MIN, PIPE_DEPTH_MAX);
    e.preventDefault();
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
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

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
    if (keys.has('ArrowUp')) player.depth = clamp(player.depth + depthSpeed * dt, PIPE_DEPTH_MIN, PIPE_DEPTH_MAX);
    if (keys.has('ArrowDown')) player.depth = clamp(player.depth - depthSpeed * dt, PIPE_DEPTH_MIN, PIPE_DEPTH_MAX);
  }

  // --- Invaders --------------------------------------------------------------

  const INVADER_COLS = 4;
  const INVADER_ROWS = 2;
  const INVADER_SPACING_X = 58;
  const INVADER_SPACING_Y = 42;
  const INVADER_W = 30;
  const INVADER_H = 20;
  const INVADER_SPEED = 55; // px/sec
  const INVADER_COLOR = '#ff4d8d';
  const INVADER_TOP = 78;
  const DESCEND_STEP = 28; // px dropped per bounce, after the first
  const EXPLODE_DURATION = 0.4;
  const MAX_ENEMY_MISSILES = 3;

  let invaders = [];
  const formation = { x: 0, dir: 1, dropOffset: 0, bounceCount: 0 };

  function formationWidth() {
    return (INVADER_COLS - 1) * INVADER_SPACING_X;
  }

  // How far the cluster is still allowed to drop before its lowest row would
  // crowd the pipe's tallest possible reach.
  function maxDescend() {
    const { bottomY } = pipeGeometry();
    const lowestRowY = INVADER_TOP + (INVADER_ROWS - 1) * INVADER_SPACING_Y;
    return Math.max(0, bottomY - PIPE_DEPTH_MAX - lowestRowY - 60);
  }

  // Bounding box of only the invaders still alive, so the bounce edges track
  // the actual remaining cluster instead of the original full grid — a
  // narrowed cluster (edge columns destroyed) still travels all the way to
  // both screen edges instead of stopping short.
  function aliveBoundsX() {
    let min = Infinity;
    let max = -Infinity;
    for (const inv of invaders) {
      if (!inv.alive) continue;
      const pos = invaderPos(inv);
      if (pos.x - INVADER_W / 2 < min) min = pos.x - INVADER_W / 2;
      if (pos.x + INVADER_W / 2 > max) max = pos.x + INVADER_W / 2;
    }
    return min <= max ? { min, max } : null;
  }

  function clampFormation() {
    const b = aliveBoundsX();
    if (!b) return;
    if (b.min < SIDE_MARGIN) formation.x += SIDE_MARGIN - b.min;
    else if (b.max > cssWidth - SIDE_MARGIN) formation.x -= b.max - (cssWidth - SIDE_MARGIN);
  }

  function initInvaders() {
    invaders = [];
    for (let row = 0; row < INVADER_ROWS; row++) {
      for (let col = 0; col < INVADER_COLS; col++) {
        invaders.push({
          col,
          row,
          alive: true,
          exploding: false,
          explodeT: 0,
          fireCooldown: rand(1.2, 3.2),
        });
      }
    }
    formation.x = (cssWidth - formationWidth()) / 2;
    formation.dir = 1;
    formation.dropOffset = 0;
    formation.bounceCount = 0;
  }

  function invaderPos(inv) {
    return {
      x: formation.x + inv.col * INVADER_SPACING_X,
      y: INVADER_TOP + formation.dropOffset + inv.row * INVADER_SPACING_Y,
    };
  }

  function countActiveEnemyMissiles() {
    return missiles.reduce((n, m) => n + (!m.dead && m.owner === 'enemy' ? 1 : 0), 0);
  }

  // The first time the cluster reaches an edge just reverses it (that's
  // "gone side to side once"); every bounce after that also steps it down.
  function bounceFormation() {
    formation.dir *= -1;
    formation.bounceCount += 1;
    if (formation.bounceCount > 1) {
      formation.dropOffset = Math.min(formation.dropOffset + DESCEND_STEP, maxDescend());
    }
  }

  function updateInvaders(dt) {
    formation.x += formation.dir * INVADER_SPEED * dt;

    const b = aliveBoundsX();
    if (b) {
      if (formation.dir < 0 && b.min < SIDE_MARGIN) {
        formation.x += SIDE_MARGIN - b.min;
        bounceFormation();
      } else if (formation.dir > 0 && b.max > cssWidth - SIDE_MARGIN) {
        formation.x -= b.max - (cssWidth - SIDE_MARGIN);
        bounceFormation();
      }
    }

    for (const inv of invaders) {
      if (!inv.alive) continue;
      if (inv.exploding) {
        inv.explodeT += dt;
        if (inv.explodeT >= EXPLODE_DURATION) inv.alive = false;
        continue;
      }
      inv.fireCooldown -= dt;
      if (inv.fireCooldown <= 0) {
        if (countActiveEnemyMissiles() < MAX_ENEMY_MISSILES) {
          spawnEnemyMissile(inv);
          inv.fireCooldown = rand(1.4, 3.2);
        } else {
          inv.fireCooldown = rand(0.3, 0.6);
        }
      }
    }
  }

  function killInvader(inv) {
    const pos = invaderPos(inv);
    inv.exploding = true;
    inv.explodeT = 0;
    spawnExplosion(pos.x, pos.y);
  }

  // --- Missiles ----------------------------------------------------------------
  // Enemy missiles fall straight down. Touching the half-pipe curve catches
  // them onto the rail; they roll from the entry side, across the fixed
  // bottom, and launch off the *opposite* wall back upward as player-owned
  // missiles that can pop an invader on contact.

  const GRAVITY = 180; // px/sec^2
  const ENEMY_FALL_SPEED = 110;
  const LAUNCH_SPEED = 480;
  const RAIL_TRANSIT_TIME = 0.6; // seconds for a full end-to-end traverse

  let missiles = [];

  function spawnEnemyMissile(inv) {
    const pos = invaderPos(inv);
    missiles.push({
      x: pos.x,
      y: pos.y + INVADER_H / 2,
      vx: 0,
      vy: ENEMY_FALL_SPEED,
      owner: 'enemy',
      state: 'flying',
      trail: [],
      smokeTimer: 0,
      dead: false,
    });
  }

  function easeInOutSine(p) {
    return -(Math.cos(Math.PI * p) - 1) / 2;
  }

  function pushTrail(m) {
    m.trail.push({ x: m.x, y: m.y });
    if (m.trail.length > 8) m.trail.shift();
  }

  function updateMissiles(dt) {
    for (const m of missiles) {
      if (m.dead) continue;

      if (m.state === 'flying') {
        m.vy += GRAVITY * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        pushTrail(m);

        m.smokeTimer -= dt;
        if (m.smokeTimer <= 0) {
          spawnSmoke(m.x, m.y);
          m.smokeTimer = 0.05;
        }

        if (m.vy > 0) {
          const s = (m.x - player.x) / PIPE_HALF_WIDTH;
          if (Math.abs(s) <= 1) {
            const curveY = pipeSurfaceY(s, player.depth);
            if (m.y >= curveY) {
              const entryS = clamp(s, -1, 1);
              const target = entryS >= 0 ? -1 : 1;
              const dist = Math.abs(target - entryS);
              m.state = 'onRail';
              m.railEntryS = entryS;
              m.railTarget = target;
              m.railProgress = 0;
              m.railDuration = Math.max(0.18, RAIL_TRANSIT_TIME * (dist / 2));
              continue;
            }
          }
          if (m.y > cssHeight + 40) m.dead = true;
        } else if (m.owner === 'player') {
          for (const inv of invaders) {
            if (!inv.alive || inv.exploding) continue;
            const pos = invaderPos(inv);
            if (Math.abs(m.x - pos.x) < INVADER_W * 0.55 && Math.abs(m.y - pos.y) < INVADER_H * 0.65) {
              killInvader(inv);
              m.dead = true;
              break;
            }
          }
        }

        if (m.x < -40 || m.x > cssWidth + 40 || m.y < -60) m.dead = true;
      } else if (m.state === 'onRail') {
        m.railProgress += dt / m.railDuration;
        if (m.railProgress >= 1) {
          const dirSign = m.railTarget;
          const depth = player.depth;
          const rawVx = PIPE_HALF_WIDTH * dirSign;
          const rawVy = -2 * depth;
          const mag = Math.hypot(rawVx, rawVy) || 1;
          m.vx = (LAUNCH_SPEED * rawVx) / mag;
          m.vy = (LAUNCH_SPEED * rawVy) / mag;
          m.x = player.x + PIPE_HALF_WIDTH * dirSign;
          m.y = pipeSurfaceY(dirSign, depth);
          m.state = 'flying';
          m.owner = 'player';
          pushTrail(m);
        } else {
          const eased = easeInOutSine(m.railProgress);
          const s = m.railEntryS + (m.railTarget - m.railEntryS) * eased;
          m.x = player.x + PIPE_HALF_WIDTH * s;
          m.y = pipeSurfaceY(s, player.depth);
          pushTrail(m);
        }
      }
    }

    missiles = missiles.filter((m) => !m.dead);
  }

  // --- Particles: smoke contrail + explosion sparks ---------------------------

  let particles = [];

  function spawnSmoke(x, y) {
    particles.push({
      type: 'smoke',
      x: x + rand(-2, 2),
      y: y + rand(-2, 2),
      vx: rand(-6, 6),
      vy: rand(-16, -4),
      life: 0,
      maxLife: rand(0.4, 0.65),
      size: rand(3, 5.5),
    });
  }

  function spawnExplosion(x, y) {
    const count = 16;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + rand(-0.2, 0.2);
      const speed = rand(70, 220);
      particles.push({
        type: 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: rand(0.3, 0.55),
        size: rand(2, 3.5),
      });
    }
    particles.push({ type: 'flash', x, y, life: 0, maxLife: 0.18, size: 4 });
  }

  function updateParticles(dt) {
    for (const p of particles) {
      p.life += dt;
      if (p.type !== 'flash') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.type === 'spark') p.vx *= 0.94;
      }
    }
    particles = particles.filter((p) => p.life < p.maxLife);
  }

  function drawParticles() {
    for (const p of particles) {
      const t = p.life / p.maxLife;
      const alpha = 1 - t;
      ctx.save();
      if (p.type === 'smoke') {
        ctx.fillStyle = `rgba(190, 198, 210, ${alpha * 0.45})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + t * 1.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'spark') {
        ctx.fillStyle = `rgba(255, 140, 180, ${alpha})`;
        ctx.shadowColor = INVADER_COLOR;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'flash') {
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (2.5 - t * 1.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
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
    const { groundY } = pipeGeometry();
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, groundY + PLAYER_HEIGHT / 2 + 6);
    ctx.lineTo(cssWidth, groundY + PLAYER_HEIGHT / 2 + 6);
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

  function drawHalfPipe(cx, depth) {
    // The bottom-center point stays anchored just above the ship; only the
    // two side walls rise (steeper) or drop (flatter) with depth.
    const { bottomY } = pipeGeometry();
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

  // --- Invader rendering --------------------------------------------------------

  function drawInvader(x, y) {
    const w = INVADER_W;
    const h = INVADER_H;
    ctx.save();
    ctx.shadowColor = INVADER_COLOR;
    ctx.shadowBlur = 8;
    ctx.fillStyle = INVADER_COLOR;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.lineTo(x - w / 2, y - h * 0.25);
    ctx.lineTo(x - w * 0.22, y - h * 0.5);
    ctx.lineTo(x + w * 0.22, y - h * 0.5);
    ctx.lineTo(x + w / 2, y - h * 0.25);
    ctx.lineTo(x + w / 2, y);
    ctx.lineTo(x + w * 0.32, y + h * 0.22);
    ctx.lineTo(x + w * 0.14, y);
    ctx.lineTo(x - w * 0.14, y);
    ctx.lineTo(x - w * 0.32, y + h * 0.22);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#05050c';
    ctx.beginPath();
    ctx.arc(x - w * 0.14, y - h * 0.22, 2.2, 0, Math.PI * 2);
    ctx.arc(x + w * 0.14, y - h * 0.22, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawInvaders() {
    for (const inv of invaders) {
      if (!inv.alive || inv.exploding) continue;
      const pos = invaderPos(inv);
      drawInvader(pos.x, pos.y);
    }
  }

  // --- Missile rendering: a little green alien riding a skateboard -------------

  function missileFacing(m) {
    if (m.trail.length >= 2) {
      const a = m.trail[m.trail.length - 2];
      const b = m.trail[m.trail.length - 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001) return Math.atan2(dy, dx);
    }
    if (m.state === 'flying') return Math.atan2(m.vy, m.vx);
    return 0;
  }

  function drawMissiles() {
    for (const m of missiles) {
      const glow = m.owner === 'player' ? '0, 229, 255' : '255, 183, 3';
      const deckColor = m.owner === 'player' ? '#00e5ff' : '#ffb703';

      for (let i = 0; i < m.trail.length; i++) {
        const p = m.trail[i];
        const alpha = ((i + 1) / m.trail.length) * 0.5;
        ctx.fillStyle = `rgba(${glow}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.4 * ((i + 1) / m.trail.length), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(missileFacing(m));
      ctx.shadowColor = `rgb(${glow})`;

      // skateboard: deck + two wheels
      ctx.shadowBlur = 7;
      ctx.fillStyle = deckColor;
      ctx.beginPath();
      ctx.ellipse(0, 3.4, 7, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#161616';
      ctx.beginPath();
      ctx.arc(-4.4, 5, 1.2, 0, Math.PI * 2);
      ctx.arc(4.4, 5, 1.2, 0, Math.PI * 2);
      ctx.fill();

      // alien rider: green head/body with big dark eyes
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#5cfa7d';
      ctx.beginPath();
      ctx.ellipse(0, -0.5, 4.6, 5.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0a2b12';
      ctx.beginPath();
      ctx.ellipse(-1.9, -1.6, 1.3, 1.8, -0.3, 0, Math.PI * 2);
      ctx.ellipse(1.9, -1.6, 1.3, 1.8, 0.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  // --- Main loop --------------------------------------------------------------

  let lastTime = 0;

  function frame(t) {
    if (!lastTime) lastTime = t;
    const dt = Math.min(0.05, (t - lastTime) / 1000);
    lastTime = t;

    applyKeyboard(dt);
    updateInvaders(dt);
    updateMissiles(dt);
    updateParticles(dt);

    drawBackground(t);
    drawGround();
    drawInvaders();

    const { groundY } = pipeGeometry();
    drawShip(player.x, groundY);
    drawHalfPipe(player.x, player.depth);
    drawMissiles();
    drawParticles();

    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);

  resize();
  player.x = cssWidth / 2;
  initInvaders();
  requestAnimationFrame(frame);
})();
