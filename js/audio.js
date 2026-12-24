// All sound is synthesised, so the game ships no audio files.
export class Audio {
  constructor() { this.on = true; this.mood = 'reef'; this.beat = 0; this.next = 0; }
  start() {
    if (this.c) { this.c.resume(); return; }
    try {
      const c = this.c = new (window.AudioContext || window.webkitAudioContext)();
      this.out = c.createGain(); this.out.gain.value = this.on ? .8 : 0; const cp = c.createDynamicsCompressor(); this.out.connect(cp).connect(c.destination);
      this.wet = c.createDelay(1); this.wet.delayTime.value = .33; const fb = c.createGain(); fb.gain.value = .42; const lp = c.createBiquadFilter(); lp.frequency.value = 1500; this.wet.connect(lp).connect(fb).connect(this.wet); fb.connect(this.out);
      const len = c.sampleRate * 4, b = this.nb = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); let s = 0; for (let i = 0; i < len; i++) { s = (s + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = s * 3.5; }
      this.wb = c.createBuffer(1, c.sampleRate, c.sampleRate); const w = this.wb.getChannelData(0); for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
      const a = c.createBufferSource(); a.buffer = b; a.loop = true; const f = c.createBiquadFilter(); f.frequency.value = 340; const g = c.createGain(); g.gain.value = .35; a.connect(f).connect(g).connect(this.out); a.start(); this.next = c.currentTime + .2;
    } catch { this.c = null; }
  }
  toggle() { this.on = !this.on; if (this.c) this.out.gain.setTargetAtTime(this.on ? .8 : 0, this.c.currentTime, .05); if (!this.on) window.speechSynthesis?.cancel(); return this.on; }
  tone(f0, f1, dur, vol = .2, type = 'sine', at = 0, wet = 0) {
    if (!this.c) return; const c = this.c, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(this.out); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(this.wet); } o.start(t); o.stop(t + dur + .05);
  }
  noise(f0, f1, dur, vol = .3, q = 1, at = 0) {
    if (!this.c) return; const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.wb; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * .5); s.stop(t + dur);
  }
  chomp(k = 0) { this.noise(1900, 500, .07, .5, 1.5); this.noise(1200, 300, .09, .45, 1.5, .075); this.tone(170, 60, .16, .4); this.tone(420 + k * 45, 880 + k * 70, .13, .13, 'sine', .1, .4); }
  crunch() { this.noise(900, 120, .22, .9, .8); this.noise(2600, 700, .1, .5, 2, .05); this.tone(130, 38, .35, .6); }
  hurt() { this.tone(320, 80, .35, .35, 'sawtooth'); this.noise(500, 90, .3, .6); }
  dash() { this.noise(260, 1300, .4, .5, .8); }
  shell() { [0, 4, 7, 12, 16].forEach((n, i) => this.tone(660 * 2 ** (n / 12), 660 * 2 ** (n / 12), .5, .13, 'triangle', i * .07, .6)); }
  grow() { [0, 5, 9, 12, 17].forEach((n, i) => this.tone(262 * 2 ** (n / 12), 264 * 2 ** (n / 12), .5, .16, 'triangle', i * .1, .5)); this.tone(70, 220, .8, .35); }
  charge() { this.tone(110, 900, 1.1, .12, 'sawtooth', 0, .3); }
  zap() { this.tone(1400, 180, .22, .14, 'square', 0, .4); this.noise(4000, 900, .16, .3, 2); }
  spit() { this.tone(160, 520, .16, .3); }
  call() { [[0, .28], [7, .2], [4, .12], [7, .12], [4, .12], [7, .12], [0, .5]].reduce((t, [n, d]) => { const f = 392 * 2 ** (n / 12); this.tone(f * .97, f, d + .06, .16, 'triangle', t, .5); this.tone(f * 2, f * 2.02, d, .04, 'sine', t, .4); return t + d; }, 0); } // a jungle yodel
  boom() { this.tone(110, 26, .8, .9); this.noise(300, 50, .7, 1.1, .6); }
  roar(p = 1) { if (!this.c) return; for (let i = 0; i < 3; i++) this.tone((150 + i * 37) * p, (48 + i * 9) * p, 1.3, .2, 'sawtooth', i * .03); this.noise(700 * p, 140 * p, 1.3, .9, .7); }
  win() { [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((n, i) => this.tone(330 * 2 ** (n / 12), 330 * 2 ** (n / 12), .7, .17, 'triangle', i * .13, .6)); }
  // Spoken goals help players who cannot read yet.
  say(t) { if (!this.on || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.rate = .98; u.pitch = 1.15; speechSynthesis.speak(u); } catch { /* speech is optional */ } }
  update() {
    if (!this.c || !this.on) return; const c = this.c; if (this.next < c.currentTime - .5) this.next = c.currentTime + .05;
    while (this.next < c.currentTime + .15) { const at = this.next - c.currentTime, b = this.beat++;
      if (this.mood === 'boss') { const m = [0, 0, 3, 0, 5, 0, 3, -2][b % 8]; this.tone(55 * 2 ** (m / 12), 54 * 2 ** (m / 12), .2, .34, 'triangle', at); if (b % 4 === 0) this.tone(120, 34, .2, .5, 'sine', at); if (b % 4 === 2) this.noise(3200, 1800, .06, .16, 1, at); if (b % 8 === 6) this.tone(440 * 2 ** ([0, 3, 7, 6][(b >> 3) % 4] / 12), 220, .3, .05, 'sawtooth', at, .5); this.next += .2; }
      else { const root = [0, -4, 3, -2][(b >> 4) % 4], n = [0, 7, 12, 14, 19, 14, 12, 7][b % 8]; if (Math.random() < .72) this.tone(220 * 2 ** ((root + n) / 12), 220 * 2 ** ((root + n) / 12), .9, .055, 'sine', at, .7); if (b % 16 === 0) for (const k of [0, 7, 15]) this.tone(110 * 2 ** ((root + k) / 12), 110.6 * 2 ** ((root + k) / 12), 5, .05, 'triangle', at); if (b % 8 === 0) this.tone(55 * 2 ** (root / 12), 55 * 2 ** (root / 12), 1.6, .16, 'sine', at); this.next += this.mood === 'party' ? .19 : .3; }
    }
  }
}
