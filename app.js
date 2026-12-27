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
const DEF = { best: {}, bestN: 1, plays: 0, lesson: false, tutorial: false, lv: 0, startN: 3, hist: [], seen: { dbl: 0, orb: 0, solo: 0, ura: 0 }, set: { vol: 80, haptics: true, offset: 0 } };
let save = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && s.lv === undefined) { // saves from before there were levels
      s.lv = s.startN >= 3 ? 3 : s.bestN >= 3 ? 1 : 0; const b = s.best || {}; s.best = { ['arcade' + s.lv]: b.arcade || 0, ['jam' + s.lv]: b.jam || 0 };
    }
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
  { top: '#123a5e', hor: '#4f8fb0', m1: '#2f6d8f', m2: '#1f506f', m3: '#123449', sun: '#e8f6ff' }, // rain valley
  { top: '#5a2410', hor: '#c9713a', m1: '#97492a', m2: '#6e311d', m3: '#421a12', sun: '#ffe9b0' }, // canyon
  { top: '#12061f', hor: '#432a7a', m1: '#33205f', m2: '#241546', m3: '#150b2e', sun: '#ffb3c8' }, // out in space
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
// each place catches fire in its own colours; its mountains stay, as silhouettes
const GLOW = [['#ff4a3f', '#ffb347'], ['#ff4f7d', '#ffd36b'], ['#d11f86', '#ff9a4a'], ['#e07a12', '#ffe066'], ['#0b8f86', '#a06bff'], ['#ff3566', '#ffc06b'], ['#2368f0', '#8ff0f5'], ['#f0341c', '#ffd23f'], ['#5a17e0', '#ff6ad5']].map(a => a.map(hexRGB));
// FEVER is stage light over the place you are in, not a different place
function palMix(i, f, s, o) {
  const r = {};
  for (const c in PAL.day) {
    const far = c[0] === 'm', fv = c === 'top' ? GLOW[i][0] : c === 'hor' ? GLOW[i][1] : PRGB.fev[c], kf = f * (far ? 0.12 : 1), ks = s * (far ? 0.2 : 1);
    r[c] = 'rgb(' + BRGB[i][c].map((v, j) => Math.round(lerp(lerp(lerp(v, fv[j], kf), PRGB.sup[c][j], ks), PRGB.over[c][j], o))).join(',') + ')';
  }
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
const placeOf = N => (N - 1) % 9;
const transpose = N => { let t = ((N - 1) * 2) % 12; if (t > 6) t -= 12; return t; };
const chordAt = (g, N) => { const [r, m] = PROGS[(N - 1) % 4][Math.floor(g / 4) % 4]; return { r: r + transpose(N), t: TONES[m] }; };
// grooves over one beat of 8 steps: extra kicks and bass notes [step, semitones, length]
const GROOVES = [
  { k: [4], b: [[0, 0, 1.6], [2, 12, 1.2], [4, 0, 1.6], [6, 12, 1.2]], sw: 0 },
  { k: [3, 6], b: [[0, 0, 2.4], [3, 0, 1.2], [6, 7, 1.4]], sw: 0.16 },
  { k: [5], b: [[0, 0, 3], [4, 12, 0.9], [5, 0, 1.4], [7, 7, 0.9]], sw: 0 },
  { k: [2, 4, 6], b: [[1, 0, 0.9], [2, 0, 0.9], [3, 12, 0.9], [5, 0, 0.9], [6, 0, 0.9], [7, 12, 0.9]], sw: 0 },
];
// a tune for every place, four beats long: [step, scale degree above the chord root]
const HOOKS = [
  [[[2, 4], [3, 5], [6, 4]], [[2, 2], [6, 0]], [[2, 4], [3, 5], [6, 7]], [[3, 4]]],
  [[[3, 0], [6, 2]], [[2, 4], [5, 2]], [[3, 0], [6, 4]], [[2, 7]]],
  [[[2, 7], [5, 6]], [[3, 4]], [[2, 7], [5, 9]], [[3, 7]]],
  [[[2, 0], [3, 0], [6, 2]], [[3, 4]], [[2, 0], [3, 0], [6, 4]], [[2, 2]]],
];
const MAJ = [0, 2, 4, 5, 7, 9, 11];
const degree = (r, tr, d) => { const i = MAJ.indexOf(((r - tr) % 12 + 12) % 12), j = i + d; return r - MAJ[i] + MAJ[j % 7] + 12 * Math.floor(j / 7); };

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
    this.vox = c.createGain(); this.vox.connect(this.master); // voices skip the band's muffling: they are what you must remember
    this.lastTier = 0; this.padG = null; this.hot = null;
    this.duck = c.createGain(); this.duck.connect(this.run);
    this.drums = c.createGain(); this.drums.gain.value = 0.9; this.drums.connect(this.run);
    this.lpBase = 16000;
    this.lp.frequency.cancelScheduledValues(t); this.lp.frequency.setValueAtTime(16000, t);
  }
  stopRun(fade = 0.05) {
    if (!this.run) return;
    const t = this.ctx.currentTime;
    for (const r of [this.run, this.vox]) {
      try { r.gain.cancelScheduledValues(t); r.gain.setValueAtTime(r.gain.value, t); r.gain.linearRampToValueAtTime(0.0001, t + fade); } catch (e) {}
      setTimeout(() => { try { r.disconnect(); } catch (e) {} }, (fade + 0.3) * 1000);
    }
    this.run = this.vox = null;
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
    const bus = c.createGain(); f.connect(g); g.connect(bus); bus.connect(this.duck);
    if (this.padG) { this.padG.gain.setValueAtTime(1, t); this.padG.gain.linearRampToValueAtTime(0.0001, t + 0.05); } // never let the old chord ring under the new one
    this.padG = bus;
    for (const m of notes) for (const det of [-9, 9]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + dur + 0.15);
    }
  }
  mallet(t, m, v = 1, dest) { const fr = mtof(m), d = dest || this.duck; this.osc('sine', fr, t, 0.3, 0.17 * v, d, { a: 0.002 }); this.osc('sine', fr * 4, t, 0.06, 0.05 * v, d, { a: 0.001 }); }
  bell(t, m, v = 1) { const fr = mtof(m); this.osc('triangle', fr, t, 0.45, 0.05 * v, this.duck, { a: 0.002 }); this.osc('sine', fr * 2.01, t, 0.25, 0.025 * v, this.duck); }
  pump(t, I, depth) { const g = this.duck.gain; g.setValueAtTime(1 - depth, t); g.linearRampToValueAtTime(1, t + I * 0.45); }
  // four characters, four instruments: each voice can be told apart by ear alone
  voice(sym, t, m, v = 1, dest) {
    const d = dest || this.vox || this.sfx, fr = mtof(sym === 2 ? m - 12 : m);
    this.noise(t, 0.012, 0.13 * v, d, { f: 3000, a: 0.001 }); // the tick of a finger landing
    if (sym === 0) { // ポン: round, wooden
      this.osc('sine', fr * 1.5, t, 0.34, 0.42 * v, d, { a: 0.003, end: fr, glide: 0.03 });
      this.osc('triangle', fr * 2, t, 0.14, 0.16 * v, d, { a: 0.002 });
      this.osc('sine', fr * 3.9, t, 0.05, 0.12 * v, d, { a: 0.001 });
    } else if (sym === 1) { // ピコ: two-step chip bleep
      this.osc('square', fr, t, 0.075, 0.24 * v, d, { a: 0.002 });
      this.osc('square', fr * 2, t + 0.06, 0.2, 0.24 * v, d, { a: 0.002 });
      this.osc('triangle', fr, t, 0.24, 0.2 * v, d, { a: 0.002 });
    } else if (sym === 2) { // ドン: big low belly drum
      this.osc('sine', fr, t, 0.42, 0.5 * v, d, { a: 0.002, end: fr / 2, glide: 0.07 });
      this.osc('sawtooth', fr, t, 0.2, 0.13 * v, d, { a: 0.004 });
      this.noise(t, 0.05, 0.2 * v, d, { type: 'bandpass', f: 900 });
    } else { // キラ: glassy bell
      this.osc('sine', fr, t, 0.6, 0.27 * v, d, { a: 0.002 });
      this.osc('sine', fr * 2.76, t, 0.4, 0.13 * v, d, { a: 0.001 });
      this.osc('sine', fr * 5.4, t + 0.01, 0.2, 0.07 * v, d, { a: 0.001 });
    }
  }
  shine(t, ch, dest) { ch.t.forEach((k, i) => this.osc('sine', mtof(ch.r + 24 + k), t + 0.06 + i * 0.045, 0.25, 0.045, dest || this.vox || this.sfx)); }
  // the player's echo: plays immediately, and PERFECT ones ring back from the mountains
  echo(sym, m, v = 1, ring, ch, chain = 0) {
    const t = this.ctx.currentTime + 0.004;
    this.voice(sym, t, m, 1.7 * v, this.sfx);
    if (ring) this.voice(sym, t, m, 0.9 * v, this.send);
    // a run of PERFECTs grows into harmony; the note itself never moves, so the cue stays true
    if (ch && chain >= 3) this.osc('triangle', mtof(m + (ch.t[1] === 3 ? 3 : 4) + (chain % 2 ? 0 : 3)), t, 0.3, 0.13 * v, this.sfx, { a: 0.003 });
    if (ch && chain >= 6) this.osc('sine', mtof(m + 12), t, 0.4, 0.11 * v, this.sfx, { a: 0.003 });
  }
  sparkle(ch) { const t = this.ctx.currentTime + 0.01; ch.t.slice(0, 3).forEach((k, i) => this.osc('sine', mtof(ch.r + 36 + k), t + i * 0.035, 0.16, 0.06, this.sfx)); }
  wrong() {
    const t = this.ctx.currentTime + 0.004;
    this.osc('sawtooth', 130, t, 0.24, 0.24, this.sfx, { end: 70 }); this.osc('sawtooth', 138, t, 0.24, 0.24, this.sfx, { end: 73 });
    this.noise(t, 0.12, 0.35, this.sfx, { type: 'lowpass', f: 500 });
    this.dip(900, 0.3);
  }
  // nothing was tapped: the next character is about to sing, so stay out of its way
  nope() { const t = this.ctx.currentTime + 0.004; this.osc('sine', 196, t, 0.16, 0.2, this.sfx, { end: 130 }); this.dip(1400, 0.25); }
  dip(f0, d) { const t = this.ctx.currentTime, f = this.lp.frequency; f.cancelScheduledValues(t); f.setValueAtTime(Math.min(f0, this.lpBase), t); f.exponentialRampToValueAtTime(this.lpBase, t + d); if (this.hot) { try { this.hot.gain.cancelScheduledValues(t); this.hot.gain.setTargetAtTime(0.0001, t, 0.03); } catch (e) {} this.hot = null; } }
  gold(ch) { const t = this.ctx.currentTime + 0.01; [0, 1, 2, 3, 1, 2, 3].forEach((k, i) => this.osc('triangle', mtof(ch.r + 12 + ch.t[k] + (i > 3 ? 12 : 0)), t + i * 0.035, 0.4, 0.13, this.sfx)); }
  jingle(ch) { const t = this.ctx.currentTime + 0.01; [0, 1, 2, 3, 1, 2, 3].forEach((k, i) => this.mallet(t + i * 0.045, ch.r + 12 + ch.t[k] + (i > 3 ? 12 : 0), 1.3, this.sfx)); }
  swoosh() { const t = this.ctx.currentTime + 0.005; this.noise(t, 0.42, 0.22, this.sfx, { type: 'bandpass', f: 500, f2: 3200, q: 1.6, a: 0.12 }); this.osc('triangle', 300, t, 0.4, 0.1, this.sfx, { end: 900, a: 0.05 }); this.osc('triangle', 900, t, 0.4, 0.07, this.sfx, { end: 300, a: 0.05 }); }
  // the prankster's snigger, and the noise he makes when he loses
  giggle() { const t = this.ctx.currentTime + 0.01; [0, 3, 0, 3, 0].forEach((k, i) => this.osc('square', mtof(76 + k), t + i * 0.085, 0.07, 0.045, this.sfx, { end: mtof(72 + k) })); }
  yelp() { const t = this.ctx.currentTime + 0.01; this.osc('square', 520, t, 0.55, 0.06, this.sfx, { end: 1900, a: 0.02 }); this.osc('sine', 1500, t + 0.5, 0.5, 0.05, this.sfx, { end: 180 }); }
  // one note of the encore: your own tap, with a small band under it
  encore(x, i, n, t, st) {
    this.voice(x.sym, t, x.m, 1.25, this.sfx); if (x.j === 'P') this.osc('triangle', mtof(x.m + 12), t, 0.3, 0.05, this.sfx);
    if (i % 2 === 0) { this.osc('sine', 120, t, 0.16, 0.4, this.sfx, { end: 45 }); this.osc('triangle', mtof(x.r - 12), t, st * 1.8, 0.16, this.sfx); }
    this.noise(t, 0.04, i % 2 ? 0.12 : 0.06, this.sfx, { f: 7000 });
    if (i % 4 === 2) this.noise(t, 0.12, 0.2, this.sfx, { type: 'bandpass', f: 1600, q: 0.8 });
    if (i === n - 1) x.t.forEach((k, j) => this.mallet(t + st + j * 0.03, x.r + 12 + k, 1.4, this.sfx));
  }
  milestone(ch) { const t = this.ctx.currentTime + 0.01; [0, 7, 12, 19].forEach((k, i) => this.osc('triangle', mtof(ch.r + 12 + k), t + i * 0.05, 0.22, 0.06, this.sfx)); }
  soft(ch) { const t = this.ctx.currentTime + 0.01; [3, 2, 1, 0].forEach((k, i) => this.mallet(t + i * 0.07, ch.r + ch.t[k], 0.9, this.sfx)); }
  orbUp(ch, lv) { const t = this.ctx.currentTime + 0.01; for (let i = 0; i <= lv; i++) this.osc('sine', mtof(ch.r + 12 + ch.t[i]), t + i * 0.05, 0.5, 0.09, this.sfx, { a: 0.02 }); }
  // "yah-hoo!" shouted at the mountains: a small choir with two vowels, and it comes back
  yaho(ch, lv) {
    const c = this.ctx, t = c.currentTime + 0.006, out = c.createGain(); out.gain.value = 0.5 + lv * 0.1; out.connect(this.sfx);
    const sd = c.createGain(); sd.gain.value = 0.7 + lv * 0.25; out.connect(sd); sd.connect(this.send);
    const syl = (at, m, d, f1, f2) => {
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(1, at + 0.03); g.gain.setValueAtTime(1, at + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, at + d); g.connect(out);
      for (const [f, a, q] of [[f1, 0.9, 5], [f2, 0.5, 8]]) { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; bg.gain.value = a; b.connect(bg); bg.connect(g);
        for (const [k, det] of [[0, -8], [0, 9], [ch.t[1], 3], [7, -4]].slice(0, 2 + lv)) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(mtof(m + k) * 0.94, at); o.frequency.exponentialRampToValueAtTime(mtof(m + k), at + 0.06); o.detune.value = det; o.connect(b); o.start(at); o.stop(at + d + 0.02); } }
    };
    syl(t, ch.r + 12, 0.17, 800, 1250); syl(t + 0.16, ch.r + 19, 0.5 + lv * 0.12, 420, 850);
    if (lv >= 2) this.osc('sine', 110, t, 0.5, 0.4, this.sfx, { end: 40 });
    if (lv >= 3) this.gold(ch);
  }
  tick(t, hi) { this.osc('sine', hi ? 1760 : 1175, t, 0.1, 0.18, this.run); this.hat(t, 0.4); }
  riser(t, dur) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 2.5;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(7000, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.06);
    s.connect(f); f.connect(g); g.connect(this.run); s.start(t); s.stop(t + dur + 0.1);
    this.osc('sawtooth', 110, t, dur + 0.05, 0.035, this.run, { a: dur * 0.95, end: 880, glide: dur });
    this.hot = g; // a mistake cuts the build
  }
  over() {
    const t = this.ctx.currentTime + 0.01;
    if (this.run) { for (const x of [this.run, this.vox]) { const r = x.gain; r.cancelScheduledValues(t); r.setValueAtTime(r.value, t); r.linearRampToValueAtTime(0.0001, t + 0.7); } }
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
    if (b.lv === 'last' && this.padG) { this.padG.gain.setValueAtTime(1, t); this.padG.gain.linearRampToValueAtTime(0.0001, t + 0.1); this.padG = null; }
    else if (pos === 0) this.pad(t, padN, I * 4 + 0.05);
    if (b.kind === 'rest') {
      if (b.lv === 'up' || b.lv === 'up1') { this.riser(t, b.lv === 'up' ? I * 2 : I); this.kick(t, 0.9); this.crash(t, 0.7); this.bass(t, r - 12, I * 0.9); }
      if (b.lv === 'up1') for (let k = 0; k < 6; k++) this.clap(t + k * I / 8, 0.2 + k * 0.08);
      else if (b.lv === 'up2') { for (const k of [0, 2, 4, 5]) this.clap(t + k * I / 8, 0.3 + k * 0.1); this.kick(t, 0.7); }
      else if (b.lv === 'open') { this.kick(t); this.crash(t, 1); this.bass(t, r - 12, I * 0.9); for (let k = 0; k < 8; k++) this.hat(t + k * I / 8, 0.2 + k * 0.05); }
      else if (b.lv === 'last') { for (const k of [0, 0.22, 0.5, 0.72]) this.osc('sine', 62, t + k * I, 0.16, 0.5, this.run, { end: 42 }); }
      else if (b.lv === 'down' || b.lv === 'down2') { this.kick(t, 0.6); this.hat(t + 2 * s, 0.3); this.bass(t, r - 12, I * 0.9, 0.7); }
      return;
    }
    if (b.kind === 'call' || b.kind === 'resp') {
      const call = b.kind === 'call';
      this.kick(t, call ? 0.5 : 0.85); this.bass(t, r - 12, I * 0.8, 0.8);
      for (let k = 0; k < 4; k++) this.hat(t + k * s, k % 2 ? 0.18 : 0.35);
      if (!call) { this.clap(t + 2 * s, 0.5); this.kick(t + 3 * s, 0.5); }
      if (call) for (const n of b.notes) { n.m = r + 12 + T[n.sym]; this.voice(n.sym, n.t, n.m, 1.3); }
      if (b.n === 0) this.crash(t, 0.6);
      if (call && b.n === 3) for (let k = 0; k < 4; k++) this.clap(t + k * s, 0.15 + k * 0.1);
      return;
    }
    const u = I / 8, br = r - 12;
    if (b.kind === 'solo') { // a drum break: the floor is yours
      this.kick(t); this.kick(t + 3 * u, 0.6); this.clap(t + 4 * u, 0.8); this.bass(t, br, u * 2); this.bass(t + 6 * u, br, u * 1.5, 0.7);
      for (let k = 0; k < 8; k++) this.hat(t + k * u, k % 2 ? 0.2 : 0.45);
      if (b.n === 0) this.crash(t, 1);
      if (b.n === 3) for (const k of [4, 5, 6, 7]) this.clap(t + k * u, 0.2 + k * 0.06);
      return;
    }
    // ---- card beat ----
    const G = GROOVES[(b.seg.N - 1) % 4], at = k => t + (k + (k % 2 ? G.sw : 0)) * u, note = r + 12 + T[b.sym];
    this.voice(b.sym, t, note, 1.15);
    if (b.dbl) this.voice(b.sym, t + I / 2, note, 1.15);
    if (b.golden) this.shine(t, b.ch);
    if (b.due > t) this.clap(b.due, 0.75); // the off-beat you are meant to land on
    if (b.ev === 'hush') { this.hush = true; this.hat(at(4), 0.25); if (b.evN === 3) this.riser(t, I); return; }
    // the band answers the player: hats close in, everything holds its breath, and your next tap is the drop
    const heat = b.combo - (b.combo >= FEVER ? SUPER : FEVER), drop = (tier > this.lastTier && tier >= 2) || this.hush;
    this.lastTier = tier; this.hush = false;
    if (b.pos === 0) this.crash(t, b.seg.idx === 0 ? 0.6 : 1);
    this.pump(t, I, tier >= 2 ? 0.7 : 0.45);
    if (heat === -1) { this.kick(t); this.riser(t, I); for (const k of [0, 2, 4, 5, 6, 7]) this.clap(t + k * u, 0.15 + k * 0.07); return; }
    if (drop) { this.crash(t, 1.2); this.osc('sine', 110, t, 0.5, 0.42, this.drums, { end: 40 }); }
    this.kick(t, pos === 0 ? 1 : 0.88);
    if (tier === 0) { this.bass(t, br, s * 2.2, 0.9); this.bass(at(4), br, s * 1.4, 0.7); this.kick(at(4), 0.5); }
    else { for (const [k, m, len] of G.b) this.bass(at(k), br + m, u * len, k ? 0.85 : 1); for (const k of G.k) this.kick(at(k), 0.62); }
    for (let k = 0; k < 8; k++) {
      const off = k % 4 === 2;
      if (heat === -2) this.hat(at(k), 0.15 + k * 0.05);
      else if (tier === 0 ? off : tier === 1 ? k % 2 === 0 : true) this.hat(at(k), off ? 0.65 : 0.28, tier >= 3 && off);
    }
    if (tier >= 1) this.clap(at(4), 0.75);
    if (tier >= 1 && pos === 3) for (const k of b.g % 16 === 15 ? [5, 6, 7] : [6, 7]) this.clap(at(k), 0.12 + k * 0.05);
    // the tune: rests whenever two taps are due, so it never talks over the rhythm you owe
    if ((tier >= 2 || (tier === 1 && pos < 2)) && !b.dbl && !(b.target && b.target.dbl)) {
      const tr = transpose(b.seg.N);
      for (const [k, d] of HOOKS[(b.seg.N - 1) % 4][pos]) {
        const f = mtof(degree(r, tr, d));
        this.osc('sawtooth', f, at(k), 0.17, 0.05, this.duck); this.osc('triangle', f, at(k), 0.2, 0.075, this.duck);
        if (tier >= 3) this.osc('triangle', f * 2, at(k), 0.2, 0.035, this.duck);
      }
    }
    if (tier >= 3) { this.bell(t + s, r + 24 + T[b.g % 4]); this.bell(t + 3 * s, r + 24 + T[(b.g + 2) % 4], 0.7); }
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
  return (k, gesture, tier = 0) => {
    if (!save.set.haptics) return;
    try {
      if (navigator.vibrate) navigator.vibrate(k === 'bad' ? [25, 30, 25] : k === 'big' ? [15, 40, 50] : [8, 12, 16, 22][tier]);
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
const LATE = 0.2;     // a tap this soon after a missed deadline is not held against the next beat
const HEAL = { P: 3, G: 2, O: 1 };
const FEVER = 8, SUPER = 25; // never the same tap as a clean level up
const NEED = N => N === 1 ? 6 : 12;
// こだま玉: grows with every correct answer, bursts on a mistake. Shout now, or hold on?
const ORB = [4, 8, 16], ORB_PT = [0, 400, 1200, 3200], ORB_HP = [0, 8, 20, 45];
const orbLv = o => o >= ORB[2] ? 3 : o >= ORB[1] ? 2 : o >= ORB[0] ? 1 : 0;
const SLIP = 3;       // gauge lost on a mistake (never the whole streak)
// four levels. N: where it starts, top: how far it goes, sp: beat length, wind: misses until the clouds lift
const LV = [
  { n: 'やさしい', d: '音楽がゆっくり。3つ前までできたらクリア', N: 1, top: 3, sp: 1.3, dmg: 15, heal: 1.2, wind: 1, dbl: 0, rev: 0, ev: ['swap', 'swap', 'solo', 'hush', 'star'] },
  { n: 'ふつう', d: '1つ前からスタート。だんだん難しく', N: 1, top: 9, sp: 1.08, dmg: 18, heal: 1.2, wind: 2, dbl: 0.15, rev: 0.3, ev: ['swap', 'swap', 'solo', 'hush', 'star', 'ura'] },
  { n: 'むずかしい', d: '2つ前からスタート。しかけも全部出る', N: 2, top: 9, sp: 1, dmg: 20, heal: 1, wind: 2, dbl: 0.2, rev: 0.4, ev: ['swap', 'swap', 'solo', 'ura', 'hush', 'star', 'shadow'] },
  { n: 'たつじん', d: '3つ前からスタート。速くて、ミスが重い', N: 3, top: 9, sp: 0.9, dmg: 25, heal: 0.8, wind: 3, dbl: 0.25, rev: 0.5, ev: ['swap', 'swap', 'solo', 'ura', 'hush', 'star', 'shadow'] },
];
let SP = 1;
const IV = N => SP * [0, 0.86, 0.98, 1.06, 1.12, 1.18, 1.24, 1.3, 1.36, 1.42][Math.min(N, 9)];
let CI = 0.86;        // beat length of the call-and-response break
// rhythms for the call, in half-beats over 4 beats, by number of notes
const CALLS = { 3: [[0, 2, 4], [0, 3, 4], [0, 3, 6]], 4: [[0, 2, 4, 6], [0, 2, 3, 4], [0, 3, 4, 6]], 5: [[0, 2, 4, 5, 6], [0, 1, 3, 4, 6]], 6: [[0, 1, 2, 4, 5, 6], [0, 2, 3, 4, 5, 6]], 7: [[0, 1, 2, 3, 4, 5, 6]] };
const TOPN = 9, JAM_LEN = 180;
const MULT = c => 1 + Math.min(c, 60) / 20;

class Game {
  constructor() { this.state = 'idle'; this.segs = []; this.beats = []; this.bot = params.has('bot') ? parseFloat(params.get('bot')) || 1 : null; }
  start(mode, N, quick) {
    Object.assign(this, {
      mode, N, startN: N, maxN: Math.max(1, N - 1), placeN: N, chanceN: N, chance: null, missRun: 0, peekT: -1e9, score: 0, disp: 0, combo: 0, maxCombo: 0, hp: 100, streak: 0, pchain: 0,
      beats: [], queue: [], segs: [], seg: null, pending: [], ji: 0, g: 0, recent: [], changing: false,
      orb: 0, orbT: -1e9, ev: null, bag: [], sinceEv: 0, lastUsed: false, lastOn: false, cleared: false, best0: save.best[mode + save.lv] || 0, passed: false, swaps: 0, riff: [], bestRiff: [], lastMiss: null, chances: 0,
      st: { resp: 0, ok: 0, P: 0, G: 0, O: 0, miss: 0, gold: 0, nSum: 0, near: 0, none: 0, dbl: 0, dblN: 0, ch: 0, chN: 0, yaho: 0, okN: {}, dts: [] },
      state: 'play', paused: false, endBeat: null, jamStart: null, jamLeft: JAM_LEN, danger: false, visI: 0,
    });
    this.lv = save.lv; const V = this.V = LV[this.lv] || LV[1]; SP = V.sp; CI = 0.86 * Math.max(1, SP); this.top = V.top;
    this.tut = !save.tutorial && N === 1;
    snd.newRun(); snd.setDanger(false);
    this.nextT = snd.now + (quick ? 0.25 : 0.35);
    this.queue = (quick ? [1, 0] : [3, 2, 1, 0]).map(n => ({ kind: 'count', n })).concat({ kind: 'seg', N });
    fx.reset(); fx.place = placeOf(N);
  }
  tier() { const c = this.combo; return c >= SUPER ? 3 : c >= FEVER ? 2 : c >= 4 ? 1 : 0; }
  goal() { return this.lv === 0 && this.mode === 'arcade' && this.curN() === this.top; }
  curN() { return this.seg ? this.seg.N : this.N; }
  pump() {
    if (this.state !== 'play' || this.paused || !snd.ctx || snd.ctx.state !== 'running') return;
    const lim = snd.now + LOOK;
    while (!this.endBeat && this.nextT < lim) this.create();
  }
  create() {
    const t = this.nextT;
    let q = this.queue.length ? this.queue.shift() : { kind: 'card' };
    if (this.mode === 'jam' && (q.kind === 'card' || q.kind === 'seg') && this.jamStart !== null && t >= this.jamStart + JAM_LEN) { q = { kind: 'end' }; this.queue = []; }
    // a new level and a call both start on the bar line, so chords never change in the middle of a phrase
    if (q.kind === 'seg' || (q.kind === 'call' && q.n === 0)) this.g = Math.ceil(this.g / 4) * 4;
    if (q.kind === 'seg') {
      if (this.seg && this.seg.clearT === Infinity) this.seg.clearT = t;
      const keep = q.keep !== undefined ? q.keep : this.seg && this.seg.N === q.N ? this.streak : 0;
      this.seg = { N: q.N, cards: [], idx: this.segs.length, clearT: Infinity };
      this.segs.push(this.seg); this.N = q.N; this.placeN = q.N;
      this.changing = false; this.streak = keep; this.recent = []; this.ev = null; this.sinceEv = 4;
      q = { kind: 'card' };
    }
    if ((q.kind === 'rest' || q.kind === 'call' || q.kind === 'end') && this.seg && this.seg.clearT === Infinity) this.seg.clearT = t;
    const N = this.curN(), I = q.I || IV(N);
    const b = { i: this.beats.length, g: this.g++, t, due: t, I, kind: q.kind, n: q.n, lv: q.lv, mock: q.mock, sw: q.sw, seg: this.seg, sym: -1, pos: -1, need: false, target: null, ans: -1, res: null, judged: false, golden: false, tier: this.tier(), combo: this.combo };
    b.ch = chordAt(b.g, q.N || N);
    if (q.kind === 'call' || q.kind === 'resp') this.chanceBeat(b, q);
    if (q.kind === 'card') {
      if (this.jamStart === null) this.jamStart = t;
      if (this.mode === 'jam' && this.jamStart + JAM_LEN - t < 16 * I) b.tier = 3; // last spurt
      const cards = this.seg.cards, ev = this.ev && b.g >= this.ev.start && b.g < this.ev.end ? this.ev : null;
      b.ev = ev && ev.type; b.evN = ev ? b.g - ev.start : -1;
      b.sym = this.genSym(cards); b.pos = cards.length; cards.push(b);
      b.need = b.pos >= N;
      if (b.need) b.target = cards[b.pos - N];
      b.due = t + this.offAt(b.g, b.target) * I;
      b.golden = N >= 2 && b.pos >= 1 && ((b.ev === 'star' && b.evN === 0) || (!cards.slice(-5, -1).some(c => c.golden) && Math.random() < 0.07));
      b.dbl = N >= 2 && !b.golden && b.pos >= 1 && !cards.slice(-4, -1).some(c => c.dbl) && Math.random() < this.V.dbl;
      this.sinceEv++;
      this.planEvent();
    }
    if (q.kind === 'end') this.endBeat = b;
    this.beats.push(b);
    this.nextT = t + I;
    snd.beat(b);
    if (this.pending.length) { const p = this.pending; this.pending = []; for (const x of p) this.assign(x.sym, x.tau, true); }
  }
  // ---- surprises: one at a time, on a bar line, announced a beat ahead, never while you are struggling ----
  planEvent() {
    const n = this.seg.cards.length, N = this.seg.N, g = this.g;
    if (this.ev && g >= this.ev.end) this.ev = null;
    if (this.ev || this.queue.length || this.changing || N < 2 || g % 4 || n < N + 4 || this.sinceEv < 9 || this.missRun || this.combo < 3 || (this.mode === 'arcade' && this.hp <= 30)) return;
    this.sinceEv = 0;
    if (n >= 26) { this.queue = this.chanceQ(N, clamp(N + 1, 3, 5), { quiz: Math.random() < 0.5 }); this.queue.push({ kind: 'seg', N }); fx.event('bonus'); return; }
    if (!this.bag.length) { this.bag = this.V.ev.slice().sort(() => Math.random() - 0.5); if (!this.swaps) this.bag.unshift('swap'); }
    let k = this.bag.findIndex(x => x !== 'shadow' || N >= 3); if (k < 0) k = 0;
    const type = this.bag.splice(k, 1)[0];
    if (type === 'swap') { // clouds change places while no new card comes: follow them with your eyes, then with your memory
      const twice = N >= 4 || (N === 3 && this.lv >= 2); this.swaps++;
      this.queue = [0, 1, 2, 3].map(i => ({ kind: 'solo', n: i, mock: true, sw: i === 1 || (twice && i === 2) }));
    } else if (type === 'solo') this.queue = [0, 1, 2, 3].map(i => ({ kind: 'solo', n: i }));
    else this.ev = { type, start: g, end: g + (type === 'ura' ? 8 : 4) };
    fx.event(type);
  }
  // where inside its beat an answer falls: 0 = on the beat, 0.5 = off-beat
  offAt(g, target) {
    const e = this.ev; if (!e || e.type !== 'ura' || !target || target.dbl || g < e.start || g >= e.end) return 0;
    const k = g - e.start; return k === 3 || k === 5 || k === 7 ? 0.5 : 0;
  }
  // the next answer, known before its beat is scheduled (cues must appear long before the audio look-ahead)
  upcoming() {
    if (!this.seg || this.queue.length || this.changing || this.endBeat || this.state !== 'play') return null;
    const c = this.seg.cards, N = this.seg.N; if (c.length < N) return null;
    if (this.mode === 'jam' && this.jamStart !== null && this.nextT >= this.jamStart + JAM_LEN) return null;
    const target = c[c.length - N], I = IV(N);
    return { t: this.nextT, due: this.nextT + this.offAt(this.g, target) * I, I, seg: this.seg, target, need: true, judged: false };
  }
  nextSym(b) { const t = b.seg && b.seg.cards[b.pos + 1 - b.seg.N]; return t ? t.sym : -1; }
  // Two kinds of card teach nothing: one that equals its own answer (just copy the stage)
  // and one that equals its neighbour (being off by one goes unnoticed). Keep them rare.
  doSwap(b) {
    b.sw = false; const c = b.seg.cards, last = c.length - 1, N = b.seg.N, P = [];
    // the clouds still waiting for an answer: 0 is the one on the stage
    for (let i = N > 2 ? 1 : 0; i < N; i++) for (let j = i + 1; j < N; j++) P.push([i, j]);
    const good = P.filter(([i, j]) => c[last - i].sym !== c[last - j].sym), Q = good.length ? good : P; if (!Q.length || last < N - 1) return;
    const [i, j] = Q[randi(Q.length)], x = c[last - i], y = c[last - j];
    for (const k of ['sym', 'golden', 'dbl', 'ev']) { const v = x[k]; x[k] = y[k]; y[k] = v; }
    x.mv = { t: b.t, from: j, up: -1 }; y.mv = { t: b.t, from: i, up: 1 }; // what the eye sees; must always match what was swapped
    snd.swoosh();
  }
  genSym(cards) {
    const n = cards.length, N = this.seg.N, prev = n ? cards[n - 1].sym : -1, ans = n >= N ? cards[n - N].sym : -1;
    let s = randi(4);
    for (let k = 0; k < 3 && (s === prev || s === ans) && Math.random() < 0.7; k++) s = randi(4);
    if (n >= 2 && s === prev && cards[n - 2].sym === s) s = (s + 1 + randi(3)) % 4;
    return s;
  }
  // ---- call and response ----
  chanceQ(N, k, o = {}) {
    const q = []; for (const kind of ['call', 'resp']) for (let n = 0; n < 4; n++) q.push({ kind, n, N, k, I: CI, ...o });
    q.push({ kind: 'rest', lv: 'open', I: CI, N });
    return q;
  }
  chanceBeat(b, q) {
    if (q.kind === 'call' && q.n === 0) {
      const k = q.k, rs = CALLS[k], slots = rs[randi(rs.length)], syms = [];
      while (syms.length < k) { const s = randi(4), l = syms.length; if (syms[l - 1] !== s || (l > 2 && syms[l - 2] !== s && Math.random() < 0.15)) syms.push(s); }
      const quiz = q.quiz ? this.quiz(q.N, syms) : null; // may rewrite the song to fit the question
      const order = syms.map((_, i) => q.rev ? k - 1 - i : i);
      this.chance = { N: q.N, src: q, rev: !!q.rev, last: !!q.last, quiz, t: b.t, rt: b.t + 4 * b.I, end: b.t + 8 * b.I, got: 0, bad: 0, tight: 0, res: null, slots, order, notes: syms.map((sym, i) => ({ sym, slot: slots[i], t: b.t + slots[i] * b.I / 2 })) };
      this.st.chN++; this.chances++;
    }
    const C = this.chance;
    b.notes = C && q.kind === 'call' ? C.notes.filter(n => Math.floor(n.slot / 2) === q.n) : [];
  }
  // the prankster only asks after the song, so everything has to be remembered
  quiz(N, syms) {
    const p = [0, 1, 2, 3].sort(() => Math.random() - 0.5), kinds = ['gone', 'first']; if (N >= 3) kinds.push('twice'); if (N >= 4) kinds.push('before');
    let type; do type = kinds[randi(kinds.length)]; while (type === this.lastQuiz); this.lastQuiz = type;
    const k = syms.length, put = a => { for (let i = 0; i < k; i++) syms[i] = i < 3 ? a[i] : a.filter(x => x !== syms[i - 1])[randi(2)]; };
    if (type === 'gone') { put(p.slice(0, 3)); return { q: '歌わなかったのは だれ？', ans: p[3] }; }
    if (type === 'twice') { const m = Math.min(k - 1, 4), a = p.slice(0, m); syms.length = 0; syms.push(...a, a[randi(m - 1)]); return { q: '2回歌ったのは だれ？', ans: syms[m] }; }
    if (type === 'before') return { q: '最後から2番目は だれ？', ans: syms[k - 2] };
    return { q: '最初に歌ったのは だれ？', ans: syms[0] };
  }
  chanceAns() { const C = this.chance; return C.quiz ? C.quiz.ans : C.notes[C.order[C.got]].sym; }
  chordNow(tau) { const B = this.beats; for (let k = B.length - 1; k >= 0; k--) if (B[k].t <= tau + 0.1) return B[k].ch; return { r: 57, t: TONES[1] }; }
  chanceDue(C, i) { if (C.quiz) return C.rt + CI; return C.rt + C.slots[i] * CI / 2; }
  chanceTap(sym, tau) {
    const C = this.chance;
    if (C.quiz) {
      const ok = sym === C.quiz.ans, c = this.chordNow(tau); C.got = 1; C.tight = ok && tau - C.rt < 1.5 ? C.notes.length : 0; C.pick = sym;
      snd.echo(sym, c.r + 12 + c.t[sym], ok ? 1 : 0.5, ok); fx.pads[sym][ok ? 'ok' : 'bad'] = performance.now();
      if (ok) snd.yelp(); else { snd.giggle(); hap('bad'); }
      this.chanceEnd(ok); return;
    }
    const i = C.order[C.got], n = C.notes[i], c = this.chordNow(tau), tight = Math.abs(tau - this.chanceDue(C, C.got)) <= 0.12;
    C.got++;
    if (sym !== n.sym) {
      n.bad = performance.now(); C.bad++;
      snd.echo(sym, c.r + 12 + c.t[sym], 0.5); fx.pads[sym].bad = performance.now(); hap('bad');
      if (C.last) { this.chanceEnd(false); return; }
    } else {
      n.hit = performance.now(); n.tight = tight; if (tight) C.tight++;
      // hand back exactly the pitch that was sung
      snd.echo(sym, n.m || c.r + 12 + c.t[sym], 1, tight);
      this.score += (tight ? 200 : 100) * C.N;
      fx.chanceHit(C, i, tight);
    }
    if (C.got === C.notes.length) this.chanceEnd(C.bad === 0);
  }
  chanceEnd(ok) {
    const C = this.chance; if (!C || C.res !== null) return;
    C.res = ok; C.resT = performance.now();
    const ch = this.chordNow(C.end);
    if (ok) {
      const all = C.tight === C.notes.length, pts = C.notes.length * (all ? 1000 : 500); this.score += pts; this.st.ch++;
      if (this.mode === 'arcade') this.hp = C.last ? 40 : Math.min(100, this.hp + 15);
      this.lastOn = false; this.placeN = C.N;
      snd.gold(ch); hap('big');
      fx.chanceWin(pts, all, C.last, C.quiz);
    } else {
      if (C.last) { this.gameOver(); return; }
      snd.soft(ch); fx.chanceLose(C.quiz);
    }
  }
  lastCall() {
    this.lastUsed = this.lastOn = this.changing = true; this.hp = 0; this.ev = null;
    this.voidOpen();
    const N = this.seg.N;
    this.queue = [{ kind: 'rest', lv: 'last', I: 1 }, { kind: 'rest', lv: 'last', I: 1 }, ...this.chanceQ(N, clamp(N + 1, 3, 6), { last: true }), { kind: 'seg', N, keep: Math.floor(this.streak / 2) }];
    fx.lastCall();
  }
  // ---- ヤッホー！ ----
  release() {
    const lv = orbLv(this.orb); if (this.state !== 'play' || this.paused || !lv || this.chance || this.lastOn) return false;
    const N = this.curN(), pts = Math.round(ORB_PT[lv] * N * (this.tier() >= 2 ? 1.5 : 1));
    this.score += pts; this.orb = 0; this.st.yaho++; save.seen.orb++;
    if (this.mode === 'arcade') this.hp = Math.min(100, this.hp + ORB_HP[lv]);
    snd.yaho(this.chordNow(snd.heard(performance.now())), lv); hap('big', true);
    fx.yaho(lv, pts);
    return true;
  }
  addOrb(n) {
    if (this.curN() < 2) return;
    const a = orbLv(this.orb); this.orb = Math.min(16, this.orb + n); this.orbT = performance.now();
    if (orbLv(this.orb) > a) { snd.orbUp(this.chordNow(snd.heard(performance.now())), orbLv(this.orb)); fx.orbUp(orbLv(this.orb)); }
  }
  // beats that were already on their way when the level ended ask for nothing
  voidOpen() { for (const b of this.beats) if (b.need && !b.judged) { b.judged = true; b.res = 'V'; } this.pending = []; }
  // ---- input ----
  tap(sym, perf) {
    fx.press(sym);
    if (this.state !== 'play' || this.paused) return;
    const tau = snd.heard(perf) - save.set.offset / 1000, C = this.chance;
    if (C && C.res === null && tau >= C.rt - 0.25 && tau < C.end) { this.chanceTap(sym, tau); return; }
    const m = this.lastMiss;
    if (m && tau < m.t + LATE && sym === m.b.target.sym && this.nextSym(m.b) !== sym) { this.lastMiss = null; this.freeNote(sym, m.b); fx.note(m.b, 'おそい！', '#ffb0a6'); return; }
    this.assign(sym, tau, false);
  }
  freeNote(sym, b) { if (snd.ctx) snd.echo(sym, b.ch.r + 12 + b.ch.t[sym], 0.45); }
  assign(sym, tau, late) {
    const B = this.beats;
    let k = B.length - 1;
    while (k >= 0 && B[k].t - EARLY > tau) k--;
    if (k < 0) { if (!late && snd.ctx) snd.echo(sym, 69 + TONES[1][sym], 0.45); return; }
    const b = B[k], nt = b.t + b.I;
    // a hair too late, but clearly meant for this beat
    if (tau >= nt - EARLY && tau < nt + 0.06 && b.need && !b.judged && sym === b.target.sym && this.nextSym(b) !== sym) { this.answer(b, sym, tau, late); return; }
    if (b.kind === 'solo' && !late && tau < nt - EARLY) { this.score += 50; fx.soloTap(sym); snd.echo(sym, b.ch.r + 12 + b.ch.t[sym], 0.9, true); return; }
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
    if (!b.need || b.seg.N < 2 || !'PGO'.includes(b.res || '-') || b.two || sym !== b.target.sym || tau - b.tapT < 0.1) return false;
    const nt = b.t + b.I, d = Math.abs(tau - b.t - b.I / 2);
    if (!b.target.dbl) {
      if (b.due !== b.t || d > 0.12) return false;
      b.two = true; this.orb = Math.max(0, this.orb - 2); this.freeNote(sym, b); fx.note(b, '1回だよ', '#ffb0a6'); return true;
    }
    if (tau > nt - PRE && this.nextSym(b) === sym) return false;
    b.two = true;
    if (tau > nt - PRE) { this.freeNote(sym, b); return true; } // too late to count, but no reason to fail the next one
    const p = d <= 0.09, pts = Math.round(200 * b.seg.N * MULT(this.combo) * (p ? 1 : 0.6) / 10) * 10;
    this.score += pts; this.st.dbl++; this.addOrb(1);
    snd.echo(sym, b.ch.r + 12 + b.ch.t[sym], 1, true); snd.sparkle(b.ch);
    fx.second(b, pts);
    return true;
  }
  answer(b, sym, tau, late) {
    b.judged = true; b.ans = sym; b.tapT = tau;
    const N = b.seg.N, ok = sym === b.target.sym, dt = tau - b.due, ad = Math.abs(dt);
    this.st.resp++; this.st.nSum += N;
    if (!ok) { b.res = 'X'; 
      const cs = b.seg.cards, l = cs[b.pos - N - 1], r = cs[b.pos - N + 1];
      if ((l && l.sym === sym) || (r && r !== b && r.sym === sym)) this.st.near++;
      this.fail(b, sym); return;
    }
    const j = ad <= 0.075 ? 'P' : ad <= 0.15 ? 'G' : 'O';
    b.res = j; this.st.ok++; this.st[j]++; if (ad <= 0.15) this.st.dts.push(dt); this.missRun = 0; this.st.okN[N] = (this.st.okN[N] || 0) + 1; if (this.st.okN[N] >= 5) this.maxN = Math.max(this.maxN, N); if (b.target.dbl) this.st.dblN++; this.pchain = j === 'P' ? this.pchain + 1 : 0;
    this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo);
    const counts = b.seg === this.seg && !this.changing;
    if (counts) this.streak++;
    let pts = Math.round(100 * N * { P: 1, G: 0.75, O: 0.5 }[j] * MULT(this.combo) / 10) * 10;
    const gold = b.target.golden;
    if (gold) { pts += 300 * N; this.st.gold++; }
    this.score += pts;
    if (this.mode === 'arcade') this.hp = Math.min(100, this.hp + HEAL[j] * this.V.heal + (gold ? 5 : 0));
    if (!late) snd.echo(sym, b.ch.r + 12 + b.ch.t[sym], j === 'O' ? 0.75 : 1, j === 'P', b.ch, this.pchain);
    if (j === 'P') snd.sparkle(b.ch);
    if (gold) snd.gold(b.ch);
    b.target.rev = { t: performance.now(), res: j };
    fx.hit(b, j, gold, dt);
    this.addOrb(gold ? 3 : 1);
    this.riff.push({ sym, m: b.ch.r + 12 + b.ch.t[sym], r: b.ch.r, t: b.ch.t, j }); if (this.riff.length > this.bestRiff.length) this.bestRiff = this.riff.slice();
    this.recent.push(1);
    if (counts && this.streak >= NEED(N) && N < this.top) { this.levelChange(1); return; }
    if (counts && this.goal() && this.streak >= NEED(N)) { // the easy level has an end you can reach
      this.cleared = this.changing = true; this.score += 5000; this.voidOpen(); this.ev = null; this.queue = [{ kind: 'end' }]; hap('big'); return;
    }
    if (this.combo === FEVER || this.combo === SUPER || this.combo % 10 === 0) { snd.milestone(b.ch); fx.milestone(this.combo); }
  }
  fail(b, sym) {
    const free = this.tut && this.st.ok < 4; // nobody dies while learning the rule
    this.riff = []; this.combo = 0; this.streak = Math.max(0, this.streak - SLIP); this.pchain = 0; this.st.miss++; if (sym < 0) { this.st.none++; this.lastMiss = { b, t: b.t + b.I - EARLY }; }
    this.recent.push(0);
    if (this.mode === 'arcade' && !free) this.hp -= this.V.dmg * (b.pos < b.seg.N + 6 ? 0.6 : 1); // a new N is gentler for the first few beats
    if (sym < 0) snd.nope(); else snd.wrong();
    hap('bad', sym >= 0);
    b.target.rev = { t: performance.now(), res: sym < 0 ? 'M' : 'X' };
    fx.miss(b, sym, this.orb); this.orb = 0;
    if (this.mode === 'arcade' && this.hp <= 0) {
      if (!this.lastUsed && this.st.ok >= 8) this.lastCall(); else { this.hp = 0; this.gameOver(); }
      return;
    }
    // lost the thread? the wind lifts every cloud for a moment so you can get back in
    if (++this.missRun >= this.V.wind && b.seg.N >= 2) { this.missRun = 0; this.peekT = performance.now() + 250; fx.wind(); }
    if (b.seg === this.seg && !this.changing && this.seg.N > 1) {
      const r = this.recent.slice(-7);
      if (r.length >= 5 && r.filter(x => !x).length >= 4) this.levelChange(-1);
    }
  }
  levelChange(d) {
    const N2 = clamp(this.seg.N + d, 1, this.top), r = chordAt(0, N2);
    this.changing = true; this.streak = d > 0 ? NEED(this.seg.N) : 0; this.recent = []; this.ev = null;
    this.voidOpen();
    if (d < 0) {
      this.queue = [{ kind: 'rest', lv: 'down' }, { kind: 'rest', lv: 'down2' }, { kind: 'seg', N: N2, keep: Math.floor(NEED(N2) / 2) }];
      snd.soft(r); fx.levelDown(N2); return;
    }
    this.maxN = Math.max(this.maxN, N2);
    if (this.mode === 'arcade') { this.hp = Math.min(100, this.hp + 15); this.score += 1000 * N2; }
    const lead = N2 >= 5 ? [{ kind: 'rest', lv: 'up' }, { kind: 'rest', lv: 'up2' }] : [{ kind: 'rest', lv: 'up1' }];
    // climbing back to a level already opened goes straight in
    const fresh = N2 > this.chanceN, quiz = fresh && N2 >= 2 && (this.chances === 1 || (this.chances > 1 && Math.random() < 0.45)), rev = fresh && !quiz && this.chances > 0 && Math.random() < this.V.rev, k = clamp(N2 + 1, 3, 7);
    this.queue = fresh ? [...lead, ...this.chanceQ(N2, quiz ? clamp(N2 + 1, 4, 5) : rev ? clamp(k - 1, 3, 4) : k, { rev, quiz }), { kind: 'seg', N: N2 }] : [...lead, { kind: 'seg', N: N2 }];
    this.chanceN = Math.max(this.chanceN, N2);
    snd.jingle(r); hap('big'); fx.levelUp(N2, fresh);
  }
  // ---- per frame ----
  update(pnow) {
    if (this.state !== 'play' || this.paused) return;
    const now = snd.heard(pnow), nj = now - save.set.offset / 1000, B = this.beats; // nj: the clock taps are judged on
    if (this.bot !== null) {
      if (this.orb >= 8) this.release();
      for (const b of B.slice(-4)) if (b.res && b.need && b.target.dbl && !b.two && now >= b.t + b.I / 2) { fx.press(b.target.sym); this.second(b, b.target.sym, now); }
      for (let k = this.ji; k < B.length; k++) {
        const b = B[k]; if (!b.need || b.judged) continue;
        if (b.botT === undefined) b.botT = b.due + rand(-0.06, 0.09);
        if (now >= b.botT) { const s = Math.random() < this.bot ? b.target.sym : (b.target.sym + 1 + randi(3)) % 4; fx.press(s); this.assign(s, b.botT, false); if (this.state !== 'play') return; }
      }
    }
    for (const b of B.slice(-5)) if (b.sw && now >= b.t) this.doSwap(b);
    if (this.best0 && !this.passed && this.score > this.best0 && !this.lastOn && !fx.ann) { this.passed = true; snd.gold(this.chordNow(now)); hap('big'); fx.best(); }
    const C = this.chance;
    if (C) {
      if (this.bot !== null && C.res === null && now >= this.chanceDue(C, C.got)) { const a = this.chanceAns(), s = Math.random() < this.bot ? a : (a + 1) % 4; fx.press(s); this.chanceTap(s, now); if (this.state !== 'play') return; }
      if (C.res === null && nj >= C.end - 0.1) { this.chanceEnd(false); if (this.state !== 'play') return; }
      if (now >= C.end) this.chance = null;
    }
    while (this.ji < B.length) {
      const b = B[this.ji];
      if (nj < b.t + b.I - EARLY) break;
      this.ji++;
      if (b.need && !b.judged) {
        b.judged = true; b.res = 'M'; this.st.resp++; this.st.nSum += b.seg.N;
        this.fail(b, -1);
        if (this.state !== 'play') return;
      }
    }
    const dg = this.mode === 'arcade' && this.hp <= 30 && !this.lastOn;
    if (dg !== this.danger) { this.danger = dg; snd.setDanger(dg); }
    if (this.endBeat && now >= this.endBeat.t + 0.9) this.finish();
  }
  pause() {
    if (this.state !== 'play' || this.paused) return;
    this.paused = true;
    if (this.jamStart !== null) this.jamLeft = Math.min(this.jamLeft, this.jamStart + JAM_LEN - snd.now);
    try { snd.ctx.suspend(); } catch (e) {}
    ui.open('pause');
  }
  resume() {
    if (!this.paused) return;
    const now = snd.now, B = this.beats, C = this.chance;
    const qs = this.queue.find(q => q.kind === 'seg'), N = qs ? qs.N : this.curN(), last = B[B.length - 1];
    const mid = last && (last.kind === 'card' || last.kind === 'solo') && !this.changing;
    snd.newRun(); this.danger = false;
    while (B.length && B[B.length - 1].t > now - 0.02) {
      const b = B.pop(); this.g--;
      if (b.pos >= 0 && b.seg) b.seg.cards.pop();
      if (b === this.endBeat) this.endBeat = null;
    }
    this.voidOpen(); this.ji = B.length;
    if (this.seg && this.seg.clearT === Infinity) this.seg.clearT = now;
    // the clouds are gone after a break, so pausing must not be a way out of a hard beat
    if (mid) { this.streak = 0; this.orb = 0; this.combo >>= 1; }
    this.nextT = now + 0.3;
    if (this.jamStart !== null) this.jamStart = this.nextT + 3 * IV(N) + this.jamLeft - JAM_LEN;
    // an unfinished call is sung again, not lost
    const seg = qs || { kind: 'seg', N }, k = this.queue.findIndex(q => q.kind === 'call' && q.n === 0);
    let rest = [seg];
    if (C && C.res === null) { rest = [...this.chanceQ(C.N, C.src.k, { rev: C.rev, last: C.last, quiz: !!C.quiz }), seg]; this.st.chN--; } else if (k >= 0) rest = this.queue.slice(k);
    this.chance = null; this.ev = null;
    this.queue = [{ kind: 'count', n: 3 }, { kind: 'count', n: 2 }, { kind: 'count', n: 1 }, ...rest];
    this.paused = false;
    snd.resume();
  }
  gameOver() {
    this.state = 'over';
    snd.over(); hap('big');
    fx.gameOver(this.maxN);
    setTimeout(() => ui.result(this.result()), 1200);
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
    const key = this.mode + this.lv, prev = save.best[key] || 0, isNew = this.score > prev;
    if (isNew) save.best[key] = this.score;
    save.bestN = Math.max(save.bestN, this.maxN); save.plays++;
    if ((st.okN[2] || 0) >= 3 || this.startN > 1) save.tutorial = true;
    const avgN = st.resp ? st.nSum / st.resp : this.maxN;
    if (st.resp >= 5) { save.hist.push([Math.round(avgN * 100) / 100, Math.round(acc * 100), this.maxN]); save.hist = save.hist.slice(-20); }
    const ds = st.dts.slice().sort((a, b) => a - b), med = ds.length >= 12 ? clamp(Math.round(ds[ds.length >> 1] * 200) * 5, -60, 60) : 0;
    const lastN = this.curN(), left = NEED(lastN) - this.streak;
    persist();
    return { st, lag: Math.abs(med) >= 40 ? med : 0, close: this.mode === 'arcade' && lastN < this.top && !this.changing && left <= 5 ? `あと${left}回正解で「${lastN + 1}つ前」だった！` : '', mode: this.mode, riff: this.bestRiff.slice(-16), lv: this.lv, startN: this.startN, score: this.score, isNew, maxN: this.maxN, cleared: this.cleared, combo: this.maxCombo, acc, perfect: st.P, gold: st.gold, avgN };
  }
}
const game = new Game();

/* =========================================================
   Effects state (particles, texts, flashes)
   ========================================================= */
const fx = {
  P: [], T: [], rings: [], pads: [0, 1, 2, 3].map(() => ({ press: -1e9, ok: -1e9, bad: -1e9 })),
  shake: 0, flash: { c: '#fff', a: 0 }, ann: null, comboT: -1e9, beams: [], hops: [], kick: 0, kickT: -1e9, yahoT: -1e9, yahoLv: 0, dim: 0, place: 0, wipe: null, fevT: -1e9, fev: 0, sup: 0, over: 0, crowd: [], leavers: [], lastBeatT: -1e9,
  reset() { this.P = []; this.T = []; this.rings = []; this.ann = null; this.shake = 0; this.flash.a = 0; this.crowd = []; this.leavers = []; this.beams = []; this.hops = []; this.wipe = null; this.dim = 0; },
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
  // where a card is on screen right now (it may still be sliding when an early tap lands)
  at(b) { const t = b.target; return t && t.px !== undefined ? { x: t.px, y: t.py, sz: t.psz } : slotPos(b.seg.N, b.seg.N); },
  beam(sym, x, y, w) { const r = L.pads[sym]; this.beams.push({ x0: r.x + r.w / 2, y0: L.conTop + 8, x1: x, y1: y, w, c: CH[sym].c, t0: performance.now() }); },
  punch(px) { if (RM) return; this.kick = px; this.kickT = performance.now(); },
  // the mountains answer, exactly when the sound comes back
  answerBack(n, I, amp = 8) { const now = performance.now(); for (let k = 0; k < n; k++) this.hops.push({ t0: now + (k + 1) * I * 375, a: amp * 0.62 ** k }); },
  hit(b, j, gold, dt) {
    const p = this.at(b), C = CH[b.target.sym], tier = game.tier(), pw = j === 'P' ? 1 : j === 'G' ? 0.6 : 0.3;
    this.beam(b.target.sym, p.x, p.y, [7, 10, 14, 19][tier] * (0.4 + 0.6 * pw));
    this.punch([2, 4, 6, 9][tier] * pw);
    b.target.hold = [25, 40, 55, 70][tier] * pw / 1000;
    for (let k = 0, n = Math.round([4, 6, 9, 12][tier] * (0.4 + 0.6 * pw)); k < n; k++) { // thrown from the outline outwards, so the happy face stays clear
      const a = TAU * k / n + rand(-0.2, 0.2); this.burst(p.x + Math.cos(a) * p.sz * 0.6, p.y + Math.sin(a) * p.sz * 0.6, 1, [k % 2 ? C.c : j === 'P' ? YEL : WHITE], { dir: a, spread: 0.2, sp: 260 + tier * 70, size: 6 + tier, shape: j === 'P' && k % 3 === 0 ? 's' : 'n', grav: 300, life: 0.7 });
    }
    this.ring(p.x, p.y, p.sz * 0.5, p.sz * (1.2 + tier * 0.18), j === 'P' ? YEL : WHITE, 0.35, 5 + tier * 1.5);
    if (j === 'P') this.answerBack(tier < 2 ? 1 : tier, b.I);
    const lab = { P: 'PERFECT', G: 'GREAT', O: 'GOOD' }[j], col = { P: YEL, G: '#7ff0c0', O: CREAM }[j];
    const ty = p.y - p.sz * 0.82, tx = clamp(p.x, L.left + 88, L.right - 88);
    if (gold) {
      this.burst(p.x, p.y, 24, [GOLD, '#fff3a8', WHITE], { sp: 420, size: 8, shape: 'r', grav: 520, life: 1.2 });
      this.text('GOLD!', tx, ty, GOLD, 26, 1.0, game.curN() >= 2 ? 'こだま玉 +3' : '');
      this.flash = { c: GOLD, a: 0.2 };
    } else this.text(game.tut ? 'せいかい！' : lab, tx, ty, col, (j === 'P' ? 22 : 18) + tier, 0.6, j === 'P' || game.tut ? null : dt < 0 ? 'はやい' : 'おそい');
    this.pads[b.target.sym].ok = performance.now(); this.join(b.target.sym, p.x, p.y);
    this.comboT = performance.now();
  },
  orbUp(lv) { this.ring(L.cx, L.stageY, L.stageSz * 0.4, L.stageSz * 0.95, ['', WHITE, GOLD, '#8df6ff'][lv], 0.45, 6 + lv * 2); },
  yaho(lv, pts) {
    const now = performance.now(), c = ['', WHITE, GOLD, '#8df6ff'][lv]; this.yahoT = now; this.yahoLv = lv;
    this.announce('ヤッホー！', '+' + fmt(pts), c, { dur: 1.1, size: 30 + lv * 5, low: true });
    // the shout crosses the valley and comes back smaller each time
    const I = IV(game.curN()); for (let k = 0; k < lv; k++) setTimeout(() => { if (scene === 'play') this.text('ヤッホー', L.cx + (k % 2 ? 1 : -1) * L.pw * 0.31, L.stageY - L.stageSz * (0.1 + k * 0.12), CREAM, 17 - k * 2, 0.7); }, (k + 1) * I * 375);
    for (let k = 0; k < 1 + lv; k++) setTimeout(() => this.ring(L.cx, L.stageY, L.stageSz * 0.4, L.stageSz * (1.6 + lv * 0.5), c, 0.7, 7), k * 90);
    this.answerBack(lv, I, 10 + lv * 5); this.punch(5 + lv * 3);
    this.burst(L.cx, L.stageY, 12 * lv, [c, WHITE, YEL], { sp: 420 + lv * 80, size: 8, shape: lv > 1 ? 's' : 'c', grav: 60, life: 0.9, drag: 2 });
    if (lv === 3) { this.confetti(30); this.flash = { c, a: 0.3 }; }
  },
  event(type) {
    if (type === 'swap') snd.giggle();
    const E = { swap: ['モックのいたずら！', '雲が入れかわるよ。目で追って！', '#c9b6ff'], solo: ['ドラムソロ！', 'おぼえたまま、好きに叩け', '#8df6ff'], ura: ['ウラ拍タイム！', '輪が重なるのを待って叩く', YEL], hush: ['しーっ…', '音が消えるよ', CREAM], star: ['ながれ星！', '王冠の子がくる', GOLD], shadow: ['かげ絵！', '形と声でおぼえよう', CREAM], bonus: ['やまびこチャンス！', '', YEL] }[type];
    this.announce(E[0], E[1], E[2], { dur: 1.7, size: 27, low: true });
    if (type === 'star') { const y = L.hudBot + 10; for (let i = 0; i < 26; i++) setTimeout(() => this.burst(L.right - i * L.pw / 26, y + i * 3, 2, [GOLD, WHITE], { sp: 60, size: 7, shape: 's', grav: 30, life: 0.7 }), i * 14); }
  },
  soloTap(sym) {
    const r = L.pads[sym], tier = game.tier(), x = r.x + r.w / 2, y = L.stageY + rand(-0.7, 0.4) * L.stageSz;
    this.beam(sym, x, y, 16); this.burst(x, y, 9, [CH[sym].c, YEL, WHITE], { sp: 380, size: 8, shape: 'n', grav: 380, life: 0.8 }); this.ring(x, y, 8, 70, CH[sym].c, 0.35, 8);
    this.pads[sym].ok = performance.now(); this.punch(3 + tier); this.answerBack(1, 0.98, 6);
  },
  lastCall() { this.announce('ラストコール！', '全部返せたら復活', '#ff9b8e', { dur: 2, size: 36 }); this.shake = RM ? 0 : 8; },
  // everyone you call back comes down to dance beside the stage
  join(sym, x, y) { if (this.crowd.length < 16) this.crowd.push({ sym, x, y, t0: performance.now() }); },
  scatter() {
    const now = performance.now();
    this.crowd.forEach((m, i) => { const p = crowdPos(i); this.leavers.push({ sym: m.sym, x: p.x, y: p.y, z: p.z, d: p.x < L.cx ? -1 : 1, t0: now + i * 18 }); });
    this.crowd = [];
  },
  note(b, s, c, sub) { const p = this.at(b); this.text(s, clamp(p.x, L.left + 88, L.right - 88), p.y - p.sz * 0.82, c, 19, 0.7, sub); },
  second(b, pts) {
    const p = this.at(b), C = CH[b.target.sym]; this.beam(b.target.sym, p.x, p.y, 14); this.punch(5);
    this.burst(p.x, p.y, 14, [C.c, YEL, WHITE], { sp: 380, size: 7, shape: 'n', grav: 380, life: 0.8 });
    this.ring(p.x, p.y, p.sz * 0.4, p.sz * 1.7, C.c, 0.4, 8);
    this.note(b, 'ダブル!', '#8df6ff', '+' + fmt(pts));
    this.pads[b.target.sym].ok = performance.now();
  },
  wind() { this.announceLow('風がふいた！', '雲の中が見えるよ'); for (let i = 0; i < 18; i++) this.burst(L.left - 10 - i * 8, L.cloudY + rand(-40, 40), 1, [WHITE], { dir: 0, spread: 0.1, sp: 900, size: 5, grav: 0, life: 0.8, drag: 0.4 }); },
  announceLow(s, sub) { this.announce(s, sub, CREAM, { dur: 1.3, size: 26, low: true }); },
  chanceHit(C, i, tight) {
    const p = chancePos(i, C.notes.length), c = CH[C.notes[i].sym];
    this.beam(C.notes[i].sym, p.x, p.y, tight ? 14 : 8); this.punch(tight ? 5 : 2);
    this.burst(p.x, p.y, tight ? 10 : 5, [c.c, YEL, WHITE], { sp: 300, size: 6, shape: 'n', grav: 380, life: 0.7 });
    this.ring(p.x, p.y, p.z * 0.5, p.z * 1.2, YEL);
    if (tight) this.text('ぴったり', p.x, p.y - p.z * 0.75, YEL, 14, 0.5);
    this.pads[C.notes[i].sym].ok = performance.now();
    this.join(C.notes[i].sym, p.x, p.y); this.spot = p;
  },
  best() { this.announce('ベスト更新！', 'まだまだのびる！', GOLD, { dur: 1.4, size: 36, low: true }); this.confetti(35); this.flash = { c: GOLD, a: 0.25 }; this.answerBack(3, 0.98, 14); },
  chanceWin(pts, all, last, quiz) {
    this.announce(quiz ? (all ? '早おし大正解！' : '大正解！') : last ? '復活！' : all ? 'ぴったり大こだま！' : '大こだま！', '+' + fmt(pts), YEL, { dur: 1.7, size: 40, low: true });
    this.flash = { c: GOLD, a: 0.3 }; this.confetti(35); this.answerBack(3, 0.98, 12); this.punch(9);
  },
  chanceLose(quiz) { this.announce(quiz ? 'ひっかかった！' : 'ズコッ', quiz ? `こたえは「${CH[quiz.ans].n}」` : '本番はこれから！', CREAM, { dur: 1.2, size: 30, low: true }); },
  confetti(n) {
    for (const side of [0, 1]) this.burst(side ? W + 10 : -10, H * 0.75, n, CH.map(x => x.c).concat([WHITE, YEL]),
      { dir: side ? -Math.PI * 0.62 : -Math.PI * 0.38, spread: 0.35, sp: 900, size: 8, shape: 'r', grav: 700, life: 1.6, drag: 1.2 });
  },
  miss(b, sym, orb) {
    this.scatter();
    const p = this.at(b);
    this.text(sym < 0 ? 'MISS' : 'ちがう!', clamp(p.x, L.left + 88, L.right - 88), p.y - p.sz * 0.82, '#ffb0a6', 20, 0.7);
    this.pads[b.target.sym].ok = performance.now() + 120;
    if (orb >= ORB[0]) { this.burst(L.cx, L.stageY, 14, [WHITE, '#8df6ff'], { sp: 300, size: 7, grav: 420, life: 0.6 }); this.text('パリン…', L.cx + L.stageSz * 0.7, L.stageY - L.stageSz * 0.3, '#bfe9ff', 16, 0.8); }
    if (sym < 0) return; // stay quiet: the next character is about to appear
    this.pads[sym].bad = performance.now();
    this.shake = RM ? 0 : 5; this.flash = { c: '#ff3b30', a: 0.16 };
  },
  milestone(c) {
    if (c === FEVER) { this.fevT = performance.now(); this.announce('FEVER!!', '山もうたいだす', YEL, { dur: 1.2, size: 38, low: true }); this.answerBack(2, 0.98, 14); }
    else if (c === SUPER) { this.announce('SUPER FEVER!!', 'とまらない！', '#8df6ff', { dur: 1.3, size: 32, low: true }); this.flash = { c: '#8df6ff', a: 0.35 }; this.confetti(30); this.answerBack(3, 0.98, 18); }
    else { this.text(c + ' COMBO!', L.cx, L.comboY - 36, YEL, 22, 0.9); this.burst(L.cx, L.comboY, 14, CH.map(x => x.c), { sp: 300, size: 7, shape: 'r', grav: 600, life: 0.9 }); }
  },
  levelUp(N, fresh) {
    this.announce('LEVEL UP!', fresh ? '次の場所の声をきこう' : `${N}つ前へ！`, YEL, { dur: 1.1, size: 40 });
  },
  levelDown(N) { this.announce('ひと息', `${N}つ前にもどって立て直そう`, CREAM, { size: 40 }); },
  gameOver(N) {
    this.announce('GAME OVER', `最後の答えはこうだった`, '#ff7b6e', { dur: 1.6, size: 40, low: true }); this.shake = RM ? 0 : 14;
    const seg = game.seg; if (!seg) return;
    const now = performance.now(); let k = 0;
    for (let j = seg.cards.length - 1; j >= 0 && j >= seg.cards.length - seg.N - 2; j--) { const c = seg.cards[j]; if (!c.rev) c.rev = { t: now + 200 + 90 * k++, res: 'S' }; }
  },
  finish() {
    this.announce(game.cleared ? 'クリア！' : 'FINISH!', game.cleared ? 'ぜんぶ思い出せた！' : 'おつかれさま', YEL, { dur: 2 });
    this.confetti(45);
  },
};

/* =========================================================
   Layout & drawing
   ========================================================= */
const cv = $('cv'), g = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, L = {}, MTS = [], SPARK = [];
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
  L.yb = { x: left + pw - 116, y: L.comboY - 28, w: 106, h: 42 };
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
  // [far base, far height, peaks, near base, near height]: a different skyline for each place
  MTS = [[0.05, 1.25, 130, 0.42, 0.75], [0.3, 0.5, 210, 0.5, 0.28], [0.05, 1.0, 95, 0.4, 0.85], [0.15, 0.8, 160, 0.45, 0.6], [0.0, 1.5, 180, 0.42, 0.5], [0.1, 1.1, 110, 0.45, 0.4], [0.05, 0.9, 200, 0.4, 0.95], [0.0, 1.0, 85, 0.45, 0.45], [0.35, 0.35, 90, 0.52, 0.3]]
    .map(([a, b, c, d, e]) => [range(a, b, Math.max(3, Math.round(W / c))), range(d, e, Math.max(3, Math.round(W / (c * 1.3))))]);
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
// a character: o = {sq, mouth, mood:'happy'|'dizzy'|'huh', blink, wink, crown, a, rot, sil}
function creature(c, id, x, y, z, o = {}) {
  if (!(z > 0.5)) return;
  const C = CH[id], sq = o.sq || 1, lw = Math.max(2, z * 0.065), foot = z * (C.s === 'circle' ? 0.5 : 0.45);
  c.save(); c.translate(x, y + foot); if (sq !== 1) c.scale(sq, 1 / sq); c.translate(0, -foot); if (o.rot) c.rotate(o.rot); if (o.a !== undefined) c.globalAlpha *= o.a; // squashes onto its feet
  bodyPath(c, C.s, z);
  if (o.sil) { c.fillStyle = INK; c.fill(); c.lineWidth = lw; c.strokeStyle = CREAM; c.lineJoin = 'round'; c.stroke(); c.restore(); return; }
  c.fillStyle = C.c; c.fill();
  c.save(); c.clip();
  c.save(); c.globalAlpha *= 0.33; c.fillStyle = C.d; c.beginPath(); c.ellipse(z * 0.18, z * 0.5, z * 0.75, z * 0.36, 0, 0, TAU); c.fill(); c.restore();
  c.globalAlpha *= 0.5; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(C.s === 'circle' || C.s === 'square' ? -z * 0.2 : -z * 0.09, C.s === 'star' ? -z * 0.2 : -z * 0.25, z * 0.1, z * 0.055, -0.6, 0, TAU); c.fill(); c.restore();
  bodyPath(c, C.s, z); c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  const fy = C.s === 'tri' ? z * 0.14 : C.s === 'star' ? z * 0.07 : 0, ex = C.s === 'star' ? z * 0.1 : z * 0.15;
  face(c, ex, fy, z, o, lw, id);
  if (o.crown) crown(c, 0, C.s === 'circle' ? -z * 0.44 : -z * 0.42, z);
  c.restore();
}
// each one moves the way it sounds. a = seconds since it last sang, I = beat length
function act(id, a, I) {
  if (RM) return { dx: 0, dy: 0, rot: 0, sq: 1 + 0.12 * Math.exp(-a * 9) };
  const h = I / 2, ph = (a % h) / h, late = a > 0.45;
  if (id === 0) { // ポン bounces twice, then keeps hopping
    const up = a < 0.26 ? 34 * Math.sin(a / 0.26 * Math.PI) : a < 0.42 ? 13 * Math.sin((a - 0.26) / 0.16 * Math.PI) : late ? 6 * Math.abs(Math.sin(ph * Math.PI)) : 0;
    return { dx: 0, dy: -up, rot: 0, sq: 1 + 0.26 * Math.exp(-a * 22) + 0.2 * Math.exp(-(((a - 0.27) / 0.03) ** 2)) };
  }
  if (id === 1) return { dx: 0, dy: 0, rot: a < 0.06 ? -0.24 : a < 0.24 ? 0.24 : late ? (Math.floor(a / h) % 2 ? 0.13 : -0.13) : 0, sq: a < 0.06 ? 1.15 : a < 0.12 ? 0.9 : 1 }; // ピコ clicks between two poses
  if (id === 2) return { dx: late ? 5 * Math.sin(a * 3) : 0, dy: 0, rot: 0, sq: 1 + 0.36 * (1 - eOut(clamp(a / 0.28, 0, 1))) + (late ? 0.03 * Math.sin(a * 6) : 0) }; // ドン lands like a drum
  const k = clamp(a / 0.36, 0, 1); return { dx: 0, dy: -16 * Math.sin(k * Math.PI), rot: k < 1 ? TAU * eOut(k) : 0.09 * Math.sin(a * 5), sq: 1, wink: a > 0.4 && a < 0.75 }; // キラ twirls and winks
}
function face(c, ex, fy, z, o, lw, id) {
  const er = z * (id === 1 ? 0.082 : id === 2 ? 0.056 : 0.062), ey = fy - z * 0.05, mood = o.mood;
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
      if (o.wink && sx > 0) { c.lineWidth = lw * 0.85; c.beginPath(); c.arc(ex, ey + er * 0.5, er, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); continue; }
      c.fillStyle = INK; c.beginPath(); c.ellipse(sx * ex, ey, er, er * 1.25, 0, 0, TAU); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(sx * ex - er * 0.3, ey - er * 0.45, er * 0.36, 0, TAU); c.fill();
      if (id === 2) { c.fillStyle = CH[2].c; c.fillRect(sx * ex - er * 1.3, ey - er * 1.5, er * 2.6, er * 1.15); c.lineWidth = lw * 0.7; c.beginPath(); c.moveTo(sx * ex - er * 1.3, ey - er * 0.35); c.lineTo(sx * ex + er * 1.3, ey - er * 0.35); c.stroke(); } // sleepy lids
      if (id === 3) { c.lineWidth = lw * 0.55; c.beginPath(); c.moveTo(sx * (ex + er * 0.9), ey - er * 0.35); c.lineTo(sx * (ex + er * 1.75), ey - er * 0.75); c.moveTo(sx * (ex + er * 0.95), ey + er * 0.1); c.lineTo(sx * (ex + er * 1.75), ey + er * 0.1); c.stroke(); } // lashes
    }
  }
  c.fillStyle = 'rgba(255,80,120,0.33)';
  for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(sx * (ex + z * 0.1), ey + z * 0.1, z * 0.06, z * 0.035, 0, 0, TAU); c.fill(); }
  const my = ey + z * 0.13, m = (o.mouth || 0) * (id === 0 ? 1.45 : id === 2 ? 0.7 : 1) + (mood === 'huh' ? 0.25 : 0);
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
// モック, the prankster cloud: horns, slanted eyes and far too many teeth
function mock(c, x, y, z, o = {}) {
  if (!(z > 0.5)) return; const lw = Math.max(2, z * 0.055), cry = o.mood === 'cry', lol = o.mood === 'laugh', sq = o.sq || 1;
  c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); c.scale(sq, 1 / sq); if (o.a !== undefined) c.globalAlpha *= o.a;
  c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round';
  for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * z * 0.1, -z * 0.36); c.quadraticCurveTo(d * z * 0.16, -z * 0.56, d * z * 0.32, -z * 0.6); c.quadraticCurveTo(d * z * 0.3, -z * 0.42, d * z * 0.26, -z * 0.28); c.closePath(); c.fillStyle = YEL; c.fill(); c.stroke(); }
  c.fillStyle = INK; for (const [bx, by, br] of CLOUD) { c.beginPath(); c.arc(bx * z, by * z, br * z + lw, 0, TAU); c.fill(); }
  c.fillStyle = '#9a7bff'; for (const [bx, by, br] of CLOUD) { c.beginPath(); c.arc(bx * z, by * z, br * z, 0, TAU); c.fill(); }
  c.fillStyle = 'rgba(40,10,110,0.22)'; c.beginPath(); c.ellipse(0, z * 0.3, z * 0.42, z * 0.09, 0, 0, TAU); c.fill();
  for (const d of [-1, 1]) {
    const ex = d * z * 0.15, ey = -z * 0.06;
    if (cry || lol) { c.beginPath(); c.moveTo(ex + d * z * 0.07, ey - z * 0.06); c.lineTo(ex - d * z * 0.05, ey); c.lineTo(ex + d * z * 0.07, ey + z * 0.06); c.stroke(); continue; }
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(ex, ey, z * 0.1, z * 0.105, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.arc(ex + (o.look || 0) * z * 0.045, ey + z * 0.025, z * 0.042, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(ex - z * 0.13, ey - z * (d < 0 ? 0.13 : 0.03)); c.lineTo(ex + z * 0.13, ey - z * (d < 0 ? 0.03 : 0.13)); c.stroke();
  }
  const my = z * 0.12;
  if (cry) { c.fillStyle = INK; c.beginPath(); c.ellipse(0, my + z * 0.07, z * 0.1, z * 0.09, 0, 0, TAU); c.fill(); }
  else { const open = z * (lol ? 0.24 : 0.19), lips = () => { c.beginPath(); c.moveTo(-z * 0.23, my); c.quadraticCurveTo(0, my + z * 0.07, z * 0.23, my); c.quadraticCurveTo(z * 0.14, my + open, 0, my + open); c.quadraticCurveTo(-z * 0.14, my + open, -z * 0.23, my); }; lips(); c.fillStyle = '#fff'; c.fill(); c.save(); c.clip(); c.lineWidth = lw * 0.6; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * z * 0.08, my - z * 0.02); c.lineTo(i * z * 0.075, my + z * 0.25); c.stroke(); } c.restore(); c.lineWidth = lw; lips(); c.stroke(); }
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
function drawCrowd(pnow, bp, vnow) {
  const now = pnow, ya = (now - fx.yahoT) / 1000, half = beatPhase(vnow);
  for (const row of [0, 1]) fx.crowd.forEach((m, i) => {
    if ((i >> 3) !== row) return;
    const p = crowdPos(i), k = clamp((now - m.t0 - 180) / 420, 0, 1); if (now < m.t0 + 180) return;
    const e = eOut(k), wave = ya > i * 0.02 && ya < 0.5 + i * 0.02 ? Math.sin((ya - i * 0.02) / 0.5 * Math.PI) * (14 + 14 * fx.yahoLv) : 0;
    const amp = p.z * (0.25 + 0.35 * fx.fev); let hop = 0, rot = 0, sx = 1;
    if (k >= 1 && !RM) { // everyone dances in their own way
      if (m.sym === 0) hop = bp * amp * 1.3;
      else if (m.sym === 1) { hop = bp * amp * 0.5; rot = half < 0.5 ? -0.22 : 0.22; }
      else if (m.sym === 2) { sx = 1 + bp * 0.25; rot = Math.sin(now / 300 + i) * 0.1; }
      else { hop = bp * amp; rot = fx.fev > 0.5 ? half * TAU : Math.sin(now / 220 + i) * 0.25; }
    }
    const x = lerp(m.x, p.x, e), y = lerp(m.y, p.y, k * k) - Math.sin(k * Math.PI) * 40 - hop - wave, z = p.z * 1.39;
    g.save(); g.translate(x, y); g.rotate(k < 1 ? k * TAU : rot); g.scale(sx, 1 / sx); g.drawImage(sprite(m.sym, true), -z / 2, -z / 2, z, z); g.restore();
  });
  fx.leavers = fx.leavers.filter(m => {
    const t = (now - m.t0) / 1000, D = m.big ? 0.65 : 0.8; if (t > D) return false; const k = Math.max(0, t), u = k / D, z = m.z * 1.39;
    let x = m.x + m.d * k * 260, y = m.y - Math.sin(Math.min(1, k * 2) * Math.PI) * 34 + k * k * 120, rot = m.d * k * 7, sq = 1;
    if (m.big) { // the one you missed leaves in character
      x = m.x - 14 * u; y = m.y; rot = 0;
      if (m.sym === 0) { x = m.x - k * 170; y = m.y + 260 * k * k; rot = -k * 9; }
      else if (m.sym === 1) { y = m.y + Math.floor(u * 6) / 6 * 90; rot = (Math.floor(u * 6) % 2 ? 1 : -1) * 0.3; }
      else if (m.sym === 2) { const f = clamp(u * 2.5, 0, 1); y = m.y + 70 * f * f; sq = f === 1 ? 1 + 0.5 * Math.exp(-(u - 0.4) * 9) : 1; }
      else { y = m.y - 10 * Math.sin(Math.min(1, u * 2) * Math.PI) + 60 * u * u; rot = -1.5 * eOut(clamp(u * 1.6, 0, 1)); }
    }
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(sq, 1 / sq); g.globalAlpha = 1 - u ** 2; g.drawImage(sprite(m.sym, false), -z / 2, -z / 2, z, z); g.restore();
    return true;
  });
}

