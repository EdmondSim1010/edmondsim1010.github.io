/* The small working figures inside the essays. */

const calm = matchMedia('(prefers-reduced-motion: reduce)');
function stage(cv, paint) {
  const g = cv.getContext('2d'), o = { g, W: 0, H: 0, seen: false };
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); o.W = cv.clientWidth; o.H = cv.clientHeight; cv.width = o.W * d; cv.height = o.H * d; o.d = d; paint(o); };
  o.paint = () => { g.setTransform(o.d, 0, 0, o.d, 0, 0); g.clearRect(0, 0, o.W, o.H); paint(o); };
  new ResizeObserver(size).observe(cv); return o;
}
function loop(cv, tick) {
  let seen = false, going = false, last = 0;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !going) { going = true; last = performance.now(); requestAnimationFrame(f); } }).observe(cv);
  const f = now => { const dt = Math.min(0.04, (now - last) / 1000); last = now; if (!document.hidden) tick(dt); if (seen) requestAnimationFrame(f); else going = false; };
}

/* ---------- Locke's grain of wheat ---------- */
export function grain(root) {
  const cv = root.querySelector('canvas'), say = root.querySelector('[data-say]'), light = root.querySelector('[data-light]'), grind = root.querySelector('[data-grind]');
  let P, n, dark = false, seed;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mid = p => { let x = 0, y = 0, a = 0; p.forEach(([u, v], i) => { const [s, t] = p[(i + 1) % p.length], c = u * t - s * v; a += c; x += (u + s) * c; y += (v + t) * c; }); return [x / (3 * a), y / (3 * a), Math.abs(a / 2)]; };
  function whole() { seed = 77; n = 0; const p = []; for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2, c = Math.cos(a); p.push([c, 0.47 * Math.sin(a) * (1 - 0.18 * c) * (1 + 0.05 * Math.cos(2 * a))]); } P = [{ p, at: [0, 0], hue: 0.5, r: 0 }]; }
  function cut(o) {
    const [cx, cy] = mid(o.p); let best = null;                    // cut across the long way, a little askew
    let far = 0, dir = 0; o.p.forEach(([x, y]) => { const d = Math.hypot(x - cx, y - cy); if (d > far) { far = d; dir = Math.atan2(y - cy, x - cx); } });
    const a = dir + Math.PI / 2 + (rnd() - 0.5) * 0.9, nx = -Math.sin(a), ny = Math.cos(a), L = [], R = [], side = ([x, y]) => (x - cx) * nx + (y - cy) * ny;
    o.p.forEach((q, i) => { const w = o.p[(i + 1) % o.p.length], s = side(q), t = side(w); (s >= 0 ? L : R).push(q); if (s * t < 0) { const k = s / (s - t), m = [q[0] + (w[0] - q[0]) * k, q[1] + (w[1] - q[1]) * k]; L.push(m); R.push(m); } });
    best = [L, R].filter(p => p.length > 2).map((p, i) => ({ p, at: o.at, hue: Math.min(1, Math.max(0, o.hue + (rnd() - 0.5) * 0.4)), r: o.r + (rnd() - 0.5) * 0.12 }));
    return best.length === 2 ? best : [o];
  }
  const words = ['One grain of wheat.', 'Two halves.', 'Four pieces.', 'Eight.', 'Sixteen.', 'Thirty-two.', 'Sixty-four.', '128.', '256, and Locke would keep going until they were too small to notice.'];
  const tell = () => { say.textContent = dark ? `${words[n].replace(/, and.*/, '.')} With the light off there is no colour to speak of. The sizes and shapes are still there.` : `${words[n]}${n ? ' Every one still has a size and a shape.' : ' It has a size, a shape and a colour.'}`; grind.textContent = n === 8 ? 'Start with a new grain' : 'Grind it'; light.textContent = dark ? 'Turn the light on' : 'Turn the light off'; light.setAttribute('aria-pressed', dark); root.classList.toggle('dark', dark); };
  const S = stage(cv, ({ g, W, H }) => {
    const k = Math.min(W * 0.36, H * 0.66), spread = 1 + n * 0.055;
    g.lineJoin = 'round';
    for (const o of P) {
      const [mx, my] = mid(o.p); g.save(); g.translate(W / 2 + mx * k * spread, H / 2 + my * k * spread * 1.12); g.rotate(o.r);
      g.beginPath(); for (const [x, y] of o.p) g.lineTo((x - mx) * k, (y - my) * k); g.closePath();
      const c = [[250, 205, 110], [214, 138, 40], [150, 78, 18]], h = o.hue * 2, i = Math.min(1, Math.floor(h)), f = h - i;
      g.fillStyle = dark ? '#1c1014' : `rgb(${c[i].map((v, j) => Math.round(v + (c[i + 1][j] - v) * f))})`; g.fill();
      g.strokeStyle = dark ? '#8d7a80' : '#2a0612'; g.lineWidth = n > 5 ? 1.5 : 3; g.stroke(); g.restore();
    }
    if (n === 0) { g.strokeStyle = dark ? '#8d7a80' : '#8a4a10'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(W / 2 - k * 0.8, H / 2 + 4); g.quadraticCurveTo(W / 2, H / 2 - k * 0.09, W / 2 + k * 0.78, H / 2 + 2); g.stroke(); }
  });
  grind.onclick = () => { if (n === 8) whole(); else { P = P.flatMap(cut); n++; } tell(); S.paint(); };
  light.onclick = () => { dark = !dark; tell(); S.paint(); };
  whole(); for (let i = 0; i < 3; i++) { P = P.flatMap(cut); n++; } tell();
}

