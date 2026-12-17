/* Research directions: the boxes that filter the papers, and the small figure beside the statement.
   The figure is one set of dots. They start as a loose grey cloud and fold into flat blue pieces;
   with Computation picked the same dots become LUQ's bits per layer. It plays once and then stays still. */
(function () {
  'use strict';

  var section = document.getElementById('directions');
  var papers = document.getElementById('publications');
  var showAll = document.getElementById('show-all');
  var canvas = document.getElementById('dots');
  if (!section || !papers || !showAll || !canvas || !canvas.getContext) return;

  /* ---------- the dots ---------- */
  var GREY = [170, 177, 190], BLUE = [23, 114, 208];
  var SHADES = [[88, 156, 226], [23, 114, 208], [14, 82, 158], [23, 114, 208], [88, 156, 226]];   // one per flat piece
  // activation entropy per layer, read off the plot on the LUQ page; layers under the cut lose half their bits
  var ENTROPY = [6.541, 6.467, 6.404, 6.458, 6.484, 6.534, 6.516, 6.501, 6.535, 6.519, 6.514, 6.535, 6.535, 6.550, 6.542, 6.534, 6.546, 6.526, 6.532, 6.513, 6.519, 6.550, 6.472, 6.500, 6.504, 6.413, 6.439];
  var CUT = 6.5, LAYERS = ENTROPY.length, BITS = 4, DEEP = 4, DEPTH = 0.85, K = SHADES.length;

  var seed = 11;
  function rand() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (6 * x - 15) + 10); }
  function rgba(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a.toFixed(3) + ')'; }
  function curve(u) { return [(u - 0.5) * 3.5, 0.56 * Math.sin(2 * Math.PI * u)]; }

  var corners = [], dots = [];
  for (var i = 0; i <= K; i++) corners.push(curve(i / K));
  for (var l = 0; l < LAYERS; l++) {
    for (var b = 0; b < BITS; b++) {
      for (var d = 0; d < DEEP; d++) {
        var u = (l + (b + rand()) / BITS) / LAYERS, k = Math.min(K - 1, Math.floor(u * K)), f = u * K - k;
        var z = ((d + rand()) / DEEP * 2 - 1) * DEPTH, c = curve(u), low = ENTROPY[l] < CUT;
        dots.push({
          delay: l / LAYERS,
          // x, y, z, r, g, b, alpha in each pose
          cloud: [c[0] + (rand() - 0.5) * 0.5, c[1] * 0.8 + (rand() - 0.5) * 0.75, z * 1.05 + (rand() - 0.5) * 0.3].concat(GREY, 0.9),
          fold: [mix(corners[k][0], corners[k + 1][0], f), mix(corners[k][1], corners[k + 1][1], f), z].concat(SHADES[k], 1),
          // one column of dots per layer, four dots to a bit; in low-entropy layers the top two bits drop into the bottom two
          bits: [(l - (LAYERS - 1) / 2) * 0.136, ((low ? b % 2 : b) - 1.5) * 0.37 + (d - 1.5) * 0.074, 0].concat(low ? BLUE : GREY, 1)
        });
      }
    }
  }
  var CAMERA = { cloud: [-0.6, 0.45, 0], fold: [-0.16, 0.64, 1], bits: [0, 0, 0] };   // yaw, pitch, how visible the pieces are

  var pose = 'cloud', now = { dots: dots.map(function (p) { return p.cloud.slice(); }), camera: CAMERA.cloud.slice() };
  var from = null, began = null, span = 0, raf = null;

  function draw() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    var ctx = canvas.getContext('2d'), s = Math.min(w / 4.05, h / 2.5);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var yaw = now.camera[0], pitch = now.camera[1], pieces = now.camera[2];
    var cosy = Math.cos(yaw), siny = Math.sin(yaw), cosp = Math.cos(pitch), sinp = Math.sin(pitch);
    function project(x, y, zz) {
      var across = x * cosy + zz * siny, away = -x * siny + zz * cosy;
      return [w / 2 + across * s, h / 2 - (y * cosp - away * sinp) * s, y * sinp + away * cosp];
    }

    if (pieces > 0.01) {
      for (var n = 0; n < K; n++) {
        var a = corners[n], e = corners[n + 1];
        ctx.beginPath();
        [[a, -DEPTH], [e, -DEPTH], [e, DEPTH], [a, DEPTH]].forEach(function (q, m) {
          var at = project(q[0][0], q[0][1], q[1]);
          if (m) ctx.lineTo(at[0], at[1]); else ctx.moveTo(at[0], at[1]);
        });
        ctx.closePath();
        ctx.fillStyle = rgba(SHADES[n], 0.13 * pieces);
        ctx.fill();
        ctx.strokeStyle = rgba(SHADES[n], 0.35 * pieces);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    now.dots.map(function (p) { return { at: project(p[0], p[1], p[2]), p: p }; })
      .sort(function (m, n) { return n.at[2] - m.at[2]; })
      .forEach(function (o) {
        if (o.p[6] < 0.02) return;
        ctx.beginPath();
        ctx.arc(o.at[0], o.at[1], 1.75 * (1 - 0.12 * o.at[2]), 0, 6.2832);
        ctx.fillStyle = rgba([o.p[3], o.p[4], o.p[5]], o.p[6]);
        ctx.fill();
      });
  }

  function frame(ms) {
    if (began === null) began = ms;
    var t = (ms - began) / 1000, whole = ease(t / span);
    now.dots.forEach(function (p, n) {                                    // the dots set off one after another, left to right
      var g = ease((t - dots[n].delay * span * 0.35) / (span * 0.65)), to = dots[n][pose], start = from.dots[n];
      for (var m = 0; m < 7; m++) p[m] = mix(start[m], to[m], g);
      p[1] += 0.22 * Math.sin(Math.PI * g);
    });
    for (var m = 0; m < 3; m++) now.camera[m] = mix(from.camera[m], CAMERA[pose][m], whole);
    draw();
    raf = t < span ? requestAnimationFrame(frame) : null;
  }
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function go(to, seconds) {
    if (to === pose) return;
    pose = to;
    if (still) {
      now = { dots: dots.map(function (p) { return p[to].slice(); }), camera: CAMERA[to].slice() };
      draw();
      return;
    }
    from = { dots: now.dots.map(function (p) { return p.slice(); }), camera: now.camera.slice() };
    began = null;
    span = seconds;
    if (raf === null) raf = requestAnimationFrame(frame);
  }

  /* ---------- boxes: show one direction's papers ---------- */
  var list = Array.prototype.slice.call(papers.children), view = 'all', seen = false;
  function each(selector, fn) { Array.prototype.forEach.call(section.querySelectorAll(selector), fn); }
  function viewOf(hash) { return /^#(learning|computation|misc)$/.test(hash) ? hash.slice(1) : 'all'; }
  function poseOf(v) { return v === 'computation' ? 'bits' : 'fold'; }

  function show(to) {
    if (to === view) return;
    view = to;
    section.setAttribute('data-view', to);
    each('.box', function (e) {
      if (e.getAttribute('data-view') === to) e.setAttribute('aria-current', 'true'); else e.removeAttribute('aria-current');
    });
    list.forEach(function (p) { p.hidden = to !== 'all' && p.getAttribute('data-theme') !== to; });
    showAll.hidden = to === 'all';
    papers.classList.remove('refreshed');
    void papers.offsetWidth;
    papers.classList.add('refreshed');
    if (seen) go(poseOf(to), 1.8);
  }
  function jump(paper, instant) {                                         // to one paper, wherever it is listed
    if (paper.hidden) show('all');
    paper.scrollIntoView(instant ? { behavior: 'instant' } : undefined);
    paper.classList.remove('jumped');
    void paper.offsetWidth;
    paper.classList.add('jumped');
  }

  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('a[href^="#"]');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    var hash = link.getAttribute('href'), filter = link.hasAttribute('data-view');
    var paper = document.getElementById(hash.slice(1));
    if (!filter && list.indexOf(paper) < 0) return;
    e.preventDefault();
    if (filter && viewOf(hash) === view) hash = '#publications';            // a second click on a box goes back to the full list
    if (location.hash !== hash) history.pushState(null, '', hash);
    if (filter) show(viewOf(hash)); else jump(paper);
  });
  window.addEventListener('popstate', function () { show(viewOf(location.hash)); });

  /* ---------- start ---------- */
  draw();
  window.addEventListener('resize', function () { if (raf === null) draw(); });
  function play() { seen = true; go(poseOf(view), 2.6); }
  if (still || !('IntersectionObserver' in window)) play();
  else {
    var watch = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { watch.disconnect(); setTimeout(play, 500); }
    }, { threshold: 0.9, rootMargin: '0px 0px -10% 0px' });
    watch.observe(canvas);
  }

  var first = location.hash && document.getElementById(location.hash.slice(1));
  if (viewOf(location.hash) !== 'all') { show(viewOf(location.hash)); section.scrollIntoView({ behavior: 'instant' }); }
  else if (list.indexOf(first) >= 0) jump(first, true);
})();
