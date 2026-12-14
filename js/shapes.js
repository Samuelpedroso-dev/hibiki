// Transforma desenhos vetoriais e formas matemáticas em nuvens de pontos 3D
export const MOTION = { breathe: 0, beat: 1, wave: 2, flap: 3, spin: 4, flame: 5, swing: 6, jump: 7, drift: 8 };
const RULES = [
  [/heart|love/, 'beat'], [/wave|sea|river|water|snake|serpent|flag|whale|fish|dolphin|splash/, 'wave'],
  [/bird|wing|butterfly|dove|eagle|owl|bat$|angel|dragon|raven|bee|fairy/, 'flap'],
  [/planet|world|globe|star|sun|galaxy|compass|gear|vinyl|compact-disc|coin|orbit|vortex|atom/, 'spin'],
  [/fire|flame|burn|torch|candle|campfire|phoenix|explo/, 'flame'],
  [/bell|anchor|pendulum|key|lantern|clock|cross/, 'swing'],
  [/music|drum|guitar|saxophone|violin|piano|microphone|speaker|trumpet|horn|boot|party|ball|rabbit|frog/, 'jump'],
  [/cloud|ghost|feather|leaf|boat|balloon|moon|rain|snow|wind/, 'drift'],
];
export const motionFor = name => MOTION[(RULES.find(([r]) => r.test(name)) || [0, 'breathe'])[1]];

export class ShapeBank {
  constructor(count) { this.n = count; this.icons = {}; this.cache = new Map(); }
  async load() {
    this.icons = await (await fetch('assets/icons.json')).json();
    this.names = Object.keys(this.icons);
  }
  has(name) { return name in this.icons; }
  icon(name) {
    if (this.cache.has(name)) return this.cache.get(name);
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.scale(S / 512, S / 512); g.fillStyle = '#fff'; g.fill(new Path2D(this.icons[name]));
    const a = g.getImageData(0, 0, S, S).data, inside = [], edge = [];
    const on = (x, y) => x >= 0 && y >= 0 && x < S && y < S && a[(y * S + x) * 4 + 3] > 120;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (on(x, y)) {
      inside.push(x, y);
      if (!on(x - 2, y) || !on(x + 2, y) || !on(x, y - 2) || !on(x, y + 2)) edge.push(x, y);
    }
    const out = new Float32Array(this.n * 3);
    for (let i = 0; i < this.n; i++) {
      const src = Math.random() < 0.42 && edge.length ? edge : inside;
      const k = (Math.random() * src.length / 2 | 0) * 2;
      out[i * 3] = ((src[k] + Math.random()) / S - 0.5) * 2;
      out[i * 3 + 1] = -((src[k + 1] + Math.random()) / S - 0.5) * 2;
      out[i * 3 + 2] = (Math.random() - 0.5) * (src === edge ? 0.08 : 0.24);
    }
    if (this.cache.size > 14) this.cache.delete(this.cache.keys().next().value);
    this.cache.set(name, out);
    return out;
  }
  form(kind) {
    const out = new Float32Array(this.n * 3), R = Math.random, T = Math.PI * 2;
    for (let i = 0; i < this.n; i++) {
      let x, y, z;
      if (kind === 'galaxia') {
        const r = Math.pow(R(), 0.7) * 1.25, a = (i % 3) * T / 3 + r * 3.6 + (R() - 0.5) * 0.7;
        x = Math.cos(a) * r; z = Math.sin(a) * r; y = (R() - 0.5) * 0.22 * (1.3 - r);
        const t = 0.55; [y, z] = [y * Math.cos(t) - z * Math.sin(t), y * Math.sin(t) + z * Math.cos(t)];
      } else if (kind === 'helice') {
        const t = R(), a = t * T * 3 + (i % 2) * Math.PI;
        y = (t - 0.5) * 2; x = Math.cos(a) * 0.5 + (R() - 0.5) * 0.08; z = Math.sin(a) * 0.5 + (R() - 0.5) * 0.08;
        if (i % 7 === 0) { const s = R() * 2 - 1; const ar = (Math.round(t * 30) / 30) * T * 3; y = (Math.round(t * 30) / 30 - 0.5) * 2; x = Math.cos(ar) * 0.5 * s; z = Math.sin(ar) * 0.5 * s; }
      } else if (kind === 'toro') {
        const u = R() * T, v = R() * T, r = 0.3 + (R() - 0.5) * 0.04;
        x = (0.75 + r * Math.cos(v)) * Math.cos(u); y = (0.75 + r * Math.cos(v)) * Math.sin(u); z = r * Math.sin(v);
      } else if (kind === 'relevo') {
        x = R() * 2.8 - 1.4; z = R() * 1.8 - 0.9;
        y = Math.sin(x * 3.1) * Math.cos(z * 4) * 0.24 + Math.sin(x * 7 + z * 3) * 0.07 - z * 0.5;
      } else if (kind === 'manifold') {
        const t = R() * 2 - 1, at = Math.abs(t), s = (R() + R() + R() - 1.5) / 1.5, w = 0.1 + (1 - at) * 0.32;
        x = t * 1.05 + s * w * 0.8; y = Math.pow(at, 1.3) * 1.25 - 0.65 + s * w + Math.sin(t * 9) * 0.05;
        z = Math.sin(t * 4) * 0.22 + (R() - 0.5) * w * 1.4;
      } else {
        const u = R() * 2 - 1, a = R() * T, r = 0.95 * (R() < 0.8 ? 1 : Math.cbrt(R())), q = Math.sqrt(1 - u * u);
        x = q * Math.cos(a) * r; y = u * r; z = q * Math.sin(a) * r;
      }
      out.set([x, y, z], i * 3);
    }
    return out;
  }
}
export const FORMS = ['esfera', 'manifold', 'galaxia', 'relevo', 'toro', 'helice'];
export const FORM_MOTION = { esfera: MOTION.breathe, manifold: MOTION.breathe, galaxia: MOTION.spin, relevo: MOTION.wave, toro: MOTION.spin, helice: MOTION.spin };
