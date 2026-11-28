/* assets/sound.js — the night, heard.

   Nothing here is a recording: every sound is made as it plays, from a second
   of noise and a few oscillators, the way Ember makes its score. The night has
   a bed of sound that follows the clock: a little air at dusk and the starlings
   settling, wind and rain in the storm at half past nine (and thunder a moment
   after the lightning, as far away as the gap says), crickets after midnight,
   and the dawn chorus growing towards eight. Over it, a few small sounds for the
   things you do: the wire is strung like an instrument, one note to each hour;
   a star chimes when it is caught; the door to a project draws a breath.

   It is off until asked for, by the button in the top bar, and it is quiet when
   it is on. This module is only fetched when someone turns it on. */

/* ── what can be checked without a speaker ────────────────────────────── */

/** The wire's notes: a major pentatonic from D, one per hour, low at dusk and high at morning. */
const PENTATONIC = [0, 2, 4, 7, 9];
export function wireNote(index) {
  const step = PENTATONIC[index % 5] + 12 * Math.floor(index / 5);
  return 293.66 * 2 ** (step / 12);
}

const ramp = (m, a, b) => Math.max(0, Math.min(1, (m - a) / (b - a)));

/** How loud each part of the bed is at a minute of the night (0 at 17:30, 870 at 08:00), 0 to 1. */
export function ambience(minute, rain = 0) {
  const air = 0.55 - 0.3 * ramp(minute, 60, 390) + 0.2 * ramp(minute, 690, 870);
  const starlings = 1 - ramp(minute, 20, 75);
  const crickets = ramp(minute, 280, 360) * (1 - ramp(minute, 640, 700)) * (1 - rain);
  const chorus = ramp(minute, 680, 860);
  return { air: Math.max(0, Math.min(1, air + 0.45 * rain)), rain, starlings, crickets, chorus };
}

/** Seconds between a flash and its thunder: sound covers a kilometre in about three. */
export const thunderAfter = (km) => km * 2.9;

/* ── the instrument ───────────────────────────────────────────────────── */