// ---- world ----
// one living thing per place, kept off the cloud row and the stage
function drawDecor(pi, pnow, bp, sy, unit, hillTop) {
  const t = pnow / 1000, still = RM ? 0 : 1; g.save();
  if (pi === 1) { // light on the lagoon
    g.fillStyle = 'rgba(255,240,205,0.3)'; for (let i = 0; i < 6; i++) { const w = unit * (0.95 - i * 0.1), y = sy + unit * (0.3 + i * 0.075); rr(g, L.cx - w / 2 + Math.sin(t * 1.3 + i * 1.9) * 10 * still, y, w * (1 + bp * 0.1), 4, 2); g.fill(); }
  } else if (pi === 2) { // windows lighting up along the ridge, one after another
    for (let i = 0; i < 14; i++) { const x = ((i * 0.618) % 1) * W, on = still ? (Math.floor(t * 2) + i) % 4 : 0; g.fillStyle = on ? 'rgba(255,214,120,0.75)' : '#fff3c4'; const z = on ? 4 : 5 + bp * 2; g.fillRect(x, hillTop - 6 - ((i * 37) % 26), z, z * 1.3); }
  } else if (pi === 3) { // firs leaning with the beat
    for (const [x, h] of [[0.02, 1.5], [0.12, 1.05], [0.22, 0.75], [0.78, 0.8], [0.89, 1.15], [0.99, 1.45]]) { const H1 = unit * h * 0.8; g.save(); g.translate(x * W, hillTop + unit * 0.3); g.rotate(Math.sin(t * 1.6 + x * 9) * 0.03 * still + bp * 0.02); g.fillStyle = 'rgba(5,40,28,0.85)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(0, -H1 * (1 - k * 0.24)); g.lineTo(H1 * (0.14 + k * 0.07), -H1 * (0.55 - k * 0.24)); g.lineTo(-H1 * (0.14 + k * 0.07), -H1 * (0.55 - k * 0.24)); g.fill(); } g.fillRect(-3, -H1 * 0.1, 6, H1 * 0.1); g.restore(); }
  } else if (pi === 4) { // snow
    g.fillStyle = 'rgba(255,255,255,0.75)'; for (let i = 0; i < 34; i++) { const v = 16 + (i % 5) * 8, y = ((i * 97 + t * v * still) % (hillTop + 60)), x = (i * 61.8 + Math.sin(t + i) * 14) % W; g.beginPath(); g.arc(x, y, 1.5 + (i % 3), 0, TAU); g.fill(); }
  } else if (pi === 5) { // petals riding up the wind
    for (let i = 0; i < 20; i++) { const x = (i * 83 + t * (22 + i % 4 * 9) * still) % (W + 40) - 20, y = (i * 53) % (hillTop) + Math.sin(t * 1.4 + i) * 12; g.save(); g.translate(x, y); g.rotate(t + i); g.fillStyle = i % 2 ? 'rgba(255,190,225,0.8)' : 'rgba(255,225,240,0.75)'; g.beginPath(); g.ellipse(0, 0, 5, 2.8, 0, 0, TAU); g.fill(); g.restore(); }
  } else if (pi === 6) { // rain, and ripples on the beat
    g.strokeStyle = 'rgba(210,238,255,0.4)'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 40; i++) { const y = (i * 71 + t * 460 * still) % (hillTop + 30), x = (i * 47.3 - y * 0.12 + W) % W; g.moveTo(x, y); g.lineTo(x - 2.5, y + 14); } g.stroke();
  } else if (pi === 7) { // paper lanterns drifting up
    for (let i = 0; i < 11; i++) { const y = hillTop - ((i * 71 + t * (9 + i % 3 * 4) * still) % hillTop), x = ((i * 0.618) % 1) * W + Math.sin(t * 0.7 + i) * 9, z = 5 + (i % 3) * 2; g.fillStyle = `rgba(255,205,110,${0.12 + bp * 0.1})`; g.beginPath(); g.arc(x, y, z * 2.4, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,214,130,0.9)'; rr(g, x - z * 0.7, y - z, z * 1.4, z * 2, z * 0.6); g.fill(); }
  } else if (pi === 8) { // a ringed planet behind the sun
    const x = L.left + L.pw * 0.86, y = sy - unit * 1.35, z = unit * 0.2 * (1 + bp * 0.06); g.fillStyle = '#c9a6ff'; g.beginPath(); g.arc(x, y, z, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,220,250,0.85)'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, z * 1.8, z * 0.45, -0.35, 0, TAU); g.stroke();
  } else { // birds over the first mountains
    g.strokeStyle = 'rgba(20,26,58,0.55)'; g.lineWidth = 2; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const x = (i * 34 + t * 13 * still) % (W + 80) - 40, y = sy - unit * 0.75 + (i % 2) * 14 + i * 6, f = 4 + 3 * Math.sin(t * 7 + i); g.beginPath(); g.moveTo(x - 8, y - f); g.quadraticCurveTo(x - 3, y - 2, x, y); g.quadraticCurveTo(x + 3, y - 2, x + 8, y - f); g.stroke(); }
  }
  g.restore();
}
function hopAt(pnow, delay) { let y = 0; for (const h of fx.hops) { const a = (pnow - h.t0 - delay) / 1000; if (a > 0 && a < 0.28) y -= h.a * Math.sin(a / 0.28 * Math.PI); } return RM ? 0 : y; }
function drawWorld(pal, pnow, bp, sy, unit, hillTop, pi = 0, rays = 1) {
  const MT = MTS[pi];
  const sk = g.createLinearGradient(0, 0, 0, sy + unit);
  sk.addColorStop(0, pal.top); sk.addColorStop(1, pal.hor);
  g.fillStyle = sk; g.fillRect(-20, -20, W + 40, H + 40);
  const sunY = sy - unit * 0.18, sunR = unit * 0.98 * (1 + 0.035 * bp);
  if (fx.fev > 0.02) {
    g.save(); g.translate(L.cx, sunY); g.rotate(pnow / 1000 * 0.25); g.globalAlpha = 0.2 * fx.fev * rays; g.fillStyle = fx.sup > 0.5 ? '#8df6ff' : '#fff6d8';
    for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, Math.max(W, H), i * TAU / 14, i * TAU / 14 + TAU / 28); g.closePath(); g.fill(); }
    g.restore();
  }
  g.fillStyle = pal.sun; g.beginPath(); g.arc(L.cx, sunY, sunR, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(L.cx, sunY, sunR * 0.78, 0, TAU); g.fill();
  g.fillStyle = CREAM;
  for (const s of SPARK) { const k = 0.5 + 0.5 * Math.sin(pnow / 700 + s.p); const y = s.y * (sy - unit * 1.3); if (y < 10) continue; g.globalAlpha = 0.25 + 0.6 * k; star4(g, s.x, y, s.s * (1 + bp * 0.6) * (0.7 + k * 0.5)); }
  g.globalAlpha = 1;
  for (let li = 0; li < MT.length; li++) {
    const pts = MT[li], hop = hopAt(pnow, li * 70);
    g.save(); g.translate(0, hop);
    g.fillStyle = li ? pal.m2 : pal.m1; g.beginPath(); g.moveTo(-90, H);
    for (const [x, y] of pts) g.lineTo(x, sy + unit * y);
    g.lineTo(W + 90, H + 30); g.lineTo(-90, H + 30); g.closePath(); g.fill();
    if (li || pi === 1 || pi === 7) { g.restore(); continue; }
    g.fillStyle = 'rgba(255,248,236,0.88)';
    for (let i = 1; i < pts.length - 1; i += 2) {
      const P = pts[i], A = pts[i - 1], B = pts[i + 1], py = sy + unit * P[1], ay = sy + unit * A[1], by = sy + unit * B[1], h = unit * 0.17;
      const fa = Math.min(0.45, h / Math.max(1, ay - py)), fb = Math.min(0.45, h / Math.max(1, by - py));
      const lx = lerp(P[0], A[0], fa), ly = lerp(py, ay, fa), rx = lerp(P[0], B[0], fb), ry = lerp(py, by, fb);
      g.beginPath(); g.moveTo(P[0], py); g.lineTo(rx, ry);
      g.lineTo(lerp(rx, lx, 0.3), lerp(ry, ly, 0.3) - h * 0.28); g.lineTo(lerp(rx, lx, 0.5), lerp(ry, ly, 0.5) + h * 0.04);
      g.lineTo(lerp(rx, lx, 0.7), lerp(ry, ly, 0.7) - h * 0.28); g.lineTo(lx, ly); g.closePath(); g.fill();
    }
    g.restore();
  }
  drawDecor(pi, pnow, bp, sy, unit, hillTop);
  g.fillStyle = pal.m3; g.beginPath(); g.ellipse(L.cx, hillTop + unit * 0.55, L.pw * 0.62, unit * 0.55, 0, Math.PI, TAU); g.fill();
  g.fillRect(0, hillTop + unit * 0.5, W, H);
  g.beginPath(); g.moveTo(-10, hillTop + unit * 0.75); g.quadraticCurveTo(W * 0.15, hillTop + unit * 0.3, W * 0.3, hillTop + unit * 0.6); g.lineTo(W * 0.7, hillTop + unit * 0.6); g.quadraticCurveTo(W * 0.85, hillTop + unit * 0.3, W + 10, hillTop + unit * 0.75); g.lineTo(W + 10, H); g.lineTo(-10, H); g.fill();
}

