// Effects and music are made while the game runs. The voice is recorded: see voice/voice.py.
import { split, key } from './words.js';

// The sound of each animal, and its name for the button. A row: tone or noise, start and end pitch, seconds, volume, wave shape (or how narrow the noise is), delay, echo. A last number makes a quiet animal louder.
export const CRY = {
  triceratops: ['Bellow', [['t', 95, 150, .35, .3, 'sawtooth'], ['t', 150, 70, .9, .34, 'sawtooth', .3, .2], ['n', 500, 200, 1.1, .5, 1, .05]], 1.4],
  parasaurolophus: ['Toot', [['t', 196, 233, .4, .26, 'square', 0, .5], ['t', 98, 117, .4, .3, 'triangle', 0, .4], ['t', 294, 262, .9, .22, 'square', .42, .7], ['t', 147, 131, .9, .32, 'triangle', .42, .6]]],
  ankylosaurus: ['Grunt', [['t', 110, 62, .28, .42, 'sawtooth'], ['n', 420, 160, .25, .6, 1.2], ['t', 120, 55, .5, .42, 'sawtooth', .36], ['n', 420, 130, .5, .6, 1.2, .36]]],
  pachycephalosaurus: ['Bark', [['t', 330, 170, .16, .3, 'sawtooth'], ['n', 1100, 500, .14, .5, 1.5], ['t', 360, 180, .16, .3, 'sawtooth', .24], ['n', 1100, 500, .14, .5, 1.5, .24], ['t', 420, 190, .3, .32, 'sawtooth', .5, .3]], 1.4],
  alamosaurus: ['Rumble', [['t', 46, 62, .9, .6, 'triangle'], ['t', 92, 120, .9, .24, 'sawtooth', 0, .4], ['t', 62, 38, 1.3, .6, 'triangle', .8], ['t', 122, 74, 1.3, .22, 'sawtooth', .8, .5]]],
  velociraptor: ['Screech', [['t', 900, 1900, .16, .13, 'sawtooth', 0, .3], ['t', 1900, 700, .42, .15, 'sawtooth', .15, .4], ['n', 3600, 1700, .5, .4, 3, .08], ['t', 1200, 1700, .1, .1, 'square', .66], ['t', 1200, 1700, .1, .1, 'square', .8]], 1.7],
  trex: ['Roar', [['t', 70, 120, .3, .4, 'sawtooth'], ['t', 120, 34, 1.7, .42, 'sawtooth', .22, .3], ['t', 181, 47, 1.6, .3, 'sawtooth', .24, .3], ['n', 900, 130, 1.8, 1.2, .7, .15]]],
  carnotaurus: ['Roar', [['t', 140, 210, .2, .3, 'sawtooth'], ['t', 210, 75, 1, .34, 'sawtooth', .18, .3], ['n', 1300, 300, 1.1, .9, .9, .12]]],
  spinosaurus: ['Growl', [['t', 82, 64, .35, .4, 'sawtooth'], ['t', 88, 60, .35, .4, 'sawtooth', .22], ['t', 96, 44, 1.2, .42, 'sawtooth', .44, .3], ['n', 600, 180, 1.5, .8, 1, .1]]],
  quetzalcoatlus: ['Squawk', [['t', 620, 980, .14, .17, 'sawtooth'], ['t', 980, 480, .34, .19, 'sawtooth', .13, .4], ['n', 2400, 1200, .4, .4, 2, .1], ['t', 700, 1050, .12, .17, 'sawtooth', .6], ['t', 1050, 520, .4, .19, 'sawtooth', .71, .5]], 1.5],
  elasmosaurus: ['Sing', [['t', 220, 330, .8, .26, 'sine', 0, .8], ['t', 330, 262, .7, .26, 'sine', .7, .8], ['t', 262, 440, 1, .24, 'sine', 1.3, .9]], 1.3],
  archelon: ['Hiss', [['n', 2600, 1500, .8, .6, 1.2], ['t', 150, 105, .35, .4, 'triangle', .75, .3]]],
  xiphactinus: ['Glug', [['t', 190, 420, .11, .4, 'sine'], ['t', 170, 460, .11, .4, 'sine', .16], ['t', 210, 560, .13, .4, 'sine', .32, .3], ['t', 240, 720, .15, .34, 'sine', .5, .4]]],
  mosasaurus: ['Growl', [['t', 74, 110, .4, .42, 'sawtooth', 0, .5], ['t', 110, 40, 1.4, .42, 'sawtooth', .35, .6], ['n', 480, 120, 1.6, .9, .9, .15]]],
  cretoxyrhina: ['Snap', [['n', 1900, 600, .08, 1, 1.5], ['t', 190, 60, .16, .5, 'sine'], ['n', 1900, 600, .08, 1, 1.5, .26], ['t', 190, 60, .16, .5, 'sine', .26], ['t', 130, 52, .8, .32, 'sawtooth', .5, .4]]],
  megalodon: ['Roar', [['t', 38, 64, .5, .7, 'triangle'], ['t', 90, 26, 2, .46, 'sawtooth', .3, .5], ['t', 58, 24, 2, .7, 'triangle', .3, .4], ['n', 500, 70, 2, 1.3, .7, .2]]],
  baby: ['Yip', [['t', 520, 880, .14, .2, 'triangle', 0, .4], ['t', 560, 990, .14, .2, 'triangle', .2, .4], ['t', 440, 250, .5, .24, 'sawtooth', .42, .4], ['t', 660, 1180, .3, .14, 'sine', .46, .6]], 1.3],
  robot: ['Roar', [['t', 65, 130, .3, .3, 'square'], ['t', 130, 40, 1.4, .3, 'square', .25, .4], ['t', 1200, 300, 1.2, .07, 'sawtooth', .25, .6], ['n', 800, 160, 1.4, 1, .8, .2]]],
};
export class Audio {
  constructor() { this.on = true; this.mood = 'reef'; this.beat = 0; this.next = 0; this.turn = 0; this.till = 0; this.live = []; this.heard = new Map(); this.missed = new Set(); }
  start() {
    if (this.c) { this.c.resume(); return; }
    try {
      const c = this.c = new (window.AudioContext || window.webkitAudioContext)();
      this.out = c.createGain(); this.out.gain.value = this.on ? .8 : 0; const cp = c.createDynamicsCompressor(); this.out.connect(cp).connect(c.destination); this.fx = c.createGain(); this.fx.connect(this.out); if (navigator.audioSession) navigator.audioSession.type = 'playback'; // an iPad on silent still plays the game
      this.wet = c.createDelay(1); this.wet.delayTime.value = .33; const fb = c.createGain(); fb.gain.value = .42; const lp = c.createBiquadFilter(); lp.frequency.value = 1500; this.wet.connect(lp).connect(fb).connect(this.wet); fb.connect(this.fx);
      const len = c.sampleRate * 4, b = this.nb = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); let s = 0; for (let i = 0; i < len; i++) { s = (s + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = s * 3.5; }
      this.wb = c.createBuffer(1, c.sampleRate, c.sampleRate); const w = this.wb.getChannelData(0); for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
      const a = c.createBufferSource(); a.buffer = b; a.loop = true; const f = c.createBiquadFilter(); f.frequency.value = 340; const g = c.createGain(); g.gain.value = .35; a.connect(f).connect(g).connect(this.fx); a.start(); this.next = c.currentTime + .2;
    } catch { this.c = null; }
  }
  toggle() { this.on = !this.on; if (this.c) this.out.gain.setTargetAtTime(this.on ? .8 : 0, this.c.currentTime, .05); if (!this.on) this.hush(); return this.on; }
  tone(f0, f1, dur, vol = .2, type = 'sine', at = 0, wet = 0) {
    if (!this.c) return; const c = this.c, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(this.fx); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(this.wet); } o.start(t); o.stop(t + dur + .05);
  }
  noise(f0, f1, dur, vol = .3, q = 1, at = 0) {
    if (!this.c) return; const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.wb; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(this.fx); s.start(t, Math.random() * .5); s.stop(t + dur);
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
  cry(key, vol = 1) { const [, rows, gain = 1] = CRY[key] || CRY.trex; if (vol > .03) for (const [what, a, b, dur, u, x, at = 0, wet = 0] of rows) { const v = u * gain; if (what === 'n') this.noise(a, b, dur, v * vol, x, at); else this.tone(a, b, dur, v * vol, x, at, wet); } }
  win() { [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((n, i) => this.tone(330 * 2 ** (n / 12), 330 * 2 ** (n / 12), .7, .17, 'triangle', i * .13, .6)); }
  // Spoken goals help players who cannot read yet.
  load() { return this.tape ||= fetch(import.meta.resolve('../models/voice.bin')).then(async (r) => { if (!r.ok) throw new Error(`voice: ${r.status}`); const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true); this.list = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); this.data = b.slice(4 + n); }).catch((e) => { console.warn(e.message); }); }
  clip(k) { if (!this.heard.has(k)) { const [at, n] = this.list[k]; this.heard.set(k, this.c.decodeAudioData(this.data.slice(at, at + n))); } return this.heard.get(k); }
  get talking() { return this.on && ((!!this.c && this.c.currentTime < this.till) || !!window.speechSynthesis?.speaking); }
  hush() { this.turn++; this.till = 0; window.speechSynthesis?.cancel(); if (!this.c) return; const t = this.c.currentTime; for (const { s, g } of this.live) { g.gain.setTargetAtTime(0, t, .025); try { s.stop(t + .12); } catch { /* it has ended */ } } this.live = []; this.fx.gain.cancelScheduledValues(t); this.fx.gain.setTargetAtTime(1, t, .3); }
  async say(text) {
    this.hush(); if (!this.on) return; const turn = this.turn, c = this.c; await Promise.race([this.load(), new Promise((r) => { setTimeout(r, 3000); })]); if (turn !== this.turn) return;
    const l = split(text).map(key), no = this.list ? l.filter((k) => !(k in this.list)) : l; if (this.list) for (const k of no) this.missed.add(k); if (!c || no.length) { this.robot(text); return; }
    try {
      const b = await Promise.all(l.map((k) => this.clip(k))); if (turn !== this.turn || !this.on) return; let t = c.currentTime + .04; const t0 = t;
      this.live = b.map((d) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = d; g.gain.value = 1.5; s.connect(g).connect(this.out); s.start(t); t += d.duration + .12; return { s, g }; });
      this.till = t; this.fx.gain.setTargetAtTime(.4, t0, .06); this.fx.gain.setTargetAtTime(1, t, .35); // the music and effects get quieter under the voice
    } catch { if (turn === this.turn) this.robot(text); }
  }
  robot(t) { if (!window.speechSynthesis) return; try { const u = new SpeechSynthesisUtterance(t); u.rate = .98; u.pitch = 1.15; speechSynthesis.speak(u); } catch { /* speech is optional */ } } // the browser's own voice, for a line with no recording
  update() {
    if (!this.c || !this.on) return; const c = this.c; if (this.next < c.currentTime - .5) this.next = c.currentTime + .05;
    while (this.next < c.currentTime + .15) { const at = this.next - c.currentTime, b = this.beat++;
      if (this.mood === 'boss') { const m = [0, 0, 3, 0, 5, 0, 3, -2][b % 8]; this.tone(55 * 2 ** (m / 12), 54 * 2 ** (m / 12), .2, .34, 'triangle', at); if (b % 4 === 0) this.tone(120, 34, .2, .5, 'sine', at); if (b % 4 === 2) this.noise(3200, 1800, .06, .16, 1, at); if (b % 8 === 6) this.tone(440 * 2 ** ([0, 3, 7, 6][(b >> 3) % 4] / 12), 220, .3, .05, 'sawtooth', at, .5); this.next += .2; }
      else { const root = [0, -4, 3, -2][(b >> 4) % 4], n = [0, 7, 12, 14, 19, 14, 12, 7][b % 8]; if (Math.random() < .72) this.tone(220 * 2 ** ((root + n) / 12), 220 * 2 ** ((root + n) / 12), .9, .055, 'sine', at, .7); if (b % 16 === 0) for (const k of [0, 7, 15]) this.tone(110 * 2 ** ((root + k) / 12), 110.6 * 2 ** ((root + k) / 12), 5, .05, 'triangle', at); if (b % 8 === 0) this.tone(55 * 2 ** (root / 12), 55 * 2 ** (root / 12), 1.6, .16, 'sine', at); this.next += this.mood === 'party' ? .19 : .3; }
    }
  }
}
