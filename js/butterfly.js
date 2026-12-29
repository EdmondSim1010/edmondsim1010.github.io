/* The butterfly effect, one three-body problem per pixel.

   Two stars start at rest at (-1/2, 0) and (1/2, 0), and the third at rest at
   the pixel. All three have the same mass. Every pixel is integrated on the
   graphics card and coloured by which star is on its own at that moment, so
   neighbouring pixels are neighbouring starts. The integrator is the
   logarithmic-Hamiltonian leapfrog (Mikkola and Tanikawa, 1999), which takes
   close passes without softening the gravity. Against a double-precision run with
   steps thirty times finer, the picture is off by about as much as moving it one
   pixel sideways.

   It runs in two stages. The animation uses as many pixels as the card can keep
   up with. Once it stops, the picture is worked out again in tiles at the full
   resolution of the screen, a few times over with the start moved inside each
   pixel, and averaged.                                                        */
const HEAD = '#version 300 es\nprecision highp float;precision highp sampler2D;';
const STAR = `vec3 gaps(vec4 a){vec2 c=-a.xy-a.zw;return vec3(length(a.zw-c),length(a.xy-c),length(a.xy-a.zw));}`;
export function butterfly(cv, o = {}) {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false }); if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, STEP = .025, TILE = 512, LOOP = 16, col = o.ink || [[1, .55, .3], [.36, .68, 1], [.95, .94, .9]];
  const prog = f => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}'], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, HEAD + s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const init = prog(`uniform vec2 at,px,res,org;layout(location=0) out vec4 a;layout(location=1) out vec4 b;layout(location=2) out vec4 c;${STAR}
  void main(){vec2 s=at+(gl_FragCoord.xy+org-.5*res)*px,m=s/3.;a=vec4(vec2(-.5,0)-m,vec2(.5,0)-m);b=vec4(0);vec3 d=gaps(a);c=vec4(0,1./d.x+1./d.y+1./d.z,0,0);}`);
  const step = prog(`uniform sampler2D A,B,C;uniform float now,h;layout(location=0) out vec4 a;layout(location=1) out vec4 b;layout(location=2) out vec4 c;
  float kin(vec4 v){vec2 w=v.xy+v.zw;return .5*(dot(v,v)+dot(w,w));}
  void main(){ivec2 i=ivec2(gl_FragCoord.xy);a=texelFetch(A,i,0);b=texelFetch(B,i,0);c=texelFetch(C,i,0);
   for(int n=0;n<${LOOP};n++){if(c.x>=now)break;float t=.5*h/(kin(b)+c.y);a+=t*b;c.x+=t;
    vec2 r3=-a.xy-a.zw,x=a.zw-a.xy,y=r3-a.xy,z=r3-a.zw;float p=1./max(length(x),1e-6),q=1./max(length(y),1e-6),r=1./max(length(z),1e-6),k=h/(p+q+r);x*=p*p*p;y*=q*q*q;z*=r*r*r;
    b+=k*vec4(x+y,z-x);t=.5*h/(kin(b)+c.y);a+=t*b;c.x+=t;}}`);
  const show = prog(`uniform sampler2D A,B,C;uniform float now;uniform vec2 org;uniform vec3 col[3];out vec4 o;${STAR}
  void main(){ivec2 i=ivec2(gl_FragCoord.xy-org);vec4 a=texelFetch(A,i,0),b=texelFetch(B,i,0),c=texelFetch(C,i,0);a-=b*max(0.,c.x-now);vec3 d=gaps(a);
   vec3 w=pow(1./max(d,1e-5),vec3(${(o.sharp || 3).toFixed(1)}));w/=w.x+w.y+w.z;float R=length(d)/1.732,g=min(min(d.x,d.y),d.z)/R;
   vec3 k=w.x*col[0]+w.y*col[1]+w.z*col[2];k*=mix(1.,${(o.floor ?? .05).toFixed(3)},smoothstep(0.,${(o.edge || .95).toFixed(3)},g));k*=clamp(${(o.lo ?? .1).toFixed(3)}+${(o.gain ?? .75).toFixed(3)}/(R+.3),.12,1.1);o=vec4(k*k,1);}`);
  const copy = prog('uniform sampler2D A;uniform vec2 res;uniform float k;out vec4 o;void main(){o=vec4(pow(texture(A,gl_FragCoord.xy/res).rgb,vec3(k)),1);}');
  const image = (kind, w, h, f) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const target = ts => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return { t: ts, f }; };
  const stars = (w, h) => ({ w, h, cur: 0, side: [0, 1].map(() => target([gl.RGBA32F, gl.RGBA32F, gl.RG32F].map(k => image(k, w, h, gl.NEAREST)))) });   // positions, velocities, clock and energy
  const sheet = (w, h) => ({ w, h, side: [target([image(gl.RGBA16F, w, h, gl.LINEAR)])] });
  const free = g => { g && g.side.forEach(x => { x.t.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(x.f); }); return null; };

  const small = innerWidth <= 820, dpr = () => devicePixelRatio || 1, smooth = o.smooth ?? (dpr() >= 2 ? 3 : 6), end = () => (o.end || 4) + .5 * back.length;   // finer detail takes longer to come apart
  const limit = () => Math.ceil(800 * end() / LOOP);                       // enough steps for 97 pixels in 100 to reach the end; the rest are tight pairs, which look like noise either way
  let phase = 'idle', T = 0, live = null, first = null, full = null, tile = null, list = [], pass = 0, done = 0, n = 6, raf = 0, last = 0, seen = false, paused = still, scale = 1, slow = 0, box = { width: 0, height: 0 }, view = { x: 0, y: 0, w: o.span || 3.4 }, back = [];
  const size = (d, max) => { d = Math.min(d, Math.sqrt(max / (box.width * box.height)), gl.getParameter(gl.MAX_TEXTURE_SIZE) / Math.max(box.width, box.height)); return [Math.max(2, Math.round(box.width * d)), Math.max(2, Math.round(box.height * d))]; };
  const unit = () => view.w / (box.height > box.width ? box.height * .8 : box.width);   // map units in one CSS pixel
  const canvas = g => { if (cv.width !== g.w || cv.height !== g.h) { cv.width = g.w; cv.height = g.h; } };

  function use(q, src, to, w, h, x = 0, y = 0) { gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(x, y, w, h); gl.useProgram(q.p); ['A', 'B', 'C'].forEach((k, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, src && src[i] || null); if (q.u[k]) gl.uniform1i(q.u[k], i); }); }
  function begin(g, all, org = [0, 0], shift = [0, 0]) { const px = unit() * box.width / all.w; g.cur = 0; use(init, null, g.side[0].f, g.w, g.h); gl.uniform2f(init.u.at, view.x + shift[0] * px, view.y + shift[1] * px); gl.uniform2f(init.u.px, px, px); gl.uniform2f(init.u.res, all.w, all.h); gl.uniform2f(init.u.org, ...org); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function advance(g, k) { for (; k-- > 0; g.cur = 1 - g.cur) { use(step, g.side[g.cur].t, g.side[1 - g.cur].f, g.w, g.h); gl.uniform1f(step.u.now, T); gl.uniform1f(step.u.h, STEP); gl.drawArrays(gl.TRIANGLES, 0, 3); } }
  function paint(g, to, org = [0, 0], p = 0) {                             // colour the stars; pass p counts for 1/(p+1) of the average
    use(show, g.side[g.cur].t, to.side[0].f, Math.min(g.w, to.w - org[0]), Math.min(g.h, to.h - org[1]), ...org); gl.uniform1f(show.u.now, T); gl.uniform2f(show.u.org, ...org); gl.uniform3fv(show.u['col[0]'], col.flat());
    if (p) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 1 / (p + 1)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
  }
  function put(from, to) { if (!to) canvas(from); const [w, h] = to ? [to.w, to.h] : [from.w, from.h]; use(copy, from.side[0].t, to ? to.side[0].f : null, w, h); gl.uniform2f(copy.u.res, w, h); gl.uniform1f(copy.u.k, to ? 1 : .5); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  function restart(quick) {
    full = free(full); tile = free(tile); const [w, h] = size(Math.min(dpr(), 2) * scale, o.max || (small ? 1e6 : 2.4e6));
    if (!live || live.w !== w || live.h !== h) { free(live); free(first); live = stars(w, h); first = sheet(w, h); }
    begin(live, live); T = quick ? end() : 0; phase = quick ? 'quick' : 'live'; done = 0; if (!quick) { paint(live, first); put(first); }
  }
  function sharpen() {                                                     // on to the full resolution, starting from what is there
    const [w, h] = size(Math.min(dpr(), 3), o.full || 9e6); full = sheet(w, h); put(first, full); live = free(live); const same = first.w === w && first.h === h; first = free(first); tile = stars(TILE, TILE); put(full);
    const s = []; for (let y = 0; y < h; y += TILE) for (let x = 0; x < w; x += TILE) s.push([x, y]); const far = ([x, y]) => (x + TILE / 2 - w / 2) ** 2 + (y + TILE / 2 - h / 2) ** 2; s.sort((a, b) => far(a) - far(b));
    list = []; for (let p = same ? 1 : 0; p <= smooth; p++) for (const t of s) list.push([t, p]);
    phase = 'fine'; n = 6; slow = 0; next();
  }
  const spot = (i, b) => { let v = 0, s = 1; for (; i; i = Math.floor(i / b)) v += i % b * (s /= b); return v; };
  function next() { if (!list.length) { tile = free(tile); phase = 'done'; return; } const [org, p] = list[0]; pass = p; done = 0; begin(tile, full, org, p ? [spot(p, 2) - .5, spot(p, 3) - .5] : [0, 0]); }
  function work(k) { k = Math.min(k, limit() - done); advance(tile, k); done += k; if (done >= limit()) { const [org, p] = list.shift(); paint(tile, full, org, p); put(full); next(); } }

  function tick(t) {
    raf = 0; if (!seen || paused || phase === 'done' || phase === 'idle') return; const ms = last ? t - last : 16; last = t;
    if (phase === 'live') {
      if (ms > 30) { if ((slow += T < .3 ? 2 : 1) > 12 && scale > .3) { scale *= .7; slow = 0; restart(); } } else slow = Math.max(0, slow - .5);   // a slower card gets fewer pixels, decided early
      T = Math.min(end(), T + Math.min(.05, ms / 1000) * (o.rate || .5)); advance(live, 1); paint(live, first); put(first);
      if (T >= end()) { sharpen(); o.onend && o.onend(); }
    } else {
      if (ms < 21) n = Math.min(200, n * 1.12 + .2); else if (ms > 28) n = Math.max(1, n * .6);                // as much per frame as leaves the page smooth
      if (n <= 1 && ms > 60 && ++slow > 20) { phase = 'done'; tile = free(tile); return; }                      // not worth it on this machine
      const k = Math.floor(n); if (phase === 'fine') work(k); else { const j = Math.min(k, limit() - done); advance(live, j); if ((done += j) >= limit()) { paint(live, first); sharpen(); o.onend && o.onend(); } }
    }
    raf = requestAnimationFrame(tick);
  }
  const go = () => { last = 0; if (!raf) raf = requestAnimationFrame(tick); }, over = () => phase === 'fine' || phase === 'done';
  const again = () => { restart(still); paused = false; go(); };           // with reduced motion, go straight to the end
  const api = {
    get paused() { return paused || over(); }, get idle() { return phase === 'idle'; }, get time() { return T; }, get zoomed() { return back.length; }, get info() { return { phase, pass, left: list.length, n, scale, size: [cv.width, cv.height] }; }, view,
    toggle() { if (over() || phase === 'idle') { restart(); paused = false; } else paused = !paused; if (!paused) go(); },
    zoom(px, py, k = 5) { if (view.w < 1e-2) return false; const r = cv.getBoundingClientRect(), s = unit(); back.push({ ...view }); view.x += (px - r.left - r.width / 2) * s; view.y -= (py - r.top - r.height / 2) * s; view.w /= k; again(); },
    out() { if (!back.length) return; Object.assign(view, back.pop()); again(); },
    at(t, v, fine) { if (v) Object.assign(view, v); paused = true; restart(); T = t; advance(live, limit()); paint(live, first); put(first); if (fine) { sharpen(); while (phase === 'fine') work(1e9); } }
  };
  const probe = stars(4, 4), ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; free(probe); if (!ok) return null;
  box = cv.getBoundingClientRect(); if (!still) restart();
  cv.addEventListener('webglcontextlost', () => { phase = 'done'; cv.parentNode.classList.remove('on'); cv.dispatchEvent(new Event('halt')); });   // the still picture is behind it
  new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (Math.abs(r.width - box.width) < 20 && Math.abs(r.height - box.height) < 20) return; box = r; if (phase !== 'idle') { restart(still); if (!paused) go(); cv.dispatchEvent(new Event('halt')); } }).observe(cv);
  new IntersectionObserver(x => { seen = x[0].isIntersecting; if (seen) go(); }, { threshold: .35 }).observe(cv);
  return api;
}
