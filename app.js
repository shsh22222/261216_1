'use strict';
{
/* =========================================================
   やまびこビート — a rhythm game whose notes live in your memory
   ========================================================= */

// ---------- small helpers ----------
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const eOut = t => 1 - (1 - t) ** 3;
const eBack = t => { const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
const rand = (a, b) => a + Math.random() * (b - a);
const randi = n => Math.floor(Math.random() * n);
const mtof = m => 440 * 2 ** ((m - 69) / 12);
const TAU = Math.PI * 2;
const fmt = n => Math.round(n).toLocaleString('en-US');
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
let params; try { params = new URLSearchParams(location.search); } catch (e) { params = new URLSearchParams(''); }

// ---------- save data ----------
const KEY = 'yamabiko-beat-v1';
const DEF = { best: { arcade: 0, jam: 0 }, bestN: 1, plays: 0, tutorial: false, startN: 1, hist: [], seen: { dbl: 0, chance: 0 }, set: { vol: 80, haptics: true, offset: 0 } };
let save = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s) return { ...DEF, ...s, best: { ...DEF.best, ...s.best }, seen: { ...DEF.seen, ...s.seen }, hist: Array.isArray(s.hist) ? s.hist : [], set: { ...DEF.set, ...s.set } };
  } catch (e) {}
  return JSON.parse(JSON.stringify(DEF));
})();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

// ---------- look ----------
const INK = '#141a3a', CREAM = '#fff1d6', YEL = '#ffc63a', WHITE = '#fff8ec', GOLD = '#ffd84d';
const FD = '"Dela Gothic One","Hiragino Sans","Noto Sans JP",sans-serif';
const FB = '"M PLUS Rounded 1c","Hiragino Maru Gothic ProN","Hiragino Sans",sans-serif';
const CH = [
  { n: 'ポン', s: 'circle', c: '#ff5a4e', d: '#b9342c' },
  { n: 'ピコ', s: 'tri', c: '#33d39a', d: '#1a8f66' },
  { n: 'ドン', s: 'square', c: '#ffc63a', d: '#c58a0b' },
  { n: 'キラ', s: 'star', c: '#ff8ad8', d: '#c2509c' },
];
// every N is its own place: sky, chords and groove all change
const BASES = [
  { top: '#1f33c2', hor: '#3f5ef6', m1: '#2c46dc', m2: '#1c2eab', m3: '#131d7a', sun: '#ffe08a' }, // cobalt noon
  { top: '#00667f', hor: '#1fa8a4', m1: '#0f8791', m2: '#0a6274', m3: '#073f55', sun: '#ffd3a1' }, // lagoon
  { top: '#4a1fa8', hor: '#8a58e8', m1: '#6a3acb', m2: '#4b2499', m3: '#2f1468', sun: '#ffc2e2' }, // violet dusk
  { top: '#0c5a3c', hor: '#3a9d5d', m1: '#1f7d4c', m2: '#125c3b', m3: '#0a3b2a', sun: '#f4f08c' }, // deep forest
  { top: '#0d1440', hor: '#31418f', m1: '#222f72', m2: '#172155', m3: '#0c1236', sun: '#f3f1dc' }, // midnight moon
  { top: '#7a1160', hor: '#c23a8f', m1: '#9c2678', m2: '#72175c', m3: '#470c40', sun: '#ffdf9e' }, // plum
];
const PAL = {
  day: BASES[0],
  fev: { top: '#ff4a3f', hor: '#ffb347', m1: '#ef5b45', m2: '#c43452', m3: '#7a1b4c', sun: '#fff4c2' },
  sup: { top: '#1d0a5c', hor: '#ff3f9f', m1: '#8f2bd0', m2: '#5a1aa0', m3: '#290a58', sun: '#8df6ff' },
  over: { top: '#3b4166', hor: '#6b7194', m1: '#565c80', m2: '#444a6c', m3: '#2f3452', sun: '#c9c6b8' },
};
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const PRGB = {}; for (const k in PAL) { PRGB[k] = {}; for (const c in PAL[k]) PRGB[k][c] = hexRGB(PAL[k][c]); }
const BRGB = BASES.map(b => { const r = {}; for (const c in b) r[c] = hexRGB(b[c]); return r; });
let curBase = JSON.parse(JSON.stringify(BRGB[0]));
function easeBase(i, k) { const t = BRGB[i % BRGB.length]; for (const c in t) for (let j = 0; j < 3; j++) curBase[c][j] = lerp(curBase[c][j], t[c][j], k); }
function palMix(f, s, o) {
  const r = {};
  for (const c in PAL.day) r[c] = 'rgb(' + curBase[c].map((v, i) => Math.round(lerp(lerp(lerp(v, PRGB.fev[c][i], f), PRGB.sup[c][i], s), PRGB.over[c][i], o))).join(',') + ')';
  return r;
}

// ---------- music theory ----------
const PROGS = [
  [[57, 1], [53, 0], [60, 0], [55, 0]], // Am F C G
  [[53, 0], [55, 0], [52, 1], [57, 1]], // F G Em Am
  [[60, 0], [55, 0], [57, 1], [53, 0]], // C G Am F
  [[57, 1], [52, 1], [53, 0], [55, 0]], // Am Em F G
];
const TONES = [[0, 4, 7, 12], [0, 3, 7, 12]];
const transpose = N => { let t = ((N - 1) * 2) % 12; if (t > 6) t -= 12; return t; };
const chordAt = (g, N) => { const [r, m] = PROGS[(N - 1) % 4][Math.floor(g / 4) % 4]; return { r: r + transpose(N), t: TONES[m] }; };
// grooves over one beat of 8 steps (slow levels) or 4 steps: extra kicks and bass notes [step, semitones, length]
const GROOVES = [
  { k: [4], b: [[0, 0, 1.6], [2, 12, 1.2], [4, 0, 1.6], [6, 12, 1.2]], sw: 0 },
  { k: [3, 6], b: [[0, 0, 2.4], [3, 0, 1.2], [6, 7, 1.4]], sw: 0.16 },
  { k: [5], b: [[0, 0, 3], [4, 12, 0.9], [5, 0, 1.4], [7, 7, 0.9]], sw: 0 },
  { k: [2, 4, 6], b: [[1, 0, 0.9], [2, 0, 0.9], [3, 12, 0.9], [5, 0, 0.9], [6, 0, 0.9], [7, 12, 0.9]], sw: 0 },
];

/* =========================================================
   Sound: every sound is synthesized with Web Audio
   ========================================================= */