// ---- title cast ----
const cast = [0, 1, 2, 3].map(() => ({ jump: -1e9, x: 0, y: 0, z: 0 }));
function drawTitle(pnow) {
  const z = L.tSz, gap = z * 1.25, x0 = L.cx - gap * 1.5, base = L.tStageY, beat = pnow / 1000 * (100 / 60);
  for (let i = 0; i < 4; i++) {
    const hop = 0, jt = (pnow - cast[i].jump) / 1000;
    const extra = jt < 0.5 ? Math.sin(jt / 0.5 * Math.PI) * z * 0.9 : 0;
    const ac = act(i, ((beat / 2 + i * 0.25) % 1) * 1.2, 1.2), x = x0 + i * gap, y = base + ac.dy * z / 90 - extra;
    cast[i].x = x; cast[i].y = y; cast[i].z = z;
    g.fillStyle = 'rgba(10,14,50,0.25)'; g.beginPath(); g.ellipse(x, base + z * 0.52, z * 0.42 * (1 - hop * 0.3), z * 0.08, 0, 0, TAU); g.fill();
    creature(g, i, x, y, z, { sq: ac.sq, rot: ac.rot + (jt < 0.5 ? jt * 2 * TAU : 0), wink: ac.wink, blink: blinkAt(i, pnow), mouth: jt < 0.35 ? 1 - jt / 0.35 : clamp(1 - ((beat / 2 + i * 0.25) % 1) * 3, 0, 0.8) });
  }
}

