/* A pendulum whose string is let out (or wound in) at a steady rate v.

     l'' = 0,  l θ'' + 2 v θ' + g sin θ = 0

   For small swings sin θ ~ θ and, with l as the variable, this is Bessel's
   equation:  θ = (A J1(s) + B Y1(s)) / s,   s = 2 √(g l) / |v|.
   The line on the page is the full equation (RK4). The dots are the Bessel
   solution, so the two slowly part company.                              */

const G = 9.81;
function j01(x) {                                                  // J0, J1, Y0, Y1 for x >= 8 (Hankel asymptotics)
  const z = 8 / x, y = z * z, k = Math.sqrt(0.636619772 / x), a = x - 0.785398164, b = x - 2.356194491;
  const p0 = 1 + y * (-0.1098628627e-2 + y * (0.2734510407e-4 + y * (-0.2073370639e-5 + y * 0.2093887211e-6)));
  const q0 = -0.1562499995e-1 + y * (0.1430488765e-3 + y * (-0.6911147651e-5 + y * (0.7621095161e-6 - y * 0.934945152e-7)));
  const p1 = 1 + y * (0.183105e-2 + y * (-0.3516396496e-4 + y * (0.2457520174e-5 - y * 0.240337019e-6)));
  const q1 = 0.04687499995 + y * (-0.2002690873e-3 + y * (0.8449199096e-5 + y * (-0.88228987e-6 + y * 0.105787412e-6)));
  return { J0: k * (Math.cos(a) * p0 - z * Math.sin(a) * q0), Y0: k * (Math.sin(a) * p0 + z * Math.cos(a) * q0),
           J1: k * (Math.cos(b) * p1 - z * Math.sin(b) * q1), Y1: k * (Math.sin(b) * p1 + z * Math.cos(b) * q1) };
}
export function bessel(l0, th0, om0, v) {                          // returns θ(l) with θ, θ' matched at l0
  const u = Math.abs(v), S = l => 2 * Math.sqrt(G * l) / u;
  const f = l => { const s = S(l), b = j01(s); return [b.J1 / s, b.Y1 / s, -(2 * b.J1 / s - b.J0) / s, -(2 * b.Y1 / s - b.Y0) / s, s]; };
  const [a, b, da, db, s0] = f(l0), dsdt = s0 / (2 * l0) * v;      // d/ds [Z1/s] = -Z2/s
  const w = om0 / dsdt, D = a * db - b * da, A = (th0 * db - b * w) / D, Bc = (a * w - th0 * da) / D;
  return l => { const [p, q] = f(l); return A * p + Bc * q; };
}

