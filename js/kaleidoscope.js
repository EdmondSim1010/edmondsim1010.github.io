/* A kaleidoscope that works the way Brewster's did.

   There is a round chamber of loose glass at the end of a tube. The pieces
   really do tumble (gravity, drag, collisions with each other and the wall).
   The chamber is drawn to an off-screen canvas, and a shader then folds the
   view between two mirrors that meet at whatever angle you set.

   The pattern only closes up when the angle is 180/n degrees. At any other
   angle there is a seam, as there would be in a real one.                */

const TAU = Math.PI * 2;
const GLASS = {
  ruby: ['#ff2f4a', '#d3062c'], rose: ['#ffa9bd', '#ff6a8f'], cobalt: ['#3f6bff', '#1534d6'],
  sky: ['#7fe3ea', '#12aebf'], amber: ['#ffd23f', '#ff9d00'], bottle: ['#4fc489', '#0c7d50'],
  plum: ['#b57be4', '#6a2bb4']
};
const MIX = ['ruby', 'ruby', 'ruby', 'cobalt', 'cobalt', 'cobalt', 'amber', 'amber', 'amber', 'rose', 'rose', 'sky', 'sky', 'bottle', 'plum'];
const BACKLIGHT = '#fff8f0';
const INK = '#2a0612';

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- the glass ---------- */

function sprite(rPx, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(rPx * 2 + 8);
  const g = c.getContext('2d');
  g.translate(c.width / 2, c.height / 2);
  g.lineJoin = g.lineCap = 'round';
  paint(g, rPx);
  return c;
}

function shard(rnd, hue) {
  const n = 3 + Math.floor(rnd() * 3.4), pts = [];
  const squash = 0.62 + rnd() * 0.38;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.18 + rnd() * 0.55) / n * TAU, k = 0.8 + rnd() * 0.2;
    pts.push([Math.cos(a) * k, Math.sin(a) * k * squash]);
  }
  return (g, R) => {
    const P = pts.map(([x, y]) => [x * R, y * R]);
    const path = (s = 1) => { g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s)); g.closePath(); };
    const [lite, deep] = GLASS[hue];
    const f = g.createLinearGradient(-R, -R, R, R); f.addColorStop(0, lite); f.addColorStop(0.75, deep);
    path(); g.fillStyle = f; g.fill();
    g.save(); path(); g.clip();                                  // facets
    const c = [(P[0][0] + P[1][0]) * 0.18, (P[0][1] + P[1][1]) * 0.18];
    P.forEach((p, i) => {
      const q = P[(i + 1) % P.length];
      g.beginPath(); g.moveTo(...c); g.lineTo(...p); g.lineTo(...q); g.closePath();
      g.fillStyle = ['rgba(255,255,255,.20)', 'rgba(60,0,40,.12)', 'rgba(255,255,255,.05)'][i % 3]; g.fill();
    });
    g.restore();
    path(); g.strokeStyle = deep; g.globalAlpha = 0.9; g.lineWidth = Math.max(1.4, R * 0.045); g.stroke();
    path(0.86); g.strokeStyle = '#fff'; g.globalAlpha = 0.42; g.lineWidth = Math.max(1, R * 0.02); g.stroke();
  };
}