// ---- play scene ----
let HINT = null, AIM = null;
// the answer that is due next, and how much help a newcomer still gets with it
function aimBeat(vnow) {
  const G = game; if (G.state !== 'play' || G.chance) return null;
  for (let k = G.ji; k < G.beats.length; k++) { const x = G.beats[k]; if (x.need && !x.judged) return x; }
  const u = G.upcoming(); return u && u.t - vnow < u.I ? u : null;
}
function helpFor(b) { // 0..1: how visible the answer is inside its cloud
  if (!b || !game.tut) return 0; const N = b.seg.N, ok = game.st.okN[N] || 0;
  return N === 1 ? (ok < 2 ? 0.95 : ok < 4 ? 0.5 : 0) : N === 2 ? (ok < 3 ? 0.55 : 0) : 0;
}
function drawOrb(vnow, pnow, bp) { const G = game; if (G.curN() >= 2 && !G.chance && G.orb) orbAt(G.orb, G.orbT, pnow, bp); }
// the shout has a real button: it fills up, then lights up
function drawYaho(n, orbT, pnow, bp) {
  const r = L.yb, lv = orbLv(n), pop = Math.exp(-(pnow - orbT) / 110) * 0.1 + (lv ? bp * 0.03 * lv : 0), c = ['#fff1d6', '#fff8ec', GOLD, '#8df6ff'][lv], h = r.h - 5;
  g.save(); g.translate(r.x + r.w / 2, r.y + r.h / 2); g.scale(1 + pop, 1 + pop); g.translate(-r.w / 2, -r.h / 2); if (!lv) g.globalAlpha = 0.72;
  rr(g, 0, 5, r.w, h, 15); g.fillStyle = INK; g.fill();
  rr(g, 0, 0, r.w, h, 15); g.fillStyle = lv ? c : '#5a6390'; g.fill();
  if (!lv) { g.save(); g.clip(); g.fillStyle = '#9aa4d8'; g.fillRect(0, 0, r.w * n / ORB[0], h); g.restore(); }
  g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
  txt('ヤッホー！', r.w / 2, lv ? 13 : h / 2 + 1, 15, lv ? INK : CREAM, lv ? { st: null } : { lw: 4 });
  if (lv) txt(['', '★☆☆', '★★☆', '★★★'][lv], r.w / 2, 28, 11, INK, { st: null });
  g.restore();
}
const inYaho = (x, y) => { const r = L.yb; return x > r.x - 8 && x < r.x + r.w + 10 && y > r.y - 8 && y < r.y + r.h + 6; };
function orbAt(n, orbT, pnow, bp) {
  const lv = orbLv(n), R0 = L.stageSz * (0.6 + 0.02 * n), c = ['255,248,236', '255,248,236', '255,216,77', '141,246,255'][lv], pop = Math.exp(-(pnow - orbT) / 110) * 0.08;
  const rad = R0 * (1 + pop + bp * 0.02 * lv), gr = g.createRadialGradient(L.cx, L.stageY, rad * 0.5, L.cx, L.stageY, rad);
  gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(1, `rgba(${c},${0.2 + 0.14 * lv})`); g.fillStyle = gr; g.beginPath(); g.arc(L.cx, L.stageY, rad, 0, TAU); g.fill();
  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) { // sixteen beads; the three big ones are where the shout gets stronger
    const a = -Math.PI / 2 + (i + 1) / 16 * TAU, big = ORB.includes(i + 1), on = i < n; g.beginPath(); g.arc(L.cx + Math.cos(a) * rad, L.stageY + Math.sin(a) * rad, (big ? 7 : 4) * (on ? 1 + pop * 3 : 0.8), 0, TAU);
    g.fillStyle = on ? `rgb(${c})` : 'rgba(255,248,236,0.28)'; g.fill(); if (on || big) { g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); }
  }
}
function drawBeams(pnow) {
  fx.beams = fx.beams.filter(b => {
    const k = (pnow - b.t0) / 130; if (k >= 1) return false; const e = eOut(k), x = lerp(b.x0, b.x1, e), y = lerp(b.y0, b.y1, e), w = b.w * (1 - k * 0.6);
    g.lineCap = 'round'; for (const [c, q] of [[INK, w + 6], [b.c, w], ['#fff', w * 0.4]]) { g.strokeStyle = c; g.lineWidth = q; g.beginPath(); g.moveTo(x, y); g.lineTo(b.x1, b.y1); g.stroke(); }
    return true;
  });
}
function drawPlay(vnow, pnow, bp, ky) {
  const G = game;
  AIM = aimBeat(vnow); HINT = AIM && G.tut && AIM.seg.N === 1 && (G.st.okN[1] || 0) < 3 ? AIM : null;
  g.save(); g.translate(0, ky);
  drawCrowd(pnow, bp, vnow);
  g.fillStyle = 'rgba(10,14,50,0.22)'; g.beginPath(); g.ellipse(L.cx, L.stageY + L.stageSz * 0.53, L.stageSz * 0.45, L.stageSz * 0.09, 0, 0, TAU); g.fill();
  drawOrb(vnow, pnow, bp);
  drawBeams(pnow);
  for (const seg of G.segs.slice(-2)) drawSeg(seg, vnow, pnow);
  drawChance(vnow, pnow);
  drawTarget(vnow, pnow);
  g.restore();
  drawCount(vnow);
  drawConsole(); drawPads(vnow, pnow);
  drawHUD(vnow, pnow);
  drawCombo(pnow);
  if (game.curN() >= 2 && game.orb && !game.chance && !game.lastOn && game.state === 'play') drawYaho(game.orb, game.orbT, pnow, bp);
  drawHint(vnow, pnow);
}
function drawChance(vnow, pnow) {
  const C = game.chance; if (!C || vnow < C.t - 0.05) return;
  const n = C.notes.length, resp = vnow >= C.rt - 0.25, out = clamp((vnow - C.end + 0.35) / 0.3, 0, 1);
  g.save(); g.globalAlpha = 1 - out;
  let cur = null; const next = C.order[C.got];
  C.notes.forEach((q, i) => {
    const p = chancePos(i, n), sung = vnow >= q.t;
    if (!resp && sung) cur = q;
    if (q.hit) { const k = eBack(clamp((pnow - q.hit) / 160, 0, 1)); creature(g, q.sym, p.x, p.y, p.z * 0.92 * k, { mood: 'happy' }); return; }
    if (C.quiz && C.res !== null) { const k = eBack(clamp((pnow - C.resT - i * 60) / 180, 0, 1)); creature(g, q.sym, p.x, p.y, p.z * 0.9 * k, { mood: q.sym === C.quiz.ans ? 'happy' : null }); return; }
    if (q.bad || C.res === false) { creature(g, q.sym, p.x, p.y, p.z * 0.85, { mood: 'dizzy' }); return; }
    if (sung) cloud(g, p.x, p.y, p.z * eBack(clamp((vnow - q.t) / 0.2, 0, 1)), { blink: blinkAt(i, pnow) });
    else { g.beginPath(); g.arc(p.x, p.y, p.z * 0.16, 0, TAU); g.fillStyle = 'rgba(255,248,236,0.45)'; g.fill(); }
    if (resp && i === next && !C.quiz) {
      const d = game.chanceDue(C, C.got) - vnow, R0 = p.z * 0.62; g.strokeStyle = YEL; g.lineWidth = 4;
      g.beginPath(); g.arc(p.x, p.y, R0 * (1 + clamp(d / 0.5, 0, 1)), 0, TAU); g.stroke();
    }
  });
  if (C.quiz) { // the host
    const z = L.stageSz * 0.9, a = (pnow - C.resT) / 1000;
    if (C.res === null && !resp) mock(g, L.right - z * 0.36, L.stageY - L.stageSz * 0.35 + Math.sin(pnow / 200) * 5, z * 0.62, { look: -1, rot: -0.1 });
    if (C.res === null && resp) {
      const k = eBack(clamp((vnow - C.rt + 0.25) / 0.25, 0, 1)), left = clamp((C.end - vnow) / (C.end - C.rt), 0, 1), w = Math.min(L.pw - 28, 330), h = 46, x = L.cx - w / 2, y = L.stageY + L.stageSz * 0.42;
      mock(g, L.cx, L.stageY - L.stageSz * 0.12, z * k, { rot: Math.sin(pnow / 180) * 0.08, sq: 1 + 0.05 * Math.sin(pnow / 90) });
      rr(g, x, y + 5, w, h, 16); g.fillStyle = INK; g.fill(); rr(g, x, y, w, h, 16); g.fillStyle = CREAM; g.fill();
      g.save(); g.clip(); g.fillStyle = left > 0.35 ? '#c9b6ff' : '#ff9b8e'; g.fillRect(x, y + h - 8, w * left, 8); g.restore(); rr(g, x, y, w, h, 16); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
      txt(C.quiz.q, L.cx, y + h / 2 - 3, 20, INK, { st: null });
    }
    if (C.res === true) mock(g, L.cx + a * a * 260, L.stageY - L.stageSz * 0.12 - a * 420, z * 0.9, { mood: 'cry', rot: a * 11, a: 1 - clamp(a - 0.7, 0, 1) }); // sent flying
    if (C.res === false) { mock(g, L.cx, L.stageY - L.stageSz * 0.62 + Math.abs(Math.sin(pnow / 90)) * -10, z * 0.8, { mood: 'laugh' }); }
  }
  if (C.res === null && !(C.quiz && resp)) {
    if (cur) { const a = vnow - cur.t, A = act(cur.sym, a, CI); creature(g, cur.sym, L.cx + A.dx, L.stageY + A.dy * L.stageSz / 110, L.stageSz, { mouth: clamp(1 - a / 0.3, 0, 1), sq: A.sq, rot: A.rot, wink: A.wink }); }
    else if (resp) txt(C.rev ? 'うしろから！' : 'きみの番！', L.cx, L.stageY, C.rev ? 32 : 38, YEL, { lw: 9 });
    pill(L.cx, L.stageY + L.stageSz * 0.5 + 20, resp ? `${C.rev ? '逆の順' : '同じ順'}でタップ！ ${C.got}/${n}` : C.quiz ? 'モックのクイズ！ よく聞いておぼえて' : C.rev ? 'よく聞いて…こんどは逆から返すよ' : 'よく聞いて、順番をおぼえて！', 13, resp ? YEL : CREAM, INK);
  } else if (C.res !== null) { // all four take the stage: a wave of their own moves, or a pratfall
    const a = (pnow - C.resT) / 1000, sp = Math.min(L.pw * 0.22, L.stageSz * 0.7), z = L.stageSz * 0.62;
    for (let i = 0; i < 4; i++) {
      const x = L.cx + (i - 1.5) * sp, k = a - i * 0.07; if (k < 0) continue;
      if (C.res) { const A = act(i, k % 0.86, 0.86), j = k > 0.3 ? Math.abs(Math.sin(k * 7)) * 18 : 0; creature(g, i, x, L.stageY + z * 0.25 + A.dy * 0.6 - j, z * eBack(clamp(k / 0.2, 0, 1)), { mood: 'happy', mouth: 0.9, rot: A.rot, sq: A.sq }); }
      else { const f = clamp(k / 0.2, 0, 1); creature(g, i, x, L.stageY + z * 0.3, z, { mood: 'dizzy', rot: (i % 2 ? 1 : -1) * 1.45 * f * f }); }
    }
  }
  g.restore();
}
function drawSeg(seg, vnow, pnow) {
  const cards = seg.cards; if (!cards.length) return;
  let Li = -1; for (let k = cards.length - 1; k >= 0; k--) if (cards[k].t <= vnow) { Li = k; break; }
  if (Li < 0) return;
  const N = seg.N, e = eOut(clamp((vnow - cards[Li].t) / MOVE, 0, 1));
  let bt = null; for (let k = game.beats.length - 1; k >= 0; k--) if (game.beats[k].t <= vnow) { bt = game.beats[k]; break; }
  const solo = bt && bt.kind === 'solo' ? clamp((vnow - bt.t) / 0.2 + bt.n, 0, 1) : 0;
  let ca = 1, cs = 1;
  if (vnow >= seg.clearT) {
    const cp = clamp((vnow - seg.clearT) / 0.4, 0, 1); if (cp >= 1) return;
    ca = 1 - cp; cs = 1 + cp * 0.5;
    if (!seg.clearFx) { seg.clearFx = 1; for (let j = Math.max(0, Li - N); j <= Li; j++) { const p = slotPos(Li - j, N); fx.burst(p.x, p.y, 7, [WHITE, CREAM], { sp: 150, size: 8, grav: -40, life: 0.5, drag: 3 }); } }
  }
  for (let j = Math.max(0, Li - N - 1); j <= Li; j++) drawCard(cards[j], Li - j, e, N, vnow, pnow, ca, cs, solo);
  if (solo && bt.mock && ca === 1) { drawMock(bt, vnow, pnow); if (!fx.ann) pill(L.cx - 36, L.stageY + L.stageSz * 0.5 + 20, '動きを目で追って！', 13, '#c9b6ff', INK); }
}
// where a cloud is while the prankster drags it across; null when it is at rest
function swapPos(c, s, N, vnow) {
  if (!c.mv) return null; const k = clamp((vnow - c.mv.t) / 0.62, 0, 1); if (k >= 1) return null;
  const A = slotPos(c.mv.from, N), B = slotPos(s, N), q = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2, hump = Math.sin(k * Math.PI) * c.mv.up, far = !s || !c.mv.from;
  return { x: lerp(A.x, B.x, q) + (far ? hump * 46 : 0), y: lerp(A.y, B.y, q) + (far ? 0 : hump * 40), z: lerp(c.mv.from ? A.sz : A.sz * 0.95, s ? B.sz : B.sz * 0.95, q) };
}
function drawMock(bt, vnow, pnow) {
  const a = vnow - bt.t + bt.n * bt.I, end = 4 * bt.I, k = eOut(clamp(a / 0.5, 0, 1)), out = clamp((a - end + 0.7) / 0.6, 0, 1), y = (L.cloudY + L.stageY) / 2 - 6, z = L.stageSz * 0.62;
  const x = lerp(L.right + z, L.cx + L.pw * 0.34, k) + out * out * (L.pw * 0.4), jig = RM ? 0 : Math.sin(pnow / 70) * 4;
  mock(g, x, y + jig - out * 60, z, { mood: bt.n === 3 ? 'laugh' : null, look: -1, rot: Math.sin(pnow / 160) * 0.12, sq: 1 + 0.12 * Math.exp(-(vnow - bt.t) * 8) });
}
function drawCard(c, s, e, N, vnow, pnow, ca, cs, solo) {
  const to = slotPos(s, N), from = slotPos(s - 1, N);
  const x = lerp(from.x, to.x, e);
  let y = lerp(from.y, to.y, e) - Math.sin(Math.PI * e) * (s === 1 ? L.stageSz * 0.45 : s > N ? 0 : 14);
  const rev = c.rev, sil = c.ev === 'shadow'; c.px = x; c.py = y; c.psz = to.sz;
  if (s === 0) {
    const age = vnow - c.t, pop = 0.8 + 0.2 * eBack(clamp(age / 0.12, 0, 1));
    if (solo) { const w = swapPos(c, s, N, vnow); cloud(g, w ? w.x : to.x, w ? w.y : to.y, w ? w.z : L.stageSz * lerp(0.6, 0.95, solo), { a: ca, gold: c.golden, blink: blinkAt(c.i, pnow) }); return; }
    const a2 = c.dbl && age > c.I / 2 ? age - c.I / 2 : age, A = act(c.sym, a2, c.I), k = L.stageSz / 110;
    creature(g, c.sym, to.x + A.dx * k, to.y + A.dy * k, L.stageSz * pop * cs, { sq: A.sq, rot: A.rot, wink: A.wink, sil, mouth: clamp(1 - a2 / 0.38, 0, 1), crown: c.golden, a: ca, blink: age > 0.8 && blinkAt(c.i, pnow) });
    if (c.dbl && ca > 0.5) {
      g.save(); g.translate(to.x + L.stageSz * 0.55, to.y - L.stageSz * 0.42); g.rotate(0.15); const bz = 1 + 0.35 * Math.exp(-a2 * 8); g.scale(bz, bz); pill(0, 0, '×2', 17, '#8df6ff', INK); g.restore();
      if (save.seen.dbl < 4) { if (!c.told) { c.told = 1; save.seen.dbl++; } }
    }
    if (c.told && !fx.ann) pill(to.x, to.y + L.stageSz * 0.5 + 20, '2回歌う子は、2回タップ！', 13, '#8df6ff', INK);
    else if (c.pos < N && ca > 0.5 && !HINT) pill(to.x, to.y + L.stageSz * 0.5 + 20, game.tut ? 'おぼえて！ このあと雲に隠れるよ' : 'おぼえて！', 13, CREAM, INK);
    return;
  }
  if (s === 1 && e < 0.5) { const k = e / 0.5; creature(g, c.sym, x, y, lerp(L.stageSz, to.sz * 0.8, k), { a: ca, crown: c.golden, sil }); return; }
  let z = to.sz; if (s === 1) z *= lerp(0.6, 1, eBack((e - 0.5) / 0.5));
  if (s > N) {
    if (rev && (rev.res === 'X' || rev.res === 'M' || rev.res === 'S')) { if (!c.fell && rev.res !== 'S') { c.fell = 1; fx.leavers.push({ big: 1, sym: c.sym, x: from.x, y: from.y, z: from.sz * 0.85, t0: pnow }); } return; }
    if (rev) return;
    cloud(g, x, y, z, { a: (1 - e) * ca, gold: c.golden }); return;
  }
  const w = swapPos(c, s, N, vnow); if (w) { cloud(g, w.x, w.y, w.z, { a: ca, gold: c.golden }); return; }
  if (rev && pnow >= rev.t) { drawRevealed(c, x, y, to.sz, pnow, ca); return; }
  const pk = (pnow - game.peekT) / 1000, peek = pk > 0 && pk < 1.5 ? Math.min(1, pk / 0.2, (1.5 - pk) / 0.35) : AIM && AIM.target === c ? helpFor(AIM) : 0;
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
  // hit-stop: only the one you called freezes, wide-eyed, while the music runs on
  const hold = c.hold || 0;
  if (rt < hold) { creature(g, c.sym, x, y, z * 1.05, { sq: 1.3, mood: 'happy', mouth: 1, a: ca, crown: c.golden }); return; }
  const k = clamp((rt - hold) / 0.18, 0, 1), fade = clamp((rt - 0.36) / 0.25, 0, 1); if (fade >= 1) return;
  creature(g, c.sym, x, y - eOut(k) * 12, z * (0.8 + 0.35 * eBack(k)) * (1 + fade * 0.4), { mood: 'happy', mouth: 1 - fade, a: ca * (1 - fade), crown: c.golden });
}
function drawTarget(vnow, pnow) {
  const G = game, seg = G.seg; if (!seg || vnow >= seg.clearT || G.state !== 'play' || G.chance) return;
  const first = seg.cards[0]; if (!first || first.t > vnow + 1.2) return;
  const N = seg.N, p = slotPos(N, N), R = p.sz * 0.62;
  g.save(); g.translate(p.x, p.y); g.rotate(pnow / 1000 * 1.1); g.setLineDash([R * 0.34, R * 0.24]); g.lineWidth = 3; g.strokeStyle = YEL;
  g.beginPath(); g.arc(0, 0, R * 1.2, 0, TAU); g.stroke(); g.restore();
  pill(p.x, p.y + p.sz * 0.66 + 12, `${N}つ前`, 12, YEL, INK);
  const up = G.upcoming(), L0 = G.beats.filter((b, i) => i > G.beats.length - 4 && b.need && b.seg === seg); if (up) L0.push(up);
  for (const b of L0) {
    const d = b.due - vnow, win = b.I * 0.8, off = b.due > b.t, col = off ? '255,216,77' : '255,255,255';
    if (d > 0 && d < win && !b.judged) {
      const q = d / win; g.strokeStyle = `rgba(${col},${(1 - q) * 0.95})`; g.lineWidth = 4 + (1 - q) * 2;
      g.beginPath(); g.arc(p.x, p.y, R * (1.12 + q * 1.9), 0, TAU); g.stroke();
      if (off) pill(p.x, p.y - p.sz * 0.85, 'ウラ！', 13, YEL, INK);
    } else if (d <= 0 && d > -b.I * 0.7 && !b.judged) {
      const q = clamp(-d / 0.12, 0, 1); g.strokeStyle = `rgba(${col},${1 - q * 0.6})`; g.lineWidth = 6 - q * 3;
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
    const no = bt < 0.45 ? Math.sin(bt / 0.45 * TAU * 2.5) * 0.24 * (1 - bt / 0.45) : 0; // "え、ぼく？"
    if (bt < 0.6) pill(r.x + r.w / 2, r.y + 14, 'え、ぼく？', 10, CREAM, INK);
    creature(g, i, r.x + sx + r.w / 2, r.y + dy + h * 0.5, z, { sq: 1 + 0.22 * press, rot: no, mouth: press, mood: ot >= 0 && ot < 0.3 ? 'happy' : bt < 0.6 ? 'huh' : null, blink: blinkAt(i + 7, pnow) });
  }
}
function drawHUD(vnow, pnow) {
  const G = game, l = L.left + 16, r = L.right - 16, y0 = L.top;
  G.disp += (G.score - G.disp) * 0.18; if (Math.abs(G.score - G.disp) < 1) G.disp = G.score;
  const pw = pill(L.cx, y0 + 22, G.lastOn ? 'ラスト' : G.chance ? 'チャンス！' : `${G.curN()}つ前の子`, 18, CREAM, INK), sc = fmt(G.disp);
  g.font = `400 23px ${FD}`; const avail = L.cx - pw / 2 - 10 - l, sw = g.measureText(sc).width;
  const near = G.best0 && (G.passed || G.score > G.best0 * 0.5), lab = !near ? 'スコア' : G.passed || G.disp >= G.best0 ? '★ベスト更新中' : `あと${fmt(Math.max(0, G.best0 - G.disp))}でベスト`; // chase yourself
  g.font = `800 11px ${FB}`; txt(lab, l, y0 + 9, Math.min(11, 11 * (avail + 6) / g.measureText(lab).width), near ? GOLD : CREAM, { al: 'left', f: FB, w: 800, st: near ? INK : null, lw: 3 });
  txt(sc, l, y0 + 30, sw > avail ? Math.max(12, 23 * avail / sw) : 23, CREAM, { al: 'left', lw: 5 });
  const by = y0 + 54, bh = 14;
  if (G.mode === 'arcade') {
    const x1 = l + 24, w = r - x1, hp = clamp(G.hp / 100, 0, 1);
    heart(l + 8, by + bh / 2, 9, G.hp <= 30 && Math.sin(pnow / 120) > 0);
    rr(g, x1, by, w, bh, 7); g.fillStyle = 'rgba(10,14,50,0.45)'; g.fill();
    if (hp > 0) { rr(g, x1, by, Math.max(bh, w * hp), bh, 7); g.fillStyle = hp > 0.5 ? '#33d39a' : hp > 0.3 ? YEL : '#ff5a4e'; g.fill(); }
    rr(g, x1, by, w, bh, 7); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
  } else {
    const left = G.jamStart === null ? JAM_LEN : clamp(Math.min(G.jamStart + JAM_LEN - vnow, G.jamLeft), 0, JAM_LEN);
    const m = Math.floor(left / 60), s = Math.floor(left % 60);
    txt(`${m}:${String(s).padStart(2, '0')}`, l, by + bh / 2, 13, CREAM, { al: 'left', lw: 4 });
    const x1 = l + 44, w = r - x1;
    rr(g, x1, by, w, bh, 7); g.fillStyle = 'rgba(10,14,50,0.45)'; g.fill();
    rr(g, x1, by, Math.max(bh, w * left / JAM_LEN), bh, 7); g.fillStyle = '#9fd8ff'; g.fill();
    rr(g, x1, by, w, bh, 7); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
  }
  const N = G.curN(), need = NEED(N), py = y0 + 80, sp = Math.min(17, (L.pw - 150) / need), x0 = L.cx - sp * (need - 1) / 2 + 22;
  if (N < G.top || G.goal()) {
    const close = !G.changing && G.streak >= need - 3, pr = close ? 1 + 0.35 * beatPulse(vnow, pnow) : 1;
    txt(close ? 'あと' + (need - G.streak) : G.goal() ? 'クリアまで' : 'つぎまで', x0 - 13, py, close ? 12 : 10, close ? YEL : CREAM, { al: 'right', f: FB, w: 800, st: close ? INK : null, lw: 3 });
    for (let i = 0; i < need; i++) {
      const on = i < G.streak || G.changing;
      g.beginPath(); g.arc(x0 + i * sp, py, (on ? 6 : 5) * (on ? pr : 1), 0, TAU); g.fillStyle = on ? YEL : 'rgba(10,14,50,0.45)'; g.fill();
      g.lineWidth = 2; g.strokeStyle = on ? INK : 'rgba(255,241,214,0.6)'; g.stroke();
    }
  }
}
function heart(x, y, s, blink) {
  g.save(); g.fillStyle = CREAM; g.beginPath(); g.arc(x, y, s * 1.45, 0, TAU); g.fill(); g.restore();
  g.save(); g.translate(x, y); g.beginPath(); g.moveTo(0, s * 0.85); g.bezierCurveTo(-s * 1.4, -s * 0.1, -s * 0.6, -s * 1.1, 0, -s * 0.35); g.bezierCurveTo(s * 0.6, -s * 1.1, s * 1.4, -s * 0.1, 0, s * 0.85);
  g.fillStyle = blink ? '#fff' : '#ff5a4e'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); g.restore();
}
function drawCombo(pnow) {
  const c = game.combo; if (c < 3 || game.state !== 'play' || (fx.ann && fx.ann.low)) return;
  const k = clamp((pnow - fx.comboT) / 150, 0, 1), s = 1 + 0.3 * (1 - eOut(k)), hot = game.tier() >= 2;
  g.save(); g.translate(L.cx - (game.curN() >= 2 ? 42 : 0), L.comboY); g.scale(s, s); // leaves room for the shout button
  txt(String(c), -4, 2, 36, hot ? YEL : CREAM, { al: 'right', lw: 7 });
  txt('COMBO', 4, -8, 13, CREAM, { al: 'left', lw: 4 });
  txt('×' + MULT(c).toFixed(1), 4, 11, 14, YEL, { al: 'left', lw: 4 });
  g.restore();
}
function drawHint(vnow, pnow) {
  if (!HINT && !game.tut && save.seen.orb < 3 && orbLv(game.orb) && !game.chance && game.state === 'play' && !fx.ann) { pill(L.cx - 46, L.stageY + L.stageSz * 0.5 + 20, orbLv(game.orb) < 2 ? '光がたまった！ →' : 'ミスする前に！ →', 13, '#8df6ff', INK); lesson.arrow(L.yb.x + L.yb.w / 2, L.yb.y - 6, pnow); }
  const b = HINT; if (!b) return;
  const i = b.target.sym, r = L.pads[i], bob = Math.sin(pnow / 110) * 5;
  rr(g, r.x - 5, r.y - 5, r.w + 10, r.h + 4, 22); g.lineWidth = 4 + 2 * Math.sin(pnow / 110); g.strokeStyle = YEL; g.stroke();
  g.save(); g.translate(r.x + r.w / 2, r.y - 10 + bob);
  g.beginPath(); g.moveTo(-13, -16); g.lineTo(13, -16); g.lineTo(0, 0); g.closePath(); g.fillStyle = YEL; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
  g.restore();
  pill(L.cx, L.stageY + L.stageSz * 0.5 + 20, 'ひとつ前の子をタップ！', 14, YEL, INK);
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
      g.save(); g.globalAlpha = 1 - f; g.translate(L.cx, a.low ? L.comboY - (a.sub ? a.size * 0.42 + 4 : 4) : L.stageY - L.stageSz * 0.15); g.rotate(-0.06); g.scale(k, k);
      g.font = `400 ${a.size}px ${FD}`; const fit = Math.min(1, (L.pw - 34) / g.measureText(a.s).width); g.scale(fit, fit);
      txt(a.s, 0, 0, a.size, a.c, { lw: 10 });
      if (a.sub) txt(a.sub, 0, a.size * 0.9, 17, CREAM, { lw: 5 });
      g.restore();
    }
  }
}