class Sound {
  constructor() { this.ctx = null; this.run = null; this._ct = -1; this._cp = 0; this.lpBase = 16000; }
  init(ctx) {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = ctx || new AC({ latencyHint: 'interactive' });
    } catch (e) { return false; }
    try { if (!ctx && navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    const c = this.ctx;
    this.master = c.createGain();
    this.setVol(save.set.vol);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.12;
    this.master.connect(comp); comp.connect(c.destination);
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 16000; this.lp.Q.value = 0.8;
    this.lp.connect(this.master);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    // the mountain: a tempo-synced echo that only PERFECT taps are sent into
    this.dly = c.createDelay(1); this.dly.delayTime.value = 0.3;
    const fb = c.createGain(), dl = c.createBiquadFilter(); fb.gain.value = 0.42; dl.type = 'bandpass'; dl.frequency.value = 1500; dl.Q.value = 0.4;
    this.send = c.createGain(); this.send.gain.value = 0.5; this.send.connect(this.dly); this.dly.connect(dl); dl.connect(fb); fb.connect(this.dly); dl.connect(this.sfx);
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    if (c.addEventListener) c.addEventListener('statechange', () => { if (c.state !== 'running' && game.state === 'play' && !game.paused) game.pause(); });
    return true;
  }
  setVol(v) { if (this.master) this.master.gain.value = (v / 100) ** 1.6; }
  unlock() {
    try { const c = this.ctx, b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (e) {}
    return this.resume();
  }
  resume() { if (this.ctx && this.ctx.state !== 'running') { try { return this.ctx.resume(); } catch (e) {} } return Promise.resolve(); }
  get now() { return this.ctx ? this.ctx.currentTime : 0; }
  // the context time that is reaching the listener's ears at performance time `perf`
  heard(perf) {
    const c = this.ctx; if (!c) return perf / 1000;
    if (c.getOutputTimestamp && c.state === 'running') {
      const ts = c.getOutputTimestamp();
      if (ts && ts.contextTime > 0 && ts.performanceTime > 0) {
        const t = ts.contextTime + (perf - ts.performanceTime) / 1000;
        if (t <= c.currentTime + 0.02 && t > c.currentTime - 0.4) return t;
      }
    }
    const ct = c.currentTime;
    if (ct !== this._ct) { this._ct = ct; this._cp = perf; }
    const ext = c.state === 'running' ? clamp((perf - this._cp) / 1000, -0.05, 0.05) : 0;
    return ct + ext - (c.outputLatency || c.baseLatency || 0);
  }
  newRun() {
    this.stopRun(0.04);
    const c = this.ctx, t = c.currentTime;
    this.run = c.createGain(); this.run.connect(this.lp);
    this.duck = c.createGain(); this.duck.connect(this.run);
    this.drums = c.createGain(); this.drums.gain.value = 0.9; this.drums.connect(this.run);
    this.lpBase = 16000;
    this.lp.frequency.cancelScheduledValues(t); this.lp.frequency.setValueAtTime(16000, t);
  }
  stopRun(fade = 0.05) {
    if (!this.run) return;
    const r = this.run, t = this.ctx.currentTime;
    try { r.gain.cancelScheduledValues(t); r.gain.setValueAtTime(r.gain.value, t); r.gain.linearRampToValueAtTime(0.0001, t + fade); } catch (e) {}
    setTimeout(() => { try { r.disconnect(); } catch (e) {} }, (fade + 0.3) * 1000);
    this.run = null;
  }
  setDanger(on) {
    if (!this.ctx) return;
    this.lpBase = on ? 2600 : 16000;
    const f = this.lp.frequency, t = this.ctx.currentTime;
    f.cancelScheduledValues(t); f.setValueAtTime(f.value, t); f.setTargetAtTime(this.lpBase, t, 0.25);
  }
  // ---- primitives ----
  osc(type, f, t, dur, peak, dest, o = {}) {
    const c = this.ctx, os = c.createOscillator(), g = c.createGain(), a = o.a || 0.005;
    os.type = type; os.frequency.setValueAtTime(f, t);
    if (o.end) os.frequency.exponentialRampToValueAtTime(o.end, t + (o.glide || dur));
    if (o.det) os.detune.value = o.det;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    os.connect(g); g.connect(dest); os.start(t); os.stop(t + dur + 0.03);
  }
  noise(t, dur, peak, dest, o = {}) {
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; fl.type = o.type || 'highpass'; fl.frequency.setValueAtTime(o.f || 6000, t); fl.Q.value = o.q || 0.7;
    if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + (o.a || 0.002)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
  }
  // ---- drums & band ----
  kick(t, v = 1) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.09); o.frequency.exponentialRampToValueAtTime(40, t + 0.3);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(this.drums); o.start(t); o.stop(t + 0.35);
    this.noise(t, 0.02, 0.12 * v, this.drums, { f: 2800 });
  }
  hat(t, v = 0.5, open = false) { this.noise(t, open ? 0.2 : 0.05, 0.32 * v, this.drums, { f: 7000 }); }
  clap(t, v = 1) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = 0.5 * v;
    s.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.9;
    g.gain.setValueAtTime(0.0001, t);
    for (let k = 0; k < 3; k++) { const tk = t + k * 0.011; g.gain.setValueAtTime(p, tk); g.gain.exponentialRampToValueAtTime(p * 0.25, tk + 0.009); }
    g.gain.setValueAtTime(p * 0.8, t + 0.034); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    s.connect(f); f.connect(g); g.connect(this.drums); s.start(t, Math.random() * 0.5); s.stop(t + 0.22);
  }
  crash(t, v = 1) { this.noise(t, 1.3, 0.13 * v, this.drums, { f: 5000, a: 0.003 }); this.noise(t, 0.5, 0.08 * v, this.drums, { f: 9000, type: 'bandpass', q: 0.5 }); }
  bass(t, m, dur, v = 1) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), fr = mtof(m);
    o.type = 'square'; o.frequency.value = fr; o2.type = 'sine'; o2.frequency.value = fr;
    f.type = 'lowpass'; f.Q.value = 4; f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(260, t + Math.min(dur, 0.25));
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.062 * v, t + 0.006); g.gain.setValueAtTime(0.062 * v, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(this.duck);
    o.start(t); o2.start(t); o.stop(t + dur + 0.03); o2.stop(t + dur + 0.03);
  }
  pad(t, notes, dur) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(), a = Math.min(0.3, dur * 0.2);
    f.type = 'lowpass'; f.frequency.value = 1100; f.Q.value = 0.5;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.032, t + a); g.gain.setValueAtTime(0.032, t + dur - 0.1); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.12);
    f.connect(g); g.connect(this.duck);
    for (const m of notes) for (const det of [-9, 9]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + dur + 0.15);
    }
  }
  mallet(t, m, v = 1, dest) { const fr = mtof(m), d = dest || this.duck; this.osc('sine', fr, t, 0.3, 0.17 * v, d, { a: 0.002 }); this.osc('sine', fr * 4, t, 0.06, 0.05 * v, d, { a: 0.001 }); }
  bell(t, m, v = 1) { const fr = mtof(m); this.osc('triangle', fr, t, 0.45, 0.05 * v, this.duck, { a: 0.002 }); this.osc('sine', fr * 2.01, t, 0.25, 0.025 * v, this.duck); }
  pump(t, I, depth) { const g = this.duck.gain; g.setValueAtTime(1 - depth, t); g.linearRampToValueAtTime(1, t + I * 0.45); }
  // four characters, four instruments: each voice can be told apart by ear alone
  voice(sym, t, m, v = 1, dest) {
    const d = dest || this.run || this.sfx, fr = mtof(m);
    if (sym === 0) { // ポン: round, wooden
      this.osc('sine', fr * 1.5, t, 0.34, 0.42 * v, d, { a: 0.003, end: fr, glide: 0.03 });
      this.osc('triangle', fr * 2, t, 0.14, 0.16 * v, d, { a: 0.002 });
      this.osc('sine', fr * 3.9, t, 0.05, 0.12 * v, d, { a: 0.001 });
    } else if (sym === 1) { // ピコ: two-step chip bleep
      this.osc('square', fr, t, 0.075, 0.2 * v, d, { a: 0.002 });
      this.osc('square', fr * 2, t + 0.06, 0.2, 0.2 * v, d, { a: 0.002 });
      this.osc('triangle', fr, t, 0.24, 0.2 * v, d, { a: 0.002 });
    } else if (sym === 2) { // ドン: big low belly drum
      this.osc('sine', fr, t, 0.42, 0.55 * v, d, { a: 0.002, end: fr / 2, glide: 0.07 });
      this.osc('sawtooth', fr / 2, t, 0.2, 0.17 * v, d, { a: 0.004 });
      this.noise(t, 0.05, 0.2 * v, d, { type: 'bandpass', f: 900 });
    } else { // キラ: glassy bell
      this.osc('sine', fr, t, 0.6, 0.27 * v, d, { a: 0.002 });
      this.osc('sine', fr * 2.76, t, 0.4, 0.13 * v, d, { a: 0.001 });
      this.osc('sine', fr * 5.4, t + 0.01, 0.2, 0.07 * v, d, { a: 0.001 });
    }
  }
  shine(t, m, dest) { [0, 4, 7, 12].forEach((k, i) => this.osc('sine', mtof(m + 12 + k), t + 0.06 + i * 0.045, 0.25, 0.045, dest || this.run)); }
  // the player's echo: plays immediately, and PERFECT ones ring back from the mountains
  echo(sym, m, v = 1, ring) {
    const t = this.ctx.currentTime + 0.004;
    this.voice(sym, t, m, 1.9 * v, this.sfx);
    this.osc('sine', mtof(m) / 2, t, 0.25, 0.14 * v, this.sfx, { a: 0.004 });
    if (ring) this.voice(sym, t, m, 0.9 * v, this.send);
  }
  sparkle() { const t = this.ctx.currentTime + 0.01; [2093, 2637, 3136].forEach((f, i) => this.osc('sine', f, t + i * 0.035, 0.16, 0.07, this.sfx)); }
  wrong() {
    const t = this.ctx.currentTime + 0.004;
    this.osc('sawtooth', 130, t, 0.3, 0.45, this.sfx, { end: 70 }); this.osc('sawtooth', 138, t, 0.3, 0.45, this.sfx, { end: 73 });
    this.noise(t, 0.14, 0.45, this.sfx, { type: 'lowpass', f: 500 });
    const f = this.lp.frequency; f.cancelScheduledValues(t); f.setValueAtTime(380, t); f.exponentialRampToValueAtTime(this.lpBase, t + 0.55);
  }
  gold() { const t = this.ctx.currentTime + 0.01; [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => this.osc('triangle', mtof(m), t + i * 0.035, 0.4, 0.13, this.sfx)); }
  jingle(r) { const t = this.ctx.currentTime + 0.01; [0, 4, 7, 12, 16, 19, 24].forEach((k, i) => this.mallet(t + i * 0.045, r + 12 + k, 1.3, this.sfx)); }
  milestone(r) { const t = this.ctx.currentTime + 0.01; [0, 7, 12, 19].forEach((k, i) => this.osc('triangle', mtof(r + 12 + k), t + i * 0.05, 0.22, 0.06, this.sfx)); }
  soft(r) { const t = this.ctx.currentTime + 0.01; [12, 7, 4, 0].forEach((k, i) => this.mallet(t + i * 0.07, r + k, 0.9, this.sfx)); }
  tick(t, hi) { this.osc('sine', hi ? 1760 : 1175, t, 0.1, 0.18, this.run); this.hat(t, 0.4); }
  riser(t, dur) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 2.5;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(7000, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.06);
    s.connect(f); f.connect(g); g.connect(this.run); s.start(t); s.stop(t + dur + 0.1);
    this.osc('sawtooth', 110, t, dur + 0.05, 0.035, this.run, { a: dur * 0.95, end: 880, glide: dur });
  }
  over() {
    const t = this.ctx.currentTime + 0.01;
    if (this.run) { const r = this.run.gain; r.cancelScheduledValues(t); r.setValueAtTime(r.value, t); r.linearRampToValueAtTime(0.0001, t + 0.7); }
    const f = this.lp.frequency; f.cancelScheduledValues(t); f.setValueAtTime(f.value, t); f.exponentialRampToValueAtTime(220, t + 0.7);
    this.osc('sawtooth', 440, t, 1.0, 0.12, this.sfx, { end: 40 }); this.osc('square', 330, t, 1.0, 0.07, this.sfx, { end: 30 });
    this.osc('sine', 95, t + 0.04, 0.8, 0.45, this.sfx, { end: 30 });
  }
  ui() { if (!this.ctx) return; const t = this.ctx.currentTime + 0.005; this.osc('sine', 880, t, 0.07, 0.1, this.sfx); this.osc('sine', 1320, t + 0.04, 0.07, 0.08, this.sfx); }

  // ---- one beat of music ----
  beat(b) {
    if (!this.run) return;
    const t = b.t, I = b.I, s = I / 4, pos = b.g % 4, r = b.ch.r, T = b.ch.t, tier = b.tier;
    const padN = [r - 12, r - 5, r + T[1], r + 7];
    this.dly.delayTime.setTargetAtTime(Math.min(0.9, I * 3 / 8), t, 0.02);
    if (b.kind === 'count') {
      this.tick(t, b.n === 0); this.hat(t + 2 * s, 0.3);
      if (pos === 0 || b.n === 3) this.pad(t, padN, I * (4 - pos));
      if (b.n === 0) { this.kick(t); this.crash(t, 0.6); }
      return;
    }
    if (b.kind === 'end') {
      this.kick(t); this.crash(t, 1.2); this.pad(t, padN, I * 3);
      [0, 1, 2, 3].forEach(i => this.mallet(t + i * 0.07, r + 12 + T[i], 1.2, this.run));
      return;
    }
    if (pos === 0) this.pad(t, padN, I * 4 + 0.05);
    if (b.kind === 'rest') {
      if (b.lv === 'up') { this.riser(t, I * 2); this.kick(t, 0.9); this.crash(t, 0.7); this.bass(t, r - 12, I * 0.9); }
      else if (b.lv === 'up2') { for (let k = 0; k < 4; k++) this.clap(t + k * s, 0.3 + k * 0.17); this.kick(t, 0.7); }
      else { this.kick(t, 0.6); this.hat(t + 2 * s, 0.3); this.bass(t, r - 12, I * 0.9, 0.7); }
      return;
    }
    if (b.kind === 'call' || b.kind === 'resp') {
      const call = b.kind === 'call';
      this.kick(t, call ? 0.55 : 0.85); this.bass(t, r - 12, I * 0.8, 0.8);
      for (let k = 0; k < 4; k++) this.hat(t + k * s, k % 2 ? 0.18 : 0.35);
      if (!call) this.clap(t + 2 * s, 0.5);
      if (call) for (const n of b.notes) this.voice(n.sym, n.t, r + 12 + T[n.sym], 1.3);
      if (b.n === 0) this.crash(t, 0.6);
      if (call && b.n === 3) for (let k = 0; k < 4; k++) this.clap(t + k * s, 0.15 + k * 0.1);
      return;
    }
    // card beat: the band grows with your combo
    if (b.pos === 0) this.crash(t, b.seg.idx === 0 ? 0.6 : 1);
    this.pump(t, I, tier >= 2 ? 0.7 : 0.45);
    this.kick(t, pos === 0 ? 1 : 0.88);
    // slow, high-N levels run in double time so the music never drags
    const G = GROOVES[(b.seg.N - 1) % 4], dt = I >= 1.02, n = dt ? 8 : 4, u = I / n, br = r - 12;
    const at = k => t + (k + (k % 2 ? G.sw : 0)) * u;
    if (tier === 0) { this.bass(t, br, s * 2.2, 0.9); if (dt) this.bass(at(4), br, s * 1.4, 0.7); }
    else for (const [k, m, len] of G.b) { const kk = dt ? k : k / 2; if (kk % 1 === 0) this.bass(at(kk), br + m, u * len, k ? 0.85 : 1); }
    if (tier >= 1 && dt) for (const k of G.k) this.kick(at(k), 0.62);
    else if (dt) this.kick(at(4), 0.5);
    for (let k = 0; k < n; k++) {
      const off = k % (n / 2) === n / 4;
      if (tier === 0 ? off : tier === 1 ? k % 2 === 0 : true) this.hat(at(k), off ? 0.65 : 0.28, tier >= 3 && off);
    }
    if (dt) { if (tier >= 1) this.clap(at(4), 0.75); } else if (tier >= 1 && pos % 2) this.clap(t, 0.9);
    if (tier >= 2) { const pat = [0, 1, 2, 3, 2, 1, 0, 2]; for (let k = 1; k < n; k++) if (n === 4 || k % 2 || tier >= 3) this.mallet(at(k), r + 12 + T[pat[(b.g * n + k) % 8]], 0.55); }
    if (tier >= 3) { this.bell(t + s, r + 24 + T[b.g % 4]); this.bell(t + 3 * s, r + 24 + T[(b.g + 2) % 4], 0.7); if (pos === 0) this.crash(t, 0.4); }
    this.voice(b.sym, t, r + 12 + T[b.sym], 1.15);
    if (b.dbl) this.voice(b.sym, t + I / 2, r + 12 + T[b.sym], 1.15);
    if (b.golden) this.shine(t, r + 12 + T[b.sym]);
  }
}
const snd = new Sound();

// ---------- haptics (Android vibrate, iOS 18 switch trick) ----------
const hap = (() => {
  let lab = null;
  try {
    const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.id = 'hsw'; i.tabIndex = -1;
    lab = document.createElement('label'); lab.htmlFor = 'hsw';
    i.style.cssText = lab.style.cssText = 'position:fixed;left:-200px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    document.body.append(i, lab);
  } catch (e) {}
  return (k, gesture) => {
    if (!save.set.haptics) return;
    try {
      if (navigator.vibrate) navigator.vibrate(k === 'bad' ? [25, 30, 25] : k === 'big' ? [15, 40, 50] : 8);
      else if (gesture && lab) lab.click();
    } catch (e) {}
  };
})();

/* =========================================================
   Game logic. Every beat is an object on the audio timeline.
   ========================================================= */
const EARLY = 0.10;   // a beat's answer window opens this long before it
const PRE = 0.32;     // an extra tap this close before the next beat counts as early for it
const LOOK = 0.18;    // audio scheduling look-ahead
const MOVE = 0.22;    // card slide time
const DMG = 20, HEAL = { P: 5, G: 4, O: 3 };
const NEED = N => N === 1 ? 7 : 10;
const SLIP = 3;       // gauge lost on a mistake (never the whole streak)
const IV = N => [0, 0.86, 0.98, 1.06, 1.12, 1.18, 1.24, 1.3, 1.36, 1.42][Math.min(N, 9)];
const CI = 0.86;      // beat length of the call-and-response break
// rhythms for the call, in half-beats over 4 beats, by number of notes
const CALLS = { 3: [[0, 2, 4], [0, 3, 4]], 4: [[0, 2, 4, 6], [0, 2, 3, 4], [0, 1, 4, 6]], 5: [[0, 2, 4, 5, 6], [0, 1, 2, 4, 6]], 6: [[0, 1, 2, 4, 5, 6], [0, 2, 3, 4, 5, 6]], 7: [[0, 1, 2, 3, 4, 5, 6]] };
const TOPN = 9, JAM_LEN = 180;
const MULT = c => 1 + Math.min(c, 60) / 20;