/** The instrument, played through an audio context made in the click that asked for it. */
export function createSound(ac = new (window.AudioContext || window.webkitAudioContext)()) {
  const master = ac.createGain();
  master.gain.value = 0;
  const squash = ac.createDynamicsCompressor();
  squash.threshold.value = -20; squash.ratio.value = 4;
  master.connect(squash).connect(ac.destination);

  /* A second of white noise, the raw material for wind, rain, thunder and wings. */
  const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const source = () => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.loopStart = Math.random(); return s; };
  const filter = (type, f, q = 0.7) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const gain = (v = 0) => { const g = ac.createGain(); g.gain.value = v; return g; };

  /* The bed: air and rain run all the time and are turned up and down. */
  const air = gain(), rain = gain();
  const airNoise = source(), rainNoise = source();
  const airLow = filter('lowpass', 420);
  airNoise.connect(airLow).connect(air).connect(master);
  rainNoise.connect(filter('highpass', 900)).connect(filter('lowpass', 6500)).connect(rain).connect(master);
  /* The wind breathes: a slow wave moves the filter, so it gusts and drops. */
  const gust = ac.createOscillator(), gustDepth = gain(180);
  gust.frequency.value = 0.09;
  gust.connect(gustDepth).connect(airLow.frequency);
  airNoise.start(); rainNoise.start(); gust.start();

  let level = { air: 0, rain: 0, starlings: 0, crickets: 0, chorus: 0 };
  function setNight(minute, wet) {
    level = ambience(minute, wet);
    const t = ac.currentTime;
    air.gain.setTargetAtTime(0.13 * level.air, t, 0.6);
    rain.gain.setTargetAtTime(0.15 * level.rain, t, 0.6);
  }

  /* One note, struck and left to ring: two partials and a soft attack. */
  function pluck(freq, { at = ac.currentTime, vol = 0.06, ring = 1.4, type = 'sine' } = {}) {
    const g = gain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + ring);
    g.connect(master);
    for (const [ratio, share, shape] of [[1, 1, type], [2.01, 0.28, 'triangle']]) {
      const o = ac.createOscillator(); const s = gain(share);
      o.type = shape; o.frequency.value = freq * ratio;
      o.connect(s).connect(g); o.start(at); o.stop(at + ring + 0.05);
    }
  }
  /* A bell: inharmonic partials that die away at different speeds. */
  function bell(freq, at = ac.currentTime, vol = 0.05) {
    for (const [ratio, share, ring] of [[1, 1, 2.2], [2.76, 0.45, 1.2], [5.4, 0.22, 0.6]]) {
      const o = ac.createOscillator(); const g = gain();
      o.frequency.value = freq * ratio;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * share, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + ring);
      o.connect(g).connect(master); o.start(at); o.stop(at + ring + 0.05);
    }
  }
  /* A burst of shaped noise: wings, a pencil, a breath, thunder. */
  function burst({ at = ac.currentTime, dur = 0.4, vol = 0.1, type = 'bandpass', from = 800, to = from, q = 0.8, flutter = 0 }) {
    const s = source(); const f = filter(type, from, q); const g = gain();
    f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + dur);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + Math.min(0.03, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    let out = g;
    if (flutter) {
      /* Wings: the noise is chopped by a fast wave, a beat at a time. */
      const chop = gain(0.5); const o = ac.createOscillator(); const d = gain(0.5);
      o.frequency.value = flutter; o.connect(d).connect(chop.gain); o.start(at); o.stop(at + dur + 0.05);
      g.connect(chop); out = chop;
    }
    s.connect(f).connect(g); out.connect(master);
    s.start(at); s.stop(at + dur + 0.05);
  }
  /* A bird's call: a quick rising or falling whistle. */
  function chirp(at, base, vol) {
    const o = ac.createOscillator(); const g = gain();
    const up = Math.random() < 0.5;
    o.frequency.setValueAtTime(base * (up ? 0.8 : 1.25), at);
    o.frequency.exponentialRampToValueAtTime(base * (up ? 1.3 : 0.75), at + 0.09);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
    o.connect(g).connect(master); o.start(at); o.stop(at + 0.15);
  }

  /* The living parts of the bed are scheduled a little ahead, a few times a second. */
  const tick = setInterval(() => {
    if (ac.state !== 'running') return;
    const t = ac.currentTime + 0.05;
    if (level.starlings > 0.05 && Math.random() < 0.9 * level.starlings) {
      for (let k = 0; k < 3; k++) chirp(t + Math.random() * 0.25, 2400 + Math.random() * 1800, 0.016 * level.starlings);
    }
    if (level.crickets > 0.05) {
      /* A cricket: a train of short pulses at one pitch, then a rest. */
      if (Math.random() < 0.55) for (let k = 0; k < 4; k++) pluck(4400, { at: t + k * 0.045, vol: 0.012 * level.crickets, ring: 0.03 });
    }
    if (level.chorus > 0.05 && Math.random() < 0.3 + 0.5 * level.chorus) {
      const base = 1800 + Math.random() * 2200;
      const n = 2 + Math.floor(Math.random() * 4);
      for (let k = 0; k < n; k++) chirp(t + k * (0.08 + Math.random() * 0.05), base * (1 + (Math.random() - 0.5) * 0.2), 0.03 * level.chorus);
    }
  }, 260);

  /* The things you do. */
  const CUES = {
    note: ({ index = 0 } = {}) => pluck(wireNote(index), { vol: 0.08, ring: 1.6 }),
    found: () => { burst({ dur: 0.22, vol: 0.03, type: 'bandpass', from: 3200, to: 1800, q: 3 }); bell(783.99, ac.currentTime + 0.12, 0.07); },
    door: () => burst({ dur: 0.75, vol: 0.09, type: 'bandpass', from: 260, to: 2600, q: 0.9 }),
    startle: () => burst({ dur: 0.8, vol: 0.12, type: 'bandpass', from: 1200, to: 700, q: 0.6, flutter: 15 }),
    star: () => [0, 4, 7, 12].forEach((s, k) => pluck(1046.5 * 2 ** (s / 12), { at: ac.currentTime + k * 0.07, vol: 0.05, ring: 1.1 })),
    moon: () => bell(392, ac.currentTime, 0.07),
    set: () => { pluck(110, { vol: 0.07, ring: 3.2 }); burst({ dur: 1.6, vol: 0.04, type: 'lowpass', from: 1400, to: 200 }); },
    chart: ({ n = 5 } = {}) => { for (let k = 0; k < Math.min(5, n); k++) pluck(wireNote(5 + k), { at: ac.currentTime + k * 0.09, vol: 0.03, ring: 0.9 }); },
    switch: () => { burst({ dur: 0.04, vol: 0.12, type: 'highpass', from: 2400, q: 0.5 }); pluck(90, { vol: 0.05, ring: 0.18 }); },
    thunder: ({ delay = 1.5 } = {}) => {
      const at = ac.currentTime + delay;
      const near = delay < 1.2;
      if (near) burst({ at, dur: 0.25, vol: 0.12, type: 'bandpass', from: 1800, to: 400, q: 0.5 });
      burst({ at: at + (near ? 0.05 : 0), dur: 3.2, vol: near ? 0.32 : 0.2, type: 'lowpass', from: 160, to: 45, q: 0.5 });
    },
  };

  return {
    setNight,
    cue(name, opts) { if (ac.state === 'running') CUES[name]?.(opts); },
    on() { ac.resume(); master.gain.setTargetAtTime(0.8, ac.currentTime, 0.4); },
    off() { master.gain.setTargetAtTime(0, ac.currentTime, 0.15); setTimeout(() => { if (master.gain.value < 0.01) ac.suspend(); }, 900); },
    close() { clearInterval(tick); ac.close(); },
  };
}
