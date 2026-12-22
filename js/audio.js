'use strict';
/* 音效與音樂全部用 WebAudio 即時合成 */
const Snd = {
  c: null,
  vol: 0.8,
  mvol: 0.7,
  init() {
    if (this.c) {
      this.c.resume?.();
      return;
    }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    let c;
    try {
      c = this.c = new A();
    } catch {
      return;
    }
    this.out = c.createGain();
    this.out.gain.value = this.vol;
    const cp = c.createDynamicsCompressor();
    cp.threshold.value = -14;
    cp.ratio.value = 5;
    this.out.connect(cp).connect(c.destination);
    this.sfx = c.createGain();
    this.sfx.connect(this.out);
    this.mus = c.createGain();
    this.mus.gain.value = this.mvol * 0.55;
    this.mus.connect(this.out);
    const n = c.sampleRate,
      b = (this.nb = c.createBuffer(1, n * 2, n)),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    const ir = c.createBuffer(2, n * 1.6, n);
    for (let k = 0; k < 2; k++) {
      const a = ir.getChannelData(k);
      for (let i = 0; i < a.length; i++) a[i] = (R() * 2 - 1) * pow(1 - i / a.length, 3.2);
    }
    this.rev = c.createConvolver();
    this.rev.buffer = ir;
    const rg = c.createGain();
    rg.gain.value = 0.22;
    this.rev.connect(rg).connect(this.out);
    const ms = c.createGain();
    ms.gain.value = 0.5;
    this.mus.connect(ms).connect(this.rev);
    // 持續音：冰箱、翅膀、機器人、腳步沙沙
    const loop = (type, f, q, src) => {
      const g = c.createGain();
      g.gain.value = 0;
      const l = c.createBiquadFilter();
      l.type = type;
      l.frequency.value = f;
      l.Q.value = q;
      let s;
      if (src) {
        s = c.createOscillator();
        s.type = src;
      } else {
        s = c.createBufferSource();
        s.buffer = b;
        s.loop = true;
      }
      s.connect(l).connect(g).connect(this.sfx);
      s.start();
      return { g: g.gain, f: l.frequency, s };
    };
    this.fr = loop('lowpass', 130, 1, 'sawtooth');
    this.fr.s.frequency.value = 58;
    this.air = loop('lowpass', 260, 0.5);
    this.air.g.value = 0.018;
    this.wg = loop('lowpass', 900, 2, 'sawtooth');
    this.wg.s.frequency.value = 118;
    this.wn = loop('bandpass', 1500, 1.2);
    this.rb = loop('bandpass', 520, 1.5);
    this.rm = loop('lowpass', 700, 3, 'sawtooth');
    this.rm.s.frequency.value = 172;
    this.nx = c.currentTime + 0.1;
    this.st = 0;
    setInterval(() => this.seq(), 60);
  },
  setVol(v) {
    this.vol = v;
    if (this.c) this.out.gain.setTargetAtTime(v, this.c.currentTime, 0.05);
  },
  setMus(v) {
    this.mvol = v;
    if (this.c) this.mus.gain.setTargetAtTime(v * 0.55, this.c.currentTime, 0.05);
  },
  at(p) {
    if (!p) return [1, 0];
    const c = Gfx.cam,
      w = v3().setFromMatrixPosition(c.matrixWorld),
      d = p.distanceTo(w),
      l = c.worldToLocal(p.clone());
    return [1 / (1 + pow(d / 9, 1.7)), clamp(l.x / (d + 2), -0.85, 0.85)];
  },
  bus(g, pan, wet) {
    const c = this.c,
      o = c.createGain();
    o.gain.value = g;
    const s = c.createStereoPanner ? c.createStereoPanner() : null;
    if (s) {
      s.pan.value = pan;
      o.connect(s);
      s.connect(this.sfx);
      if (wet) s.connect(this.rev);
    } else o.connect(this.sfx);
    return o;
  },
  tone(o) {
    const c = this.c;
    if (!c) return;
    const t = c.currentTime + (o.d || 0),
      s = c.createOscillator(),
      g = c.createGain();
    s.type = o.w || 'sine';
    s.frequency.setValueAtTime(o.f, t);
    if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + (o.ft || o.t));
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.g, t + (o.a || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.t);
    s.connect(g).connect(o.b || this.bus(1, 0, o.wet));
    s.start(t);
    s.stop(t + o.t + 0.03);
  },
  noise(o) {
    const c = this.c;
    if (!c) return;
    const t = c.currentTime + (o.d || 0),
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.nb;
    s.loop = true;
    f.type = o.ty || 'bandpass';
    f.frequency.setValueAtTime(o.f, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.t);
    f.Q.value = o.q || 1;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.g, t + (o.a || 0.002));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.t);
    s.connect(f)
      .connect(g)
      .connect(o.b || this.bus(1, 0, o.wet));
    s.start(t, R() * 1.5);
    s.stop(t + o.t + 0.03);
  },
  P(p, k = 1, wet = 1) {
    const [g, n] = this.at(p);
    return this.bus(g * k, n, wet);
  },
  step(p, k) {
    if (!this.c) return;
    const b = this.P(p, k * 1.5);
    this.tone({ f: 88, f2: 34, t: 0.24, g: 0.85, b });
    this.noise({ ty: 'lowpass', f: 480, f2: 90, t: 0.13, g: 0.5, b });
    this.noise({ f: 1900, t: 0.05, g: 0.12, d: 0.03, b });
  },
  slap(p, k) {
    if (!this.c) return;
    const b = this.P(p, 1.7 * k);
    this.noise({ ty: 'highpass', f: 900, t: 0.09, g: 1, b });
    this.noise({ f: 1500, f2: 420, t: 0.16, g: 0.95, q: 0.7, b });
    this.tone({ f: 170, f2: 42, t: 0.28, g: 1, b });
  },
  whoosh(t) {
    this.noise({ f: 260, f2: 1500, t: t + 0.1, a: t * 0.8, g: 0.26, q: 1.4 });
  },
  click() {
    if (!this.c) return;
    const b = this.P(v3(-19, 12, 21), 2.4);
    this.noise({ f: 3200, t: 0.025, g: 0.9, b });
    this.noise({ f: 1500, t: 0.04, g: 0.6, d: 0.05, b });
    for (const d of [0.16, 0.31, 0.36, 0.6]) this.tone({ w: 'square', f: 120, t: 0.05, g: 0.05, d });
  },
  door() {
    if (!this.c) return;
    const b = this.P(v3(-24, 9, 21), 2.2);
    this.noise({ f: 1100, t: 0.06, g: 0.7, b });
    for (let i = 0; i < 7; i++)
      this.tone({ w: 'sawtooth', f: 260 + i * 34 + R() * 40, f2: 300 + i * 40, t: 0.1, g: 0.04, d: 0.12 + i * 0.09, b });
  },
  doorShut() {
    if (!this.c) return;
    const b = this.P(v3(-24, 9, 21), 2.4);
    this.tone({ f: 110, f2: 38, t: 0.35, g: 0.9, b });
    this.noise({ ty: 'lowpass', f: 900, f2: 120, t: 0.2, g: 0.8, b });
  },
  // 人聲：鋸齒波 + 共振峰
  voice(f0, f1, t, g, vib = 0, F = [820, 1300, 2700], d = 0) {
    const c = this.c;
    if (!c) return;
    const T = c.currentTime + d,
      s = c.createOscillator(),
      l = c.createOscillator(),
      lg = c.createGain(),
      o = this.P(Gm.human.p.clone().setY(15), 1.6);
    s.type = 'sawtooth';
    s.frequency.setValueAtTime(f0, T);
    s.frequency.linearRampToValueAtTime(f1, T + t * 0.22);
    s.frequency.linearRampToValueAtTime(f1 * 0.78, T + t);
    l.frequency.value = 11;
    lg.gain.value = vib;
    l.connect(lg).connect(s.frequency);
    F.forEach((f, i) => {
      const b = c.createBiquadFilter(),
        q = c.createGain();
      b.type = 'bandpass';
      b.frequency.value = f;
      b.Q.value = 7;
      q.gain.setValueAtTime(0, T);
      q.gain.linearRampToValueAtTime(g * [1, 0.75, 0.5][i], T + 0.04);
      q.gain.setValueAtTime(g * [1, 0.75, 0.5][i], T + t * 0.7);
      q.gain.linearRampToValueAtTime(0, T + t);
      s.connect(b).connect(q).connect(o);
    });
    s.start(T);
    l.start(T);
    s.stop(T + t + 0.05);
    l.stop(T + t + 0.05);
  },
  scream(k = 1) {
    this.voice(420, 930, 1.5, 1.5 * k, 46);
    if (k === 1) this.voice(500, 860, 1.2, 1.2, 60, [900, 1450, 2900], 1.6);
  },
  gasp() {
    this.voice(330, 620, 0.42, 1.1, 14);
  },
  talk(n) {
    for (let i = 0; i < min(n, 11); i++)
      this.voice(
        rr(165, 235),
        rr(170, 250),
        0.11,
        0.42,
        4,
        pick([
          [700, 1200, 2500],
          [420, 1900, 2600],
          [480, 900, 2400],
          [340, 2200, 2900],
        ]),
        i * 0.125,
      );
  },
  spray(t) {
    this.noise({ ty: 'highpass', f: 3400, t, a: 0.05, g: 0.4, wet: 1 });
  },
  meow() {
    if (!this.c) return;
    const b = this.P(Gm.cat.p, 2.2);
    this.tone({ w: 'sawtooth', f: 480, f2: 760, t: 0.5, a: 0.1, g: 0.16, b });
    this.tone({ f: 620, f2: 420, t: 0.55, a: 0.15, g: 0.3, d: 0.15, b });
  },
  hiss() {
    if (this.c) this.noise({ ty: 'highpass', f: 2600, t: 0.5, a: 0.03, g: 0.6, b: this.P(Gm.cat.p, 1.8) });
  },
  // 項圈鈴鐺：走動時才響，潛行時沒聲音
  bell(p, k = 0) {
    if (!this.c) return;
    const b = this.P(p, 1.3 + k * 0.7);
    [3150, 4720, 6300].forEach((f, i) =>
      this.tone({ f: f * rr(0.985, 1.015), t: 0.16 - i * 0.03, g: 0.1 - i * 0.025, d: i * 0.012, b }),
    );
  },
  leap(p) {
    if (this.c) this.noise({ f: 500, f2: 1500, t: 0.28, a: 0.05, g: 0.5, b: this.P(p, 1.6) });
  },
  purr(d) {
    if (!this.c) return;
    const b = this.P(Gm.cat.p, 1);
    for (let i = 0; i < 18; i++) this.noise({ ty: 'lowpass', f: 170, t: 0.04, g: 0.5, d: i * 0.045, b });
  },
  beep() {
    [880, 1174, 1568].forEach((f, i) => this.tone({ w: 'triangle', f, t: 0.2, g: 0.15, d: i * 0.13, wet: 1 }));
  },
  bump(p) {
    if (this.c) this.tone({ f: 130, f2: 60, t: 0.14, g: 0.5, b: this.P(p, 1) });
  },
  robot(l) {
    if (!this.c) return;
    const t = this.c.currentTime;
    this.rb.g.setTargetAtTime(l * l * 0.26, t, 0.1);
    this.rm.g.setTargetAtTime(l * l * 0.045, t, 0.1);
  },
  crumb(n, gold) {
    const s = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
      f = 523 * pow(2, s[min(n, 10)] / 12);
    this.tone({ w: 'triangle', f, t: 0.16, g: 0.17, wet: 1 });
    this.tone({ f: f * 2, t: 0.11, g: 0.08, d: 0.02 });
    this.noise({ f: 2600, t: 0.03, g: 0.2 });
    if (gold) [1, 1.25, 1.5, 2].forEach((k, i) => this.tone({ f: f * k * 2, t: 0.3, g: 0.09, d: i * 0.05, wet: 1 }));
  },
  chomp() {
    this.noise({ f: rr(900, 1700), f2: 400, t: 0.07, g: 0.5, q: 2 });
    this.tone({ f: 190, f2: 90, t: 0.07, g: 0.22 });
    this.noise({ f: 3000, t: 0.03, g: 0.2, d: 0.05 });
  },
  feast() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => {
      this.tone({ w: 'triangle', f, t: 0.55, g: 0.17, d: i * 0.08, wet: 1 });
      this.tone({ f: f * 2, t: 0.4, g: 0.05, d: i * 0.08 });
    });
  },
  hatch(i) {
    this.tone({ f: 300 + i * 40, f2: 760 + i * 60, t: 0.14, g: 0.22, wet: 1 });
    this.noise({ f: 2000, t: 0.04, g: 0.16 });
  },
  hurt() {
    this.tone({ w: 'square', f: 260, f2: 70, t: 0.32, g: 0.2 });
    this.noise({ ty: 'lowpass', f: 900, t: 0.2, g: 0.6 });
  },
  squash() {
    this.noise({ ty: 'lowpass', f: 1300, f2: 110, t: 0.4, g: 1.1, wet: 1 });
    this.tone({ f: 120, f2: 30, t: 0.6, g: 0.9 });
  },
  jump() {
    this.noise({ f: 800, f2: 1900, t: 0.09, g: 0.16 });
  },
  land() {
    this.noise({ ty: 'lowpass', f: 700, t: 0.06, g: 0.22 });
  },
  near() {
    this.noise({ f: 300, f2: 90, t: 0.7, g: 0.35, q: 2 });
    this.tone({ f: 1400, f2: 700, t: 0.5, g: 0.08, wet: 1 });
  },
  heart() {
    this.tone({ f: 62, f2: 40, t: 0.16, g: 0.75 });
    this.tone({ f: 54, f2: 36, t: 0.18, g: 0.55, d: 0.19 });
  },
  unstick() {
    this.noise({ f: 500, f2: 1300, t: 0.12, g: 0.4, q: 4 });
  },
  skit() {
    this.noise({ f: rr(2600, 5200), t: 0.014, g: rr(0.035, 0.08), q: 3 });
  },
  win() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => {
      this.tone({ w: 'triangle', f, t: 0.6, g: 0.2, d: i * 0.14, wet: 1 });
    });
  },
  lose() {
    [392, 370, 349, 262].forEach((f, i) => this.tone({ w: 'triangle', f, t: 0.6, g: 0.2, d: 0.5 + i * 0.3, wet: 1 }));
  },
  ui() {
    this.tone({ w: 'triangle', f: 660, t: 0.08, g: 0.13 });
  },
  loops(pl, near) {
    if (!this.c) return;
    const t = this.c.currentTime,
      f = pl.flying ? 1 : 0;
    this.wg.g.setTargetAtTime(f * 0.13, t, 0.04);
    this.wn.g.setTargetAtTime(f * 0.1, t, 0.04);
    this.wg.s.frequency.setTargetAtTime(112 + pl.vel.length() * 1.6, t, 0.05);
    this.fr.g.setTargetAtTime(near * 0.06, t, 0.3);
  },
  /* 音樂：序列器 */
  mode: 'title',
  tempo: 1,
  SONG: {
    title: {
      bpm: 84,
      w: 'bell',
      oct: 0,
      base: [
        [0, -12, 1.5],
        [1.5, -5, 1.5],
      ],
      bar: 3,
      chord: [0, 0, 7, 0, 5, 0, 5, 0, 7, 0, 0, 0],
      n: 'G4 1.5 A4 .5 G4 1 E4 3 G4 1.5 A4 .5 G4 1 E4 3 D5 2 D5 1 B4 3 C5 2 C5 1 G4 3 A4 2 A4 1 C5 1.5 B4 .5 A4 1 G4 1.5 A4 .5 G4 1 E4 3 A4 2 A4 1 C5 1.5 B4 .5 A4 1 G4 1.5 A4 .5 G4 1 E4 3 D5 2 D5 1 F5 1.5 D5 .5 B4 1 C5 3 E5 3 C5 1 G4 1 E4 1 G4 1.5 F4 .5 D4 1 C4 3 - 3',
    },
    sneak: {
      bpm: 108,
      w: 'pizz',
      oct: -12,
      n: 'C5 1 C5 1 C5 2 C5 1 C5 1 C5 2 C5 1 E5 1 A4 1.5 B4 .5 C5 4 D5 1 D5 1 D5 1.5 D5 .5 D5 1 C5 1 C5 1 C5 .5 C5 .5 C5 1 B4 1 B4 1 C5 1 B4 2 E5 2 C5 1 C5 1 C5 2 C5 1 C5 1 C5 2 C5 1 E5 1 A4 1.5 B4 .5 C5 4 D5 1 D5 1 D5 1.5 D5 .5 D5 1 C5 1 C5 1 C5 .5 C5 .5 E5 1 E5 1 D5 1 B4 1 A4 4 - 8',
      bass: 'A2 2 E2 2 A2 2 E2 2 F2 2 E2 2 A2 2 G2 2 D2 2 A2 2 A2 2 E2 2 F2 2 F2 2 E2 2 G#2 2 A2 2 E2 2 A2 2 E2 2 F2 2 E2 2 A2 2 G2 2 D2 2 A2 2 A2 2 E2 2 E2 2 E2 2 A2 2 E2 2 A2 1 C3 1 E3 1 C3 1 A2 1 C3 1 E3 1 G#2 1',
    },
    hunt: {
      bpm: 178,
      w: 'pizz',
      oct: 0,
      drum: 1,
      n: 'Bb4 1 A4 .5 Bb4 .5 G4 1 Bb4 1 A4 .5 Bb4 .5 G4 1 Bb4 1 A4 .5 Bb4 .5 G4 1 Bb4 1 A4 .5 Bb4 .5 G4 1 D5 1 C5 .5 D5 .5 Bb4 1 D5 1 C5 .5 D5 .5 Bb4 1 G5 1 G5 .5 G5 .5 F5 .5 Eb5 .5 D5 1 D5 .5 D5 .5 C5 .5 Bb4 .5',
      bass: 'G2 3 F2 3 Eb2 3 D2 3 G2 3 F2 3 Eb2 3 D2 3',
    },
  },
  freq(s) {
    const m = /^([A-G])(b|#)?(\d)$/.exec(s);
    if (!m) return 0;
    return (
      440 *
      pow(
        2,
        ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === 'b' ? -1 : m[2] ? 1 : 0) + (m[3] - 4) * 12 - 9) / 12,
      )
    );
  },
  play(m) {
    if (this.mode === m) return;
    this.mode = m;
    this.i = this.j = 0;
    if (this.c) {
      this.nx = this.nb_ = this.nd = max(this.c.currentTime + 0.15, 0);
    }
  },
  seq() {
    const c = this.c;
    if (!c || c.state !== 'running') return;
    const S = this.SONG[this.mode];
    if (!S || this.mute) {
      this.nx = this.nb_ = this.nd = c.currentTime + 0.1;
      return;
    }
    const p = (s) => s.split(' ').reduce((a, v, i, q) => (i % 2 ? a : a.concat([[v, +q[i + 1]]])), []);
    S.p = S.p || p(S.n);
    S.q = S.q || (S.bass ? p(S.bass) : null);
    const sp = 60 / S.bpm,
      T = c.currentTime + 0.22;
    this.i = this.i || 0;
    this.j = this.j || 0;
    if (!this.nb_) this.nb_ = this.nd = this.nx;
    if (this.nx < c.currentTime - 0.5) this.nx = this.nb_ = this.nd = c.currentTime + 0.05;
    const note = (f, t, d, w, g) => {
      const o = c.createOscillator(),
        a = c.createGain(),
        l = c.createBiquadFilter();
      l.type = 'lowpass';
      if (w === 'bell') {
        o.type = 'sine';
        const h = c.createOscillator(),
          hg = c.createGain();
        h.frequency.value = f * 4.01;
        hg.gain.setValueAtTime(g * 0.28, t);
        hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        h.connect(hg).connect(this.mus);
        h.start(t);
        h.stop(t + 0.6);
        l.frequency.value = 6000;
        d = 1.9;
      } else if (w === 'bass') {
        o.type = 'triangle';
        l.frequency.value = 500;
        d = min(d, 0.5);
      } else {
        o.type = 'triangle';
        l.frequency.setValueAtTime(3200, t);
        l.frequency.exponentialRampToValueAtTime(420, t + 0.22);
        d = 0.34;
      }
      o.frequency.value = f;
      a.gain.setValueAtTime(0, t);
      a.gain.linearRampToValueAtTime(g, t + 0.006);
      a.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(l).connect(a).connect(this.mus);
      o.start(t);
      o.stop(t + d + 0.05);
    };
    while (this.nx < T) {
      const [n, d] = S.p[this.i % S.p.length],
        f = this.freq(n);
      if (f) note(f * pow(2, S.oct / 12) * (S.w === 'bell' ? 2 : 1), this.nx, d * sp, S.w, S.w === 'bell' ? 0.2 : 0.42);
      this.nx += d * sp;
      this.i++;
    }
    if (S.q)
      while (this.nb_ < T) {
        const [n, d] = S.q[this.j % S.q.length],
          f = this.freq(n);
        note(f, this.nb_, d * sp, 'bass', 0.6);
        if (S.drum) for (let k = 1; k < 3; k++) note(f * 2, this.nb_ + k * sp, sp, 'bass', 0.3);
        this.nb_ += d * sp;
        this.j++;
      }
    while (this.nd < T) {
      const k = (this.k = ((this.k || 0) + 1) % 6);
      if (S.drum) this.mhat(this.nd, k % 3 === 0 ? 0.16 : 0.07, k % 6 === 0);
      else if (this.mode === 'sneak') this.mhat(this.nd, k % 2 ? 0.03 : 0.06, 0);
      this.nd += sp * (S.drum ? 0.5 : 1);
    }
  },
  mhat(t, g, kick) {
    const c = this.c,
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      a = c.createGain();
    s.buffer = this.nb;
    f.type = 'highpass';
    f.frequency.value = 6500;
    a.gain.setValueAtTime(g, t);
    a.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    s.connect(f).connect(a).connect(this.mus);
    s.start(t, R());
    s.stop(t + 0.07);
    if (kick) {
      const o = c.createOscillator(),
        q = c.createGain();
      o.frequency.setValueAtTime(130, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      q.gain.setValueAtTime(0.6, t);
      q.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(q).connect(this.mus);
      o.start(t);
      o.stop(t + 0.22);
    }
  },
};