export function pendulum(root) {
  const words = root.querySelector('.words'), cv = root.querySelector('canvas'), g = cv.getContext('2d'), rate = root.querySelector('input'), out = root.querySelector('output');
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), L0 = 1, L1 = 6;
  let W, H, d, seen = false, going = false, v = 0.18, s, exact, hist, path, paused = calm.matches, last;
  const stop = root.querySelector('[data-stop]');
  const deriv = (l, th, om) => [om, -(2 * v * om + G * Math.sin(th)) / l];
  function match() { exact = bessel(s.l, s.th, s.om, v); }
  function reset() { v = Math.abs(v); s = { t: 0, l: L0, th: 0.62, om: 0 }; hist = []; path = []; match(); }
  function step(h) {
    if ((s.l >= L1 && v > 0) || (s.l <= L0 && v < 0)) { v = -v; match(); path = path.slice(-900); }
    const { l, th, om } = s, k1 = deriv(l, th, om), k2 = deriv(l + v * h / 2, th + k1[0] * h / 2, om + k1[1] * h / 2), k3 = deriv(l + v * h / 2, th + k2[0] * h / 2, om + k2[1] * h / 2), k4 = deriv(l + v * h, th + k3[0] * h, om + k3[1] * h);
    s.th += h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); s.om += h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]); s.l += v * h; s.t += h;
  }
  function advance(dt) {
    const n = Math.max(1, Math.round(dt / 0.004)); for (let i = 0; i < n; i++) step(dt / n);
    hist.push([s.t, s.th, exact(s.l), s.l]); while (hist.length && hist[0][0] < s.t - 34) hist.shift();
    path.push(s.l, s.th); if (path.length > 3600) path.splice(0, 2);
  }
  function geo() { const wide = W > 900, top = words.offsetTop + words.offsetHeight; return wide ? { px: W * 0.735, py: 74, k: (H - 150) / L1, gx: Math.max(W * 0.05, 16), gw: W * 0.45, gy: (top + H) / 2, gh: Math.min(130, (H - top) / 2 - 26) } : { px: W / 2, py: H - W * 0.95 - 176, k: W * 0.88 / L1, gx: 18, gw: W - 36, gy: H - 84, gh: 62 }; }
  function paint() {
    const o = geo(), INK = '#2a0612', RUBY = '#c40a2e', X = (l, th) => [o.px + l * o.k * Math.sin(th), o.py + l * o.k * Math.cos(th)];
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
    // protractor behind the swing
    g.strokeStyle = 'rgba(42,6,18,.22)'; g.lineWidth = 1.2;
    for (let l = 1; l <= L1; l++) { g.beginPath(); g.arc(o.px, o.py, l * o.k, Math.PI / 2 - 0.7, Math.PI / 2 + 0.7); g.stroke(); }
    for (let a = -4; a <= 4; a++) { const [x0, y0] = X(0.35, a * 0.175), [x1, y1] = X(L1, a * 0.175); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
    // where the bob has been
    g.strokeStyle = RUBY; const m = path.length / 2;
    for (let q = 0; q < 12; q++) { const a = Math.floor(m * q / 12), b = Math.min(m - 1, Math.floor(m * (q + 1) / 12)); g.globalAlpha = 0.25 + 0.75 * (q + 1) / 12; g.lineWidth = 1.4 + 1.8 * q / 12; g.beginPath(); for (let j = a; j <= b; j++) g.lineTo(...X(path[2 * j], path[2 * j + 1])); g.stroke(); }
    g.globalAlpha = 1;
    // string, winch, bob
    const [bx, by] = X(s.l, s.th); g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(o.px, o.py); g.lineTo(bx, by); g.stroke();
    g.fillStyle = INK; g.fillRect(o.px - 92, o.py - 44, 184, 13); g.beginPath(); g.moveTo(o.px - 24, o.py - 32); g.lineTo(o.px + 24, o.py - 32); g.lineTo(o.px + 7, o.py); g.lineTo(o.px - 7, o.py); g.fill();
    g.save(); g.translate(o.px, o.py - 14); g.rotate(s.l * 5); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(-13, 0); g.lineTo(13, 0); g.stroke(); } g.restore();
    const R = W > 900 ? 25 : 18, f = g.createRadialGradient(bx - R * 0.35, by - R * 0.4, 2, bx, by, R); f.addColorStop(0, '#ff8d9c'); f.addColorStop(0.45, '#e0123a'); f.addColorStop(1, '#7d0420');
    g.fillStyle = f; g.beginPath(); g.arc(bx, by, R, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
    // graph
    const T = 34, tx = t => o.gx + o.gw * (1 - (s.t - t) / T), ty = th => o.gy - th / 0.75 * o.gh * 0.95;
    g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(o.gx, o.gy); g.lineTo(o.gx + o.gw, o.gy); g.stroke();
    g.strokeStyle = RUBY; g.lineWidth = 3.2; g.beginPath(); hist.forEach(h => g.lineTo(tx(h[0]), ty(h[1]))); g.stroke();
    g.fillStyle = INK; let k = -1; for (const h of hist) { const q = Math.floor(h[0] / 0.17); if (q !== k) { k = q; g.beginPath(); g.arc(tx(h[0]), ty(h[2]), 2.7, 0, 7); g.fill(); } }
  }
  const tell = () => { out.textContent = `${Math.abs(v).toFixed(2)} metres a second`; stop.textContent = paused ? 'Play' : 'Pause'; };
  function run() {
    if (going) return; going = true; last = performance.now();
    const f = now => { const dt = Math.min(0.04, (now - last) / 1000); last = now; if (!paused && !document.hidden && dt > 0) { advance(dt); paint(); } if (seen) requestAnimationFrame(f); else going = false; };
    requestAnimationFrame(f);
  }
  const size = () => { W = cv.clientWidth; H = cv.clientHeight; d = Math.min(devicePixelRatio || 1, 2); cv.width = W * d; cv.height = H * d; paint(); };
  rate.oninput = () => { v = Math.sign(v) * +rate.value; match(); tell(); };
  stop.onclick = () => { paused = !paused; tell(); };
  root.querySelector('[data-again]').onclick = () => { reset(); paint(); };
  reset(); for (let i = 0; i < 1300; i++) advance(1 / 60);
  size(); tell();
  new ResizeObserver(size).observe(cv);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) run(); }).observe(cv);
}
