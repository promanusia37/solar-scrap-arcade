// Synthesized sound effects + a tiny bass loop, all WebAudio, no audio files.
// Audio starts only after the first user gesture (browser autoplay policy).
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.32;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.32;
    return this.muted;
  }

  blip(freqA, freqB, dur, type, vol) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freqA, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  shoot() { this.blip(880, 320, 0.09, 'square', 0.10); }
  enemyShoot() { this.blip(220, 140, 0.12, 'sawtooth', 0.06); }
  explode(big) {
    this.noise(big ? 0.5 : 0.28, big ? 0.5 : 0.32, big ? 900 : 1400);
    this.blip(big ? 160 : 220, 40, big ? 0.5 : 0.3, 'triangle', 0.25);
  }
  pickup(combo) {
    const base = 520 * Math.pow(1.059, Math.min(combo, 12));
    this.blip(base, base * 1.5, 0.12, 'sine', 0.16);
  }
  hurt() {
    this.blip(300, 60, 0.35, 'sawtooth', 0.3);
    this.noise(0.3, 0.25, 700);
  }
  dash() { this.noise(0.14, 0.14, 3200); }
  waveClear() {
    this.blip(523, 523, 0.1, 'sine', 0.18);
    setTimeout(() => this.blip(659, 659, 0.1, 'sine', 0.18), 90);
    setTimeout(() => this.blip(784, 784, 0.18, 'sine', 0.2), 180);
  }
  gameOver() {
    const notes = [392, 311, 262, 196];
    notes.forEach((f, i) => setTimeout(() => this.blip(f, f * 0.94, 0.34, 'triangle', 0.22), i * 170));
  }
  guardian() {
    this.blip(90, 45, 0.8, 'sawtooth', 0.3);
    this.noise(0.6, 0.2, 500);
  }

  // A slow pulsing bass line; called once per beat from the game loop.
  musicBeat() {
    if (!this.ctx || this.muted) return;
    const roots = [55, 55, 65.41, 49];
    const f = roots[this.musicStep % roots.length];
    this.musicStep++;
    this.blip(f, f, 0.42, 'triangle', 0.12);
    if (this.musicStep % 4 === 2) this.blip(f * 2, f * 2, 0.2, 'sine', 0.05);
  }
}
