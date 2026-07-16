(function () {
  var canvas = document.getElementById('drawCanvas');
  var ctx = canvas.getContext('2d');
  var wrap = document.getElementById('canvasWrap');
  var modeBtn = document.getElementById('modeBtn');
  var eraseBtn = document.getElementById('eraseBtn');
  var modeLabel = document.getElementById('modeLabel');

  var BLACK_WIDTH = 22;
  var PURPLE_WIDTH = 48;
  var PURPLE_COLOR = '#8a2be2';

  var blackLayer = document.createElement('canvas');
  var purpleLayer = document.createElement('canvas');
  var blackCtx = blackLayer.getContext('2d');
  var purpleCtx = purpleLayer.getContext('2d');

  var mode = 'black'; // 'black' or 'purple'
  var drawing = false;
  var lastX = 0, lastY = 0;
  var activePointerId = null;

  function sizeCanvases() {
    var rect = wrap.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    var w = Math.max(1, Math.round(rect.width * dpr));
    var h = Math.max(1, Math.round(rect.height * dpr));

    [canvas, blackLayer, purpleLayer].forEach(function (c) {
      if (c.width === w && c.height === h) return;
      var old = document.createElement('canvas');
      old.width = c.width;
      old.height = c.height;
      var hadContent = c.width > 0 && c.height > 0;
      if (hadContent) old.getContext('2d').drawImage(c, 0, 0);
      c.width = w;
      c.height = h;
      if (hadContent) c.getContext('2d').drawImage(old, 0, 0, old.width, old.height, 0, 0, w, h);
    });

    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    render();
  }

  function render() {
    var w = canvas.width, h = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#fdfdfb';
    ctx.fillRect(0, 0, w, h);

    if (mode === 'black') {
      ctx.drawImage(blackLayer, 0, 0);
    } else {
      ctx.drawImage(purpleLayer, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(blackLayer, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  function getPos(evt) {
    var rect = canvas.getBoundingClientRect();
    var scaleX = canvas.width / rect.width;
    var scaleY = canvas.height / rect.height;
    return {
      x: (evt.clientX - rect.left) * scaleX,
      y: (evt.clientY - rect.top) * scaleY
    };
  }

  function currentLayerCtx() {
    return mode === 'black' ? blackCtx : purpleCtx;
  }

  function currentColor() {
    return mode === 'black' ? '#000000' : PURPLE_COLOR;
  }

  function currentWidth() {
    return mode === 'black' ? BLACK_WIDTH : PURPLE_WIDTH;
  }

  function dot(x, y) {
    var lctx = currentLayerCtx();
    lctx.fillStyle = currentColor();
    lctx.beginPath();
    lctx.arc(x, y, currentWidth() / 2, 0, Math.PI * 2);
    lctx.fill();
  }

  function lineTo(x0, y0, x1, y1) {
    var lctx = currentLayerCtx();
    lctx.strokeStyle = currentColor();
    lctx.lineWidth = currentWidth();
    lctx.lineCap = 'round';
    lctx.lineJoin = 'round';
    lctx.beginPath();
    lctx.moveTo(x0, y0);
    lctx.lineTo(x1, y1);
    lctx.stroke();
  }

  function onPointerDown(evt) {
    if (activePointerId !== null) return;
    activePointerId = evt.pointerId;
    canvas.setPointerCapture(evt.pointerId);
    drawing = true;
    var p = getPos(evt);
    lastX = p.x;
    lastY = p.y;
    dot(p.x, p.y);
    render();
  }

  function onPointerMove(evt) {
    if (!drawing || evt.pointerId !== activePointerId) return;
    var p = getPos(evt);
    lineTo(lastX, lastY, p.x, p.y);
    lastX = p.x;
    lastY = p.y;
    render();
  }

  function onPointerUp(evt) {
    if (evt.pointerId !== activePointerId) return;
    drawing = false;
    activePointerId = null;
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerUp);

  modeBtn.addEventListener('click', function () {
    mode = mode === 'black' ? 'purple' : 'black';
    modeBtn.textContent = mode === 'black' ? 'Invisible Ink' : 'Back to Drawing';
    modeBtn.classList.toggle('active', mode === 'purple');
    modeLabel.textContent = mode === 'black' ? 'Black Pen' : 'Invisible Ink';
    modeLabel.classList.toggle('active', mode === 'purple');
    render();
  });

  eraseBtn.addEventListener('click', function () {
    var lctx = currentLayerCtx();
    var layer = mode === 'black' ? blackLayer : purpleLayer;
    lctx.clearRect(0, 0, layer.width, layer.height);
    render();
  });

  window.addEventListener('resize', sizeCanvases);
  window.addEventListener('orientationchange', sizeCanvases);

  document.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });

  sizeCanvases();
})();
