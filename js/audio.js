// Captura o som (aba, microfone ou arquivo) e mede graves, médios, agudos e batidas
export class Listener {
  constructor() {
    this.f = { bass: 0, mid: 0, high: 0, kick: 0, level: 0, beat: false };
    this.ring = new Float32Array(48000 * 10); this.pos = 0; this.filled = 0;
    this.peak = [0.2, 0.2, 0.2]; this.hist = []; this.lastBeat = 0; this.stream = null; this.live = false;
  }
  async init() {
    if (this.ctx) return this.ctx.resume();
    this.ctx = new AudioContext({ sampleRate: 48000 });
    this.an = this.ctx.createAnalyser(); this.an.fftSize = 2048; this.an.smoothingTimeConstant = 0.55;
    this.bins = new Uint8Array(this.an.frequencyBinCount);
    this.tap = this.ctx.createScriptProcessor(4096, 2, 1);
    this.tap.onaudioprocess = e => {
      const a = e.inputBuffer.getChannelData(0), b = e.inputBuffer.getChannelData(1);
      for (let i = 0; i < a.length; i++) { this.ring[this.pos] = (a[i] + b[i]) / 2; this.pos = (this.pos + 1) % this.ring.length; }
      this.filled = Math.min(this.ring.length, this.filled + a.length);
    };
    const mute = this.ctx.createGain(); mute.gain.value = 0;
    this.tap.connect(mute).connect(this.ctx.destination);
    return this.ctx.resume();
  }
  connect(node) { node.connect(this.an); node.connect(this.tap); this.node = node; this.live = true; this.clear(); }
  clear() { this.ring.fill(0); this.pos = 0; this.filled = 0; }
  stop() {
    this.node?.disconnect(); this.node = null; this.live = false;
    this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.clear();
  }
  // precisa ser chamado direto de um clique
  askTab() {
    return navigator.mediaDevices.getDisplayMedia({
      video: true, preferCurrentTab: true, selfBrowserSurface: 'include',
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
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
  // últimos 10 segundos em ordem
  snapshot() {
    if (this.filled < 48000 * 4) return null;
    const out = new Float32Array(this.filled), start = (this.pos - this.filled + this.ring.length) % this.ring.length;
    for (let i = 0; i < this.filled; i++) out[i] = this.ring[(start + i) % this.ring.length];
    let e = 0; for (let i = 0; i < out.length; i += 50) e += out[i] * out[i];
    return Math.sqrt(e / (out.length / 50)) > 0.004 ? out : null;
  }
  update(t) {
    const f = this.f; let raw;
    if (this.live) {
      this.an.getByteFrequencyData(this.bins);
      const avg = (lo, hi) => { let s = 0; const a = lo / 23.4 | 0, b = hi / 23.4 | 0; for (let i = a; i < b; i++) s += this.bins[i]; return s / (b - a) / 255; };
      raw = [avg(30, 180), avg(180, 2200), avg(2200, 11000)];
      raw = raw.map((v, i) => { this.peak[i] = Math.max(v, this.peak[i] * 0.998, 0.12); return Math.pow(v / this.peak[i], 2) * (v > 0.02 ? 1 : 0); });
    } else { // ritmo imaginário para o modo contemplação
      const b = Math.pow(Math.max(0, Math.sin(t * 3.4)), 6);
      raw = [0.15 + b * 0.4, 0.25 + Math.sin(t * 0.7) * 0.12, 0.18 + Math.sin(t * 1.9) * 0.1];
    }
    const [bass, mid, high] = raw;
    const mean = this.hist.reduce((s, v) => s + v, 0) / (this.hist.length || 1);
    this.hist.push(bass); if (this.hist.length > 43) this.hist.shift();
    f.beat = bass > mean * 1.3 && bass > 0.3 && t - this.lastBeat > 0.28;
    if (f.beat) { this.lastBeat = t; f.kick = Math.min(1, 0.35 + (bass - mean) * 2); }
    f.kick *= 0.9;
    f.bass += (bass - f.bass) * 0.35; f.mid += (mid - f.mid) * 0.2; f.high += (high - f.high) * 0.3;
    f.level = (f.bass + f.mid + f.high) / 3;
    return f;
  }
}