/* ---------- Albert, the train and the lightning ----------
   Units: half the train (measured from the platform) = 1, and c = 1.
   Platform frame: both strikes at t = 0, x = -1 and +1.
   Train frame (Lorentz): front at t' = -gv, rear at t' = +gv, x' = +-g. */
export function train(root) {
  const cv = root.querySelector('canvas'), say = root.querySelector('[data-say]'), speed = root.querySelector('input'), out = root.querySelector('output'), frames = root.querySelectorAll('[data-frame]');
  let onTrain = false, t = 0.55, v = 0.5, hold = 0;
  const INK = '#0f1830', CREAM = '#f6dfb8', CLAY = '#c9603f', BOLT = '#fff3d0';
  const gam = () => 1 / Math.sqrt(1 - v * v), span = () => { const g = gam(); return onTrain ? [-g * v - 0.35, g * (1 + v) + 0.45] : [-0.4, 1 / (1 - v) + 0.45]; };
  function facts() {
    const g = gam();
    return onTrain ? { half: g, tx: () => 0, px: s => -v * s, hits: [{ x: g, t: -g * v }, { x: -g, t: g * v }], T: [g * (1 - v), g * (1 + v)], P: [g, g], squash: 1 / g }
      : { half: 1, tx: s => v * s, px: () => 0, hits: [{ x: 1, t: 0 }, { x: -1, t: 0 }], T: [1 / (1 + v), 1 / (1 - v)], P: [1, 1], squash: 1 };
  }
  function person(g, x, y, h, c, glow) {
    if (glow > 0) { g.save(); g.globalAlpha = glow; g.fillStyle = BOLT; g.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, r = h * (i % 2 ? 0.62 : 1.0); g.lineTo(x + Math.cos(a) * r, y - h * 0.62 + Math.sin(a) * r); } g.fill(); g.restore(); }
    g.fillStyle = c; g.beginPath(); g.arc(x, y - h * 0.86, h * 0.14, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - h * 0.17, y - h * 0.68); g.quadraticCurveTo(x, y - h * 0.76, x + h * 0.17, y - h * 0.68); g.lineTo(x + h * 0.13, y); g.lineTo(x + h * 0.02, y); g.lineTo(x, y - h * 0.32); g.lineTo(x - h * 0.02, y); g.lineTo(x - h * 0.13, y); g.fill();
  }
  const S = stage(cv, ({ g, W, H }) => {
    const F = facts(), k = Math.min(W * (W < 600 ? 0.24 : 0.17), 250), cx = W * (onTrain ? 0.52 : 0.42), X = x => cx + x * k, rail = H * 0.70, h = Math.min(H * 0.27, k * 0.95), tx = F.tx(t), px = F.px(t);
    // hills and platform belong to the platform frame
    g.fillStyle = '#182748'; g.beginPath(); g.moveTo(0, rail); for (let i = 0; i <= 60; i++) { const x = i / 60 * W, u = (x - cx) / k - px; g.lineTo(x, rail - 40 - 46 * Math.sin(u * 0.9 / F.squash) - 22 * Math.sin(u * 2.3 / F.squash + 1)); } g.lineTo(W, rail); g.fill();
    g.fillStyle = '#0a1122'; g.fillRect(0, rail, W, H - rail);
    g.fillStyle = CREAM; g.fillRect(0, rail + 3, W, 4); const gap = 0.32 * F.squash; for (let i = Math.floor((-cx / k - px) / gap) - 1; i * gap + px < (W - cx) / k + 1; i++) g.fillRect(X(i * gap + px), rail + 7, 14, 6);
    const py = H * 0.93; g.fillStyle = '#5d6b8c'; g.fillRect(X(px - 2.6 * F.squash), py, 5.2 * F.squash * k, H - py); g.fillStyle = '#8f9dbd'; g.fillRect(X(px - 2.6 * F.squash), py, 5.2 * F.squash * k, 5);
    // train
    const L = X(tx - F.half), R = X(tx + F.half), top = rail - h;
    g.fillStyle = CLAY; g.beginPath(); g.moveTo(L, rail - 13); g.lineTo(L, top + 12); g.quadraticCurveTo(L, top, L + 12, top); g.lineTo(R - h * 0.42, top); g.quadraticCurveTo(R - 4, top + 4, R, rail - h * 0.32); g.lineTo(R, rail - 13); g.closePath(); g.fill();
    g.fillStyle = '#8f3d25'; g.fillRect(L, rail - h * 0.32, R - L, h * 0.32 - 13); g.fillStyle = CREAM; g.fillRect(L, rail - h * 0.34, R - L, 4);
    const wins = 7, ww = (R - L - h * 0.7) / wins; for (let i = 0; i < wins; i++) { g.fillStyle = '#f9cf86'; g.fillRect(L + 12 + i * ww, top + h * 0.17, ww * 0.78, h * 0.38); }
    g.fillStyle = '#060b18'; for (let i = 0; i < 4; i++) { const a = [0.12, 0.27, 0.72, 0.87][i]; g.beginPath(); g.arc(L + (R - L) * a, rail - 7, 10, 0, 7); g.fill(); }
    const glow = T => Math.max(0, ...T.map(q => t >= q ? 1 - (t - q) / 0.28 : 0));
    g.fillStyle = '#f9cf86'; g.fillRect(X(tx) - ww * 0.55, top + h * 0.12, ww * 1.1, h * 0.55); person(g, X(tx), rail - h * 0.30, h * 0.5, INK, glow(F.T)); person(g, X(px), py, h * 0.72, CREAM, glow(F.P));
    // lightning, then its light going out at c
    for (const e of F.hits) {
      const age = t - e.t; if (age < 0) continue; const ex = X(e.x), ey = top + h * 0.15;
      g.strokeStyle = BOLT; g.globalAlpha = Math.max(0.13, 1 - age * 0.55); g.lineWidth = 3; g.beginPath(); g.arc(ex, ey, age * k, 0, 7); g.stroke(); g.globalAlpha = 1;
      const f = Math.max(0, 1 - age / 0.42); if (f > 0) { g.globalAlpha = f; g.fillStyle = BOLT; g.beginPath(); const j = [[0, 0], [22, -58], [4, -50], [38, -132], [16, -122], [56, -ey - 10], [30, -ey - 10], [-6, -100], [10, -108], [-14, -36], [4, -44]]; j.forEach(([a, b]) => g.lineTo(ex + a, ey + b)); g.fill(); g.globalAlpha = 1; }
      g.fillStyle = BOLT; g.beginPath(); g.arc(ex, ey, 5, 0, 7); g.fill();
    }
  });
  const tell = () => {
    out.textContent = v < 0.005 ? 'stopped (rail strike)' : `${Math.round(v * 100)}% of the speed of light`; frames.forEach(b => b.setAttribute('aria-pressed', (b.dataset.frame === 'train') === onTrain));
    say.textContent = v < 0.005 ? 'With the train standing still, everyone agrees that the two strikes happened together.' : onTrain ? 'On the train, the lightning hits the front first and the back later. The light always travels at the same speed, so there is no excuse for it.' : 'From the platform, both strikes happen at the same instant. The man standing there sees them together. The passenger runs into the light from the front first.';
  };
  speed.oninput = () => { v = +speed.value; t = Math.min(t, span()[1]); tell(); S.paint(); };
  frames.forEach(b => b.onclick = () => { onTrain = b.dataset.frame === 'train'; t = calm.matches ? 0.6 : span()[0]; tell(); S.paint(); });
  tell(); loop(cv, dt => { if (calm.matches) return; const [a, b] = span(); t += dt * 0.55; if (t > b) { hold += dt; if (hold > 0.9) { hold = 0; t = a; } else t = b; } S.paint(); });
}

