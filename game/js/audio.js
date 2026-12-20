// audio.js — fully synthesised engine, wind and event sounds (WebAudio).
export class GameAudio {
  constructor() { this.ctx = null; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineFilter.connect(this.engineGain).connect(this.master);
    this.osc1 = ctx.createOscillator(); this.osc1.type = 'sawtooth'; this.osc1.frequency.value = 52;
    this.osc2 = ctx.createOscillator(); this.osc2.type = 'square'; this.osc2.frequency.value = 26;
    this.osc1.connect(this.engineFilter); this.osc2.connect(this.engineFilter);
    this.osc1.start(); this.osc2.start();

    // Wind: filtered noise, level follows airspeed.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    const wind = ctx.createBufferSource(); wind.buffer = buf; wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 700; this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    wind.connect(this.windFilter).connect(this.windGain).connect(this.master);
    wind.start();
  }

  update(throttle, speedKt, running) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = running ? 0.25 + throttle * 0.75 : 0;
    this.osc1.frequency.setTargetAtTime(46 + rpm * 128, t, 0.08);
    this.osc2.frequency.setTargetAtTime(23 + rpm * 64, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(320 + rpm * 1150, t, 0.1);
    this.engineGain.gain.setTargetAtTime(running ? 0.05 + throttle * 0.11 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(Math.min(0.16, speedKt / 1400), t, 0.2);
    this.windFilter.frequency.setTargetAtTime(480 + speedKt * 4.2, t, 0.2);
  }

  blip(freq, dur = 0.16, type = 'sine', vol = 0.22, when = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  ring() { this.blip(880, 0.18); this.blip(1318, 0.26, 'sine', 0.2, 0.09); }
  fanfare() { [659, 784, 988, 1318].forEach((f, i) => this.blip(f, 0.34, 'triangle', 0.24, i * 0.13)); }
  gearClunk() { this.blip(140, 0.12, 'square', 0.14); }
  stallBeep() { this.blip(1180, 0.09, 'square', 0.06); }

  thud(big = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.value = big ? 240 : 420;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(big ? 0.7 : 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.9 : 0.3));
    src.connect(f).connect(g).connect(this.master);
    src.start(t); src.stop(t + 1);
  }
}
