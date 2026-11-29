// Tumbleworks sound: tiny synthesized blips through WebAudio, no audio files.
// Everything is generated, so the game ships zero media assets.

export function makeSound() {
  const api = {
    enabled: true,
    ctx: null,
    ensure() {
      if (!this.ctx) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          this.ctx = new AC();
        } catch (e) {
          this.ctx = null;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    blip(freq, dur, type, gain) {
      if (!this.enabled) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain || 0.08, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    },
    place() { this.blip(520, 0.09, 'triangle', 0.07); },
    erase() { this.blip(180, 0.12, 'sawtooth', 0.05); },
    thud(power) {
      this.blip(90 + Math.min(120, power / 8), 0.14, 'sine', 0.12);
    },
    launch() {
      this.blip(220, 0.3, 'sawtooth', 0.08);
      setTimeout(() => this.blip(440, 0.3, 'sawtooth', 0.08), 120);
    },
    goal() {
      [523, 659, 784].forEach((f, i) => setTimeout(() => this.blip(f, 0.22, 'triangle', 0.1), i * 130));
    },
    toggle() {
      this.enabled = !this.enabled;
      return this.enabled;
    },
  };
  return api;
}