/* ---------- Wigner's friend ---------- */
export function friend(root) {
  const cv = root.querySelector('canvas'), say = root.querySelector('[data-say]'), go = root.querySelector('[data-go]');
  let step = 0, face = 'H', a = 0.6;
  const LINES = ['The coin is spinning. Neither of you can say more than that.', () => `Your friend slaps the coin down and sees ${face === 'H' ? 'heads' : 'tails'}. You have not seen anything, so for you it is still spinning.`, () => `You go in and ask. Now it is ${face === 'H' ? 'heads' : 'tails'} for you as well. Which of you was right a moment ago?`], NEXT = ['Friend: stop the coin', 'You: open the door', 'Spin it again'];
  function coin(g, x, y, R, spin) {
    if (!spin) { g.fillStyle = '#8a4a10'; g.beginPath(); g.ellipse(x, y + 7, R, R, 0, 0, 7); g.fill(); g.fillStyle = '#ffb51f'; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.strokeStyle = '#8a4a10'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R * 0.84, 0, 7); g.stroke(); g.fillStyle = '#0f1830'; g.font = `${R * 1.05}px Gravitas, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(face, x, y + R * 0.06); return; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${R * 1.05}px Gravitas, Georgia, serif`;
    for (let i = 0; i < 6; i++) {                                  // six moments of one turn, on top of each other
      const c = Math.cos(a + i * 0.21), w = Math.max(0.03, Math.abs(c)); g.save(); g.translate(x, y); g.scale(w, 1); g.globalAlpha = 0.2;
      g.fillStyle = '#ffb51f'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.globalAlpha = 0.24; g.strokeStyle = '#8a4a10'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R * 0.84, 0, 7); g.stroke();
      g.fillStyle = '#0f1830'; g.fillText(c > 0 ? 'H' : 'T', 0, R * 0.06); g.restore();
    }
    g.globalAlpha = 1;
  }
  const S = stage(cv, ({ g, W, H }) => {
    const m = W / 2, R = Math.min(W * 0.15, H * 0.27), y = H * 0.55;
    g.fillStyle = '#c9603f'; g.fillRect(0, 0, m, H); g.fillStyle = '#0f1830'; g.fillRect(m, 0, m, H);
    g.fillStyle = '#a84a2d'; g.fillRect(0, H * 0.86, m, H * 0.14); g.fillStyle = '#e9edf6'; g.fillRect(m, H * 0.88, m, H * 0.12);
    g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { const sx = m + (i * 0.6180339 % 1) * m, sy = ((i * i * 0.3819 % 1) * H + a * 14 * (1 + i % 3)) % (H * 0.88); g.globalAlpha = 0.65; g.beginPath(); g.arc(sx, sy, 1.4 + i % 3 * 0.7, 0, 7); g.fill(); } g.globalAlpha = 1;
    g.fillStyle = '#f6dfb8'; g.fillRect(m - 9, 0, 18, H * (step === 2 ? 0.2 : 1));                    // the wall, and the door in it
    coin(g, m / 2, y, R, step === 0); coin(g, m * 1.5, y, R, step < 2);
    g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = '#fff'; g.font = `600 ${W < 600 ? 16 : 20}px STIX, Georgia, serif`; g.fillText('What your friend sees', m / 2, H * 0.06); g.fillText('What you see', m * 1.5, H * 0.06);
  });
  const tell = () => { const l = LINES[step]; say.textContent = typeof l === 'string' ? l : l(); go.textContent = NEXT[step]; };
  go.onclick = () => { step = (step + 1) % 3; if (step === 1) face = Math.random() < 0.5 ? 'H' : 'T'; tell(); S.paint(); };
  tell(); document.fonts?.ready.then(() => S.d && S.paint()); loop(cv, dt => { if (calm.matches) return; a += dt * 11; S.paint(); });
}