class Game {
  constructor() { this.state = 'idle'; this.segs = []; this.beats = []; this.bot = params.has('bot') ? parseFloat(params.get('bot')) || 1 : null; }
  start(mode, N) {
    Object.assign(this, {
      mode, N, startN: N, maxN: N, chance: null, missRun: 0, peekT: -1e9, score: 0, disp: 0, combo: 0, maxCombo: 0, hp: 100, streak: 0, pchain: 0,
      beats: [], queue: [], segs: [], seg: null, pending: [], ji: 0, g: 0, recent: [], changing: false,
      st: { resp: 0, ok: 0, P: 0, G: 0, O: 0, miss: 0, gold: 0, nSum: 0, near: 0, none: 0, dbl: 0, dblN: 0, ch: 0, chN: 0, dts: [] },
      state: 'play', paused: false, endBeat: null, jamStart: null, danger: false, visI: 0,
    });
    this.hints = !save.tutorial; this.hintLeft = this.hints ? 6 : 0;
    snd.newRun(); snd.setDanger(false);
    this.nextT = snd.now + 0.35;
    this.queue = [{ kind: 'count', n: 3 }, { kind: 'count', n: 2 }, { kind: 'count', n: 1 }, { kind: 'count', n: 0 }, { kind: 'seg', N }];
    fx.reset();
  }
  tier() { const c = this.combo; return c >= 30 ? 3 : c >= 10 ? 2 : c >= 4 ? 1 : 0; }
  curN() { return this.seg ? this.seg.N : this.N; }
  pump() {
    if (this.state !== 'play' || this.paused || !snd.ctx || snd.ctx.state !== 'running') return;
    const lim = snd.now + LOOK;
    while (!this.endBeat && this.nextT < lim) this.create();
  }
  create() {
    const t = this.nextT;
    let q = this.queue.length ? this.queue.shift() : { kind: 'card' };
    if (this.mode === 'jam' && q.kind === 'card' && this.jamStart !== null && t >= this.jamStart + JAM_LEN) q = { kind: 'end' };
    if (q.kind === 'seg') {
      if (this.seg && this.seg.clearT === Infinity) this.seg.clearT = t;
      this.seg = { N: q.N, cards: [], idx: this.segs.length, clearT: Infinity };
      this.segs.push(this.seg); this.N = q.N; this.maxN = Math.max(this.maxN, q.N);
      const keep = this.seg.idx && this.segs[this.seg.idx - 1].N === q.N ? this.streak : 0; // a resumed level keeps its gauge
      this.changing = false; this.streak = keep; this.recent = [];
      q = { kind: 'card' };
    }
    if ((q.kind === 'rest' || q.kind === 'end') && this.seg && this.seg.clearT === Infinity) this.seg.clearT = t;
    const N = this.curN(), I = q.I || IV(N);
    const b = { i: this.beats.length, g: this.g++, t, I, kind: q.kind, n: q.n, lv: q.lv, seg: this.seg, sym: -1, pos: -1, need: false, target: null, ans: -1, res: null, judged: false, golden: false, tier: this.tier() };
    b.ch = chordAt(b.g, q.N || N);
    if (q.kind === 'call' || q.kind === 'resp') this.chanceBeat(b, q);
    if (q.kind === 'card') {
      if (this.jamStart === null) this.jamStart = t;
      const cards = this.seg.cards;
      b.sym = this.genSym(cards); b.pos = cards.length; cards.push(b);
      b.need = b.pos >= this.seg.N;
      if (b.need) b.target = cards[b.pos - this.seg.N];
      b.golden = this.seg.N >= 2 && b.pos >= 1 && !cards.slice(-5, -1).some(c => c.golden) && Math.random() < 0.08;
      b.dbl = this.seg.N >= 2 && !b.golden && b.pos >= 1 && !cards.slice(-4, -1).some(c => c.dbl) && Math.random() < 0.2;
    }
    if (q.kind === 'end') this.endBeat = b;
    this.beats.push(b);
    this.nextT = t + I;
    snd.beat(b);
    if (this.pending.length) { const p = this.pending; this.pending = []; for (const x of p) this.assign(x.sym, x.tau, true); }
  }
  // Two kinds of card teach nothing: one that equals its own answer (just copy the stage)
  // and one that equals its neighbour (being off by one goes unnoticed). Keep them rare.
  genSym(cards) {
    const n = cards.length, N = this.seg.N, prev = n ? cards[n - 1].sym : -1, ans = n >= N ? cards[n - N].sym : -1;
    let s = randi(4);
    for (let k = 0; k < 3 && (s === prev || s === ans) && Math.random() < 0.7; k++) s = randi(4);
    if (n >= 2 && s === prev && cards[n - 2].sym === s) s = (s + 1 + randi(3)) % 4;
    return s;
  }
  // ---- call and response: the reward for a level up ----
  chanceBeat(b, q) {
    if (q.kind === 'call' && q.n === 0) {
      const k = clamp(q.N + 1, 3, 7), rs = CALLS[k], slots = rs[randi(rs.length)], syms = [];
      while (syms.length < k) { const s = randi(4), l = syms.length; if (syms[l - 1] !== s || (l > 2 && syms[l - 2] !== s && Math.random() < 0.15)) syms.push(s); }
      this.chance = { t: b.t, rt: b.t + 4 * b.I, end: b.t + 8 * b.I, got: 0, res: null, notes: syms.map((sym, i) => ({ sym, slot: slots[i], t: b.t + slots[i] * b.I / 2 })) };
      this.st.chN++;
    }
    const C = this.chance;
    b.notes = C && q.kind === 'call' ? C.notes.filter(n => Math.floor(n.slot / 2) === q.n) : [];
  }
  chordNow(tau) { const B = this.beats; for (let k = B.length - 1; k >= 0; k--) if (B[k].t <= tau + 0.1) return B[k].ch; return { r: 57, t: TONES[1] }; }
  chanceTap(sym, tau) {
    const C = this.chance, c = this.chordNow(tau), n = C.notes[C.got];
    if (sym !== n.sym) { this.chanceEnd(false, sym); return; }
    n.hit = performance.now(); C.got++;
    snd.echo(sym, c.r + 12 + c.t[sym], 1, true);
    this.score += 100 * this.N;
    fx.chanceHit(C, C.got - 1);
    if (C.got === C.notes.length) this.chanceEnd(true);
  }
  chanceEnd(ok, sym = -1) {
    const C = this.chance; if (!C || C.res !== null) return;
    C.res = ok; C.resT = performance.now();
    if (ok) {
      const pts = C.notes.length * 500; this.score += pts; this.st.ch++;
      if (this.mode === 'arcade') this.hp = Math.min(100, this.hp + 20);
      snd.gold(); hap('big');
      fx.chanceWin(pts);
    } else { snd.soft(this.chordNow(C.end).r); fx.chanceLose(sym); }
  }
  // ---- input ----
  tap(sym, perf) {
    fx.press(sym);
    if (this.state !== 'play' || this.paused) return;
    const tau = snd.heard(perf) - save.set.offset / 1000, C = this.chance;
    if (C && C.res === null && tau >= C.rt - 0.25 && tau < C.end) { this.chanceTap(sym, tau); return; }
    this.assign(sym, tau, false);
  }
  freeNote(sym, b) { if (snd.ctx) snd.echo(sym, b.ch.r + 12 + b.ch.t[sym], 0.45); }
  assign(sym, tau, late) {
    const B = this.beats;
    let k = B.length - 1;
    while (k >= 0 && B[k].t - EARLY > tau) k--;
    if (k < 0) { if (!late && snd.ctx) snd.echo(sym, 69 + TONES[1][sym], 0.45); return; }
    const b = B[k], nt = b.t + b.I;
    if (tau >= nt - EARLY) { if (!late) { this.pending.push({ sym, tau }); this.freeNote(sym, b); } return; }
    if (b.need && !b.judged) { this.answer(b, sym, tau, late); return; }
    if (this.second(b, sym, tau)) return;
    if (tau >= nt - PRE) {
      const nb = B[k + 1];
      if (nb) { if (nb.need && !nb.judged) { this.answer(nb, sym, tau, late); return; } }
      else if (!late) { this.pending.push({ sym, tau }); this.freeNote(sym, b); return; }
    }
    if (!late) this.freeNote(sym, b);
  }
  // a character that sang twice wants to be called back twice
  second(b, sym, tau) {
    if (!b.need || b.seg.N < 2 || !'PGO'.includes(b.res || '-') || b.two || sym !== b.target.sym || tau - b.tapT < 0.1 || tau > b.t + b.I - 0.2) return false;
    b.two = true;
    if (!b.target.dbl) { this.score = Math.max(0, this.score - 100 * b.seg.N); this.freeNote(sym, b); fx.note(b, '1回だよ', '#ff9b8e'); return true; }
    const p = Math.abs(tau - b.t - b.I / 2) <= 0.09, pts = Math.round(200 * b.seg.N * MULT(this.combo) * (p ? 1 : 0.6) / 10) * 10;
    this.score += pts; this.st.dbl++;
    if (this.mode === 'arcade') this.hp = Math.min(100, this.hp + 4);
    snd.echo(sym, b.ch.r + 12 + b.ch.t[sym], 1, true); snd.sparkle();
    fx.second(b, pts);
    return true;
  }
  answer(b, sym, tau, late) {
    b.judged = true; b.ans = sym; b.tapT = tau;
    const N = b.seg.N, ok = sym === b.target.sym, dt = tau - b.t, ad = Math.abs(dt);
    this.st.resp++; this.st.nSum += N;
    if (!ok) { b.res = 'X'; 
      const cs = b.seg.cards, l = cs[b.pos - N - 1], r = cs[b.pos - N + 1];
      if ((l && l.sym === sym) || (r && r !== b && r.sym === sym)) this.st.near++;
      this.fail(b, sym); return;
    }
    const j = ad <= 0.075 ? 'P' : ad <= 0.15 ? 'G' : 'O';
    b.res = j; this.st.ok++; this.st[j]++; this.st.dts.push(dt); this.missRun = 0; if (b.target.dbl) this.st.dblN++; this.pchain = j === 'P' ? this.pchain + 1 : 0;
    this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo);
    const counts = b.seg === this.seg && !this.changing;
    if (counts) this.streak++;
    let pts = Math.round(100 * N * { P: 1, G: 0.75, O: 0.5 }[j] * MULT(this.combo) / 10) * 10;
    const gold = b.target.golden;
    if (gold) { pts += 500 * N; this.st.gold++; }
    this.score += pts;
    if (this.mode === 'arcade') this.hp = Math.min(100, this.hp + HEAL[j] + (gold ? 10 : 0));
    if (!late) snd.echo(sym, b.ch.r + 12 + b.ch.t[sym], 1, j === 'P');
    if (j === 'P') snd.sparkle();
    if (gold) snd.gold();
    b.target.rev = { t: performance.now(), res: j };
    fx.hit(b, j, pts, gold, dt);
    if (this.hintLeft > 0) this.hintLeft--;
    if (this.combo % 10 === 0) { snd.milestone(b.ch.r); fx.milestone(this.combo); }
    this.recent.push(1);
    if (counts && this.streak >= NEED(N) && N < TOPN) this.levelChange(1);
  }
  fail(b, sym) {
    this.combo = 0; this.streak = Math.max(0, this.streak - SLIP); this.pchain = 0; this.st.miss++; if (sym < 0) this.st.none++;
    this.recent.push(0);
    if (this.mode === 'arcade') this.hp -= b.pos < b.seg.N + 6 ? 12 : DMG; // a new N is gentler for the first few beats
    snd.wrong(); hap('bad', sym >= 0);
    b.target.rev = { t: performance.now(), res: sym < 0 ? 'M' : 'X' };
    fx.miss(b, sym);
    // lost the thread? the wind lifts every cloud for a moment so you can get back in
    if (++this.missRun >= 2 && this.hp > 0 && b.seg.N >= 2) { this.missRun = 0; this.peekT = performance.now() + 250; fx.wind(); }
    if (this.mode === 'arcade' && this.hp <= 0) { this.hp = 0; this.gameOver(); return; }
    if (this.mode === 'jam' && b.seg === this.seg && !this.changing && this.seg.N > 1) {
      const r = this.recent.slice(-8);
      if (r.length >= 6 && r.filter(x => !x).length >= 4) this.levelChange(-1);
    }
  }
  levelChange(d) {
    const N2 = clamp(this.seg.N + d, 1, TOPN);
    this.changing = true; this.streak = 0; this.recent = [];
    this.queue = [{ kind: 'rest', lv: d > 0 ? 'up' : 'down' }, { kind: 'rest', lv: d > 0 ? 'up2' : 'down2' }];
    if (d > 0) for (const kind of ['call', 'resp']) for (let n = 0; n < 4; n++) this.queue.push({ kind, n, N: N2, I: CI });
    this.queue.push({ kind: 'seg', N: N2 });
    const r = chordAt(this.g, N2).r;
    if (d > 0) {
      if (this.mode === 'arcade') { this.hp = Math.min(100, this.hp + 25); this.score += 1000 * N2; }
      snd.jingle(r); hap('big'); fx.levelUp(N2);
    } else { snd.soft(r); fx.levelDown(N2); }
  }
  // ---- per frame ----
  update(pnow) {
    if (this.state !== 'play' || this.paused) return;
    const now = snd.heard(pnow), B = this.beats;
    if (this.bot !== null) {
      for (const b of B.slice(-4)) if (b.res && b.need && b.target.dbl && !b.two && now >= b.t + b.I / 2) { fx.press(b.target.sym); this.second(b, b.target.sym, now); }
      for (let k = this.ji; k < B.length; k++) {
        const b = B[k]; if (!b.need || b.judged) continue;
        if (b.botT === undefined) b.botT = b.t + rand(-0.06, 0.09);
        if (now >= b.botT) { const s = Math.random() < this.bot ? b.target.sym : (b.target.sym + 1 + randi(3)) % 4; fx.press(s); this.assign(s, b.botT, false); if (this.state !== 'play') return; }
      }
    }
    const C = this.chance;
    if (C) {
      if (this.bot !== null && C.res === null) { const n = C.notes[C.got]; if (now >= C.rt + n.slot * CI / 2) { const s = Math.random() < this.bot ? n.sym : (n.sym + 1) % 4; fx.press(s); this.chanceTap(s, now); } }
      if (C.res === null && now >= C.end - 0.1) this.chanceEnd(false);
      if (now >= C.end) this.chance = null;
    }
    while (this.ji < B.length) {
      const b = B[this.ji];
      if (now < b.t + b.I - EARLY) break;
      this.ji++;
      if (b.need && !b.judged) {
        b.judged = true; b.res = 'M'; this.st.resp++; this.st.nSum += b.seg.N;
        this.fail(b, -1);
        if (this.state !== 'play') return;
      }
    }
    const dg = this.mode === 'arcade' && this.hp <= 30;
    if (dg !== this.danger) { this.danger = dg; snd.setDanger(dg); }
    if (this.endBeat && now >= this.endBeat.t + 0.9) this.finish();
  }
  pause() {
    if (this.state !== 'play' || this.paused) return;
    this.paused = true;
    try { snd.ctx.suspend(); } catch (e) {}
    ui.open('pause');
  }
  resume() {
    if (!this.paused) return;
    const now = snd.now, B = this.beats;
    const qs = this.queue.find(q => q.kind === 'seg');
    let N = qs ? qs.N : this.curN();
    snd.newRun();
    while (B.length && B[B.length - 1].t > now - 0.02) {
      const b = B.pop(); this.g--;
      if (b.pos >= 0 && b.seg) b.seg.cards.pop();
      if (b === this.endBeat) this.endBeat = null;
    }
    for (const b of B) if (b.need && !b.judged) { b.judged = true; b.res = 'V'; }
    this.ji = B.length;
    if (this.seg && this.seg.clearT === Infinity) this.seg.clearT = now;
    this.pending = []; this.changing = false; this.chance = null;
    this.nextT = now + 0.3;
    const I = IV(N);
    if (this.jamStart !== null) this.jamStart += 0.3 + 3 * I;
    this.queue = [{ kind: 'count', n: 3 }, { kind: 'count', n: 2 }, { kind: 'count', n: 1 }, { kind: 'seg', N }];
    this.paused = false;
    snd.resume();
  }
  gameOver() {
    this.state = 'over';
    snd.over(); hap('big');
    fx.gameOver(this.maxN);
    setTimeout(() => ui.result(this.result()), 1800);
  }
  finish() {
    this.state = 'done';
    snd.stopRun(2.2);
    fx.finish();
    setTimeout(() => ui.result(this.result()), 1500);
  }
  quit() { this.state = 'idle'; snd.stopRun(0.2); try { snd.resume(); } catch (e) {} }
  result() {
    const st = this.st, acc = st.resp ? st.ok / st.resp : 0;
    const prev = save.best[this.mode], isNew = this.score > prev;
    if (isNew) save.best[this.mode] = this.score;
    save.bestN = Math.max(save.bestN, this.maxN); save.plays++;
    save.tutorial = true;
    const avgN = st.resp ? st.nSum / st.resp : this.maxN;
    if (st.resp >= 5) { save.hist.push([Math.round(avgN * 100) / 100, Math.round(acc * 100), this.maxN]); save.hist = save.hist.slice(-20); }
    save.startN = clamp(this.maxN - 1, 1, TOPN); // next run starts right below your edge
    const ds = st.dts.slice().sort((a, b) => a - b), med = ds.length >= 12 ? Math.round(ds[ds.length >> 1] * 200) * 5 : 0;
    persist();
    return { st, lag: Math.abs(med) >= 40 ? med : 0, mode: this.mode, score: this.score, isNew, maxN: this.maxN, combo: this.maxCombo, acc, perfect: st.P, gold: st.gold, avgN };
  }
}
const game = new Game();

