/* A pendulum whose string is let out (or wound in) at a steady rate v.

     l'' = 0,  l θ'' + 2 v θ' + g sin θ = 0

   For small swings sin θ ~ θ and, with l as the variable, this is Bessel's
   equation:  θ = (A J1(s) + B Y1(s)) / s,   s = 2 √(g l) / |v|.
   Orange is the full equation (RK4) and blue is the Bessel solution. They are
   matched each time the string starts to go out or in, and then drift apart. */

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

export function pendulum(cv, { l0 = 0.8, l1 = 3, swing = 0.95, speed = 0.12 } = {}) {
  const g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W, H, D, k, ox, oy, v, s, exact, path, seen = false, paused = still, raf = 0, last = 0;
  const deriv = (l, th, om) => [om, -(2 * v * om + G * Math.sin(th)) / l];
  const match = () => { exact = bessel(s.l, s.th, s.om, v); };
  function reset() { v = speed; s = { l: l0, th: swing, om: 0 }; path = []; match(); }
  function step(h) {
    if ((s.l >= l1 && v > 0) || (s.l <= l0 && v < 0)) { v = -v; match(); }
    const { l, th, om } = s, a = deriv(l, th, om), b = deriv(l + v * h / 2, th + a[0] * h / 2, om + a[1] * h / 2), c = deriv(l + v * h / 2, th + b[0] * h / 2, om + b[1] * h / 2), d = deriv(l + v * h, th + c[0] * h, om + c[1] * h);
    s.th += h / 6 * (a[0] + 2 * b[0] + 2 * c[0] + d[0]); s.om += h / 6 * (a[1] + 2 * b[1] + 2 * c[1] + d[1]); s.l += v * h;
  }
  function advance(dt) { const n = Math.max(1, Math.ceil(dt / 0.004)); for (let i = 0; i < n; i++) step(dt / n); path.push([s.l, s.th, exact(s.l)]); if (path.length > 1500) path.shift(); }
  const at = (l, th) => [ox + l * k * Math.sin(th), oy + l * k * Math.cos(th)];
  function trail(which, colour, width) {
    g.strokeStyle = colour; g.lineWidth = width * D; const n = path.length, m = 60;
    for (let q = 0; q < m; q++) { const a = Math.floor((n - 1) * q / m), b = Math.floor((n - 1) * (q + 1) / m); if (b <= a) continue; g.globalAlpha = ((q + 1) / m) ** .9; g.beginPath(); for (let i = a; i <= b; i++) g.lineTo(...at(path[i][0], path[i][which])); g.stroke(); }
    g.globalAlpha = 1;
  }
  function bob(l, th, colour, r) { const [x, y] = at(l, th); g.strokeStyle = g.fillStyle = colour; g.lineWidth = D; g.beginPath(); g.moveTo(ox, oy); g.lineTo(x, y); g.stroke(); g.beginPath(); g.arc(x, y, r * D, 0, 7); g.fill(); }
  function paint() {
    g.clearRect(0, 0, W, H); g.lineCap = 'butt'; g.lineJoin = 'round';
    g.strokeStyle = '#33343a'; g.fillStyle = '#8f9097'; g.lineWidth = D; g.font = `${15 * D}px Jost, sans-serif`; g.textAlign = 'left';
    for (let l = 1; l <= l1; l++) { g.beginPath(); g.arc(ox, oy, l * k, Math.PI / 2 - 0.5, Math.PI / 2 + 0.5); g.stroke(); const [x, y] = at(l, 0.51); g.fillText(`${l} m`, x + 5 * D, y); }
    trail(2, '#62aef5', 1); trail(1, '#ff9d66', 1.4);
    bob(s.l, exact(s.l), '#62aef5', 4); bob(s.l, s.th, '#ff9d66', 7);
    g.fillStyle = '#f3f2ef'; g.fillRect(ox - 34 * D, oy - 2 * D, 68 * D, 2 * D);
  }
  function size() { const r = cv.getBoundingClientRect(); D = Math.min(devicePixelRatio || 1, 2); W = cv.width = Math.round(r.width * D); H = cv.height = Math.round(r.height * D); k = Math.min((H - 34 * D) / l1, (W / 2 - 44 * D) / (l1 * 0.49)); ox = W / 2; oy = 12 * D; paint(); }
  function tick(now) { raf = 0; if (!seen || paused) return; advance(Math.min(0.04, last ? (now - last) / 1000 : 1 / 60)); last = now; paint(); raf = requestAnimationFrame(tick); }
  const go = () => { last = 0; if (!raf && !paused) raf = requestAnimationFrame(tick); };
  reset(); for (let i = 0; i < 1050; i++) advance(1 / 60); size();
  new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (Math.abs(r.width * D - W) > 2 || Math.abs(r.height * D - H) > 2) size(); }).observe(cv);
  new IntersectionObserver(x => { seen = x[0].isIntersecting; if (seen) go(); }).observe(cv);
  document.fonts?.ready.then(paint);
  return { get paused() { return paused; }, toggle() { paused = !paused; go(); } };
}