const bead = hue => (g, R) => {
  const [lite, deep] = GLASS[hue];
  const f = g.createRadialGradient(-R * 0.25, -R * 0.3, R * 0.05, 0, 0, R);
  f.addColorStop(0, '#fff'); f.addColorStop(0.3, lite); f.addColorStop(0.85, deep); f.addColorStop(1, INK);
  g.fillStyle = f; g.beginPath(); g.arc(0, 0, R * 0.97, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = R * 0.09; g.beginPath(); g.arc(0, 0, R * 0.68, 0.35, 1.5); g.stroke();
};
const ring = hue => (g, R) => {
  const [lite, deep] = GLASS[hue];
  g.lineWidth = R * 0.34; g.strokeStyle = deep; g.beginPath(); g.arc(0, 0, R * 0.78, 0, TAU); g.stroke();
  g.lineWidth = R * 0.12; g.strokeStyle = lite; g.beginPath(); g.arc(0, 0, R * 0.78, 0, TAU); g.stroke();
};
const cane = hue => (g, R) => {                                   // striped glass rod
  const h = R * 0.17, [, deep] = GLASS[hue];
  g.save(); g.beginPath(); g.roundRect(-R, -h, 2 * R, 2 * h, h); g.clip();
  g.fillStyle = '#fff'; g.fillRect(-R, -h, 2 * R, 2 * h);
  g.fillStyle = deep;
  for (let x = -R * 1.3; x < R * 1.3; x += h * 1.5) { g.beginPath(); g.moveTo(x, -h); g.lineTo(x + h * 0.8, -h); g.lineTo(x + h * 2, h); g.lineTo(x + h * 1.2, h); g.fill(); }
  g.restore();
  g.strokeStyle = deep; g.lineWidth = Math.max(1, R * 0.025); g.beginPath(); g.roundRect(-R, -h, 2 * R, 2 * h, h); g.stroke();
};
const star = () => (g, R) => {
  g.fillStyle = INK; g.beginPath();
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, k = i % 2 ? 0.42 : 1; g.lineTo(Math.cos(a) * R * k, Math.sin(a) * R * k); }
  g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, R * 0.2, 0, TAU); g.fill();
};

class Chamber {
  constructor(size, seed = 7) {
    this.c = document.createElement('canvas'); this.c.width = this.c.height = size;
    this.g = this.c.getContext('2d'); this.S = size / 2; this.turn = 0; this.photo = null;
    const rnd = rng(seed), kinds = [];
    const pick = () => MIX[Math.floor(rnd() * MIX.length)];
    for (let i = 0; i < 27; i++) kinds.push([shard(rnd, pick()), 0.24 + rnd() * 0.12, 0.56]);
    for (let i = 0; i < 50; i++) kinds.push([shard(rnd, pick()), 0.11 + rnd() * 0.10, 0.62]);
    for (let i = 0; i < 11; i++) kinds.push([cane(pick()), 0.13 + rnd() * 0.10, 0.4]);
    for (let i = 0; i < 6; i++) kinds.push([ring(pick()), 0.07 + rnd() * 0.05, 0.9]);
    for (let i = 0; i < 22; i++) kinds.push([bead(pick()), 0.03 + rnd() * 0.035, 1]);
    for (let i = 0; i < 6; i++) kinds.push([star(), 0.045 + rnd() * 0.03, 0.9]);
    this.p = kinds.map(([paint, r, k], i) => {
      const a = i * 2.39996, d = Math.sqrt(((i * 0.61803) % 1) * 0.97 + 0.01) * 0.95;
      return { x: Math.cos(a) * d, y: Math.sin(a) * d, vx: 0, vy: 0, a: rnd() * TAU, w: 0, r, cr: r * k, img: sprite(r * this.S, paint) };
    });
    for (let i = 0; i < 90; i++) this.step(1 / 60, 0.3);
  }
  step(dt, spin) {
    this.turn += spin * dt;
    if (this.photo) return;
    /* The cell is filled with oil, so the glass is carried round with it.
       vx, vy are measured relative to the oil; then everything is rotated. */
    const P = this.p, keep = Math.max(0, 1 - 2.6 * dt), c = Math.cos(spin * dt), s = Math.sin(spin * dt);
    for (const o of P) {
      o.vx *= keep; o.vy = o.vy * keep + 0.22 * dt;
      const x = o.x + o.vx * dt, y = o.y + o.vy * dt, vx = o.vx, vy = o.vy;
      o.x = x * c - y * s; o.y = x * s + y * c; o.vx = vx * c - vy * s; o.vy = vx * s + vy * c;
      o.w *= keep; o.a += (o.w + spin) * dt;
      const d = Math.hypot(o.x, o.y), lim = 1.04 - o.cr * 0.7;
      if (d > lim) {
        const nx = o.x / d, ny = o.y / d, vn = o.vx * nx + o.vy * ny;
        o.x = nx * lim; o.y = ny * lim;
        if (vn > 0) { o.vx -= 1.2 * vn * nx; o.vy -= 1.2 * vn * ny; }
        o.w += (o.vx * -ny + o.vy * nx) * 0.4;
      }
    }
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y, min = (a.cr + b.cr) * 0.62, q = dx * dx + dy * dy;
      if (q < min * min && q > 1e-9) {
        const d = Math.sqrt(q), push = (min - d) * 0.12, ma = a.r * a.r, mb = b.r * b.r, t = ma + mb, nx = dx / d, ny = dy / d;
        a.x -= nx * push * mb / t; a.y -= ny * push * mb / t; b.x += nx * push * ma / t; b.y += ny * push * ma / t;
        const s = (a.r > b.r ? 1 : -1) * push * 0.6; a.a += s; b.a -= s;
      }
    }
  }
  draw() {
    const { g, S } = this;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
    g.fillStyle = BACKLIGHT; g.fillRect(0, 0, 2 * S, 2 * S);
    if (this.photo) {
      const { img, fx, fy, zoom } = this.photo, k = 2 * S * zoom / Math.min(img.width, img.height);
      g.translate(S, S); g.rotate(this.turn); g.scale(k, k); g.drawImage(img, -img.width * fx, -img.height * fy);
      return;
    }
    g.globalCompositeOperation = 'multiply';
    for (const o of this.p) {
      const c = Math.cos(o.a), s = Math.sin(o.a);
      g.setTransform(c, s, -s, c, S + o.x * S, S + o.y * S);
      g.drawImage(o.img, -o.img.width / 2, -o.img.height / 2);
    }
  }
}