/* =========================================================
   Effects state (particles, texts, flashes)
   ========================================================= */
const fx = {
  P: [], T: [], rings: [], pads: [0, 1, 2, 3].map(() => ({ press: -1e9, ok: -1e9, bad: -1e9 })),
  shake: 0, flash: { c: '#fff', a: 0 }, ann: null, comboT: -1e9, fev: 0, sup: 0, over: 0, crowd: [], leavers: [], lastBeatT: -1e9,
  reset() { this.P = []; this.T = []; this.rings = []; this.ann = null; this.shake = 0; this.flash.a = 0; this.crowd = []; this.leavers = []; },
  press(i) { this.pads[i].press = performance.now(); },
  burst(x, y, n, cols, o = {}) {
    if (RM) n = Math.ceil(n / 3);
    for (let k = 0; k < n; k++) {
      const a = o.dir !== undefined ? o.dir + rand(-o.spread, o.spread) : rand(0, TAU), sp = (o.sp || 240) * rand(0.4, 1);
      this.P.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: (o.life || 0.7) * rand(0.7, 1.15), c: cols[k % cols.length],
        size: (o.size || 6) * rand(0.6, 1.3), shape: o.shape || 'c', rot: rand(0, TAU), vr: rand(-10, 10), grav: o.grav === undefined ? 500 : o.grav, drag: o.drag || 1.5 });
    }
  },
  text(s, x, y, c, size, dur = 0.75, sub) { this.T.push({ s, x, y, c, size, sub, t0: performance.now(), dur }); },
  ring(x, y, r0, r1, c, dur = 0.35, w = 5) { this.rings.push({ x, y, r0, r1, c, dur, w, t0: performance.now() }); },
  announce(s, sub, c, o = {}) { this.ann = { s, sub, c, t0: performance.now(), dur: o.dur || 1.6, size: o.size || 46, low: !!o.low }; },
  hit(b, j, pts, gold, dt) {
    const p = slotPos(b.seg.N, b.seg.N), C = CH[b.target.sym];
    this.burst(p.x, p.y, 10, [WHITE, CREAM], { sp: 160, size: 9, grav: -30, life: 0.45, drag: 4 });
    this.burst(p.x, p.y, j === 'P' ? 10 : 6, [C.c, YEL, WHITE], { sp: 320, size: 6, shape: 'n', grav: 380, life: 0.8 });
    if (j === 'P') this.burst(p.x, p.y, 6, [YEL, WHITE], { sp: 260, size: 9, shape: 's', grav: 0, life: 0.55, drag: 3 });
    this.ring(p.x, p.y, p.sz * 0.5, p.sz * 1.3, j === 'P' ? YEL : WHITE);
    const lab = { P: 'PERFECT', G: 'GREAT', O: 'GOOD' }[j], col = { P: YEL, G: '#7ff0c0', O: CREAM }[j];
    const ty = p.y - p.sz * 0.75, tx = clamp(p.x, L.left + 88, L.right - 88);
    if (gold) {
      this.burst(p.x, p.y, 30, [GOLD, '#fff3a8', WHITE], { sp: 420, size: 8, shape: 'r', grav: 520, life: 1.2 });
      this.text('GOLD!', tx, ty, GOLD, 26, 1.0, lab + '  +' + fmt(500 * b.seg.N));
      this.flash = { c: GOLD, a: 0.25 };
    } else this.text(lab, tx, ty, col, j === 'P' ? 24 : 20, 0.7, j === 'P' ? (game.pchain >= 3 ? '×' + game.pchain : null) : dt < 0 ? 'FAST' : 'SLOW');
    const roomy = L.conTop - L.comboY >= 46;
    this.text('+' + fmt(pts), roomy ? L.cx : Math.min(L.cx + 104, L.right - 40), roomy ? L.comboY + 30 : L.comboY + 2, WHITE, 14, 0.55);
    this.pads[b.target.sym].ok = performance.now(); this.join(b.target.sym, p.x, p.y);
    this.comboT = performance.now();
  },
  // everyone you call back comes down to dance beside the stage
  join(sym, x, y) { if (this.crowd.length < 16) this.crowd.push({ sym, x, y, t0: performance.now() }); },
  scatter() {
    const now = performance.now();
    this.crowd.forEach((m, i) => { const p = crowdPos(i); this.leavers.push({ sym: m.sym, x: p.x, y: p.y, z: p.z, d: p.x < L.cx ? -1 : 1, t0: now + i * 18 }); });
    this.crowd = [];
  },
  note(b, s, c, sub) { const p = slotPos(b.seg.N, b.seg.N); this.text(s, clamp(p.x, L.left + 88, L.right - 88), p.y - p.sz * 0.75, c, 20, 0.7, sub); },
  second(b, pts) {
    const p = slotPos(b.seg.N, b.seg.N), C = CH[b.target.sym];
    this.burst(p.x, p.y, 14, [C.c, YEL, WHITE], { sp: 380, size: 7, shape: 'n', grav: 380, life: 0.8 });
    this.ring(p.x, p.y, p.sz * 0.4, p.sz * 1.7, C.c, 0.4, 8);
    this.note(b, 'ダブル!', '#8df6ff', '+' + fmt(pts));
    this.pads[b.target.sym].ok = performance.now();
  },
  wind() { this.announceLow('風がふいた！', '雲の中が見えるよ'); for (let i = 0; i < 18; i++) this.burst(L.left - 10 - i * 8, L.cloudY + rand(-40, 40), 1, [WHITE], { dir: 0, spread: 0.1, sp: 900, size: 5, grav: 0, life: 0.8, drag: 0.4 }); },
  announceLow(s, sub) { this.announce(s, sub, CREAM, { dur: 1.3, size: 26, low: true }); },
  chanceHit(C, i) {
    const p = chancePos(i, C.notes.length), c = CH[C.notes[i].sym];
    this.burst(p.x, p.y, 10, [c.c, YEL, WHITE], { sp: 300, size: 6, shape: 'n', grav: 380, life: 0.7 });
    this.ring(p.x, p.y, p.z * 0.5, p.z * 1.2, YEL);
    this.pads[C.notes[i].sym].ok = performance.now();
    this.join(C.notes[i].sym, p.x, p.y);
  },
  chanceWin(pts) {
    this.announce('大こだま！', '+' + fmt(pts), YEL, { dur: 1.5, size: 44 });
    this.flash = { c: GOLD, a: 0.35 }; this.confetti(35);
  },
  chanceLose(sym) {
    this.announce('おしい！', '本番はこれから', CREAM, { dur: 1.2, size: 36 });
    if (sym >= 0) this.pads[sym].bad = performance.now();
  },
  confetti(n) {
    for (const side of [0, 1]) this.burst(side ? W + 10 : -10, H * 0.75, n, CH.map(x => x.c).concat([WHITE, YEL]),
      { dir: side ? -Math.PI * 0.62 : -Math.PI * 0.38, spread: 0.35, sp: 900, size: 8, shape: 'r', grav: 700, life: 1.6, drag: 1.2 });
  },
  miss(b, sym) {
    if (game.mode) this.scatter();
    const p = slotPos(b.seg.N, b.seg.N);
    this.burst(p.x, p.y, 8, ['#c9cbe0', WHITE], { sp: 140, size: 8, grav: 200, life: 0.5 });
    this.text(sym < 0 ? 'MISS' : 'ちがう!', clamp(p.x, L.left + 88, L.right - 88), p.y - p.sz * 0.75, '#ff7b6e', 22, 0.8);
    if (sym >= 0) this.pads[sym].bad = performance.now();
    this.pads[b.target.sym].ok = performance.now() + 120;
    this.shake = RM ? 0 : 9; this.flash = { c: '#ff3b30', a: 0.22 };
  },
  milestone(c) {
    this.text(c + ' COMBO!', L.cx, L.comboY - 36, YEL, 22, 0.9);
    this.burst(L.cx, L.comboY, 16, CH.map(x => x.c), { sp: 300, size: 7, shape: 'r', grav: 600, life: 0.9 });
    if (c === 10) this.announce('FEVER!!', 'コンボで音楽が育つ', YEL, { dur: 1.3, size: 38, low: true });
    if (c === 30) { this.announce('SUPER FEVER!!', 'とまらない！', '#8df6ff', { dur: 1.6, size: 32, low: true }); this.flash = { c: '#8df6ff', a: 0.35 }; this.confetti(30); }
  },
  levelUp(N) {
    this.announce('LEVEL UP!', 'まずは やまびこチャンス！', YEL);
    this.flash = { c: '#ffffff', a: 0.4 };
    this.confetti(40);
  },
  levelDown(N) { this.announce('ひと息', `${N}-BACK で立て直そう`, CREAM, { size: 40 }); },
  gameOver(N) {
    this.announce('GAME OVER', `${N}-BACK まで到達！`, '#ff7b6e', { dur: 2.2, size: 44 }); this.shake = RM ? 0 : 14;
    const seg = game.seg; if (!seg) return;
    const now = performance.now(); let k = 0;
    for (let j = seg.cards.length - 1; j >= 0 && j >= seg.cards.length - seg.N - 2; j--) { const c = seg.cards[j]; if (!c.rev) c.rev = { t: now + 350 + 110 * k++, res: 'S' }; }
  },
  finish() {
    this.announce('FINISH!', 'おつかれさま', YEL, { dur: 2 });
    this.confetti(45);
  },
};

/* =========================================================
   Layout & drawing
   ========================================================= */
const cv = $('cv'), g = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, L = {}, MT = [], SPARK = [];
const probe = document.createElement('div');
probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';
document.body.appendChild(probe);
function insets() { const cs = getComputedStyle(probe); return { t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0 }; }
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  const ins = insets(), pw = Math.min(W, 520), left = (W - pw) / 2, top = ins.t + 8;
  const padH = clamp(H * 0.2, 112, 176), conTop = H - ins.b - padH - 30, hudBot = top + 92, R = conTop - hudBot;
  L = { pw, left, right: left + pw, cx: W / 2, top, ins, hudBot, conTop, padH, depth: 8,
    cloudY: hudBot + R * 0.22, stageY: hudBot + R * 0.62, comboY: hudBot + R * 0.93,
    stageSz: Math.min(pw * 0.34, R * 0.3, 168), cloudMax: Math.min(76, pw * 0.2) };
  const gap = 10, side = 14, pwid = (pw - side * 2 - gap * 3) / 4;
  L.pads = [0, 1, 2, 3].map(i => ({ x: left + side + i * (pwid + gap), y: conTop + 16, w: pwid, h: padH }));
  const rng = mulberry(11);
  const range = (base, amp, n) => {
    const pts = [[-90, base]], step = (W + 140) / n;
    for (let i = 0; i <= n; i++) {
      const x = -70 + i * step;
      pts.push([x + rng() * step * 0.2, base - amp * (0.55 + rng() * 0.45)], [x + step * 0.5 + (rng() - 0.5) * step * 0.2, base + 0.08 * rng()]);
    }
    return pts;
  };
  MT = [range(0.05, 1.25, Math.max(3, Math.round(W / 130))), range(0.42, 0.75, Math.max(3, Math.round(W / 170)))];
  SPARK = Array.from({ length: 18 }, () => ({ x: rng() * W, y: rng(), p: rng() * TAU, s: 1.5 + rng() * 2.5 }));
  layoutTitle();
  const flat = W > H && H < 500 && matchMedia('(pointer:coarse)').matches;
  $('rotate').hidden = !flat;
  if (flat && scene === 'play') game.pause();
}
function layoutTitle() {
  const tc = $('titleConsole'), lg = document.querySelector('.tag');
  if (!tc || !lg) return;
  const a = lg.getBoundingClientRect().bottom, b = tc.getBoundingClientRect().top;
  L.tSz = clamp(Math.min(L.pw / 5.6, (b - a) * 0.36), 34, 84);
  L.tStageY = a + (b - a) * 0.58;
}
function slotPos(s, N) {
  if (s <= 0) return { x: L.cx, y: L.stageY, sz: L.stageSz };
  const sp = Math.min(L.cloudMax * 1.3, (L.pw - 36) / Math.max(N, 1)), sz = Math.min(L.cloudMax, sp * 0.84), x0 = L.cx + sp * (N - 1) / 2;
  return { x: x0 - (s - 1) * sp, y: L.cloudY + (s > N ? 14 : 0), sz };
}

