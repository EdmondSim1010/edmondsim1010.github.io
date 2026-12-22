/* A tenor trombone. The slide sets the length of the tube, so each of the
   seven positions is a semitone lower than the last; the lips pick which
   harmonic of that tube sounds.                                          */

const PEDAL = 58.27, PARTIALS = [2, 3, 4, 5, 6, 8], NAMES = ['C', 'D flat', 'D', 'E flat', 'E', 'F', 'G flat', 'G', 'A flat', 'A', 'B flat', 'B'];
const THROW = 300, travel = p => THROW * (2 ** ((p - 1) / 12) - 1) / (Math.SQRT2 - 1), place = x => 1 + 12 * Math.log2(1 + x / THROW * (Math.SQRT2 - 1));

export function trombone(root) {
  const svg = root.querySelector('svg'), slide = svg.querySelector('#slide'), waves = svg.querySelector('#waves'), say = root.querySelector('[data-say]');
  const pos = root.querySelector('#t-slide'), lip = root.querySelector('#t-lip'), blow = root.querySelector('#t-blow');
  let ctx, osc, amp, lp, playing = false;
  const freq = () => PEDAL * PARTIALS[+lip.value] * 2 ** (-(+pos.value - 1) / 12);
  function draw() {
    slide.setAttribute('transform', `translate(${travel(+pos.value)})`);
    const f = freq(), m = Math.round(69 + 12 * Math.log2(f / 440)), cents = Math.round(100 * (69 + 12 * Math.log2(f / 440) - m)), near = Math.round(+pos.value);
    say.textContent = `${NAMES[m % 12]}${Math.abs(cents) > 12 ? (cents > 0 ? ', a bit sharp' : ', a bit flat') : ''}, in ${['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'][near - 1]} position`;
    if (osc) { osc.forEach((o, i) => o.frequency.setTargetAtTime(f * [1, 1.003, 0.998][i], ctx.currentTime, 0.022)); lp.frequency.setTargetAtTime(Math.min(3200, 380 + f * 4.2), ctx.currentTime, 0.05); }
  }
  function start() {
    if (playing) return; playing = true; svg.classList.add('on');
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume();
      amp = ctx.createGain(); lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.1; lp.frequency.value = 250; amp.gain.value = 0;
      osc = [0, 1, 2].map(i => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; g.gain.value = [0.6, 0.3, 0.3][i]; o.frequency.value = freq(); o.connect(g).connect(lp); o.start(); return o; });
      const vib = ctx.createOscillator(), depth = ctx.createGain(); vib.frequency.value = 5.1; depth.gain.setValueAtTime(0, ctx.currentTime); depth.gain.linearRampToValueAtTime(7, ctx.currentTime + 1.1);
      vib.connect(depth); osc.forEach(o => depth.connect(o.detune)); vib.start(); osc.vib = vib;
      lp.connect(amp).connect(ctx.destination); amp.gain.setTargetAtTime(0.17, ctx.currentTime, 0.035);
    } catch { osc = null; }
    draw();
  }
  function stop() {
    if (!playing) return; playing = false; svg.classList.remove('on');
    if (osc) { const o = osc, t = ctx.currentTime; amp.gain.cancelScheduledValues(t); amp.gain.setTargetAtTime(0, t, 0.05); [...o, o.vib].forEach(x => x.stop(t + 0.4)); osc = null; }
  }
  let grab = null;
  const move = e => {
    const m = svg.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    pos.value = Math.max(1, Math.min(7, place(Math.max(0, Math.min(THROW, p.x - grab)))));
    lip.value = Math.max(0, Math.min(5, Math.round((400 - p.y) / 62))); draw();
  };
  svg.addEventListener('pointerdown', e => {
    const m = svg.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m), now = travel(+pos.value);
    grab = Math.abs(p.x - (780 + now)) < 210 ? p.x - now : 780; try { svg.setPointerCapture(e.pointerId); } catch { /* synthetic */ } move(e); start();
  });
  svg.addEventListener('pointermove', e => { if (grab !== null) move(e); });
  for (const n of ['pointerup', 'pointercancel']) svg.addEventListener(n, () => { grab = null; stop(); });
  pos.oninput = lip.oninput = draw;
  blow.addEventListener('pointerdown', start); for (const n of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) blow.addEventListener(n, stop);
  blow.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } }); blow.addEventListener('keyup', stop);
  addEventListener('blur', stop); draw();
}
