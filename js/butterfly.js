/* The butterfly effect, one three-body problem per pixel.

   Two stars start at rest at (-1/2, 0) and (1/2, 0), and the third at rest at
   the pixel. All three have the same mass. Every pixel is integrated on the
   graphics card and coloured by which star is on its own at that moment, so
   neighbouring pixels are neighbouring starts. The integrator is the
   logarithmic-Hamiltonian leapfrog (Mikkola and Tanikawa, 1999), which takes
   close passes without softening the gravity. Against a double-precision run with
   steps thirty times finer, the picture is off by about as much as moving it one
   pixel sideways.                                                             */
const HEAD = '#version 300 es\nprecision highp float;precision highp sampler2D;';
const STAR = `vec3 gaps(vec4 a){vec2 c=-a.xy-a.zw;return vec3(length(a.zw-c),length(a.xy-c),length(a.xy-a.zw));}`;
export function butterfly(cv, o = {}) {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false }); if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, STEP = .025, SMOOTH = o.smooth ?? 6, col = o.ink || [[1, .55, .3], [.36, .68, 1], [.95, .94, .9]];
  const prog = f => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}'], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, HEAD + s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const init = prog(`uniform vec2 at,px,res;layout(location=0) out vec4 a;layout(location=1) out vec4 b;layout(location=2) out vec4 c;${STAR}
  void main(){vec2 s=at+(gl_FragCoord.xy-.5*res)*px,m=s/3.;a=vec4(vec2(-.5,0)-m,vec2(.5,0)-m);b=vec4(0);vec3 d=gaps(a);c=vec4(0,1./d.x+1./d.y+1./d.z,0,0);}`);
  const step = prog(`uniform sampler2D A,B,C;uniform float now,h;layout(location=0) out vec4 a;layout(location=1) out vec4 b;layout(location=2) out vec4 c;
  float kin(vec4 v){vec2 w=v.xy+v.zw;return .5*(dot(v,v)+dot(w,w));}
  void main(){ivec2 i=ivec2(gl_FragCoord.xy);a=texelFetch(A,i,0);b=texelFetch(B,i,0);c=texelFetch(C,i,0);
   for(int n=0;n<8;n++){if(c.x>=now)break;float t=.5*h/(kin(b)+c.y);a+=t*b;c.x+=t;
    vec2 r3=-a.xy-a.zw,x=a.zw-a.xy,y=r3-a.xy,z=r3-a.zw;float p=1./max(length(x),1e-6),q=1./max(length(y),1e-6),r=1./max(length(z),1e-6),k=h/(p+q+r);x*=p*p*p;y*=q*q*q;z*=r*r*r;
    b+=k*vec4(x+y,z-x);t=.5*h/(kin(b)+c.y);a+=t*b;c.x+=t;}}`);
  const show = prog(`uniform sampler2D A,B,C;uniform float now;uniform vec3 col[3];out vec4 o;${STAR}
  void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(A,i,0),b=texelFetch(B,i,0),c=texelFetch(C,i,0);a-=b*max(0.,c.x-now);vec3 d=gaps(a);
   vec3 w=pow(1./max(d,1e-5),vec3(${(o.sharp || 3).toFixed(1)}));w/=w.x+w.y+w.z;float R=length(d)/1.732,g=min(min(d.x,d.y),d.z)/R;
   vec3 k=w.x*col[0]+w.y*col[1]+w.z*col[2];k*=mix(1.,${(o.floor ?? .05).toFixed(3)},smoothstep(0.,${(o.edge || .95).toFixed(3)},g));k*=clamp(${(o.lo ?? .1).toFixed(3)}+${(o.gain ?? .75).toFixed(3)}/(R+.3),.12,1.1);o=vec4(k*k,1);}`);
  const copy = prog('uniform sampler2D A;out vec4 o;void main(){o=vec4(pow(texelFetch(A,ivec2(gl_FragCoord.xy),0).rgb,vec3(.5)),1);}');
  const end = () => (o.end || 4) + .5 * back.length;                       // finer detail takes longer to come apart
  let W, Ht, D, T = 0, tex = [], fbo = [], sum = null, pass = 0, draws = 0, quick = false, cur = 0, raf = 0, last = 0, seen = false, paused = still, scale = 1, slow = 0, view = { x: 0, y: 0, w: o.span || 3.4 }, back = [], done = false;
  function alloc() {
    const r = cv.getBoundingClientRect(); D = Math.min(devicePixelRatio || 1, 2) * scale; const m = Math.sqrt((o.max || 9e5) / (r.width * D * r.height * D)); if (m < 1) D *= m;
    W = cv.width = Math.max(2, Math.round(r.width * D)); Ht = cv.height = Math.max(2, Math.round(r.height * D));
    tex.flat().forEach(t => gl.deleteTexture(t)); fbo.forEach(f => gl.deleteFramebuffer(f)); tex = []; fbo = [];
    for (let k = 0; k < 2; k++) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); tex.push([0, 1, 2].map(j => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, Ht); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + j, gl.TEXTURE_2D, t, 0); return t; })); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]); fbo.push(f); }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false;
    if (sum) { gl.deleteTexture(sum.t); gl.deleteFramebuffer(sum.f); } sum = { t: gl.createTexture(), f: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, sum.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, W, Ht); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, sum.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sum.t, 0);
    restart(); return true;
  }
  const use = (q, src, to) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, W, Ht); gl.useProgram(q.p); ['A', 'B', 'C'].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, src && src[i] || null); if (q.u[n]) gl.uniform1i(q.u[n], i); }); };
  const off = i => { const f = b => { let v = 0, s = 1; for (let n = i; n; n = Math.floor(n / b)) v += n % b * (s /= b); return v; }; return i ? [f(2) - .5, f(3) - .5] : [0, 0]; };   // where in the pixel each pass starts
  function restart(i = 0) { const tall = Ht > W, px = view.w / (tall ? Ht * .8 : W); view.px = px; pass = i; draws = 0; const [jx, jy] = off(i); use(init, null, fbo[0]); gl.uniform2f(init.u.at, view.x + jx * px, view.y + jy * px); gl.uniform2f(init.u.px, px, px); gl.uniform2f(init.u.res, W, Ht); gl.drawArrays(gl.TRIANGLES, 0, 3); cur = 0; T = i || quick ? end() : 0; done = false; }
  function advance(n) { for (; n--;) { use(step, tex[cur], fbo[1 - cur]); gl.uniform1f(step.u.now, T); gl.uniform1f(step.u.h, STEP); gl.drawArrays(gl.TRIANGLES, 0, 3); cur = 1 - cur; } }
  function draw() {
    use(show, tex[cur], sum.f); gl.uniform1f(show.u.now, T); gl.uniform3fv(show.u['col[0]'], col.flat()); if (pass) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 1 / (pass + 1)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
    use(copy, [sum.t], null); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function tick(t) {
    raf = 0; if (!seen || paused || done) return; const ms = last ? t - last : 16; last = t;
    if (ms > 34 && !pass && !quick && T > .2) { if (++slow > 15 && scale > .4) { scale *= .7; slow = 0; alloc(); } } else slow = Math.max(0, slow - 1);   // a slower card gets fewer pixels
    if (pass || quick) { advance(3); if (++draws >= 80) { draw(); if (pass < SMOOTH) restart(pass + 1); else { done = true; return; } } }                        // smooth the finished picture
    else { T = Math.min(end(), T + Math.min(.05, ms / 1000) * (o.rate || .5)); advance(2); draw(); if (T >= end()) { if (SMOOTH) restart(1); else done = true; o.onend && o.onend(); if (done) return; } }
    raf = requestAnimationFrame(tick);
  }
  const go = () => { last = 0; if (!raf) raf = requestAnimationFrame(tick); };
  const again = () => { quick = still; restart(); paused = false; go(); };           // with reduced motion, go straight to the end
  const api = {
    get paused() { return paused || done || pass > 0; }, get idle() { return still && !raf && !T; }, get time() { return T; }, get pass() { return pass; }, get zoomed() { return back.length; }, view,
    toggle() { quick = false; if (done || pass) { restart(); paused = false; } else paused = !paused; if (!paused) go(); },
    zoom(px, py, k = 5) { const r = cv.getBoundingClientRect(), s = view.px * W / r.width; if (view.w < 1e-2) return false; back.push({ ...view }); view.x += (px - r.left - r.width / 2) * s; view.y -= (py - r.top - r.height / 2) * s; view.w /= k; again(); },
    out() { if (!back.length) return; Object.assign(view, back.pop()); again(); },
    at(t, v, n = SMOOTH) { if (v) Object.assign(view, v); paused = true; for (let p = 0; p <= n; p++) { restart(p); T = t; advance(160); draw(); } pass = 1; }
  };
  if (!alloc()) return null; if (!still) draw();
  new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (Math.abs(r.width / r.height - W / Ht) > .02 || Math.abs(r.width * D - W) > 40) { const was = paused; alloc(); paused = was; if (!still || !was) { if (was) draw(); else go(); } } }).observe(cv);
  new IntersectionObserver(x => { seen = x[0].isIntersecting; if (seen) go(); }, { threshold: .35 }).observe(cv);
  return api;
}
