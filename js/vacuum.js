/* The gluon field in empty space, drawn as contour lines.

   data/vacuum.bin is a 24 x 24 x 24 x 48 grid of topological charge density from
   an SU(3) lattice calculation (see lattice/). Orange is positive, blue negative.
   The fourth direction is imaginary time, and that is what the animation steps
   through. The lattice is periodic, so it loops without a seam.                 */
export async function vacuumView(cv, o) {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const L = o.L, T = o.T, raw = new Uint8Array(await (await fetch(o.src)).arrayBuffer()), n3 = L * L * L, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, '#version 300 es\nprecision highp float;precision highp sampler3D;' + s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
  const quad = 'const vec2 q[3]=vec2[](vec2(-1,-1),vec2(3,-1),vec2(-1,3));out vec2 uv;void main(){uv=q[gl_VertexID]*.5+.5;gl_Position=vec4(q[gl_VertexID],0,1);}';
  const prog = f => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, quad)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p)); return new Proxy({}, { get: (t, k) => k === 'p' ? p : (t[k] ??= gl.getUniformLocation(p, k)) }); };
  // Cubic B-spline lookup built from eight linear fetches: smooth surfaces from a coarse lattice.
  const march = prog(`in vec2 uv;out vec4 o;uniform sampler3D t;uniform vec2 res,off;uniform mat3 R;uniform float o_,zoom,iso,cam,near,far,dens,lw;uniform vec3 half_,axis;
  const float N=${L}.;
  float f(vec3 p){vec3 q=p*N-.5,i=floor(q),x=q-i,x2=x*x,x3=x2*x,w0=(1.-3.*x+3.*x2-x3)/6.,w1=(4.-6.*x2+3.*x3)/6.,w3=x3/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/N,b=(i+1.5+w3/g1)/N;
   return g0.z*(g0.y*(g0.x*texture(t,a).r+g1.x*texture(t,vec3(b.x,a.yz)).r)+g1.y*(g0.x*texture(t,vec3(a.x,b.y,a.z)).r+g1.x*texture(t,vec3(b.xy,a.z)).r))+g1.z*(g0.y*(g0.x*texture(t,vec3(a.xy,b.z)).r+g1.x*texture(t,vec3(b.x,a.y,b.z)).r)+g1.y*(g0.x*texture(t,vec3(a.x,b.yz)).r+g1.x*texture(t,b).r));}
  float v(vec3 p){return f(p)*2.-1.00392;}
  vec3 grad(vec3 p){float e=.5/N;return vec3(v(p+vec3(e,0,0))-v(p-vec3(e,0,0)),v(p+vec3(0,e,0))-v(p-vec3(0,e,0)),v(p+vec3(0,0,e))-v(p-vec3(0,0,e)));}
  // The surfaces |q| = iso are never filled in: they are drawn as the lines where evenly spaced planes cut them.
  void main(){vec2 s=(gl_FragCoord.xy-res*(.5+.5*off))/res.y/zoom;vec3 ro=R*vec3(0,0,cam),rd=R*normalize(vec3(s,-1.5));
   vec3 inv=1./rd,a=(-half_-ro)*inv,b=(half_-ro)*inv,mn=min(a,b),mx=max(a,b);float t0=max(max(max(mn.x,mn.y),mn.z),near),t1=min(min(min(mx.x,mx.y),mx.z),far);vec3 col=vec3(0);float tr=1.;
   if(t1>t0){float h=.5/N,tt=t0+h*.5,was=1.,last=t0;
    for(int i=0;i<230;i++){if(tt>t1||tr<.03)break;vec3 w=ro+rd*tt+.5;float q=abs(texture(t,w).r*2.-1.00392);
     if(q<iso*.7){was=0.;last=tt;tt+=h*(q<iso*.3?1.5:.9);continue;}
     float d=v(w);if(abs(d)<iso){was=0.;last=tt;tt+=h*mix(.6,.16,smoothstep(.75,1.,abs(d)/iso));continue;}
     if(was<.5){float lo=last,hi=tt;for(int k=0;k<6;k++){float m=.5*(lo+hi);if(abs(v(ro+rd*m+.5))<iso)lo=m;else hi=m;}
      vec3 p=ro+rd*hi,n=-normalize(grad(p+.5)*sign(d)+1e-7);float px=hi/(res.y*zoom*1.5),fc=max(abs(dot(n,rd)),.06);
      float c=dot(p,axis)*N*dens,g=length(axis-n*dot(axis,n))*N*dens*px/mix(fc,1.,.35),u=abs(fract(c)-.5),ln=1.-smoothstep(.0,1.,(.5-u)/max(g*lw,1e-4)-.35);ln*=min(1.,.62/max(g*lw,.001));
      float dep=smoothstep(far,near+.25*(far-near),hi)*smoothstep(near,near+.22,hi),fres=pow(1.-fc,2.);
      vec3 k=d>0.?mix(vec3(1.,.42,.2),vec3(1.,.8,.58),fres):mix(vec3(.2,.52,.95),vec3(.72,.9,1.),fres);
      vec3 key=R*normalize(vec3(-.5,.8,.45));float df=.45+.55*max(dot(n,key),0.);
      float ed=smoothstep(.05,.3,fc);col+=tr*dep*k*(ln*df*1.25*mix(.35,1.,ed)+fres*.10*ed+.008);tr*=mix(1.,o_,dep*ed);}
     was=1.;tt+=h;}}
   o=vec4(col,1);}`);
  const blur = prog('in vec2 uv;uniform sampler2D t;uniform vec2 d;out vec4 o;void main(){vec3 c=vec3(0);float w=0.;for(int i=-7;i<=7;i++){float g=exp(-float(i*i)/18.);c+=g*texture(t,uv+d*float(i)).rgb;w+=g;}o=vec4(c/w,1);}');
  const show = prog('in vec2 uv;uniform sampler2D t,b;out vec4 o;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){vec3 c=texture(t,uv).rgb+.3*texture(b,uv).rgb;c=c/(1.+c*.35);c=pow(max(c,0.),vec3(.62));c+=vec3(.0392,.0392,.047)*(1.-min(1.,max(c.r,max(c.g,c.b))));o=vec4(c+(h(gl_FragCoord.xy)-.5)/255.,1);}');
  const vol = gl.createTexture(), buf = new Uint8Array(n3); gl.bindTexture(gl.TEXTURE_3D, vol); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, L, L, L, 0, gl.RED, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  function slice(t) { const i = Math.floor(t), x = t - i, x2 = x * x, x3 = x2 * x, w = [(1 - 3 * x + 3 * x2 - x3) / 6, (4 - 6 * x2 + 3 * x3) / 6, 0, x3 / 6]; w[2] = 1 - w[0] - w[1] - w[3]; const s = [-1, 0, 1, 2].map(k => ((i + k) % T + T) % T * n3);
    for (let j = 0; j < n3; j++) buf[j] = w[0] * raw[s[0] + j] + w[1] * raw[s[1] + j] + w[2] * raw[s[2] + j] + w[3] * raw[s[3] + j] + .5; gl.bindTexture(gl.TEXTURE_3D, vol); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, L, L, L, gl.RED, gl.UNSIGNED_BYTE, buf); }
  const e = gl.createVertexArray(); gl.bindVertexArray(e); const hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  let F, W, H, D, q = o.quality || .8, yaw = .6, pitch = .32, time = o.start || 0, raf = 0, seen = true, down = null, last = 0, slow = 0, crawl = 0, count = 0, paused = still;
  const target = (w, h) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, hdr ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  function size() { const r = cv.getBoundingClientRect(); D = Math.min(devicePixelRatio || 1, 2); W = cv.width = Math.round(r.width * D); H = cv.height = Math.round(r.height * D); F && F.forEach(f => { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); }); const w = Math.max(2, Math.round(W * q / Math.max(1, D * .75))), h = Math.max(2, Math.round(H * q / Math.max(1, D * .75))); F = [target(w, h), target(w >> 2, h >> 2), target(w >> 2, h >> 2)]; }
  function draw() {
    slice(time); const asp = W / H, tall = asp < 1.1, off = tall ? (o.offTall || [0, 0]) : (o.off || [0, 0]), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    gl.bindFramebuffer(gl.FRAMEBUFFER, F[0].f); gl.viewport(0, 0, F[0].w, F[0].h); gl.useProgram(march.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, vol); gl.uniform1i(march.t, 0); gl.uniform2f(march.res, F[0].w, F[0].h); gl.uniform2f(march.off, off[0], off[1]);
    gl.uniformMatrix3fv(march.R, false, [cy, 0, -sy, sy * sp, cp, cy * sp, sy * cp, -sp, cy * cp]); gl.uniform1f(march.zoom, (tall ? (o.zoomTall || .8) * Math.min(1, asp) : (o.zoom || 1))); gl.uniform1f(march.iso, o.iso || .2); gl.uniform1f(march.o_, o.through ?? .3); gl.uniform1f(march.cam, o.cam ?? 1.25); gl.uniform1f(march.near, o.near ?? .35); gl.uniform1f(march.far, o.far ?? 2.1); gl.uniform1f(march.dens, o.dens || 1.6); gl.uniform1f(march.lw, (o.line || 1) * F[0].h / H * D); gl.uniform3f(march.axis, ...(o.axis || [0, 1, 0])); const hx = o.half || [1.2, 1, 1.2]; gl.uniform3f(march.half_, ...hx); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(blur.p); gl.uniform1i(blur.t, 0); gl.viewport(0, 0, F[1].w, F[1].h); gl.bindFramebuffer(gl.FRAMEBUFFER, F[1].f); gl.bindTexture(gl.TEXTURE_2D, F[0].t); gl.uniform2f(blur.d, 1.4 / F[1].w, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, F[2].f); gl.bindTexture(gl.TEXTURE_2D, F[1].t); gl.uniform2f(blur.d, 0, 1.4 / F[1].h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(show.p); gl.uniform1i(show.t, 0); gl.uniform1i(show.b, 1); gl.bindTexture(gl.TEXTURE_2D, F[0].t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, F[2].t); gl.activeTexture(gl.TEXTURE0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function tick(now) { raf = 0; if (!seen || paused) return; const gap = (now - last) / 1000; last = now; const dt = Math.min(.05, gap || .016); time += dt * (o.speed || 5); if (!down) yaw += dt * .07; draw();
    if (gap > .4 && seen) { if (++crawl > 3) { paused = true; cv.dispatchEvent(new Event('halt')); } } else crawl = 0;   // no graphics card: leave it as a still
    if (++count > 20 && gap < .5) { slow = slow * .93 + gap * .07; if (count % 40 == 0 && slow > .026 && q > .35) { q *= .8; size(); slow = 0; count = 21; } } raf = requestAnimationFrame(tick); }
  const go = () => { if (!raf && !paused) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  cv.addEventListener('pointerdown', ev => { down = [ev.clientX, ev.clientY]; cv.setPointerCapture(ev.pointerId); });
  cv.addEventListener('pointermove', ev => { if (!down) return; yaw -= (ev.clientX - down[0]) * .006; if (ev.pointerType === 'mouse') pitch = Math.max(-1.3, Math.min(1.3, pitch + (ev.clientY - down[1]) * .006)); down = [ev.clientX, ev.clientY]; if (paused) draw(); });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => down = null);
  size(); draw(); go();
  const ro = new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (Math.abs(r.width * D - W) > 2 || Math.abs(r.height * D - H) > 2) { size(); draw(); } }); ro.observe(cv);
  const io = new IntersectionObserver(x => { seen = x[0].isIntersecting; if (seen) go(); }); io.observe(cv);
  return { get paused() { return paused; }, toggle() { paused = !paused; crawl = -1e9; go(); }, at(t, y, p) { cancelAnimationFrame(raf); raf = 1; time = t; if (y != null) yaw = y; if (p != null) pitch = p; draw(); } };
}
