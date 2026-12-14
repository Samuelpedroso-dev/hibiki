// Escuta a música inteira, acha o andamento e as partes e monta o roteiro dos capítulos
const EDGES = [30, 60, 150, 400, 1000, 2500, 6000, 12000, 20000];
export const CALM = [0, 2, 4, 6], CHAOS = [3, 7, 1, 5];
const F = 9;
const pause = () => new Promise(r => setTimeout(r, 0));

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < h; k++) {
        const p = i + k, q = p + h, vr = re[q] * cr - im[q] * ci, vi = re[q] * ci + im[q] * cr;
        re[q] = re[p] - vr; im[q] = im[p] - vi; re[p] += vr; im[p] += vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
const hann = n => Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));

export async function listen(buffer, progress) {
  const sr = buffer.sampleRate, len = buffer.length, ch = buffer.numberOfChannels, dur = len / sr;
  const x = new Float32Array(len);
  for (let c = 0; c < ch; c++) { const d = buffer.getChannelData(c); for (let i = 0; i < len; i++) x[i] += d[i] / ch; }
  // retrato do som dez vezes por segundo, em oito faixas e volume
  const N = 4096, steps = Math.floor(dur * 10), feat = new Float32Array(steps * F), w = hann(N), re = new Float32Array(N), im = new Float32Array(N);
  const bin = f => Math.min(N / 2, Math.round(f / (sr / N)));
  for (let s = 0; s < steps; s++) {
    const c = Math.floor(s * sr / 10) - N / 2; let e = 0;
    for (let i = 0; i < N; i++) { const v = x[c + i] || 0; re[i] = v * w[i]; im[i] = 0; e += v * v; }
    fft(re, im);
    for (let b = 0; b < 8; b++) { let p = 0; for (let k = bin(EDGES[b]); k < bin(EDGES[b + 1]); k++) p += re[k] * re[k] + im[k] * im[k]; feat[s * F + b] = Math.log10(p + 1e-9); }
    feat[s * F + 8] = 10 * Math.log10(e / N + 1e-12);
    if (s % 200 === 0) { progress?.(0.45 * s / steps); await pause(); }
  }
  // ataques cem vezes por segundo, para achar o pulso
  const M = 1024, hop = Math.round(sr / 100), frames = Math.floor((len - M) / hop), env = new Float32Array(frames), w2 = hann(M);
  const r2 = new Float32Array(M), i2 = new Float32Array(M); let prev = new Float32Array(M / 2), cur = new Float32Array(M / 2);
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < M; i++) { r2[i] = x[f * hop + i] * w2[i]; i2[i] = 0; }
    fft(r2, i2); let flux = 0;
    for (let k = 1; k < M / 2; k++) { cur[k] = Math.log1p(20 * Math.hypot(r2[k], i2[k])); const d = cur[k] - prev[k]; if (d > 0) flux += d * (k < 40 ? 1.5 : 1); }
    env[f] = flux; [prev, cur] = [cur, prev];
    if (f % 2000 === 0) { progress?.(0.45 + 0.45 * f / frames); await pause(); }
  }
  progress?.(0.95);
  return { feat, dur, ...tempo(env) };
}

function tempo(env) {
  const n = env.length, e = new Float32Array(n);
  for (let i = 0; i < n; i++) { let m = 0, c = 0; for (let j = Math.max(0, i - 25); j < Math.min(n, i + 25); j++) { m += env[j]; c++; } e[i] = Math.max(0, env[i] - m / c); }
  const score = L => { let s = 0; const k = Math.floor(L), f = L - k; for (let i = 0; i + k + 1 < n; i++) s += e[i] * (e[i + k] * (1 - f) + e[i + k + 1] * f); return s / (n - L); };
  let best = 0, bestL = 50;
  for (let L = 33; L <= 86; L += 0.25) {
    const bpm = 6000 / L, s = score(L) * Math.exp(-0.5 * (Math.log2(bpm / 118) / 0.7) ** 2);
    if (s > best) { best = s; bestL = L; }
  }
  let bo = 0, bs = -1;
  for (let o = 0; o < bestL; o++) { let s = 0; for (let t = o; t < n; t += bestL) s += e[Math.round(t)] || 0; if (s > bs) { bs = s; bo = o; } }
  let mean = 0; for (let L = 33; L <= 86; L++) mean += score(L) / 54;
  return { bpm: Math.round(6000 / bestL), period: bestL / 100, beat0: bo / 100, sure: best / (mean + 1e-9) };
}

