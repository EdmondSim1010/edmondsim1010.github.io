/* Burrau's problem: three stars at the corners of a 3-4-5 triangle, let go from rest.
   Several hundred copies run at once, each nudged by about a thousandth of a unit.   */

// Many copies of one three-body system, started almost identically. RK4 with a step that shrinks in close encounters.
function makeEnsemble(n, m, start, nudge, soft = 0.01) {
  const s = new Float64Array(n * 12), t = new Float64Array(n), e2 = soft * soft, k = new Float64Array(12), a = new Float64Array(12), u = new Float64Array(12);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) for (let b = 0; b < 3; b++) for (let d = 0; d < 2; d++)
    s[i * 12 + b * 2 + d] = start[b][d] + (i ? (rnd() + rnd() - 1) * nudge : 0);
  function deriv(q, o) {
    for (let j = 0; j < 6; j++) { o[j] = q[6 + j]; o[6 + j] = 0; }
    let near = 1e9;
    for (let i = 0; i < 2; i++) for (let j = i + 1; j < 3; j++) {
      const x = q[j * 2] - q[i * 2], y = q[j * 2 + 1] - q[i * 2 + 1], r2 = x * x + y * y + e2, g = 1 / (r2 * Math.sqrt(r2));
      o[6 + i * 2] += m[j] * g * x; o[7 + i * 2] += m[j] * g * y; o[6 + j * 2] -= m[i] * g * x; o[7 + j * 2] -= m[i] * g * y;
      near = Math.min(near, 1 / (g * (m[i] + m[j])));
    }
    return near;
  }
  function step(i, until, budget) {
    const o = i * 12, q = s.subarray(o, o + 12); let c = 0;
    while (t[i] < until && c++ < budget) {
      const near = deriv(q, k), h = Math.min(0.045 * Math.sqrt(near), until - t[i] + 1e-9, 0.02);
      for (let j = 0; j < 12; j++) { a[j] = k[j]; u[j] = q[j] + k[j] * h / 2; }
      deriv(u, k); for (let j = 0; j < 12; j++) { a[j] += 2 * k[j]; u[j] = q[j] + k[j] * h / 2; }
      deriv(u, k); for (let j = 0; j < 12; j++) { a[j] += 2 * k[j]; u[j] = q[j] + k[j] * h; }
      deriv(u, k); for (let j = 0; j < 12; j++) q[j] += (a[j] + k[j]) * h / 6;
      t[i] += h;
    }
    return c;
  }
  function energy(i) {
    const q = s.subarray(i * 12, i * 12 + 12); let E = 0;
    for (let b = 0; b < 3; b++) E += m[b] * (q[6 + b * 2] ** 2 + q[7 + b * 2] ** 2) / 2;
    for (let b = 0; b < 2; b++) for (let c = b + 1; c < 3; c++) E -= m[b] * m[c] / Math.sqrt((q[b * 2] - q[c * 2]) ** 2 + (q[b * 2 + 1] - q[c * 2 + 1]) ** 2 + e2);
    return E;
  }
  return { s, t, step, energy, n };
}