/* =========================================================
   Practice: the rule, one idea at a time. Nothing moves on until you answer.
   ========================================================= */
const lesson = {
  STEPS: [{ N: 0, need: 3 }, { N: 1, need: 4 }, { N: 2, need: 4 }, { yaho: 1, need: 1 }, { ring: 1, N: 1, need: 3 }],
  i: 0, cards: [], mode: null,
  begin(mode) { // mode: the game to go on to, or null when opened from the help
    if (!snd.init()) { toast('このブラウザでは音が鳴らせません'); return; }
    encore.stop(); snd.unlock(); game.quit(); fx.reset(); game.seg = null; game.N = 2; game.combo = 0; game.chance = null;
    this.mode = mode; scene = 'lesson';
    for (const id of ['result', 'pause', 'howto', 'settings', 'title', 'ready']) $(id).hidden = true;
    $('pauseBtn').hidden = true; $('skipBtn').hidden = false;
    if (document.activeElement) document.activeElement.blur();
    this.step(0);
  },
  later(ms, f) { this.at = performance.now() + ms; this.fn = f; },
  update(pnow) {
    if (this.at && pnow >= this.at) { const f = this.fn; this.at = 0; f(); }
    if (this.S.ring && this.ask && pnow > this.ringT + 420) this.ringT = pnow + 1500; // the ring simply comes round again
    if (this.S.ring && this.ask && !this.ticked && pnow >= this.ringT) { this.ticked = 1; snd.osc('sine', 1320, snd.now + 0.005, 0.08, 0.1, snd.sfx); }
    if (this.ringT > pnow) this.ticked = 0;
  },
  tell(a, b) { this.say = a; this.sub = b || ''; this.sayT = performance.now(); },
  step(k) {
    if (k >= this.STEPS.length) { this.finish(); return; }
    this.i = k; this.S = this.STEPS[k]; this.ok = 0; this.cards = []; this.ask = false; this.tries = 0; this.at = 0; this.ringT = 0;
    if (this.S.yaho) { this.orbT = performance.now(); this.ask = true; this.tell('光がたまったら「ヤッホー！」', '右下のボタンをタップ。ミスすると光は消えるよ'); snd.orbUp(chordAt(0, 2), 2); return; }
    this.tell(['出てきた子と、同じボタンをタップ！', 'こんどは「1つ前の子」をタップ！', 'つぎは「2つ前の子」！', '', '輪が雲に重なったら、タップ！'][k], ['まずは、ボタンにさわってみよう', 'まずは、この子をおぼえてね', '2人おぼえるよ', '', 'ここだけタイミングの練習。何度でもOK'][k]);
    this.later(k ? 900 : 300, () => this.push());
  },
  push() {
    const c = this.cards, N = this.S.N, no = c.slice(-2).map(x => x.sym); let sym; do sym = randi(4); while (no.includes(sym));
    c.push({ sym, t0: performance.now() }); this.sing(sym); this.tries = 0;
    if (c.length <= N) { if (this.i === 2) this.tell(c.length === 1 ? '1人目をおぼえて！' : '2人目もおぼえて！', '前の子は、雲にかくれるよ'); this.later(this.i === 4 ? 900 : 1700, () => this.push()); return; }
    this.ask = true;
    if (this.S.ring) { this.ringT = performance.now() + 1700; return; }
    if (N === 1) this.tell('1つ前の子は、だれだった？', this.ok < 2 ? 'いま見えている子ではなく、雲の中の子だよ' : 'こんどは見えないよ。思い出してタップ！');
    if (N === 2) this.tell('2つ前の子は、だれだった？', this.ok < 1 ? '黄色い丸がついた、左の雲の子だよ' : '時間はあるから、ゆっくり思い出そう');
  },
  sing(sym) { snd.voice(sym, snd.now + 0.02, 69 + TONES[1][sym], 1.3, snd.sfx); },
  target() { return this.cards[this.cards.length - 1 - (this.S.N || 0)]; },
  tap(sym) {
    if (!$('ready').hidden) return;
    fx.press(sym); hap('tap', true); this.sing(sym);
    if (!this.ask || this.S.yaho) return;
    const t = this.target(), now = performance.now(), p = this.S.N ? slotPos(this.S.N, this.S.N) : slotPos(0, 0);
    if (sym !== t.sym) {
      this.tries++; t.peek = true; fx.pads[sym].bad = now; snd.nope();
      this.tell(`${CH[sym].n}じゃないよ`, this.S.N ? `雲の中は「${CH[t.sym].n}」。もう一度！` : `「${CH[t.sym].n}」と同じボタンをさがそう`); return;
    }
    if (this.S.ring) {
      const d = now - this.ringT, w = 190 + this.tries * 50; // the window grows, so nobody gets stuck here
      if (Math.abs(d) > w) { this.tries++; this.tell(d < 0 ? 'はやい！ もう少し待って' : 'おそい！ もう少し早く', '輪と雲が重なる瞬間だよ'); this.ringT = now + 1700; return; }
    }
    this.ask = false; this.ok++; t.rev = now;
    fx.beam(sym, p.x, p.y, 13); fx.pads[sym].ok = now; fx.ring(p.x, p.y, p.sz * 0.5, p.sz * 1.3, YEL, 0.4, 7);
    fx.burst(p.x, p.y, 12, [CH[sym].c, YEL, WHITE], { sp: 320, size: 7, shape: 'n', grav: 320, life: 0.8 });
    snd.sparkle(chordAt(0, Math.max(1, this.S.N))); fx.answerBack(1, 0.9, 8);
    const left = this.S.need - this.ok;
    this.tell(this.S.ring ? 'ぴったり！' : 'せいかい！', left > 0 ? `あと${left}回` : 'ばっちり！');
    this.later(left > 0 ? 900 : 1300, left > 0 ? () => this.push() : () => this.step(this.i + 1));
  },
  yaho() {
    if (!this.S.yaho || !this.ask) return;
    this.ask = false; this.ok = 1; snd.yaho(chordAt(0, 2), 2); hap('big', true); fx.yaho(2, ORB_PT[2] * 2);
    this.tell('いい声！ ライフも回復するよ', '★がふえるまで待つと、もっと強くなる'); this.later(2600, () => this.step(this.i + 1));
  },
  finish() { save.lesson = true; persist(); snd.jingle(chordAt(0, 2)); fx.confetti(40); $('skipBtn').hidden = true; $('readyLv').textContent = `レベル：${LV[save.lv].n}`; this.at = 0; ui.open('ready'); },
  skip() { save.lesson = true; persist(); if (this.mode) startGame(this.mode); else ui.title(); },
  draw(pnow, vnow, bp) {
    const S = this.S, C = this.cards, N = S.N || 0, n = C.length;
    g.fillStyle = 'rgba(10,14,50,0.22)'; g.beginPath(); g.ellipse(L.cx, L.stageY + L.stageSz * 0.53, L.stageSz * 0.45, L.stageSz * 0.09, 0, 0, TAU); g.fill();
    if (S.yaho) { if (this.ask) orbAt(9, this.orbT, pnow, bp); creature(g, 0, L.cx, L.stageY, L.stageSz, { mouth: this.ask ? 0 : 1, mood: 'happy' }); }
    drawBeams(pnow);
    let see = null;
    if (n) {
      const e = eOut(clamp((pnow - C[n - 1].t0) / 280, 0, 1));
      for (let s = Math.min(N, n - 1); s >= 0; s--) {
        const c = C[n - 1 - s], to = slotPos(s, N), fr = slotPos(Math.max(0, s - 1), N), x = lerp(fr.x, to.x, e), y = lerp(fr.y, to.y, e);
        if (s === 0) { const A = act(c.sym, (pnow - c.t0) / 1000, 1), k = L.stageSz / 110, r = c.rev ? clamp((pnow - c.rev) / 300, 0, 1) : 0; creature(g, c.sym, to.x + A.dx * k, to.y + A.dy * k, L.stageSz * (0.8 + 0.2 * e), { sq: A.sq, rot: A.rot, wink: A.wink, mouth: clamp(1 - (pnow - c.t0) / 400, 0, 1), mood: r ? 'happy' : null }); continue; }
        if (c.rev) { creature(g, c.sym, x, y - 8, to.sz * 1.05, { mood: 'happy' }); continue; }
        const aim = s === N && this.ask, help = c.peek || S.ring ? 0.95 : aim && this.ok < (N === 1 ? 2 : 1) ? 0.9 : 0; if (aim) see = c;
        cloud(g, x, y, to.sz * (s === 1 ? lerp(0.5, 1, e) : 1), { a: 1 - 0.75 * help, blink: blinkAt(s, pnow) }); if (help) creature(g, c.sym, x, y, to.sz * 0.8, { a: help });
      }
      if (N) pill(L.cx, L.stageY + L.stageSz * 0.5 + 20, n > N ? 'いまの子（これは次のためにおぼえる）' : 'おぼえて！', 12, CREAM, INK);
      if (N && n > N) {
        const p = slotPos(N, N), R1 = p.sz * 0.62; g.save(); g.translate(p.x, p.y); g.rotate(pnow / 900); g.setLineDash([R1 * 0.34, R1 * 0.24]); g.lineWidth = 3; g.strokeStyle = YEL; g.beginPath(); g.arc(0, 0, R1 * 1.2, 0, TAU); g.stroke(); g.restore();
        pill(p.x, p.y + p.sz * 0.66 + 12, `${N}つ前`, 12, YEL, INK);
        if (S.ring && this.ask) { const d = (this.ringT - pnow) / 1100; if (d < 1) { g.strokeStyle = Math.abs(d) < 0.16 ? YEL : '#fff'; g.lineWidth = Math.abs(d) < 0.16 ? 8 : 5; g.beginPath(); g.arc(p.x, p.y, R1 * (1.15 + Math.max(0, d) * 1.7), 0, TAU); g.stroke(); } }
      }
    }
    drawConsole(); drawPads(vnow, pnow);
    if (S.yaho && this.ask) { drawYaho(9, this.orbT, pnow, bp + 0.6); this.arrow(L.yb.x + L.yb.w / 2, L.yb.y - 6, pnow); }
    else if (this.ask && ((this.ok === 0 && this.i < 2) || this.tries > 1) && !S.ring) { const r = L.pads[this.target().sym]; this.arrow(r.x + r.w / 2, r.y - 8, pnow); }
    // speech card
    const x = L.left + 12, w = L.pw - 24, y = L.top + 48, h = 62, k = 1 + 0.04 * Math.exp(-(pnow - this.sayT) / 90);
    this.STEPS.forEach((_, j) => { rr(g, L.left + 14 + j * 30, L.top + 18, 24, 9, 5); g.fillStyle = j < this.i ? '#33d39a' : j === this.i ? YEL : 'rgba(255,241,214,0.35)'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); });
    g.save(); g.translate(L.cx, y + h / 2); g.scale(k, k); g.translate(-L.cx, -y - h / 2);
    rr(g, x, y + 5, w, h, 18); g.fillStyle = INK; g.fill(); rr(g, x, y, w, h, 18); g.fillStyle = CREAM; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
    const fit = (str, yy, z, o) => { g.font = `${o.w || 400} ${z}px ${o.f || FD}`; const m = g.measureText(str).width; txt(str, L.cx, yy, Math.min(z, z * (w - 26) / m), INK, { ...o, st: null }); };
    fit(this.say, y + 23, 19, {}); if (this.sub) fit(this.sub, y + 46, 13, { f: FB, w: 800 });
    g.restore();
  },
  arrow(x, y, pnow) { g.save(); g.translate(x, y + Math.sin(pnow / 110) * 5); g.beginPath(); g.moveTo(-14, -18); g.lineTo(14, -18); g.lineTo(0, 0); g.closePath(); g.fillStyle = YEL; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(); g.restore(); },
};