export function plan(song, calm = false) {
  const { feat, dur } = song, n = Math.floor(feat.length / F);
  if (n < 120) return null;
  const mu = new Float32Array(F), sd = new Float32Array(F);
  for (let t = 0; t < n; t++) for (let d = 0; d < F; d++) mu[d] += feat[t * F + d] / n;
  for (let t = 0; t < n; t++) for (let d = 0; d < F; d++) sd[d] += (feat[t * F + d] - mu[d]) ** 2 / n;
  for (let d = 0; d < F; d++) sd[d] = Math.sqrt(sd[d]) + 1e-6;
  const P = new Float64Array((n + 1) * F);
  for (let t = 0; t < n; t++) for (let d = 0; d < F; d++) P[(t + 1) * F + d] = P[t * F + d] + (feat[t * F + d] - mu[d]) / sd[d];
  const avg = (a, b, d) => (P[b * F + d] - P[a * F + d]) / (b - a);
  // onde o som muda de cara
  const W = 60, nov = new Float32Array(n);
  for (let t = W; t < n - W; t++) { let s = 0; for (let d = 0; d < F; d++) { const v = avg(t - W, t, d) - avg(t, t + W, d); s += v * v * (d === 8 ? 2 : 1); } nov[t] = Math.sqrt(s / F); }
  let m = 0, v = 0, c = 0;
  for (let t = W; t < n - W; t++) { m += nov[t]; c++; } m /= c || 1;
  for (let t = W; t < n - W; t++) v += (nov[t] - m) ** 2 / (c || 1);
  const thr = m + 0.45 * Math.sqrt(v), cands = [];
  for (let t = W; t < n - W; t++) { if (nov[t] < thr) continue; let peak = true; for (let j = Math.max(0, t - 40); j < Math.min(n, t + 40); j++) if (nov[j] > nov[t]) { peak = false; break; } if (peak) cands.push(t); }
  cands.sort((a, b) => nov[b] - nov[a]);
  const cuts = [];
  for (const t of cands) if (cuts.length < dur / 10 && cuts.every(u => Math.abs(u - t) >= 80)) cuts.push(t);
  cuts.sort((a, b) => a - b);
  const snap = t => {
    if (!song.period || song.sure < 1.3) return t;
    const p = song.period, bar = song.beat0 + Math.round((t - song.beat0) / (4 * p)) * 4 * p;
    return Math.abs(bar - t) < p * 1.6 ? bar : song.beat0 + Math.round((t - song.beat0) / p) * p;
  };
  let bounds = [0, ...cuts.map(t => snap(t / 10)), dur].filter((t, i, a) => i === 0 || t - a[i - 1] >= 6 || i === a.length - 1);
  if (bounds.length > 2 && dur - bounds[bounds.length - 2] < 6) bounds.splice(bounds.length - 2, 1);
  // volume relativo dentro da própria música
  const loud = []; for (let t = 0; t < n; t++) loud.push(feat[t * F + 8]);
  const sorted = [...loud].sort((a, b) => a - b), lo = sorted[n * 0.1 | 0], hi = sorted[n * 0.97 | 0];
  const sections = [];
  for (let i = 0; i < bounds.length - 1; i++) {
    const a = Math.round(bounds[i] * 10), b = Math.max(a + 1, Math.min(n, Math.round(bounds[i + 1] * 10)));
    let l = 0; for (let t = a; t < b; t++) l += loud[t] / (b - a);
    sections.push({ start: bounds[i], end: bounds[i + 1], energy: Math.min(1, Math.max(0, (l - lo) / (hi - lo + 1e-6))), vec: Array.from({ length: F }, (_, d) => avg(a, b, d)) });
  }
  // partes parecidas viram a mesma família, assim o refrão volta com a mesma forma
  const dist = (p, q) => Math.sqrt(p.reduce((s, x, d) => s + (x - q[d]) ** 2, 0) / F);
  let k = 0;
  sections.forEach((s, i) => {
    let best = -1, bd = 0.55;
    for (let j = 0; j < i; j++) { const d = dist(s.vec, sections[j].vec); if (d < bd && Math.abs(s.energy - sections[j].energy) < 0.18) { bd = d; best = j; } }
    s.cluster = best >= 0 ? sections[best].cluster : k++;
  });
  const sc = { sections, dur, bpm: song.bpm || 0, period: song.sure > 1.3 ? song.period : 0, beat0: song.beat0 || 0, mu: [...mu], sd: [...sd] };
  assign(sc, calm);
  return sc;
}