// Every copy leaves its own hairline. Drag a star to start again from there.
export function threeBody(cv, o) {
  const g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const scenes = o.scenes; let sc = 0, start, m, e, W, H, D, S, cx, cy, T, hold = 0, drag = -1, raf = 0, seen = true, px, col;
  const N = innerWidth < 700 ? 260 : 520;
  const X = x => cx + x * S, Y = y => cy - y * S;
  function size() { const r = cv.getBoundingClientRect(); D = Math.min(devicePixelRatio || 1, 2); W = cv.width = Math.round(r.width * D); H = cv.height = Math.round(r.height * D); frame(); }
  function frame() { S = Math.min(W / scenes[sc].w, H / scenes[sc].h); cx = W * (o.cx ?? .5) - scenes[sc].x * S; cy = H * (o.cy ?? .5) + scenes[sc].y * S; }
  function begin(st) {
    start = st || scenes[sc].start.map(p => p.slice()); m = scenes[sc].m; frame();
    e = makeEnsemble(N, m, start, scenes[sc].nudge); T = 0; hold = 0; px = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) px[i * 6 + j] = j & 1 ? Y(e.s[i * 12 + j]) : X(e.s[i * 12 + j]);
    wipe(1); marks();
  }
  const wipe = a => { g.globalAlpha = a; g.globalCompositeOperation = 'destination-out'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }; // trails fade to transparent, so the page shows through
  function marks() {                                                 // the three starting points
    g.globalAlpha = .75;
    for (let b = 0; b < 3; b++) { g.strokeStyle = o.ink[b]; g.lineWidth = D * 1.1; g.beginPath(); g.arc(X(start[b][0]), Y(start[b][1]), D * (4 + m[b]), 0, 7); g.stroke(); }
  }
  function advance(dt) {
    T += dt;
    for (let i = 0; i < N; i++) e.step(i, T, 4000);
    g.lineWidth = D * .55; g.lineCap = 'butt';
    for (let b = 0; b < 3; b++) {
      g.strokeStyle = o.ink[b]; g.globalAlpha = o.alpha; 
      for (let i = 0; i < N; i++) { const k = i * 6 + b * 2, x = X(e.s[i * 12 + b * 2]), y = Y(e.s[i * 12 + b * 2 + 1]);
        g.beginPath(); g.moveTo(px[k], px[k + 1]); g.lineTo(x, y); g.stroke(); px[k] = x; px[k + 1] = y; }
    }
  }
  let n = 0, last = 0, paused = still;
  function tick(now) {
    raf = 0; if (!seen || paused) return; const dt = Math.min(.04, last ? (now - last) / 1000 : 1 / 60); last = now;
    if (T < scenes[sc].end) {
      for (let q = 0; q < 3; q++) advance(scenes[sc].rate * dt / 3);
      if ((n += dt) > 1 / 6) { n = 0; wipe(o.fade); marks(); }
    } else if ((hold += dt) > 2.5) { sc = (sc + 1) % scenes.length; begin(); }
    raf = requestAnimationFrame(tick);
  }
  const go = () => { last = 0; if (!raf && !paused) raf = requestAnimationFrame(tick); };
  const at = ev => { const r = cv.getBoundingClientRect(); return [((ev.clientX - r.left) * D - cx) / S, (cy - (ev.clientY - r.top) * D) / S]; };
  cv.addEventListener('pointerdown', ev => { const p = at(ev); let d = 1e9; for (let b = 0; b < 3; b++) { const q = Math.hypot(p[0] - start[b][0], p[1] - start[b][1]); if (q < d) { d = q; drag = b; } }
    if (d * S > 44 * D) { drag = -1; return; } cv.setPointerCapture(ev.pointerId); cancelAnimationFrame(raf); raf = 0; });
  cv.addEventListener('pointermove', ev => { if (drag < 0) return; start[drag] = at(ev); wipe(1); marks(); });
  const up = () => { if (drag < 0) return; drag = -1; begin(start); if (paused) plate(); else go(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  function plate() { let k = 0; while (T < scenes[sc].still) { advance(scenes[sc].rate / 180); if (++k % 30 == 0) wipe(o.fade); } marks(); }
  size(); begin(); if (still) plate(); else go();
  const ro = new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (Math.abs(r.width * D - W) > 2) { size(); begin(); if (still) plate(); } }); ro.observe(cv);
  const io = new IntersectionObserver(x => { seen = x[0].isIntersecting; if (seen) go(); }); io.observe(cv);
  return { get paused() { return paused; }, toggle() { paused = !paused; go(); }, skip(t) { let k = 0; while (T < t) { advance(scenes[sc].rate / 180); if (++k % 30 == 0) wipe(o.fade); } marks(); } };
}