function crowdPos(i) {
  const k = i >> 1, col = k % 4, row = k >> 2, side = i % 2 ? 1 : -1, in0 = L.stageSz * 0.66, sp = (L.pw / 2 - in0 - 4) / 4, z = clamp(sp * 0.95, 14, 34);
  const dx = in0 + sp * (col + (row ? 0.15 : 0.6)), u = L.stageSz * 0.55, top = L.stageY + L.stageSz * 0.5 + u - u * Math.sqrt(Math.max(0, 1 - (dx / (L.pw * 0.62)) ** 2));
  return { x: L.cx + side * dx, y: top - z * 0.3 + row * z * 0.85, z };
}
function chancePos(i, n) { const sp = Math.min(L.cloudMax * 1.1, (L.pw - 30) / n); return { x: L.cx + (i - (n - 1) / 2) * sp, y: L.cloudY, z: sp * 0.82 }; }

// ---- primitives ----
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function txt(s, x, y, size, fill, o = {}) {
  g.font = `${o.w || 400} ${size}px ${o.f || FD}`; g.textAlign = o.al || 'center'; g.textBaseline = 'middle';
  if (o.st !== null) { g.lineJoin = 'round'; g.lineWidth = o.lw || Math.max(3, size * 0.22); g.strokeStyle = o.st || INK; g.strokeText(s, x, y); }
  g.fillStyle = fill; g.fillText(s, x, y);
}
function pill(x, y, s, size, bg, fg) {
  g.font = `400 ${size}px ${FD}`;
  const w = g.measureText(s).width + size * 1.3, h = size * 1.75;
  rr(g, x - w / 2, y - h / 2, w, h, h / 2); g.fillStyle = bg; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y + size * 0.04);
  return w;
}
function bodyPath(c, s, z) {
  c.beginPath();
  if (s === 'circle') c.arc(0, 0, z * 0.5, 0, TAU);
  else if (s === 'square') { rr(c, -z * 0.46, -z * 0.46, z * 0.92, z * 0.92, z * 0.2); }
  else if (s === 'tri') {
    const A = [0, -z * 0.58], B = [z * 0.6, z * 0.44], C = [-z * 0.6, z * 0.44], r = z * 0.16;
    c.moveTo((C[0] + A[0]) / 2, (C[1] + A[1]) / 2); c.arcTo(A[0], A[1], B[0], B[1], r); c.arcTo(B[0], B[1], C[0], C[1], r); c.arcTo(C[0], C[1], A[0], A[1], r); c.closePath();
  } else {
    const v = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? z * 0.31 : z * 0.6; v.push([Math.cos(a) * rad, Math.sin(a) * rad + z * 0.04]); }
    c.moveTo((v[9][0] + v[0][0]) / 2, (v[9][1] + v[0][1]) / 2);
    for (let i = 0; i < 10; i++) { const a = v[i], b = v[(i + 1) % 10]; c.arcTo(a[0], a[1], b[0], b[1], i % 2 ? z * 0.05 : z * 0.09); }
    c.closePath();
  }
}
// a character: o = {sq, mouth, mood:'happy'|'dizzy', blink, crown, a, rot}
function creature(c, id, x, y, z, o = {}) {
  if (!(z > 0.5)) return;
  const C = CH[id], sq = o.sq || 1, lw = Math.max(2, z * 0.065);
  c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); c.scale(sq, 1 / sq); if (o.a !== undefined) c.globalAlpha *= o.a;
  bodyPath(c, C.s, z); c.fillStyle = C.c; c.fill();
  c.save(); c.clip(); c.globalAlpha *= 0.33; c.fillStyle = C.d; c.beginPath(); c.ellipse(z * 0.18, z * 0.5, z * 0.75, z * 0.36, 0, 0, TAU); c.fill(); c.restore();
  c.save(); c.globalAlpha *= 0.5; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-z * 0.2, -z * 0.25, z * 0.1, z * 0.055, -0.6, 0, TAU); c.fill(); c.restore();
  bodyPath(c, C.s, z); c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  const fy = C.s === 'tri' ? z * 0.14 : C.s === 'star' ? z * 0.07 : 0, ex = C.s === 'star' ? z * 0.1 : z * 0.15;
  face(c, ex, fy, z, o, lw);
  if (o.crown) crown(c, 0, C.s === 'circle' ? -z * 0.44 : -z * 0.42, z);
  c.restore();
}
function face(c, ex, fy, z, o, lw) {
  const er = z * 0.062, ey = fy - z * 0.05, mood = o.mood;
  c.fillStyle = INK; c.strokeStyle = INK; c.lineCap = 'round';
  if (mood === 'dizzy') {
    c.lineWidth = lw * 0.8;
    for (const sx of [-1, 1]) { const cx = sx * ex; c.beginPath(); c.moveTo(cx - er, ey - er); c.lineTo(cx + er, ey + er); c.moveTo(cx + er, ey - er); c.lineTo(cx - er, ey + er); c.stroke(); }
  } else if (mood === 'happy') {
    c.lineWidth = lw * 0.85; for (const sx of [-1, 1]) { c.beginPath(); c.arc(sx * ex, ey + er * 0.5, er, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
  } else if (o.blink) {
    c.lineWidth = lw * 0.8; for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * ex - er, ey); c.lineTo(sx * ex + er, ey); c.stroke(); }
  } else {
    for (const sx of [-1, 1]) {
      c.fillStyle = INK; c.beginPath(); c.ellipse(sx * ex, ey, er, er * 1.25, 0, 0, TAU); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(sx * ex - er * 0.3, ey - er * 0.45, er * 0.36, 0, TAU); c.fill();
    }
  }
  c.fillStyle = 'rgba(255,80,120,0.33)';
  for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(sx * (ex + z * 0.1), ey + z * 0.1, z * 0.06, z * 0.035, 0, 0, TAU); c.fill(); }
  const my = ey + z * 0.13, m = o.mouth || 0;
  if (m > 0.05) {
    c.fillStyle = INK; c.beginPath(); c.ellipse(0, my + z * 0.02, z * 0.065, z * 0.035 + z * 0.065 * m, 0, 0, TAU); c.fill();
    c.fillStyle = '#ff6f7f'; c.beginPath(); c.ellipse(0, my + z * 0.025 + z * 0.04 * m, z * 0.04, z * 0.02 * m + 0.5, 0, 0, TAU); c.fill();
  } else if (mood === 'dizzy') { c.lineWidth = lw * 0.7; c.beginPath(); c.arc(0, my + z * 0.07, z * 0.06, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
  else { c.lineWidth = lw * 0.7; c.beginPath(); c.arc(0, my - z * 0.025, z * 0.06, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); }
}
function crown(c, x, y, z) {
  const w = z * 0.34, h = z * 0.2;
  c.save(); c.translate(x, y);
  c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(-w / 2, -h); c.lineTo(-w / 4, -h * 0.45); c.lineTo(0, -h * 1.15); c.lineTo(w / 4, -h * 0.45); c.lineTo(w / 2, -h); c.lineTo(w / 2, 0); c.closePath();
  c.fillStyle = GOLD; c.fill(); c.lineWidth = Math.max(2, z * 0.045); c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  c.restore();
}
const CLOUD = [[-0.3, 0.08, 0.26], [0, -0.12, 0.33], [0.3, 0.06, 0.26], [-0.12, 0.17, 0.24], [0.15, 0.18, 0.24]];
function cloud(c, x, y, z, o = {}) {
  if (!(z > 0.5)) return;
  const lw = Math.max(2, z * 0.06);
  c.save(); c.translate(x, y); if (o.s) c.scale(o.s, o.s); if (o.a !== undefined) c.globalAlpha *= o.a;
  c.fillStyle = INK; for (const [bx, by, br] of CLOUD) { c.beginPath(); c.arc(bx * z, by * z, br * z + lw, 0, TAU); c.fill(); }
  c.fillStyle = o.gold ? GOLD : WHITE; for (const [bx, by, br] of CLOUD) { c.beginPath(); c.arc(bx * z, by * z, br * z, 0, TAU); c.fill(); }
  c.fillStyle = o.gold ? 'rgba(200,130,0,0.25)' : 'rgba(80,100,200,0.13)'; c.beginPath(); c.ellipse(0, z * 0.28, z * 0.42, z * 0.1, 0, 0, TAU); c.fill();
  c.fillStyle = INK;
  const ey = z * 0.06, er = z * 0.045;
  if (o.blink) { c.fillRect(-z * 0.13 - er, ey - 1, er * 2, 2.5); c.fillRect(z * 0.13 - er, ey - 1, er * 2, 2.5); }
  else for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(sx * z * 0.13, ey, er, er * 1.35, 0, 0, TAU); c.fill(); }
  if (o.gold) { const tw = (performance.now() / 300) % TAU; c.fillStyle = '#fff'; star4(c, z * 0.32, -z * 0.22, z * 0.07 * (0.6 + 0.4 * Math.sin(tw))); star4(c, -z * 0.36, -z * 0.02, z * 0.05 * (0.6 + 0.4 * Math.cos(tw))); }
  c.restore();
}
function star4(c, x, y, r) { c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill(); }
const blinkAt = (seed, pnow) => ((pnow / 1000 + seed * 1.37) % 3.4) < 0.12;

// small dancers are blitted from cached sprites so a full crowd stays cheap
const SPR = {};
function sprite(id, happy) {
  const k = id + (happy ? 'h' : 'n'); if (SPR[k]) return SPR[k];
  const c = document.createElement('canvas'); c.width = c.height = 128;
  creature(c.getContext('2d'), id, 64, 66, 92, happy ? { mood: 'happy', mouth: 0.8 } : { mood: 'dizzy' });
  return SPR[k] = c;
}
function drawCrowd(pnow, bp) {
  const now = pnow;
  for (const row of [0, 1]) fx.crowd.forEach((m, i) => {
    if ((i >> 3) !== row) return;
    const p = crowdPos(i), k = clamp((now - m.t0 - 180) / 420, 0, 1); if (now < m.t0 + 180) return;
    const e = eOut(k), hop = k < 1 ? 0 : Math.max(bp, 0) * p.z * (0.3 + 0.35 * fx.fev);
    const x = lerp(m.x, p.x, e), y = lerp(m.y, p.y, k * k) - Math.sin(k * Math.PI) * 40 - hop, z = p.z * 1.39;
    g.save(); g.translate(x, y); g.rotate(k < 1 ? k * TAU : Math.sin(now / 260 + i) * 0.14); g.drawImage(sprite(m.sym, true), -z / 2, -z / 2, z, z); g.restore();
  });
  fx.leavers = fx.leavers.filter(m => {
    const t = (now - m.t0) / 1000; if (t > 0.8) return false; const k = Math.max(0, t), z = m.z * 1.39;
    g.save(); g.translate(m.x + m.d * k * 260, m.y - Math.sin(Math.min(1, k * 2) * Math.PI) * 34 + k * k * 120); g.rotate(m.d * k * 7); g.globalAlpha = 1 - k / 0.8; g.drawImage(sprite(m.sym, false), -z / 2, -z / 2, z, z); g.restore();
    return true;
  });
}

