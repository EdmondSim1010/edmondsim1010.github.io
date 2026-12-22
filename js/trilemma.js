/* Maudlin's three claims, drawn as an impossible (Penrose) triangle.
   Every corner looks fine on its own. Take away any one bar and what is
   left is an ordinary object.                                          */

const h = 1.55, U = 74, NS = 'http://www.w3.org/2000/svg';
const at = ([a, b]) => [(a + b / 2) * U, -b * U * Math.sqrt(3) / 2];
const turn = ([a, b]) => [h - a - b, a];                            // a third of a turn, in the triangle's own coordinates
const bars = [
  { lite: '#ff4058', deep: '#b00428', out: [0, 1] },
  { lite: '#ffc933', deep: '#e08600', out: [1, -0.6] },
  { lite: '#3f6bff', deep: '#1230b8', out: [-1, -0.6] }
];
const inner = [[0, 0], [h + 1, 0], [h + 3, -1], [0, -1]];
const outer = [[0, -1], [h + 3, -1], [h + 3, -2], [-1, -2]];

export const ANSWERS = [
  'Then there is more to a system than its wave function. Bohmian mechanics gives every particle a real position; Nelson gets there with Brownian motion.',
  'Then collapse is something that physically happens. GRW builds it into the equation of motion, which means it can be tested. Penrose blames gravity.',
  'Then there is no single outcome. Many-worlds keeps all of them, and Rovelli says an outcome is only ever an outcome for somebody.'
];

export function trilemma(root) {
  const svg = root.querySelector('svg'), say = root.querySelector('[data-say]'), first = say.textContent, btn = [...root.querySelectorAll('[data-drop]')];
  const c = at([h / 3, h / 3]), el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.append(e); return e; };
  svg.setAttribute('viewBox', `${c[0] - 300} ${c[1] - 330} 600 560`);
  const groups = bars.map((b, i) => {
    const spin = P => { for (let k = 0; k < i; k++) P = P.map(turn); return P.map(p => at(p).map(n => n.toFixed(1)).join()).join(' '); };
    const o = el('g', { class: 'gone', stroke: b.deep }, svg), g = el('g', { class: 'bar', 'data-i': i }, svg);
    el('polygon', { points: spin([inner[0], inner[1], inner[2], outer[2], outer[3], inner[3]]) }, o);
    el('polygon', { points: spin(inner), fill: b.lite }, g); el('polygon', { points: spin(outer), fill: b.deep }, g);
    g.style.setProperty('--x', b.out[0] * 46 + 'px'); g.style.setProperty('--y', b.out[1] * 46 + 'px');
    return g;
  });
  let off = -1;
  const drop = i => {
    off = off === i ? -1 : i;
    groups.forEach((g, k) => g.classList.toggle('off', k === off)); btn.forEach((b, k) => b.setAttribute('aria-pressed', k === off));
    svg.querySelectorAll('.gone').forEach((g, k) => g.classList.toggle('on', k === off));
    say.textContent = off < 0 ? first : ANSWERS[off];
  };
  btn.forEach((b, i) => b.onclick = () => drop(i)); groups.forEach((g, i) => g.onclick = () => drop(i));
}