/* ---------- the mirrors ---------- */

const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;
uniform sampler2D T; uniform vec2 C; uniform float R,A,D,O,B,W,H; uniform vec3 wall;
const float PI=3.14159265;
void main(){
  vec2 p=(vec2(gl_FragCoord.x,H-gl_FragCoord.y)-C)/R;
  vec2 raw=p;
  if(B>0.){                                   // Einstein: a mass beside the tube bends the mirrors
    vec2 d=p-vec2(.42,-.3); p-=B*.16*d/(dot(d,d)+.10);
    p+=B*.05*vec2(sin(p.y*7.+W),cos(p.x*6.-W*.8));
  }
  float r=length(p), th=atan(p.y,p.x)-D; th=mod(th+PI,2.*PI)-PI;
  float t=th/A+.5, k=floor(t), f=t-k; if(mod(k,2.)>.5) f=1.-f;
  float l=(f-.5)*A+D; vec2 q=r*vec2(cos(l),sin(l));
  if(B>0.){ q+=B*.045*vec2(sin(q.y*11.+W*1.3)+sin(q.y*23.),cos(q.x*13.-W)); }   // and the glass has melted
  vec3 c=texture2D(T,clamp(q*.5+.5,0.,1.)).rgb;
  c*=pow(.965,abs(k));                        // each reflection loses a little light
  float j=min(f,1.-f)*A*r*R; c*=mix(.8,1.,smoothstep(0.,2.4,j));
  if(O>0.){
    vec3 u=texture2D(T,raw*.5+.5).rgb; float rr=length(raw), a=atan(raw.y,raw.x)-D; a=mod(a+PI,2.*PI)-PI;
    float e=abs(abs(a)-A*.5)*rr*R; float inside=step(abs(a),A*.5);
    u=mix(mix(u,vec3(1.),.55),u,inside); u=mix(vec3(.16,.02,.07),u,smoothstep(1.5,3.5,e));
    c=mix(c,u,O); r=mix(r,rr,O);
  }
  float edge=smoothstep(.992,1.,r); c=mix(c,c*vec3(.30,.04,.12),smoothstep(.80,1.,r)*.85); c=mix(c,wall,edge);
  gl_FragColor=vec4(c,1.);
}`;

export class Kaleidoscope {
  /* layout(w,h) -> {x,y,r} in css pixels: where the eyepiece sits on the canvas */
  constructor(canvas, { layout, angle = 45, dir = -90, spin = 0.07, wall = [0.70, 0.07, 0.18], texture = 1280, seed = 7 }) {
    this.el = canvas; this.layout = layout; this.angle = angle; this.dir = dir; this.idle = spin; this.wall = wall;
    this.out = 0; this.outTo = 0; this.bend = 0; this.kick = 0; this.time = 0; this.onframe = null;
    this.gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!this.gl) { canvas.classList.add('no-webgl'); return; }
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.ch = new Chamber(innerWidth < 700 ? Math.min(texture, 960) : texture, seed);
    this.setup(); this.resize();
    new ResizeObserver(() => { this.resize(); this.paint(); }).observe(canvas);
    new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; if (this.seen) this.run(); }).observe(canvas);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); this.run(); });
    this.drag();
    this.paint();
  }
  setup() {
    const g = this.gl, pr = g.createProgram();
    for (const [type, src] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) {
      const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(s));
      g.attachShader(pr, s);
    }
    g.linkProgram(pr); g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.bindAttribLocation(pr, 0, 'a'); g.vertexAttribPointer(g.getAttribLocation(pr, 'a'), 2, g.FLOAT, false, 0, 0);
    g.bindTexture(g.TEXTURE_2D, g.createTexture());
    for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v);
    this.u = {}; for (const n of ['C', 'R', 'A', 'D', 'O', 'B', 'W', 'H', 'wall']) this.u[n] = g.getUniformLocation(pr, n);
  }
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return;
    this.d = d; this.el.width = Math.round(w * d); this.el.height = Math.round(h * d);
    this.geo = this.layout(w, h);
  }
  paint() {
    if (!this.gl || this.lost || !this.geo) return;
    const g = this.gl, { x, y, r } = this.geo, d = this.d, u = this.u, rad = Math.PI / 180;
    this.ch.draw();
    g.viewport(0, 0, this.el.width, this.el.height);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, this.ch.c);
    g.uniform2f(u.C, x * d, y * d); g.uniform1f(u.R, r * d); g.uniform1f(u.A, this.angle * rad); g.uniform1f(u.D, this.dir * rad);
    g.uniform1f(u.O, this.out); g.uniform1f(u.B, this.bend); g.uniform1f(u.W, this.time); g.uniform1f(u.H, this.el.height); g.uniform3fv(u.wall, this.wall);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
  run() {
    if (this.going || !this.gl) return;
    this.going = true; let last = performance.now();
    const tick = now => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      const idle = this.calm.matches || this.held ? 0 : this.idle;
      const moving = idle || Math.abs(this.kick) > 0.002 || this.held || Math.abs(this.outTo - this.out) > 0.002 || this.dirty;
      if (moving && !document.hidden) {
        this.time += dt; this.dirty = false;
        this.ch.step(dt, idle + this.kick); this.kick *= Math.pow(this.held ? 0.0005 : 0.12, dt);
        this.out += (this.outTo - this.out) * Math.min(1, dt * 6);
        this.paint();
      }
      if (this.seen) requestAnimationFrame(tick); else this.going = false;
    };
    requestAnimationFrame(tick);
  }
  set(k, v) { this[k] = v; this.dirty = true; if (this.calm?.matches && k === 'outTo') this.out = v; }
  nudge(v) { this.kick += v; this.run(); }
  drag() {
    const el = this.el; let last = null, t0 = 0;
    const ang = e => { const b = el.getBoundingClientRect(); return Math.atan2(e.clientY - b.top - this.geo.y, e.clientX - b.left - this.geo.x); };
    el.addEventListener('pointerdown', e => { last = ang(e); t0 = e.timeStamp; this.held = true; try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } });
    el.addEventListener('pointermove', e => {
      if (last === null) return;
      const a = ang(e); let da = a - last; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU;
      const dt = Math.max(0.008, (e.timeStamp - t0) / 1000); last = a; t0 = e.timeStamp;
      this.kick = Math.max(-7, Math.min(7, da / dt));
    });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { last = null; this.held = false; });
  }
  async show(src, view = {}) {
    if (!src) { this.ch.photo = null; this.dirty = true; return; }
    const img = new Image(); img.src = src; await img.decode();
    this.ch.photo = { img, fx: 0.5, fy: 0.5, zoom: 1.45, ...view }; this.dirty = true;
  }
}

/* what the mirrors do at a given angle, in words */
export function verdict(deg) {
  const n = 180 / deg, closes = Math.abs(n - Math.round(n)) < 1e-6;
  return closes ? { closes, text: `${2 * Math.round(n)} sectors, and it closes` } : { closes, text: 'it does not close - look for the seam' };
}