// ---- world ----
function drawWorld(pal, pnow, bp, sy, unit, hillTop) {
  const sk = g.createLinearGradient(0, 0, 0, sy + unit);
  sk.addColorStop(0, pal.top); sk.addColorStop(1, pal.hor);
  g.fillStyle = sk; g.fillRect(0, 0, W, H);
  const sunY = sy - unit * 0.18, sunR = unit * 0.98 * (1 + 0.035 * bp);
  if (fx.fev > 0.02) {
    g.save(); g.translate(L.cx, sunY); g.rotate(pnow / 1000 * 0.25); g.globalAlpha = 0.16 * fx.fev; g.fillStyle = fx.sup > 0.5 ? '#8df6ff' : '#fff6d8';
    for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, Math.max(W, H), i * TAU / 14, i * TAU / 14 + TAU / 28); g.closePath(); g.fill(); }
    g.restore();
  }
  g.fillStyle = pal.sun; g.beginPath(); g.arc(L.cx, sunY, sunR, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(L.cx, sunY, sunR * 0.78, 0, TAU); g.fill();
  g.fillStyle = CREAM;
  for (const s of SPARK) { const k = 0.5 + 0.5 * Math.sin(pnow / 700 + s.p); const y = s.y * (sy - unit * 1.3); if (y < 10) continue; g.globalAlpha = 0.25 + 0.6 * k; star4(g, s.x, y, s.s * (1 + bp * 0.6) * (0.7 + k * 0.5)); }
  g.globalAlpha = 1;
  for (let li = 0; li < MT.length; li++) {
    const pts = MT[li];
    g.fillStyle = li ? pal.m2 : pal.m1; g.beginPath(); g.moveTo(-90, H);
    for (const [x, y] of pts) g.lineTo(x, sy + unit * y);
    g.lineTo(W + 90, H); g.closePath(); g.fill();
    if (li) continue;
    g.fillStyle = 'rgba(255,248,236,0.88)';
    for (let i = 1; i < pts.length - 1; i += 2) {
      const P = pts[i], A = pts[i - 1], B = pts[i + 1], py = sy + unit * P[1], ay = sy + unit * A[1], by = sy + unit * B[1], h = unit * 0.17;
      const fa = Math.min(0.45, h / Math.max(1, ay - py)), fb = Math.min(0.45, h / Math.max(1, by - py));
      const lx = lerp(P[0], A[0], fa), ly = lerp(py, ay, fa), rx = lerp(P[0], B[0], fb), ry = lerp(py, by, fb);
      g.beginPath(); g.moveTo(P[0], py); g.lineTo(rx, ry);
      g.lineTo(lerp(rx, lx, 0.3), lerp(ry, ly, 0.3) - h * 0.28); g.lineTo(lerp(rx, lx, 0.5), lerp(ry, ly, 0.5) + h * 0.04);
      g.lineTo(lerp(rx, lx, 0.7), lerp(ry, ly, 0.7) - h * 0.28); g.lineTo(lx, ly); g.closePath(); g.fill();
    }
  }
  g.fillStyle = pal.m3; g.beginPath(); g.ellipse(L.cx, hillTop + unit * 0.55, L.pw * 0.62, unit * 0.55, 0, Math.PI, TAU); g.fill();
  g.fillRect(0, hillTop + unit * 0.5, W, H);
  g.beginPath(); g.moveTo(-10, hillTop + unit * 0.75); g.quadraticCurveTo(W * 0.15, hillTop + unit * 0.3, W * 0.3, hillTop + unit * 0.6); g.lineTo(W * 0.7, hillTop + unit * 0.6); g.quadraticCurveTo(W * 0.85, hillTop + unit * 0.3, W + 10, hillTop + unit * 0.75); g.lineTo(W + 10, H); g.lineTo(-10, H); g.fill();
}

// ---- title cast ----
const cast = [0, 1, 2, 3].map(() => ({ jump: -1e9, x: 0, y: 0, z: 0 }));
function drawTitle(pnow) {
  const z = L.tSz, gap = z * 1.25, x0 = L.cx - gap * 1.5, base = L.tStageY, beat = pnow / 1000 * (100 / 60);
  for (let i = 0; i < 4; i++) {
    const ph = (beat + i * 0.25) % 1, hop = Math.abs(Math.sin(ph * Math.PI)), jt = (pnow - cast[i].jump) / 1000;
    const extra = jt < 0.5 ? Math.sin(jt / 0.5 * Math.PI) * z * 0.9 : 0;
    const land = Math.exp(-ph * 10) * 0.18;
    const x = x0 + i * gap, y = base - hop * z * 0.28 - extra;
    cast[i].x = x; cast[i].y = y; cast[i].z = z;
    g.fillStyle = 'rgba(10,14,50,0.25)'; g.beginPath(); g.ellipse(x, base + z * 0.52, z * 0.42 * (1 - hop * 0.3), z * 0.08, 0, 0, TAU); g.fill();
    creature(g, i, x, y, z, { sq: 1 + land, blink: blinkAt(i, pnow), mouth: jt < 0.35 ? 1 - jt / 0.35 : 0, crown: false });
  }
}

