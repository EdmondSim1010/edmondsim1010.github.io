/* A string breaking in the Schwinger model (QED with one dimension of space).

   data/string.bin holds the electric field E(x, t) from the tensor network
   simulation in schwinger/, for several electron masses. Across is space, the
   near edge is now, and the height is the field. Lines are drawn at equal times.
   Orange is positive charge (the field steps up), blue is negative.            */
export async function stringView(cv, o) {
  const gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true }); if (!gl) return null;
  const { nx, nt, runs } = o, raw = new Int16Array(await (await fetch(o.src)).arrayBuffer()), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (raw.length !== nx * nt * runs) throw new Error('unexpected data');
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, '#version 300 es\nprecision highp float;' + s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, `layout(location=0) in vec2 g;layout(location=1) in vec2 a;layout(location=2) in vec2 b;uniform mat4 M;uniform float k,H,A;out vec2 st;out vec2 f;out float e;
  void main(){f=mix(a,b,k);st=g;e=abs(g.x);gl_Position=M*vec4(g.x,f.x*H,(g.y-.5)*A,1);}`));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `in vec2 st,f;in float e;uniform float now,lines,fade,lw;out vec4 o;
  void main(){if(st.y>now)discard;float u=st.y*lines,w=max(fwidth(u),1e-4),d=abs(fract(u+.5)-.5)/w,ln=1.-smoothstep(lw*.5-.5,lw*.5+.6,d);ln*=min(1.,.8/w);
   float edge=1.-smoothstep(0.,1.6*lw,(now-st.y)*lines/w),E=clamp(abs(f.x),0.,1.),q=clamp(f.y*9.,-1.,1.);
   vec3 c=mix(vec3(.26,.27,.31),vec3(.95,.94,.9),pow(E,.8));c=mix(c,vec3(1.,.55,.3),smoothstep(.05,.7,q));c=mix(c,vec3(.36,.68,1.),smoothstep(.05,.7,-q));
   float side=1.-smoothstep(.72,1.,e);vec3 body=vec3(.039,.039,.047)+c*(.012+.05*E+.05*abs(q));vec3 col=mix(body,c,max(ln*.86,edge));o=vec4(col,1.)*fade*side;}`));
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p)); const U = n => gl.getUniformLocation(p, n), u = Object.fromEntries(['M', 'k', 'H', 'A', 'now', 'lines', 'fade', 'lw'].map(n => [n, U(n)]));
  // Smooth each run onto a finer mesh with cubic B-splines; keep the field and its slope (the charge).
  const GX = 420, GT = 300, grid = new Float32Array(GX * GT * 2), B = x => { const y = x * x, z = y * x; return [(1 - 3 * x + 3 * y - z) / 6, (4 - 6 * y + 3 * z) / 6, (1 + 3 * x + 3 * y - 3 * z) / 6, z / 6]; }, dB = x => [-((1 - x) ** 2) / 2, (3 * x * x - 4 * x) / 2, (1 + 2 * x - 3 * x * x) / 2, x * x / 2];
  for (let j = 0, i = 0; j < GT; j++) for (let x = 0; x < GX; x++) { grid[i++] = x / (GX - 1) * 2 - 1; grid[i++] = j / (GT - 1); }
  const clamp = (v, n) => v < 0 ? 0 : v > n ? n : v;
  function mesh(r) {
    const out = new Float32Array(GX * GT * 2), at = (t, x) => raw[(r * nt + clamp(t, nt - 1)) * nx + clamp(x, nx - 1)] / 1e4; let i = 0;
    for (let j = 0; j < GT; j++) { const T = j / (GT - 1) * (nt - 1), a = Math.min(nt - 2, Math.floor(T)), wt = B(T - a); for (let x = 0; x < GX; x++) { const X = x / (GX - 1) * (nx - 1), b = Math.min(nx - 2, Math.floor(X)), wx = B(X - b), wd = dB(X - b); let e = 0, q = 0; for (let m = 0; m < 4; m++) { let s = 0, d = 0; for (let n = 0; n < 4; n++) { const v = at(a + m - 1, b + n - 1); s += wx[n] * v; d += wd[n] * v; } e += wt[m] * s; q += wt[m] * d; } out[i++] = e; out[i++] = q; } }
    return out;
  }
  const buf = (d, loc) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); if (loc != null) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0); } return b; };
  gl.bindVertexArray(gl.createVertexArray()); buf(grid, 0); const bufs = [], run = r => bufs[r] ||= buf(mesh(r));   // each run is only worked out when it is asked for
  const ix = new Uint32Array((GX - 1) * (GT - 1) * 6); for (let j = 0, i = 0; j < GT - 1; j++) for (let x = 0; x < GX - 1; x++) { const a = j * GX + x; ix.set([a, a + 1, a + GX, a + 1, a + GX + 1, a + GX], i); i += 6; }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
  let W, H, D, yaw = o.yaw ?? .32, pitch = o.pitch ?? .62, now = still ? 1 : 0, hold = 0, from = o.run || 0, to = from, k = 1, raf = 0, last = 0, seen = false, paused = still, down = null;
  function size() { const r = cv.getBoundingClientRect(); D = Math.min(devicePixelRatio || 1, 2); W = cv.width = Math.round(r.width * D); H = cv.height = Math.round(r.height * D); }
  function matrix() {
    const asp = W / H, tall = asp < 1.1, f = tall ? (o.zoomTall || 1.5) * asp : (o.zoom || 1.75), dist = 3.4, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = -Math.sin(pitch), n = .1, F = 12, [ox, oy] = tall ? [0, o.offTall || 0] : (o.off || [0, 0]);
    const V = [cy, sy * sp, sy * cp, 0, 0, cp, -sp, 0, -sy, cy * sp, cy * cp, 0, 0, -(o.lift ?? .1), -dist, 1];   // turn, tip, stand back
    const P = [f / asp, 0, 0, 0, 0, f, 0, 0, -ox, -oy, -(F + n) / (F - n), -1, 0, 0, -2 * F * n / (F - n), 0], M = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) M[c * 4 + r] += P[i * 4 + r] * V[c * 4 + i]; return M;
  }
  function draw() {
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.useProgram(p);
    [[1, from], [2, to]].forEach(([l, r]) => { gl.bindBuffer(gl.ARRAY_BUFFER, run(r)); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); });
    const s = k * k * (3 - 2 * k); gl.uniformMatrix4fv(u.M, false, matrix()); gl.uniform1f(u.k, s); gl.uniform1f(u.H, o.height || .42); gl.uniform1f(u.A, o.depth || 2.1); gl.uniform1f(u.now, now); gl.uniform1f(u.lines, o.lines || 70); gl.uniform1f(u.lw, 1.15 * D); gl.uniform1f(u.fade, Math.max(0, 1 - Math.max(0, hold - 5) / 1.2));
    gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_INT, 0);
  }
  function tick(t) {
    raf = 0; if (!seen || (paused && k >= 1)) return; const dt = Math.min(.05, last ? (t - last) / 1000 : 1 / 60); last = t;
    if (k < 1) k = Math.min(1, k + dt / .7);
    if (!paused) { if (now < 1) now = Math.min(1, now + dt / (o.seconds || 16)); else if ((hold += dt) > 6.4) { hold = 0; now = 0; } if (!down) yaw = (o.yaw ?? .32) + (yaw - (o.yaw ?? .32)) * (1 - dt * .15); }
    draw(); raf = requestAnimationFrame(tick);
  }
  const go = () => { last = 0; if (!raf) raf = requestAnimationFrame(tick); };
  cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!down) return; yaw += (e.clientX - down[0]) * .006; if (e.pointerType === 'mouse') pitch = Math.max(.12, Math.min(1.5, pitch + (e.clientY - down[1]) * .006)); down = [e.clientX, e.clientY]; if (paused) draw(); });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => down = null);
  size(); draw(); new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (Math.abs(r.width * D - W) > 2 || Math.abs(r.height * D - H) > 2) { size(); draw(); } }).observe(cv);
  new IntersectionObserver(x => { seen = x[0].isIntersecting; if (seen) go(); }).observe(cv);
  return { get paused() { return paused; }, get shown() { return to; }, toggle() { paused = !paused; go(); }, run(r) { if (r === to) return; from = to; to = r; k = 0; if (hold > 4) hold = 4; go(); }, at(t, y, q, r) { paused = true; now = t; hold = 0; if (y != null) yaw = y; if (q != null) pitch = q; if (r != null) { from = to = r; k = 1; } draw(); } };
}
