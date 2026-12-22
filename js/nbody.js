/* A port of the arithmetic in github.com/EdmondSim1010/nbody-simulator:
   pairwise softened gravity and the same three integrators.            */

const AU = 1.496e11, DAY = 86400;
const ROSE = '#ffb3c4', AMBER = '#ffc21f', PALE = '#ffffff', SKY = '#7fe3ea', RUBY = '#ff4a5f';

function rngish() { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

const SCENES = {
  sun: { G: 6.674e-11, soft: 1e9, dt: DAY, per: 2, view: 1.8 * AU, clock: d => `day ${Math.round(d / DAY)}`, fling: 1.2e29, speed: 1.1e-7, method: 'verlet',
    bodies: () => [[1.989e30, 0, 0, 0, 0, AMBER, 20], [5.972e24, -AU, 0, 0, 29780, SKY, 9], [6.39e23, -1.524 * AU, 0, 0, 24070, RUBY, 7]] },
  eight: { G: 1, soft: 1e-3, dt: 0.005, per: 4, view: 1.22, tail: 200, clock: t => `t = ${t.toFixed(1)}`, fling: 0.12, speed: 1.4, method: 'rk4',
    bodies: () => [[1, 0.97000436, -0.24308753, 0.46620368, 0.43236573, ROSE, 13], [1, -0.97000436, 0.24308753, 0.46620368, 0.43236573, AMBER, 13], [1, 0, 0, -0.93240737, -0.86473146, SKY, 13]] },
  binary: { G: 6.674e-11, soft: 1e9, dt: DAY / 2, per: 3, view: 1.55e11, clock: d => `day ${Math.round(d / DAY)}`, fling: 1.2e29, speed: 1.1e-7, method: 'verlet',
    bodies: () => [[1.989e30, 1e11, 0, 0, 15e3, ROSE, 16], [1.989e30, -1e11, 0, 0, -15e3, AMBER, 16]] },
  galaxy: { G: 1, soft: 0.03, dt: 0.012, per: 1, view: 1.75, clock: t => `t = ${t.toFixed(1)}`, fling: 0.35, speed: 1.2, method: 'verlet', dust: true,
    bodies: () => {
      const r = rngish(), out = [[1, 0, 0, 0, 0, AMBER, 15]];
      for (let i = 0; i < 230; i++) {
        const d = 0.22 + Math.sqrt(r()) * 1.25, a = r() * 6.283, v = Math.sqrt(1 / d) * (0.97 + r() * 0.06);
        out.push([4e-5, d * Math.cos(a), d * Math.sin(a), -v * Math.sin(a), v * Math.cos(a), [PALE, ROSE, SKY, PALE, AMBER][i % 5], 1.4 + r() * 2]);
      }
      return out;
    } }
};

export function nbody(root) {
  const cv = root.querySelector('canvas'), g = cv.getContext('2d'), say = root.querySelector('[data-say]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let S, B, n, method, t, E0, seen = false, going = false, W = 0, H = 0, d = 1, ghost = null, paused = calm.matches, kin = 0;
  let X, V, A, M, trail;

  function accel(P) {
    const a = new Float64Array(2 * n), e2 = S.soft * S.soft;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (S.dust && i && j && M[i] < 1e-3 && M[j] < 1e-3) continue;        // dust does not pull on dust
      const dx = P[2 * j] - P[2 * i], dy = P[2 * j + 1] - P[2 * i + 1], q = dx * dx + dy * dy + e2, k = S.G / (q * Math.sqrt(q));
      a[2 * i] += k * M[j] * dx; a[2 * i + 1] += k * M[j] * dy; a[2 * j] -= k * M[i] * dx; a[2 * j + 1] -= k * M[i] * dy;
    }
    return a;
  }
  function energy() {
    let e = 0; const e2 = S.soft * S.soft;
    for (let i = 0; i < n; i++) {
      e += 0.5 * M[i] * (V[2 * i] ** 2 + V[2 * i + 1] ** 2);
      for (let j = i + 1; j < n; j++) if (!(S.dust && i && M[i] < 1e-3 && M[j] < 1e-3)) e -= S.G * M[i] * M[j] / Math.sqrt((X[2 * i] - X[2 * j]) ** 2 + (X[2 * i + 1] - X[2 * j + 1]) ** 2 + e2);
    }
    return e;
  }
  const add = (a, b, k) => { const r = new Float64Array(a.length); for (let i = 0; i < r.length; i++) r[i] = a[i] + k * b[i]; return r; };
  const step = {
    euler(h) { V = add(V, A, h); X = add(X, V, h); A = accel(X); },        // Euler-Cromer, as in the original
    verlet(h) { const X2 = add(add(X, V, h), A, h * h / 2), A2 = accel(X2); V = add(add(V, A, h / 2), A2, h / 2); X = X2; A = A2; },
    rk4(h) {
      const a1 = accel(X), v1 = V, a2 = accel(add(X, v1, h / 2)), v2 = add(V, a1, h / 2), a3 = accel(add(X, v2, h / 2)), v3 = add(V, a2, h / 2), a4 = accel(add(X, v3, h)), v4 = add(V, a3, h);
      const x = X, v = V; X = new Float64Array(2 * n); V = new Float64Array(2 * n);
      for (let i = 0; i < 2 * n; i++) { X[i] = x[i] + h / 6 * (v1[i] + 2 * v2[i] + 2 * v3[i] + v4[i]); V[i] = v[i] + h / 6 * (a1[i] + 2 * a2[i] + 2 * a3[i] + a4[i]); }
      A = accel(X);
    }
  };
  function load(name, m) {
    S = { light: SCENES[name].dust ? 1e-3 : 0, ...SCENES[name] }; B = S.bodies(); method = m || S.method; pack(); t = 0; trail = B.map(() => []); E0 = energy();
    for (let i = 0; i < (S.dust ? 0 : 420); i++) advance();
    paint(); report();
  }
  function pack() {
    n = B.length; M = B.map(b => b[0]); X = new Float64Array(2 * n); V = new Float64Array(2 * n);
    B.forEach((b, i) => { X[2 * i] = b[1]; X[2 * i + 1] = b[2]; V[2 * i] = b[3]; V[2 * i + 1] = b[4]; }); A = accel(X);
  }
  function careful() {                                      // shorter steps while two heavy bodies are close together
    let fast = 0; const e2 = S.soft * S.soft;
    for (let i = 0; i < n; i++) if (M[i] > S.light) for (let j = i + 1; j < n; j++) if (M[j] > S.light) fast = Math.max(fast, S.G * (M[i] + M[j]) / ((X[2 * i] - X[2 * j]) ** 2 + (X[2 * i + 1] - X[2 * j + 1]) ** 2 + e2) ** 1.5);
    return Math.max(S.dt / 256, 0.03 / Math.sqrt(fast));
  }
  function advance() {
    for (let i = 0; i < S.per; i++) { for (let left = S.dt; left > S.dt * 1e-9;) { const h = Math.min(left, careful()); step[method](h); left -= h; } t += S.dt; }
    if (!S.dust) for (let i = 0; i < n; i++) { trail[i].push(X[2 * i], X[2 * i + 1]); if (trail[i].length > (S.tail || 1100)) trail[i].splice(0, 2); }
  }
  const text = root.querySelector('.words p');
  const map = () => {                                       // wide: the space to the right of the words; narrow: below them
    if (W <= 900) return { k: Math.min(W * 0.47, H * 0.30) / S.view, x: W / 2, y: H - Math.min(W * 0.52, H * 0.31) };
    const left = text.offsetLeft + text.offsetWidth + 24, room = W - left - 24;
    return { k: Math.min(room / 2, H * 0.47) / S.view, x: left + room / 2, y: H * 0.5 };
  };
  function paint() {
    const { k, x, y } = map(); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255,255,255,.17)'; g.lineWidth = 1;
    for (let i = 1; i < 9; i++) { g.beginPath(); g.arc(x, y, S.view * k * i / 4, 0, 7); g.stroke(); }
    if (!S.dust) for (let i = 0; i < n; i++) {
      const T = trail[i], m = T.length / 2, parts = 10; g.strokeStyle = B[i][5];
      for (let q = 0; q < parts; q++) {
        const a = Math.floor(m * q / parts), b = Math.min(m - 1, Math.floor(m * (q + 1) / parts)); if (b <= a) continue;
        g.globalAlpha = 0.12 + 0.88 * ((q + 1) / parts) ** 1.6; g.lineWidth = 1 + 4.5 * ((q + 1) / parts) ** 2; g.beginPath();
        for (let j = a; j <= b; j++) g.lineTo(x + T[2 * j] * k, y - T[2 * j + 1] * k); g.stroke();
      }
      g.globalAlpha = 1;
    }
    for (let i = n - 1; i >= 0; i--) {
      const px = x + X[2 * i] * k, py = y - X[2 * i + 1] * k, r = B[i][6]; if (px < -60 || py < -60 || px > W + 60 || py > H + 60) continue;
      if (r < 4) {
        g.strokeStyle = B[i][5]; g.lineWidth = r; g.beginPath(); g.moveTo(px, py); g.lineTo(px - V[2 * i] * k * S.dt * 5, py + V[2 * i + 1] * k * S.dt * 5); g.stroke(); continue;
      }
      g.fillStyle = B[i][5]; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill();
      g.save(); g.clip(); g.fillStyle = 'rgba(40,0,60,.28)'; g.beginPath(); g.arc(px - r * 0.45, py - r * 0.45, r * 1.25, 0, 7, false); g.rect(px + 2 * r, py - 2 * r, -4 * r, 4 * r); g.fill('evenodd'); g.restore();
      g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(px - r * 0.38, py - r * 0.42, r * 0.22, r * 0.14, -0.7, 0, 7); g.fill();
    }
    if (ghost) { g.strokeStyle = PALE; g.lineWidth = 2; g.setLineDash([5, 6]); g.beginPath(); g.moveTo(ghost.x, ghost.y); g.lineTo(ghost.X, ghost.Y); g.stroke(); g.setLineDash([]); g.fillStyle = PALE; g.beginPath(); g.arc(ghost.x, ghost.y, 9, 0, 7); g.fill(); }
  }
  function report() {
    const e = Math.abs((energy() - E0) / E0) * 100;
    say.textContent = `${S.clock(t)}, energy out by ${e < 1e-6 ? 'less than 0.000001' : e < 0.001 ? e.toFixed(6) : e.toFixed(3)}%`;
  }
  function run() {
    if (going) return; going = true;
    const f = () => {
      if (!paused && !document.hidden) { advance(); paint(); if (++kin % 12 === 0) report(); }
      if (seen) requestAnimationFrame(f); else going = false;
    }; requestAnimationFrame(f);
  }
  const size = () => { W = cv.clientWidth; H = cv.clientHeight; d = Math.min(devicePixelRatio || 1, 2); cv.width = W * d; cv.height = H * d; if (S) paint(); };
  const at = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  cv.addEventListener('pointerdown', e => { const [x, y] = at(e); ghost = { x, y, X: x, Y: y }; try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic */ } paint(); });
  cv.addEventListener('pointermove', e => { if (ghost) { [ghost.X, ghost.Y] = at(e); paint(); } });
  cv.addEventListener('pointercancel', () => { ghost = null; });
  cv.addEventListener('pointerup', () => {
    if (!ghost) return; const { k, x, y } = map(), G = ghost; ghost = null; if (n > 260) return;
    if (S.G === 1) S.soft = Math.max(S.soft, 0.04);          // so that a near miss is a swerve and not a singularity
    B = B.map((b, i) => [b[0], X[2 * i], X[2 * i + 1], V[2 * i], V[2 * i + 1], b[5], b[6]]);
    B.push([S.fling, (G.x - x) / k, (y - G.y) / k, (G.X - G.x) / k * S.speed, (G.y - G.Y) / k * S.speed, PALE, 10]);
    trail.push([]); pack(); E0 = energy(); paused = false; sync(); paint();
  });
  const scene = root.querySelectorAll('[data-scene]'), meth = root.querySelectorAll('[data-method]'), stop = root.querySelector('[data-stop]');
  let cur = 'eight';
  const sync = () => { scene.forEach(b => b.setAttribute('aria-pressed', b.dataset.scene === cur)); meth.forEach(b => b.setAttribute('aria-pressed', b.dataset.method === method)); stop.textContent = paused ? 'Play' : 'Pause'; };
  scene.forEach(b => b.onclick = () => { cur = b.dataset.scene; load(cur); sync(); });
  meth.forEach(b => b.onclick = () => { load(cur, b.dataset.method); sync(); });
  stop.onclick = () => { paused = !paused; sync(); };
  root.querySelector('[data-again]').onclick = () => { load(cur, method); sync(); };
  size(); load(cur); sync();
  new ResizeObserver(size).observe(cv);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) run(); }).observe(cv);
}