// ---- play scene ----
let HINT = null;
function hintBeat(vnow) {
  const G = game; if (G.hintLeft <= 0 || G.state !== 'play') return null;
  for (let k = G.ji; k < G.beats.length; k++) { const x = G.beats[k]; if (x.need && !x.judged && x.t - vnow < x.I * 0.9) return x; }
  return null;
}
function drawPlay(vnow, pnow, bp) {
  const G = game;
  HINT = hintBeat(vnow);
  drawCrowd(pnow, bp);
  g.fillStyle = 'rgba(10,14,50,0.22)'; g.beginPath(); g.ellipse(L.cx, L.stageY + L.stageSz * 0.53, L.stageSz * 0.45, L.stageSz * 0.09, 0, 0, TAU); g.fill();
  for (const seg of G.segs.slice(-2)) drawSeg(seg, vnow, pnow);
  drawChance(vnow, pnow);
  drawTarget(vnow, pnow);
  drawCount(vnow);
  drawConsole(); drawPads(vnow, pnow);
  drawHUD(vnow, pnow);
  drawCombo(pnow);
  drawHint(vnow, pnow);
}
function drawChance(vnow, pnow) {
  const C = game.chance; if (!C || vnow < C.t - 0.05) return;
  const n = C.notes.length, resp = vnow >= C.rt - 0.25, out = clamp((vnow - C.end + 0.35) / 0.3, 0, 1);
  g.save(); g.globalAlpha = 1 - out;
  let cur = null;
  C.notes.forEach((q, i) => {
    const p = chancePos(i, n), due = C.rt + q.slot * CI / 2, sung = vnow >= q.t;
    if (!resp && sung) cur = q;
    if (q.hit) { const k = eBack(clamp((pnow - q.hit) / 160, 0, 1)); creature(g, q.sym, p.x, p.y, p.z * 0.92 * k, { mood: 'happy' }); return; }
    if (C.res === false) { creature(g, q.sym, p.x, p.y, p.z * 0.85, { mood: 'dizzy' }); return; }
    if (sung) cloud(g, p.x, p.y, p.z * eBack(clamp((vnow - q.t) / 0.2, 0, 1)), { blink: blinkAt(i, pnow) });
    else { g.beginPath(); g.arc(p.x, p.y, p.z * 0.16, 0, TAU); g.fillStyle = 'rgba(255,248,236,0.45)'; g.fill(); }
    if (resp && i === C.got) {
      const d = due - vnow, R0 = p.z * 0.62; g.strokeStyle = YEL; g.lineWidth = 4;
      g.beginPath(); g.arc(p.x, p.y, R0 * (1 + clamp(d / 0.5, 0, 1)), 0, TAU); g.stroke();
    }
  });
  if (C.res === null) {
    if (cur) {
      const a = vnow - cur.t; creature(g, cur.sym, L.cx, L.stageY - Math.sin(clamp(a / 0.25, 0, 1) * Math.PI) * 14, L.stageSz * eBack(clamp(a / 0.14, 0, 1)), { mouth: clamp(1 - a / 0.3, 0, 1), sq: 1 + 0.18 * Math.exp(-a * 9) });
    } else if (resp) {
      const last = C.notes[C.got - 1], a = last ? (pnow - last.hit) / 1000 : 9;
      if (last) creature(g, last.sym, L.cx, L.stageY, L.stageSz, { mood: 'happy', mouth: clamp(1 - a / 0.3, 0, 1), sq: 1 + 0.18 * Math.exp(-a * 9) });
      else txt('きみの番！', L.cx, L.stageY, 38, YEL, { lw: 9 });
    }
    pill(L.cx, L.stageY + L.stageSz * 0.5 + 20, resp ? `同じ順でタップ！ ${C.got}/${n}` : 'よく聞いて、順番をおぼえて！', 13, resp ? YEL : CREAM, INK);
  }
  g.restore();
}
function drawSeg(seg, vnow, pnow) {
  const cards = seg.cards; if (!cards.length) return;
  let Li = -1; for (let k = cards.length - 1; k >= 0; k--) if (cards[k].t <= vnow) { Li = k; break; }
  if (Li < 0) return;
  const N = seg.N, e = eOut(clamp((vnow - cards[Li].t) / MOVE, 0, 1));
  let ca = 1, cs = 1;
  if (vnow >= seg.clearT) {
    const cp = clamp((vnow - seg.clearT) / 0.4, 0, 1); if (cp >= 1) return;
    ca = 1 - cp; cs = 1 + cp * 0.5;
    if (!seg.clearFx) { seg.clearFx = 1; for (let j = Math.max(0, Li - N); j <= Li; j++) { const p = slotPos(Li - j, N); fx.burst(p.x, p.y, 7, [WHITE, CREAM], { sp: 150, size: 8, grav: -40, life: 0.5, drag: 3 }); } }
  }
  for (let j = Math.max(0, Li - N - 1); j <= Li; j++) drawCard(cards[j], Li - j, e, N, vnow, pnow, ca, cs);
}
function drawCard(c, s, e, N, vnow, pnow, ca, cs) {
  const to = slotPos(s, N), from = slotPos(s - 1, N);
  const x = lerp(from.x, to.x, e);
  let y = lerp(from.y, to.y, e) - Math.sin(Math.PI * e) * (s === 1 ? L.stageSz * 0.45 : s > N ? 0 : 14);
  const rev = c.rev;
  if (s === 0) {
    const age = vnow - c.t, pop = eBack(clamp(age / 0.2, 0, 1));
    const a2 = c.dbl && age > c.I / 2 ? age - c.I / 2 : age, hop2 = c.dbl && a2 !== age ? Math.sin(clamp(a2 / 0.22, 0, 1) * Math.PI) * 22 : 0;
    const sq = 1 + 0.2 * Math.exp(-a2 * 9) * Math.cos(a2 * 28);
    creature(g, c.sym, to.x, to.y - (1 - pop) * 30 - hop2, L.stageSz * pop * cs, { sq, mouth: clamp(1 - a2 / 0.38, 0, 1), crown: c.golden, a: ca, blink: age > 0.5 && blinkAt(c.i, pnow) });
    if (c.dbl && ca > 0.5) {
      g.save(); g.translate(to.x + L.stageSz * 0.55, to.y - L.stageSz * 0.42); g.rotate(0.15); const bz = 1 + 0.35 * Math.exp(-a2 * 8); g.scale(bz, bz); pill(0, 0, '×2', 17, '#8df6ff', INK); g.restore();
      if (save.seen.dbl < 4) { if (!c.told) { c.told = 1; save.seen.dbl++; } }
    }
    if (c.told) pill(to.x, to.y + L.stageSz * 0.5 + 20, '2回歌う子は、2回タップ！', 13, '#8df6ff', INK);
    else if (c.pos < N && ca > 0.5 && !HINT) pill(to.x, to.y + L.stageSz * 0.5 + 20, game.hintLeft > 0 ? 'おぼえて！ このあと雲に隠れるよ' : 'おぼえて！', 13, CREAM, INK);
    return;
  }
  if (s === 1 && e < 0.5) { const k = e / 0.5; creature(g, c.sym, x, y, lerp(L.stageSz, to.sz * 0.8, k), { a: ca, crown: c.golden }); return; }
  let z = to.sz; if (s === 1) z *= lerp(0.6, 1, eBack((e - 0.5) / 0.5));
  if (s > N) {
    if (rev && (rev.res === 'X' || rev.res === 'M' || rev.res === 'S')) { creature(g, c.sym, x - e * 24, from.y + e * e * 140, from.sz * 0.95, { mood: 'dizzy', a: (1 - e) * ca, rot: -e * 0.8 }); return; }
    if (rev) return;
    cloud(g, x, y, z, { a: (1 - e) * ca, gold: c.golden }); return;
  }
  if (rev && pnow >= rev.t) { drawRevealed(c, x, y, to.sz, pnow, ca); return; }
  const pk = (pnow - game.peekT) / 1000, peek = pk > 0 && pk < 1.5 ? Math.min(1, pk / 0.2, (1.5 - pk) / 0.35) : 0;
  cloud(g, x + peek * 6, y, z * cs, { a: ca * (1 - 0.8 * peek), gold: c.golden, blink: blinkAt(c.i, pnow) });
  if (peek) creature(g, c.sym, x, y, z * 0.8, { a: ca * peek });
}
function drawRevealed(c, x, y, z, pnow, ca) {
  const r = c.rev, rt = (pnow - r.t) / 1000;
  if (r.res === 'S') { const k = eBack(clamp(rt / 0.2, 0, 1)); if (k > 0.05) creature(g, c.sym, x, y, z * 0.95 * k, { a: ca, crown: c.golden, blink: blinkAt(c.i, pnow) }); return; }
  if (r.res === 'X' || r.res === 'M') {
    const sh = Math.sin(rt * 40) * 6 * Math.exp(-rt * 5);
    creature(g, c.sym, x + sh, y, z * 0.95 * eBack(clamp(rt / 0.15, 0, 1)), { mood: 'dizzy', a: ca, crown: c.golden });
    return;
  }
  const k = clamp(rt / 0.18, 0, 1), fade = clamp((rt - 0.32) / 0.25, 0, 1); if (fade >= 1) return;
  creature(g, c.sym, x, y - eOut(k) * 12, z * (0.8 + 0.35 * eBack(k)) * (1 + fade * 0.4), { mood: 'happy', mouth: 1 - fade, a: ca * (1 - fade), crown: c.golden });
}
function drawTarget(vnow, pnow) {
  const G = game, seg = G.seg; if (!seg || vnow >= seg.clearT || G.state !== 'play') return;
  const first = seg.cards[0]; if (!first || first.t > vnow + 1.2) return;
  const N = seg.N, p = slotPos(N, N), R = p.sz * 0.62;
  g.save(); g.translate(p.x, p.y); g.rotate(pnow / 1000 * 1.1); g.setLineDash([R * 0.34, R * 0.24]); g.lineWidth = 3; g.strokeStyle = YEL;
  g.beginPath(); g.arc(0, 0, R * 1.2, 0, TAU); g.stroke(); g.restore();
  pill(p.x, p.y + p.sz * 0.66 + 12, `${N}拍前`, 12, YEL, INK);
  for (let k = G.beats.length - 1; k >= 0; k--) {
    const b = G.beats[k]; if (b.t < vnow - b.I) break;
    if (!b.need || b.seg !== seg) continue;
    const d = b.t - vnow, win = b.I * 0.8;
    if (d > 0 && d < win) {
      const q = d / win; g.strokeStyle = `rgba(255,255,255,${(1 - q) * 0.95})`; g.lineWidth = 4 + (1 - q) * 2;
      g.beginPath(); g.arc(p.x, p.y, R * (1.12 + q * 1.9), 0, TAU); g.stroke();
    } else if (d <= 0 && !b.judged) {
      const q = clamp(-d / 0.12, 0, 1); g.strokeStyle = `rgba(255,255,255,${1 - q * 0.6})`; g.lineWidth = 6 - q * 3;
      g.beginPath(); g.arc(p.x, p.y, R * (1.12 - q * 0.05), 0, TAU); g.stroke();
    }
  }
}
function drawCount(vnow) {
  const B = game.beats;
  for (let k = B.length - 1; k >= 0; k--) {
    const b = B[k]; if (b.t > vnow) continue; if (vnow > b.t + b.I) break;
    if (b.kind !== 'count') break;
    const a = vnow - b.t, k2 = eBack(clamp(a / 0.18, 0, 1)), f = clamp((a - b.I * 0.6) / (b.I * 0.4), 0, 1);
    g.save(); g.globalAlpha = 1 - f; g.translate(L.cx, L.stageY); g.scale(k2, k2);
    txt(b.n ? String(b.n) : 'GO!', 0, 0, b.n ? 86 : 70, b.n ? CREAM : YEL, { lw: 12 });
    g.restore(); break;
  }
}
function drawConsole() {
  const y = L.conTop;
  g.fillStyle = CREAM; g.strokeStyle = INK; g.lineWidth = 3;
  rr(g, -3, y, W + 6, H - y + 40, 28); g.fill(); g.stroke();
}
function drawPads(vnow, pnow) {
  for (let i = 0; i < 4; i++) {
    const r = L.pads[i], P = fx.pads[i], C = CH[i], d = L.depth;
    const pt = (pnow - P.press) / 1000, press = pt < 0.05 ? 1 : pt < 0.2 ? 1 - (pt - 0.05) / 0.15 : 0;
    const dy = press * d * 0.85, h = r.h - d;
    const bt = (pnow - P.bad) / 1000, sx = bt < 0.35 ? Math.sin(bt * 50) * 5 * (1 - bt / 0.35) : 0;
    rr(g, r.x + sx, r.y + d, r.w, h, 18); g.fillStyle = C.d; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
    rr(g, r.x + sx, r.y + dy, r.w, h, 18); g.fillStyle = C.c; g.fill();
    g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(r.x, r.y + dy, r.w, h * 0.22); g.restore();
    const ot = (pnow - P.ok) / 1000;
    if (ot >= 0 && ot < 0.3) { rr(g, r.x + sx, r.y + dy, r.w, h, 18); g.fillStyle = `rgba(255,255,255,${0.7 * (1 - ot / 0.3)})`; g.fill(); }
    if (bt < 0.35) { rr(g, r.x + sx, r.y + dy, r.w, h, 18); g.fillStyle = `rgba(255,40,40,${0.45 * (1 - bt / 0.35)})`; g.fill(); }
    rr(g, r.x + sx, r.y + dy, r.w, h, 18); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
    const z = Math.min(r.w * 0.6, h * 0.52);
    creature(g, i, r.x + sx + r.w / 2, r.y + dy + h * 0.5, z, { mouth: press, mood: ot >= 0 && ot < 0.3 ? 'happy' : bt < 0.35 ? 'dizzy' : null, blink: blinkAt(i + 7, pnow) });
  }
}
function drawHUD(vnow, pnow) {
  const G = game, l = L.left + 16, r = L.right - 16, y0 = L.top;
  G.disp += (G.score - G.disp) * 0.18; if (Math.abs(G.score - G.disp) < 1) G.disp = G.score;
  txt('SCORE', l, y0 + 9, 11, CREAM, { al: 'left', f: FB, w: 800, st: null });
  const pw = pill(L.cx, y0 + 22, G.chance ? 'CHANCE!' : `${G.curN()}-BACK`, 19, CREAM, INK), sc = fmt(G.disp);
  g.font = `400 23px ${FD}`; const avail = L.cx - pw / 2 - 10 - l, sw = g.measureText(sc).width;
  txt(sc, l, y0 + 30, sw > avail ? Math.max(12, 23 * avail / sw) : 23, CREAM, { al: 'left', lw: 5 });
  const by = y0 + 54, bh = 14;
  if (G.mode === 'arcade') {
    const x1 = l + 24, w = r - x1, hp = clamp(G.hp / 100, 0, 1);
    heart(l + 8, by + bh / 2, 9, G.hp <= 30 && Math.sin(pnow / 120) > 0);
    rr(g, x1, by, w, bh, 7); g.fillStyle = 'rgba(10,14,50,0.45)'; g.fill();
    if (hp > 0) { rr(g, x1, by, Math.max(bh, w * hp), bh, 7); g.fillStyle = hp > 0.5 ? '#33d39a' : hp > 0.3 ? YEL : '#ff5a4e'; g.fill(); }
    rr(g, x1, by, w, bh, 7); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
  } else {
    const left = G.jamStart === null ? JAM_LEN : clamp(G.jamStart + JAM_LEN - vnow, 0, JAM_LEN);
    const m = Math.floor(left / 60), s = Math.floor(left % 60);
    txt(`${m}:${String(s).padStart(2, '0')}`, l, by + bh / 2, 13, CREAM, { al: 'left', lw: 4 });
    const x1 = l + 44, w = r - x1;
    rr(g, x1, by, w, bh, 7); g.fillStyle = 'rgba(10,14,50,0.45)'; g.fill();
    rr(g, x1, by, Math.max(bh, w * left / JAM_LEN), bh, 7); g.fillStyle = '#9fd8ff'; g.fill();
    rr(g, x1, by, w, bh, 7); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
  }
  const N = G.curN(), need = NEED(N), py = y0 + 80, sp = Math.min(17, (L.pw - 150) / need), x0 = L.cx - sp * (need - 1) / 2 + 22;
  if (N < TOPN) {
    const close = !G.changing && G.streak >= need - 3, pr = close ? 1 + 0.35 * beatPulse(vnow, pnow) : 1;
    txt(close ? 'あと' + (need - G.streak) : 'NEXT', x0 - 30, py, close ? 12 : 10, close ? YEL : CREAM, { f: FB, w: 800, st: close ? INK : null, lw: 3 });
    for (let i = 0; i < need; i++) {
      const on = i < G.streak || G.changing;
      g.beginPath(); g.arc(x0 + i * sp, py, (on ? 6 : 5) * (on ? pr : 1), 0, TAU); g.fillStyle = on ? YEL : 'rgba(10,14,50,0.45)'; g.fill();
      g.lineWidth = 2; g.strokeStyle = on ? INK : 'rgba(255,241,214,0.6)'; g.stroke();
    }
  }
}
function heart(x, y, s, blink) {
  g.save(); g.translate(x, y); g.beginPath(); g.moveTo(0, s * 0.85); g.bezierCurveTo(-s * 1.4, -s * 0.1, -s * 0.6, -s * 1.1, 0, -s * 0.35); g.bezierCurveTo(s * 0.6, -s * 1.1, s * 1.4, -s * 0.1, 0, s * 0.85);
  g.fillStyle = blink ? '#fff' : '#ff5a4e'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); g.restore();
}
function drawCombo(pnow) {
  const c = game.combo; if (c < 3 || game.state !== 'play' || (fx.ann && fx.ann.low)) return;
  const k = clamp((pnow - fx.comboT) / 150, 0, 1), s = 1 + 0.3 * (1 - eOut(k)), hot = game.tier() >= 2;
  g.save(); g.translate(L.cx, L.comboY); g.scale(s, s);
  txt(String(c), -4, 2, 36, hot ? YEL : CREAM, { al: 'right', lw: 7 });
  txt('COMBO', 4, -8, 13, CREAM, { al: 'left', lw: 4 });
  txt('×' + MULT(c).toFixed(1), 4, 11, 14, YEL, { al: 'left', lw: 4 });
  g.restore();
}
function drawHint(vnow, pnow) {
  const b = HINT; if (!b) return;
  const i = b.target.sym, r = L.pads[i], bob = Math.sin(pnow / 110) * 5;
  rr(g, r.x - 5, r.y - 5, r.w + 10, r.h + 4, 22); g.lineWidth = 4 + 2 * Math.sin(pnow / 110); g.strokeStyle = YEL; g.stroke();
  g.save(); g.translate(r.x + r.w / 2, r.y - 10 + bob);
  g.beginPath(); g.moveTo(-13, -16); g.lineTo(13, -16); g.lineTo(0, 0); g.closePath(); g.fillStyle = YEL; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
  g.restore();
  pill(L.cx, L.stageY + L.stageSz * 0.5 + 20, `${b.seg.N}拍前の子をタップ！`, 13, YEL, INK);
}
function drawFX(dt, pnow) {
  const P = fx.P; let w = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i]; p.t += dt; if (p.t >= p.life) continue;
    p.vy += p.grav * dt; p.vx *= 1 - Math.min(1, p.drag * dt); p.vy *= 1 - Math.min(1, p.drag * dt * 0.5);
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; P[w++] = p;
    const a = 1 - (p.t / p.life) ** 2; g.globalAlpha = a; g.fillStyle = p.c;
    if (p.shape === 'r') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6); g.restore(); }
    else if (p.shape === 'n') { g.beginPath(); g.ellipse(p.x, p.y, p.size * 0.7, p.size * 0.5, -0.4, 0, TAU); g.fill(); g.fillRect(p.x + p.size * 0.5, p.y - p.size * 2, p.size * 0.28, p.size * 2); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); }
    else if (p.shape === 's') star4(g, p.x, p.y, p.size);
    else { g.beginPath(); g.arc(p.x, p.y, p.size * (1 + p.t / p.life * 0.5), 0, TAU); g.fill(); }
  }
  P.length = w; g.globalAlpha = 1;
  fx.rings = fx.rings.filter(o => {
    const t = (pnow - o.t0) / 1000 / o.dur; if (t >= 1) return false;
    g.globalAlpha = 1 - t; g.strokeStyle = o.c; g.lineWidth = o.w * (1 - t) + 1; g.beginPath(); g.arc(o.x, o.y, lerp(o.r0, o.r1, eOut(t)), 0, TAU); g.stroke(); g.globalAlpha = 1;
    return true;
  });
  fx.T = fx.T.filter(o => {
    const t = (pnow - o.t0) / 1000; if (t > o.dur) return false;
    const k = eBack(clamp(t / 0.15, 0, 1)), a = 1 - clamp((t - o.dur * 0.6) / (o.dur * 0.4), 0, 1);
    g.save(); g.globalAlpha = a; g.translate(o.x, o.y - t * 26); g.scale(k, k);
    txt(o.s, 0, 0, o.size, o.c); if (o.sub) txt(o.sub, 0, o.size * 0.85, 11, CREAM, { lw: 3 });
    g.restore(); return true;
  });
  const a = fx.ann;
  if (a) {
    const t = (pnow - a.t0) / 1000;
    if (t > a.dur) fx.ann = null;
    else {
      const k = eBack(clamp(t / 0.3, 0, 1)), f = clamp((t - (a.dur - 0.3)) / 0.3, 0, 1);
      g.save(); g.globalAlpha = 1 - f; g.translate(L.cx, a.low ? L.comboY - (a.size < 30 ? 14 : 4) : L.stageY - L.stageSz * 0.15); g.rotate(-0.06); g.scale(k, k);
      txt(a.s, 0, 0, a.size, a.c, { lw: 10 });
      if (a.sub) txt(a.sub, 0, a.size * 0.9, 17, CREAM, { lw: 5 });
      g.restore();
    }
  }
}

// ---- main loop ----
let scene = 'title', lastP = performance.now();
function beatPulse(vnow, pnow) {
  if (scene !== 'play' || !game.beats.length) return Math.exp(-((pnow / 1000 * (100 / 60)) % 1) * 6) * 0.6;
  const B = game.beats;
  for (let k = B.length - 1; k >= 0; k--) if (B[k].t <= vnow) return Math.exp(-(vnow - B[k].t) * 7);
  return 0;
}
function onVisBeats(vnow) {
  const B = game.beats;
  while (game.visI < B.length && B[game.visI].t <= vnow) {
    const b = B[game.visI++];
    if (b.kind === 'card') {
      fx.burst(L.cx + L.stageSz * 0.25, L.stageY - L.stageSz * 0.25, b.golden || b.dbl ? 6 : 2, [CH[b.sym].c, WHITE], { dir: -Math.PI * 0.35, spread: 0.6, sp: 160, size: 7, shape: b.golden ? 's' : 'n', grav: -60, life: 0.7, drag: 1 });
    }
  }
}
function frame() {
  requestAnimationFrame(frame);
  try { draw(); } catch (e) { g.restore(); g.globalAlpha = 1; if (!frame.err) { frame.err = 1; console.error(e); } }
}
function draw() {
  const pnow = performance.now(), dt = Math.min(0.05, (pnow - lastP) / 1000); lastP = pnow;
  if (scene === 'play') { game.pump(); game.update(pnow); }
  const vnow = snd.ctx ? snd.heard(pnow) + 0.016 : pnow / 1000;
  const fT = scene === 'play' && game.state === 'play' && game.tier() >= 2 ? 1 : 0;
  fx.fev = lerp(fx.fev, fT, 1 - Math.exp(-dt * (fT ? 2.5 : 7)));
  fx.sup = lerp(fx.sup, fT && game.tier() >= 3 ? 1 : 0, 1 - Math.exp(-dt * 3));
  easeBase(scene === 'play' ? (game.changing && game.chance ? game.curN() + 1 : game.curN()) - 1 : 0, 1 - Math.exp(-dt * 3));
  fx.over = lerp(fx.over, scene === 'play' && game.state === 'over' ? 1 : 0, 1 - Math.exp(-dt * 3));
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1;
  let sx = 0, sy = 0;
  if (fx.shake > 0.2) { sx = rand(-1, 1) * fx.shake; sy = rand(-1, 1) * fx.shake; fx.shake *= Math.exp(-dt * 14); }
  g.save(); g.translate(sx, sy);
  const bp = beatPulse(vnow, pnow);
  if (scene === 'play') {
    onVisBeats(vnow);
    const zs = 1 + 0.012 * bp * fx.fev * (RM ? 0 : 1);
    g.save(); g.translate(L.cx, L.stageY); g.scale(zs, zs); g.translate(-L.cx, -L.stageY);
    drawWorld(palMix(fx.fev, fx.sup, fx.over), pnow, bp, L.stageY, L.stageSz, L.stageY + L.stageSz * 0.5);
    g.restore();
    drawPlay(vnow, pnow, bp);
  } else {
    drawWorld(palMix(0, 0, 0), pnow, bp * 0.5, L.tStageY, L.tSz * 1.7, L.tStageY + L.tSz * 0.5);
    drawTitle(pnow);
  }
  drawFX(dt, pnow);
  g.restore();
  if (scene === 'play' && game.danger && game.state === 'play') {
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(255,40,40,0)'); v.addColorStop(1, `rgba(255,40,40,${0.18 + 0.22 * bp})`);
    g.fillStyle = v; g.fillRect(0, 0, W, H);
  }
  if (fx.flash.a > 0.01) { g.globalAlpha = fx.flash.a; g.fillStyle = fx.flash.c; g.fillRect(0, 0, W, H); g.globalAlpha = 1; fx.flash.a *= Math.exp(-dt * 7); }
}
setInterval(() => { if (scene === 'play') game.pump(); }, 25);

