// Ouve o som em detalhe. 128 faixas, onda, bumbo, caixa, pratos e uma estimativa da voz
export const BANDS = 128;
export class Listener {
  constructor() {
    this.tex = new Uint8Array(BANDS * 2); // linha 0 espectro, linha 1 forma de onda
    this.f = { bass: 0, mid: 0, high: 0, kick: 0, snare: 0, hat: 0, voice: 0, pitch: 0.4, level: 0, beat: false, surge: false, tex: this.tex };
    this.ring = new Float32Array(48000 * 10); this.pos = 0; this.filled = 0;
    this.spec = new Float32Array(BANDS); this.prev = new Float32Array(BANDS); this.peak = new Float32Array(BANDS).fill(0.3);
    this.flux = [[], [], []]; this.last = [0, 0, 0]; this.vPeak = 0.2; this.short = 0; this.long = 0; this.lastSurge = 0;
    this.stream = null; this.live = false;
  }
  async init() {
    if (this.ctx) return this.ctx.resume();
    const c = (this.ctx = new AudioContext({ sampleRate: 48000 }));
    const analyser = () => { const a = c.createAnalyser(); a.fftSize = 2048; a.smoothingTimeConstant = 0.2; a.minDecibels = -90; a.maxDecibels = -15; return a; };
    this.an = analyser(); this.side = analyser();
    this.bins = new Uint8Array(1024); this.sbins = new Uint8Array(1024); this.wave = new Uint8Array(2048);
    // separa o centro (onde costuma ficar a voz) das laterais
    this.input = c.createGain(); this.input.channelCount = 2; this.input.channelCountMode = 'explicit';
    const split = c.createChannelSplitter(2);
    const g = v => { const n = c.createGain(); n.gain.value = v; return n; };
    const l1 = g(0.5), r1 = g(0.5), l2 = g(0.5), r2 = g(-0.5);
    this.input.connect(split);
    split.connect(l1, 0); split.connect(r1, 1); split.connect(l2, 0); split.connect(r2, 1);
    l1.connect(this.an); r1.connect(this.an); l2.connect(this.side); r2.connect(this.side);
    this.tap = c.createScriptProcessor(4096, 2, 1);
    this.tap.onaudioprocess = e => {
      const a = e.inputBuffer.getChannelData(0), b = e.inputBuffer.getChannelData(1);
      for (let i = 0; i < a.length; i++) { this.ring[this.pos] = (a[i] + b[i]) / 2; this.pos = (this.pos + 1) % this.ring.length; }
      this.filled = Math.min(this.ring.length, this.filled + a.length);
    };
    const mute = g(0);
    this.input.connect(this.tap); this.tap.connect(mute).connect(c.destination);
    return c.resume();
  }
  connect(node) { node.connect(this.input); this.node = node; this.live = true; this.clear(); }
  clear() { this.ring.fill(0); this.pos = 0; this.filled = 0; this.peak.fill(0.3); this.vPeak = 0.2; }
  stop() {
    this.node?.disconnect(); this.node = null; this.live = false;
    this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.clear();
  }
  // precisa ser chamado direto de um clique
  askTab() {
    return navigator.mediaDevices.getDisplayMedia({
      video: true, preferCurrentTab: true, selfBrowserSurface: 'include',
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2 },
    });
  }
  askMic() { return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
  async useStream(stream) {
    await this.init(); this.stop();
    if (!stream.getAudioTracks().length) { stream.getTracks().forEach(t => t.stop()); throw new Error('sem áudio'); }
    this.stream = stream; stream.getVideoTracks().forEach(t => (t.enabled = false));
    this.connect(this.ctx.createMediaStreamSource(stream));
  }
  async useElement(el) {
    await this.init(); this.stop();
    if (!this.elNode) this.elNode = this.ctx.createMediaElementSource(el);
    this.elNode.disconnect(); this.elNode.connect(this.ctx.destination);
    this.connect(this.elNode);
  }
  snapshot() {
    if (this.filled < 48000 * 4) return null;
    const n = Math.min(this.filled, 48000 * 7), out = new Float32Array(n), start = (this.pos - n + this.ring.length) % this.ring.length;
    for (let i = 0; i < n; i++) out[i] = this.ring[(start + i) % this.ring.length];
    let e = 0; for (let i = 0; i < n; i += 50) e += out[i] * out[i];
    return Math.sqrt(e / (n / 50)) > 0.004 ? out : null;
  }
  update(t) {
    const f = this.f, s = this.spec;
    let voice = 0;
    if (this.live) {
      this.an.getByteFrequencyData(this.bins); this.side.getByteFrequencyData(this.sbins); this.an.getByteTimeDomainData(this.wave);
      for (let i = 0; i < BANDS; i++) {
        const lo = 30 * Math.pow(533, i / BANDS) / 23.44, hi = 30 * Math.pow(533, (i + 1) / BANDS) / 23.44;
        let v = 0; for (let b = lo | 0; b <= (hi | 0); b++) v = Math.max(v, this.bins[b]); v /= 255;
        this.peak[i] = Math.max(v, this.peak[i] * 0.997, 0.22);
        const x = v > 0.03 ? Math.pow(v / this.peak[i], 2.6) : 0;
        s[i] += (x - s[i]) * (x > s[i] ? 0.85 : 0.22); // sobe na hora, desce macio
      }
      // voz, energia central entre 250 e 3400 Hz, só quando há nota definida
      let mid = 0, side = 0, max = 0, at = 11, n = 0;
      for (let b = 11; b < 145; b++) { mid += this.bins[b]; side += this.sbins[b]; n++; if (b < 47 && this.bins[b] > max) { max = this.bins[b]; at = b; } }
      const tonal = Math.min(1, Math.max(0, (max / (mid / n + 1) - 1.1) * 1.4));
      const raw = Math.max(0, mid - side * 1.1) / n / 255 * (0.35 + tonal);
      this.vPeak = Math.max(raw, this.vPeak * 0.998, 0.12);
      voice = raw > 0.03 ? Math.pow(raw / this.vPeak, 2) : 0;
      if (voice > 0.2) f.pitch += (Math.log(at / 6) / Math.log(8) - f.pitch) * 0.25;
      const trig = this.wave.findIndex((v, i) => i > 0 && i < 1000 && this.wave[i - 1] < 128 && v >= 128);
      for (let i = 0; i < BANDS; i++) this.tex[BANDS + i] = this.wave[Math.max(0, trig) + i * 8];
    } else { // ritmo imaginário para o modo contemplação
      const b = Math.pow(Math.max(0, Math.sin(t * 3.4)), 8), h = Math.pow(Math.max(0, Math.sin(t * 6.8 + 1)), 16);
      for (let i = 0; i < BANDS; i++) {
        const x = i / BANDS;
        s[i] = Math.max(0, b * Math.max(0, 1 - x * 3) + h * Math.max(0, x - 0.6) * 1.6 + 0.3 * Math.pow(Math.sin(x * 19 + t * 1.7) * Math.sin(x * 7 - t), 2) + 0.08);
        this.tex[BANDS + i] = 128 + 60 * Math.sin(i * 0.19 + t * 5) * Math.sin(i * 0.05 + t);
      }
      voice = 0.35 + 0.3 * Math.sin(t * 0.8); f.pitch = 0.5 + 0.3 * Math.sin(t * 0.53);
    }
    for (let i = 0; i < BANDS; i++) this.tex[i] = Math.min(255, s[i] * 255);
    const regions = [[0, 30], [44, 90], [96, 128]];
    const avg = ([a, b]) => { let v = 0; for (let i = a; i < b; i++) v += s[i]; return v / (b - a); };
    const [bass, mid, high] = regions.map(avg);
    // ataques, comparando o quanto cada região subiu com o normal dela
    ['kick', 'snare', 'hat'].forEach((key, r) => {
      const [a, b] = regions[r]; let flux = 0;
      for (let i = a; i < b; i++) flux += Math.max(0, s[i] - this.prev[i]);
      flux /= b - a;
      const h = this.flux[r], mean = h.reduce((x, y) => x + y, 0) / (h.length || 1);
      h.push(flux); if (h.length > 43) h.shift();
      f[key] *= r === 2 ? 0.78 : 0.86;
      if (flux > mean * 1.6 + 0.025 && t - this.last[r] > [0.2, 0.15, 0.09][r]) { this.last[r] = t; f[key] = Math.min(1, 0.45 + flux * 3); if (!r) f.beat = 2; }
    });
    f.beat = f.beat === 2; this.prev.set(s);
    f.bass = bass; f.mid = mid; f.high = high; f.level = (bass + mid + high) / 3;
    f.voice += (Math.min(1, voice) - f.voice) * (voice > f.voice ? 0.6 : 0.15);
    // virada de trecho, quando a energia dá um salto
    this.short += (f.level - this.short) * 0.08; this.long += (f.level - this.long) * 0.004;
    f.surge = this.short > this.long * 1.35 + 0.04 && t - this.lastSurge > 6;
    if (f.surge) this.lastSurge = t;
    return f;
  }
}