// ---- main loop ----
let scene = 'title', lastP = performance.now();
function beatPulse(vnow, pnow) {
  if (scene !== 'play' || !game.beats.length) return Math.exp(-((pnow / 1000 * (100 / 60)) % 1) * 6) * 0.6;
  const B = game.beats;
  for (let k = B.length - 1; k >= 0; k--) if (B[k].t <= vnow) return Math.exp(-(vnow - B[k].t) * 7);
  return 0;
}
function beatPhase(vnow) { const B = game.beats; for (let k = B.length - 1; k >= 0; k--) if (B[k].t <= vnow) return clamp((vnow - B[k].t) / B[k].I, 0, 1); return 0; }
function onVisBeats(vnow) {
  const B = game.beats;
  while (game.visI < B.length && B[game.visI].t <= vnow) {
    const b = B[game.visI++];
    if (b.kind === 'card') {
      if (b.sym === 2) fx.punch(4);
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
  fx.over = lerp(fx.over, scene === 'play' && game.state === 'over' ? 1 : 0, 1 - Math.exp(-dt * 3));
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1;
  let sx = 0, sy = 0;
  if (fx.shake > 0.2) { sx = rand(-1, 1) * fx.shake; sy = 0; fx.shake *= Math.exp(-dt * 14); }
  g.save(); g.translate(sx, sy);
  const bp = beatPulse(vnow, pnow);
  if (scene === 'play') {
    onVisBeats(vnow);
    const G = game, C = G.chance, kt = (pnow - fx.kickT) / 1000, ky = -fx.kick * Math.exp(-kt * 16) * Math.cos(kt * 26);
    const dimT = C && C.res === null && vnow < C.end ? 0.5 * (1 - C.got / C.notes.length) : G.lastOn ? 0.6 : 0; fx.dim = lerp(fx.dim, dimT, 1 - Math.exp(-dt * 8));
    const want = placeOf(G.placeN); if (want !== fx.place && !fx.wipe) { const s = fx.spot || { x: L.cx, y: L.cloudY }; fx.wipe = { to: want, x: s.x, y: s.y, t0: pnow }; }
    fx.hops = fx.hops.filter(h => pnow - h.t0 < 600);
    const last = G.beats[G.beats.length - 1], rays = !last || pnow - fx.fevT < 8000 || last.g % 16 >= 8 ? 1 : 0.35;
    const zs = 1 + (0.012 * bp * fx.fev + 0.05 * (C && C.res === null ? clamp((vnow - C.t) / 3, 0, 1) : 0)) * (RM ? 0 : 1);
    const world = pi => drawWorld(palMix(pi, fx.fev, fx.sup, fx.over), pnow, bp, L.stageY, L.stageSz, L.stageY + L.stageSz * 0.5, pi, rays);
    g.save(); g.translate(L.cx, L.stageY + ky * 0.6); g.scale(zs, zs); g.translate(-L.cx, -L.stageY);
    world(fx.place);
    if (fx.wipe) { // the next place opens like a curtain from the last note you gave back
      const w = fx.wipe, k = (pnow - w.t0) / (RM ? 1 : 620);
      if (k >= 1) { fx.place = w.to; fx.wipe = null; world(fx.place); }
      else { const r = Math.hypot(W, H) * k * k * (3 - 2 * k) * 1.05; g.save(); g.beginPath(); g.arc(w.x, w.y, r, 0, TAU); g.clip(); world(w.to); g.restore(); g.strokeStyle = CREAM; g.lineWidth = 8 * (1 - k) + 2; g.beginPath(); g.arc(w.x, w.y, r, 0, TAU); g.stroke(); }
    }
    g.restore();
    if (fx.dim > 0.01) { const d = g.createRadialGradient(L.cx, L.stageY, L.stageSz * 0.35, L.cx, L.stageY, L.stageSz * 1.9); d.addColorStop(0, `rgba(8,10,40,${fx.dim * 0.15})`); d.addColorStop(1, `rgba(8,10,40,${fx.dim})`); g.fillStyle = d; g.fillRect(-20, -20, W + 40, H + 40); }
    drawPlay(vnow, pnow, bp, ky);
  } else if (scene === 'lesson') {
    fx.hops = fx.hops.filter(h => pnow - h.t0 < 600);
    const pi = lesson.i % 5; drawWorld(palMix(pi, 0, 0, 0), pnow, bp * 0.4, L.stageY, L.stageSz, L.stageY + L.stageSz * 0.5, pi);
    lesson.update(pnow); lesson.draw(pnow, vnow, bp);
  } else {
    drawWorld(palMix(0, 0, 0, 0), pnow, bp * 0.5, L.tStageY, L.tSz * 1.7, L.tStageY + L.tSz * 0.5);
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
  if (scene === 'lesson') { const i = padAt(e.clientX, e.clientY); if (i >= 0) lesson.tap(i); else if (inYaho(e.clientX, e.clientY)) lesson.yaho(); return; }
  if (scene === 'play') {
    if (!game.paused && inYaho(e.clientX, e.clientY)) { game.release(); return; }
    const i = padAt(e.clientX, e.clientY);
    if (i >= 0 && !game.paused) { if (game.state === 'play') hap('tap', true, game.tier()); game.tap(i, e.timeStamp || performance.now()); }
    else if (i < 0 && !game.paused && e.clientY < L.conTop - 16 && e.clientY > L.hudBot - 10) game.release();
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
  if (scene === 'lesson' && !e.repeat && $('ready').hidden) { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (KEYS[k] !== undefined) { e.preventDefault(); lesson.tap(KEYS[k]); } else if (k === 'g' || k === 'h') lesson.yaho(); return; }
  if (scene !== 'play' || game.state !== 'play' || e.repeat) return;
  if (e.key === ' ' && document.activeElement && document.activeElement.tagName === 'BUTTON' && game.paused) return;
  if (e.key === 'Escape' || e.key === ' ') { e.preventDefault(); if (game.paused) resumeGame(); else game.pause(); return; }
  const kk = e.key.length === 1 ? e.key.toLowerCase() : e.key; if ((kk === 'g' || kk === 'h') && !game.paused) { e.preventDefault(); game.release(); return; }
  const i = KEYS[kk]; if (i !== undefined && !game.paused) { e.preventDefault(); game.tap(i, e.timeStamp || performance.now()); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && scene === 'play') game.pause(); });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

/* =========================================================
   UI screens
   ========================================================= */
const TITLES = ['', 'みならいやまびこ', 'こだまの芽', 'こだま使い', 'メモリーランナー', 'ブレインDJ', '記憶の達人', 'やまびこ仙人', '人間メトロノーム', '伝説のやまびこ'];
const ui = {
  open(id) { if (id === 'pause') $('pLead').innerHTML = `いまタップするのは<b>${game.curN()}つ前の子</b>。<br>再開すると、おぼえるところから始まるよ。`; $(id).hidden = false; },
  close(id) { $(id).hidden = true; },
  title() {
    encore.stop();
    scene = 'title'; game.quit(); fx.reset();
    for (const id of ['result', 'pause', 'howto', 'settings', 'ready']) ui.close(id);
    $('pauseBtn').hidden = $('skipBtn').hidden = true; $('title').hidden = false;
    refreshTitle(); requestAnimationFrame(layoutTitle);
  },
  result(r) {
    if (scene !== 'play') return;
    $('pauseBtn').hidden = true;
    $('rHead').textContent = `${r.cleared ? 'クリア！' : r.mode === 'jam' ? 'おつかれさま' : 'ゲームオーバー'}・${LV[r.lv].n}`;
    $('rN').textContent = `${r.maxN}つ前`;
    $('rTitle').textContent = TITLES[Math.min(r.maxN, TITLES.length - 1)];
    $('rNew').hidden = !r.isNew;
    $('rCombo').textContent = r.combo;
    $('rAcc').textContent = Math.round(r.acc * 100) + '%';
    $('rPerf').textContent = r.perfect;
    if (r.mode === 'jam') { $('rXL').textContent = '平均'; $('rX').textContent = r.avgN.toFixed(1); }
    else { $('rXL').textContent = 'ヤッホー'; $('rX').textContent = r.st.yaho; }
    ui.last = r;
    const c = coach(r); $('rTip').innerHTML = ''; const h = document.createElement('b'); h.textContent = c[0]; $('rTip').append(h, c[1]);
    $('rLag').hidden = !r.lag; $('rLag').textContent = `タップが${r.lag > 0 ? '遅め' : '早め'}：判定を自動で合わせる`;
    $('againN').textContent = `${LV[r.lv].n}・${startAt()}つ前から`;
    const up = r.lv < 3 && r.maxN >= [3, 4, 5][r.lv], down = !up && r.lv > 0 && r.mode === 'arcade' && r.st.ok < 15 && r.maxN <= r.startN; ui.next = up ? r.lv + 1 : r.lv - 1;
    $('rLv').hidden = !up && !down; if (up || down) $('rLv').textContent = up ? `「${LV[ui.next].n}」に挑戦する` : `「${LV[ui.next].n}」で遊ぶ`;
    drawHist();
    $('rClose').hidden = !r.close; $('rClose').textContent = r.close;
    encore.show(r.riff);
    ui.open('result'); ui.shownT = performance.now();
    const el = $('rScore'), t0 = performance.now(), D = 900;
    const step = () => { const k = clamp((performance.now() - t0) / D, 0, 1); el.textContent = fmt(r.score * eOut(k)); if (k < 1) requestAnimationFrame(step); };
    step();
    if (r.isNew) fx.burst(W / 2, H * 0.35, 40, CH.map(x => x.c).concat([YEL, WHITE]), { sp: 600, size: 8, shape: 'r', grav: 600, life: 1.6 });
  },
};
// the longest run of the game comes back as a tune, played on the result card
const chUrl = i => chUrl[i] || (chUrl[i] = (() => { const c = document.createElement('canvas'); c.width = c.height = 120; creature(c.getContext('2d'), i, 60, 64, 84, { mood: 'happy' }); return c.toDataURL(); })());
const encore = {
  h: 0,
  show(riff) {
    this.stop(); this.riff = riff; $('rSong').hidden = riff.length < 6; if (riff.length < 6) return;
    const box = $('rNotes'); box.textContent = ''; const lo = Math.min(...riff.map(x => x.m)), hi = Math.max(...riff.map(x => x.m));
    for (const x of riff) { const i = document.createElement('i'); i.style.backgroundImage = `url(${chUrl(x.sym)})`; i.style.bottom = (x.m - lo) / Math.max(1, hi - lo) * 14 + 'px'; box.append(i); }
    this.h = setTimeout(() => this.play(), 950);
  },
  stop() { clearTimeout(this.h); this.h = 0; document.querySelectorAll('#rNotes i.hop').forEach(e => { e.className = ''; }); },
  play() {
    this.stop(); if (!snd.ctx || snd.ctx.state !== 'running') return;
    const R = this.riff, st = 0.21, t0 = snd.now + 0.08, el = $('rNotes').children; let k = 0;
    const tick = () => { // scheduled just ahead, so closing the card silences it
      while (k < R.length && t0 + k * st < snd.now + 0.15) { const j = k++; snd.encore(R[j], j, R.length, t0 + j * st, st); setTimeout(() => { if (this.h && el[j]) el[j].className = 'hop'; }, Math.max(0, (t0 + j * st - snd.now) * 1000)); }
      if (k < R.length) this.h = setTimeout(tick, 40); else this.h = setTimeout(() => this.stop(), 900);
    };
    tick();
  },
};
// one concrete thing to try next, read from the mistakes of this run
function coach(r) {
  const st = r.st, bad = st.miss;
  if (st.resp < 5) return ['コツ', '前の子の名前を、小さく口ずさみながら叩こう。'];
  if (r.acc >= 0.93) return ['まだ余裕あり', r.lv < 3 ? 'レベルをひとつ上げると、ちょうどいい手ごたえに。' : 'その調子で、もうひとつ先の場所へ。'];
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
  const V = LV[save.lv], best = save.best['arcade' + save.lv];
  $('bestLine').textContent = best ? `「${V.n}」のベスト ${fmt(best)}` : save.plays ? 'レベルをえらんでね' : 'はじめての人は「やさしい」がおすすめ';
  document.querySelectorAll('#levels button').forEach((b, i) => { b.setAttribute('aria-checked', i === save.lv); });
  $('lvDesc').textContent = V.d;
  const max = Math.min(save.bestN, TOPN); $('startRow').hidden = save.lv !== 3 || max <= 3; // experts may start as far in as they have been
  $('nVal').textContent = `${startAt()}つ前`; $('nDown').disabled = startAt() <= 3; $('nUp').disabled = startAt() >= max;
}
function toast(s) { const t = $('toast'); t.textContent = s; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, 1800); }
const startAt = () => save.lv === 3 ? clamp(save.startN, 3, Math.max(3, Math.min(save.bestN, TOPN))) : LV[save.lv].N;
let pendingMode = 'arcade';
function startGame(mode, quick) {
  encore.stop();
  if (!snd.init()) { toast('このブラウザでは音が鳴らせません'); return; }
  snd.unlock();
  pendingMode = mode;
  for (const id of ['result', 'pause', 'howto', 'settings', 'title', 'ready']) $(id).hidden = true;
  $('skipBtn').hidden = true; scene = 'play'; $('pauseBtn').hidden = false;
  if (document.activeElement) document.activeElement.blur();
  game.start(mode, startAt(), quick);
}
function tryStart(mode) {
  snd.init(); snd.unlock(); snd.ui();
  if (!save.lesson) lesson.begin(mode); else startGame(mode);
}
function resumeGame() { snd.unlock(); ui.close('pause'); game.resume(); }
const on = (id, f) => $(id).addEventListener('click', f);
on('playArcade', () => tryStart('arcade'));
on('playJam', () => tryStart('jam'));
on('howBtn', () => { pendingMode = 'arcade'; snd.init(); snd.unlock(); snd.ui(); ui.open('howto'); });
on('howGo', () => lesson.begin(null));
on('skipBtn', () => lesson.skip());
on('readyGo', () => startGame(lesson.mode || 'arcade'));
on('readyAgain', () => lesson.begin(lesson.mode));
on('rLv', () => { if (performance.now() - ui.shownT < 350) return; save.lv = ui.next; persist(); startGame(ui.last.mode, true); });
document.querySelectorAll('#levels button').forEach((b, i) => b.addEventListener('click', () => { save.lv = i; persist(); refreshTitle(); requestAnimationFrame(layoutTitle); snd.init(); snd.unlock(); snd.ui(); }));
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
on('sTut', () => { save.tutorial = false; save.seen = { ...DEF.seen }; persist(); lesson.begin(null); });
on('sReset', e => {
  const b = e.currentTarget;
  if (b.dataset.armed) { save.best = {}; save.bestN = 1; save.startN = 3; save.lv = 0; save.lesson = false; save.plays = 0; save.hist = []; save.tutorial = false; save.seen = { ...DEF.seen }; persist(); refreshTitle(); b.textContent = '記録をリセット'; delete b.dataset.armed; toast('記録をリセットしました'); }
  else { b.dataset.armed = 1; b.textContent = 'もう一度押すとリセット'; setTimeout(() => { if (b.dataset.armed) { delete b.dataset.armed; b.textContent = '記録をリセット'; } }, 3000); }
});
on('sClose', () => { snd.ui(); ui.close('settings'); });
on('nDown', () => { save.startN = Math.max(3, startAt() - 1); persist(); refreshTitle(); snd.ui(); });
on('nUp', () => { save.startN = Math.min(save.bestN, TOPN, startAt() + 1); persist(); refreshTitle(); snd.ui(); });
on('pauseBtn', () => game.pause());
on('pResume', resumeGame);
on('pQuit', () => { if (game.state === 'play' && game.st.resp >= 5) game.result(); ui.title(); });
on('rLag', () => { const r = ui.last; save.set.offset = clamp(save.set.offset + r.lag, -300, 300); r.lag = 0; persist(); $('rLag').hidden = true; toast('タイミングを合わせました'); });
on('again', () => { if (performance.now() - ui.shownT > 350) startGame(ui.last ? ui.last.mode : pendingMode, true); });
on('rSong', () => encore.play());
on('toTitle', () => { snd.ui(); ui.title(); });
on('share', async () => {
  const r = ui.last; if (!r) return;
  const s = `やまびこビート「${LV[r.lv].n}」で ${r.maxN}つ前（${r.maxN}-BACK）まで到達！ スコア ${fmt(r.score)} / 最大${r.combo}コンボ`;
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
    $('dSay').textContent = n === seq.length ? '' : n < 2 ? 'まずは、おぼえるだけ' : `いま叩くのは「${CH[seq[n - 2]].n}」（2つ前の子）`;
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
window.__yb = { game, snd, fx, get save() { return save; }, ui, startGame, lesson };
}