/* =========================================================
   Input
   ========================================================= */
function padAt(x, y) {
  if (y < L.conTop - 6 || x < L.left || x > L.right) return -1;
  const p = L.pads; for (let i = 0; i < 4; i++) { const r = p[i]; if (x >= r.x - 5 && x <= r.x + r.w + 5) return i; }
  return -1;
}
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (scene === 'play') {
    const i = padAt(e.clientX, e.clientY);
    if (i >= 0 && !game.paused) { game.tap(i, e.timeStamp || performance.now()); if (game.state === 'play') hap('tap', true); }
    return;
  }
  for (let i = 0; i < 4; i++) {
    const c = cast[i];
    if (Math.hypot(e.clientX - c.x, e.clientY - c.y) < c.z * 0.7) {
      if (snd.init()) { snd.unlock(); const t = snd.now + 0.02; snd.voice(i, t, 69 + TONES[1][i], 1.3, snd.sfx); }
      c.jump = performance.now(); hap('tap', true); break;
    }
  }
}, { passive: false });
const KEYS = { d: 0, f: 1, j: 2, k: 3, 1: 0, 2: 1, 3: 2, 4: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
window.addEventListener('keydown', e => {
  if (scene !== 'play' || e.repeat) return;
  if (e.key === 'Escape' || e.key === ' ') { e.preventDefault(); if (game.paused) resumeGame(); else game.pause(); return; }
  const i = KEYS[e.key]; if (i !== undefined && !game.paused) { e.preventDefault(); game.tap(i, e.timeStamp || performance.now()); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && scene === 'play') game.pause(); });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

/* =========================================================
   UI screens
   ========================================================= */
const TITLES = ['', 'みならいやまびこ', 'こだまの芽', 'こだま使い', 'メモリーランナー', 'ブレインDJ', '記憶の達人', 'やまびこ仙人', '人間メトロノーム', '伝説のやまびこ'];
const ui = {
  open(id) { $(id).hidden = false; },
  close(id) { $(id).hidden = true; },
  title() {
    scene = 'title'; game.quit(); fx.reset();
    for (const id of ['result', 'pause', 'howto', 'settings']) ui.close(id);
    $('pauseBtn').hidden = true; $('title').hidden = false;
    refreshTitle(); requestAnimationFrame(layoutTitle);
  },
  result(r) {
    if (scene !== 'play') return;
    $('pauseBtn').hidden = true;
    $('rHead').textContent = r.mode === 'jam' ? 'FINISH!' : 'GAME OVER';
    $('rN').textContent = `${r.maxN}-BACK`;
    $('rTitle').textContent = TITLES[Math.min(r.maxN, TITLES.length - 1)];
    $('rNew').hidden = !r.isNew;
    $('rCombo').textContent = r.combo;
    $('rAcc').textContent = Math.round(r.acc * 100) + '%';
    $('rPerf').textContent = r.perfect;
    if (r.mode === 'jam') { $('rXL').textContent = '平均N'; $('rX').textContent = r.avgN.toFixed(1); }
    else { $('rXL').textContent = 'ゴールド'; $('rX').textContent = r.gold; }
    ui.last = r;
    const c = coach(r); $('rTip').innerHTML = ''; const h = document.createElement('b'); h.textContent = c[0]; $('rTip').append(h, c[1]);
    $('rLag').hidden = !r.lag; $('rLag').textContent = `タップが${r.lag > 0 ? '遅め' : '早め'}：判定を自動で合わせる`;
    $('againN').textContent = `${save.startN}-BACK からスタート`;
    drawHist();
    ui.open('result');
    const el = $('rScore'), t0 = performance.now(), D = 900;
    const step = () => { const k = clamp((performance.now() - t0) / D, 0, 1); el.textContent = fmt(r.score * eOut(k)); if (k < 1) requestAnimationFrame(step); };
    step();
    if (r.isNew) fx.burst(W / 2, H * 0.35, 40, CH.map(x => x.c).concat([YEL, WHITE]), { sp: 600, size: 8, shape: 'r', grav: 600, life: 1.6 });
  },
};
// one concrete thing to try next, read from the mistakes of this run
function coach(r) {
  const st = r.st, bad = st.miss;
  if (st.resp < 5) return ['コツ', '前の子の名前を、小さく口ずさみながら叩こう。'];
  if (r.acc >= 0.93) return ['まだ余裕あり', 'スタートのNをひとつ上げると、ちょうどいい手ごたえに。'];
  if (st.none >= bad * 0.5) return ['手が止まりがち', '迷ったら勘でタップ。止まらないほうが、流れに戻りやすい。'];
  if (st.near >= (bad - st.none) * 0.5) return ['となりの子とまちがえ', `順番のズレが多め。${r.maxN >= 3 ? '2〜3体ずつのかたまりで' : '「ポン・ピコ」と声に出して'}おぼえてみよう。`];
  return ['コツ', '形・色・声のうち、おぼえやすいものをひとつ決めて追いかけよう。'];
}
function drawHist() {
  const el = $('rHist'), h = save.hist.slice(-12); el.hidden = h.length < 2; if (el.hidden) return;
  const top = Math.max(2, ...h.map(x => x[0])), bars = $('rBars'); bars.textContent = '';
  h.forEach((x, i) => { const b = document.createElement('i'); b.style.height = Math.max(8, x[0] / top * 100) + '%'; if (i === h.length - 1) { b.className = 'now'; b.dataset.v = x[0].toFixed(1); } bars.append(b); });
}
function refreshTitle() {
  const b = save.best;
  $('bestLine').textContent = save.plays ? `${b.arcade ? `ベスト ${fmt(b.arcade)}　・　` : ''}最高 ${save.bestN}-BACK` : '前に出た子を、ビートに乗って呼び返そう';
  const max = Math.min(save.bestN, TOPN);
  save.startN = clamp(save.startN, 1, max);
  $('startRow').hidden = max <= 1;
  $('nVal').textContent = `${save.startN}-BACK`;
  $('nDown').disabled = save.startN <= 1; $('nUp').disabled = save.startN >= max;
}
function toast(s) { const t = $('toast'); t.textContent = s; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, 1800); }
let pendingMode = 'arcade';
function startGame(mode) {
  if (!snd.init()) { toast('このブラウザでは音が鳴らせません'); return; }
  snd.unlock();
  pendingMode = mode;
  for (const id of ['result', 'pause', 'howto', 'settings', 'title']) $(id).hidden = true;
  scene = 'play'; $('pauseBtn').hidden = false;
  game.start(mode, save.startN);
}
function tryStart(mode) {
  snd.init(); snd.unlock(); snd.ui();
  if (!save.tutorial) { pendingMode = mode; ui.open('howto'); return; }
  startGame(mode);
}
function resumeGame() { snd.unlock(); ui.close('pause'); game.resume(); }
const on = (id, f) => $(id).addEventListener('click', f);
on('playArcade', () => tryStart('arcade'));
on('playJam', () => tryStart('jam'));
on('howBtn', () => { snd.init(); snd.unlock(); snd.ui(); ui.open('howto'); });
on('howGo', () => startGame(pendingMode));
on('howClose', () => { snd.ui(); ui.close('howto'); });
on('setBtn', () => {
  snd.init(); snd.unlock(); snd.ui();
  $('sVol').value = save.set.vol; $('sHap').checked = save.set.haptics; $('sOff').value = save.set.offset; $('sOffV').textContent = save.set.offset + 'ms';
  ui.open('settings');
});
$('sVol').addEventListener('input', e => { save.set.vol = +e.target.value; snd.setVol(save.set.vol); persist(); });
$('sVol').addEventListener('change', () => snd.ui());
$('sHap').addEventListener('change', e => { save.set.haptics = e.target.checked; persist(); hap('tap', true); });
$('sOff').addEventListener('input', e => { save.set.offset = +e.target.value; $('sOffV').textContent = save.set.offset + 'ms'; persist(); });
on('sTut', () => { save.tutorial = false; persist(); toast('次のプレイでヒントが出ます'); });
on('sReset', e => {
  const b = e.currentTarget;
  if (b.dataset.armed) { save.best = { arcade: 0, jam: 0 }; save.bestN = 1; save.startN = 1; save.plays = 0; save.hist = []; persist(); refreshTitle(); b.textContent = '記録をリセット'; delete b.dataset.armed; toast('記録をリセットしました'); }
  else { b.dataset.armed = 1; b.textContent = 'もう一度押すとリセット'; setTimeout(() => { if (b.dataset.armed) { delete b.dataset.armed; b.textContent = '記録をリセット'; } }, 3000); }
});
on('sClose', () => { snd.ui(); ui.close('settings'); });
on('nDown', () => { save.startN = Math.max(1, save.startN - 1); persist(); refreshTitle(); snd.ui(); });
on('nUp', () => { save.startN = Math.min(save.bestN, TOPN, save.startN + 1); persist(); refreshTitle(); snd.ui(); });
on('pauseBtn', () => game.pause());
on('pResume', resumeGame);
on('pQuit', () => ui.title());
on('rLag', () => { const r = ui.last; save.set.offset = clamp(save.set.offset + r.lag, -300, 300); r.lag = 0; persist(); $('rLag').hidden = true; toast('タイミングを合わせました'); });
on('again', () => startGame(ui.last ? ui.last.mode : pendingMode));
on('toTitle', () => { snd.ui(); ui.title(); });
on('share', async () => {
  const r = ui.last; if (!r) return;
  const s = `やまびこビート ${r.mode === 'jam' ? '3分ジャム' : 'アーケード'}で ${r.maxN}-BACK 到達！ スコア ${fmt(r.score)} / 最大${r.combo}コンボ`;
  try { if (navigator.share && window.top === window.self) { await navigator.share({ text: s }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(s); toast('結果をコピーしました'); } catch (e) { toast(s); }
});

// how-to illustrations drawn with the same character code
(() => {
  const urls = CH.map((_, i) => {
    const c = document.createElement('canvas'); c.width = c.height = 120; const x = c.getContext('2d');
    creature(x, i, 60, 64, 84, {}); return c.toDataURL();
  });
  const cl = document.createElement('canvas'); cl.width = cl.height = 120; cloud(cl.getContext('2d'), 60, 62, 96, {}); const cu = cl.toDataURL();
  const seq = [0, 1, 2, 0, 3, 1], top = [...document.querySelectorAll('#dTop i')], bot = [...document.querySelectorAll('#dBot i')];
  // the demo plays itself: sing, hide, and call back the one from 2 beats ago
  let k = 0;
  const show = () => {
    const n = k % (seq.length + 1);
    top.forEach((el, i) => { el.className = i === n ? 'now' : i === n - 2 ? 'aim' : ''; el.style.backgroundImage = i > n || n === seq.length ? '' : `url(${i === n ? urls[seq[i]] : cu})`; });
    bot.forEach((el, i) => { const on = i >= 2 && i <= n && n < seq.length; el.className = i < 2 ? 'no' : on ? (i === n ? 'hit' : 'on') : ''; el.style.backgroundImage = on ? `url(${urls[seq[i - 2]]})` : ''; });
    $('dSay').textContent = n === seq.length ? '' : n < 2 ? 'まずは、おぼえるだけ' : `いま叩くのは「${CH[seq[n - 2]].n}」（2拍前の子）`;
    k++;
  };
  show(); setInterval(() => { if (!$('howto').hidden) show(); }, 1100);
})();

window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize(); refreshTitle();
if (document.fonts && document.fonts.load) { Promise.all([document.fonts.load(`40px "Dela Gothic One"`), document.fonts.load(`800 14px "M PLUS Rounded 1c"`)]).then(layoutTitle, () => {}); }
requestAnimationFrame(frame);

// install as an app
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('sInstall').hidden = false; });
on('sInstall', async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (e) {} installEvt = null; $('sInstall').hidden = true; });
// offline support when installed as an app
if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window.self) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
window.__yb = { game, snd, fx, get save() { return save; }, ui, startGame };
}