// distribui capítulos, tons e euforia de acordo com o clima da música
export function assign(sc, calm) {
  const ss = sc.sections, ce = {};
  ss.forEach(s => (ce[s.cluster] = ce[s.cluster] || []).push(s.energy));
  const map = {}; let a = 0, b = 0;
  const lim = calm ? 0.8 : 0.5;
  ss.forEach((s, i) => {
    const e = ce[s.cluster].reduce((x, y) => x + y) / ce[s.cluster].length;
    if (!(s.cluster in map)) map[s.cluster] = e >= lim ? CHAOS[b++ % 4] : CALM[a++ % 4];
    s.chapter = map[s.cluster];
    s.tint = ((s.cluster % 5) - 2) * 0.022;
    const prev = ss[i - 1];
    s.euphoric = calm ? s.energy > 0.88 : s.energy > 0.72 || (!!prev && s.energy - prev.energy > 0.28 && s.energy > 0.5);
  });
  ss.forEach((s, i) => (s.build = !!ss[i + 1]?.euphoric && !s.euphoric && ss[i + 1].energy - s.energy > 0.12));
  sc.calm = calm;
  return sc;
}

// gravador da primeira escuta no YouTube
export class Recorder {
  constructor(id) { this.id = id; this.data = new Map(); this.max = -1; this.idx = EDGES.map(f => Math.min(128, Math.max(0, Math.round(128 * Math.log(f / 30) / Math.log(533))))); }
  push(t, spec, level) {
    const i = Math.round(t * 10); if (i < 0 || this.data.has(i)) return;
    const v = new Float32Array(F);
    for (let b = 0; b < 8; b++) { let s = 0, c = 0; for (let k = this.idx[b]; k < Math.max(this.idx[b] + 1, this.idx[b + 1]); k++) { s += spec[Math.min(127, k)]; c++; } v[b] = Math.log10(s / c + 1e-3); }
    v[8] = 20 * Math.log10(level + 1e-3);
    this.data.set(i, v); this.max = Math.max(this.max, i);
  }
  song() {
    const n = this.max + 1, feat = new Float32Array(n * F); let last = new Float32Array(F);
    for (let i = 0; i < n; i++) { const v = this.data.get(i) || last; feat.set(v, i * F); last = v; }
    return { feat, dur: n / 10 };
  }
  recent(t, secs) {
    const out = new Array(F).fill(0); let c = 0;
    for (let i = Math.round((t - secs) * 10); i <= Math.round(t * 10); i++) { const v = this.data.get(i); if (v) { v.forEach((x, d) => (out[d] += x)); c++; } }
    return c ? out.map(x => x / c) : null;
  }
}
