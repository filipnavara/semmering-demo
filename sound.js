import * as T from "three";

const clamp = (x) => T.MathUtils.clamp(x, 0, 1);
const names = [
  "Praha Vysočany",
  "Praha hlavní nádraží",
  "Praha Smíchov",
  "Praha Žvahov",
  "Praha Jinonice",
];
// Local synthesis only. All pitches use train speed in m/s, independent of
// the playback multiplier. The audio clock runs even between display frames.
export function railAudio(stops, ctx = new AudioContext()) {
  const out = ctx.createGain(),
    limiter = ctx.createDynamicsCompressor();
  out.gain.value = 0;
  limiter.threshold.value = -14;
  limiter.ratio.value = 5;
  out.connect(limiter).connect(ctx.destination);
  const cabin = ctx.createBiquadFilter();
  cabin.type = "lowpass";
  cabin.frequency.value = 14000;
  cabin.connect(out);
  const room = ctx.createConvolver(),
    send = ctx.createGain();
  const impulse = ctx.createBuffer(
    2,
    Math.floor(ctx.sampleRate * 1.85),
    ctx.sampleRate,
  );
  for (let ch = 0; ch < 2; ch++) {
    const a = impulse.getChannelData(ch);
    for (let i = 0; i < a.length; i++) {
      const t = i / ctx.sampleRate;
      if (t > 0.032) a[i] = (Math.random() * 2 - 1) * Math.exp(-4.3 * t);
    }
    for (const echo of [0.056, 0.092, 0.139])
      a[Math.floor((echo + 0.006 * ch) * ctx.sampleRate)] += 8;
  }
  room.buffer = impulse;
  send.gain.value = 0;
  send.connect(room).connect(cabin);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const white = noise.getChannelData(0);
  for (let i = 0; i < white.length; i++) white[i] = Math.random() * 2 - 1;

  function bus() {
    const pan = ctx.createStereoPanner();
    pan.connect(cabin);
    pan.connect(send);
    return pan;
  }
  const train = bus(),
    other = bus();
  function set(param, value, tau = 0.065) {
    param.setTargetAtTime(value, ctx.currentTime, tau);
  }
  function volume(node, to) {
    const g = ctx.createGain();
    g.gain.value = 0;
    node.connect(g).connect(to);
    return (v) => set(g.gain, v);
  }
  function tone(to, type = "sine") {
    const node = ctx.createOscillator();
    node.type = type;
    const gain = volume(node, to);
    node.start();
    return (freq, level) => {
      set(node.frequency, freq);
      gain(level);
    };
  }
  function band(to, q) {
    const node = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    node.buffer = noise;
    node.loop = true;
    filter.type = "bandpass";
    filter.Q.value = q;
    node.connect(filter);
    node.start(0, Math.random() * 3);
    const gain = volume(filter, to);
    return (freq, level) => {
      set(filter.frequency, freq);
      gain(level);
    };
  }
  // Two axles per bogie hitting a joint. Short broadband attack, then
  // separate damped resonances of the wheel and steel rail.
  function joints(to) {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
      a = b.getChannelData(0);
    for (const [offset, v] of [
      [0, 1],
      [0.195, 0.81],
      [1.09, 0.72],
      [1.285, 0.64],
    ]) {
      for (let i = 0; i < ctx.sampleRate * 0.24; i++) {
        const t = i / ctx.sampleRate;
        a[i + Math.floor(offset * ctx.sampleRate)] +=
          v *
          (1 - Math.exp(-1800 * t)) *
          (white[i] * 0.72 * Math.exp(-108 * t) +
            0.56 * Math.sin(648 * t) * Math.exp(-23 * t) +
            0.25 * Math.sin(1986 * t) * Math.exp(-34 * t) +
            0.17 * Math.sin(5096 * t) * Math.exp(-49 * t));
      }
    }
    const node = ctx.createBufferSource();
    node.buffer = b;
    node.loop = true;
    const gain = volume(node, to);
    node.start();
    return (rate, level) => {
      set(node.playbackRate, Math.max(0.4, rate));
      gain(level);
    };
  }
  const rolling = band(train, 0.85),
    rattle = band(train, 2.1),
    wind = band(train, 0.48);
  const motor = tone(train),
    harmonic = tone(train),
    diesel = tone(train, "triangle");
  const brake = band(train, 12),
    squeal = tone(train),
    hiss = band(train, 0.7),
    rail = joints(train);
  const rush = band(other, 0.7),
    axles = joints(other),
    whine = tone(other);
  // A slow firing pulse gives the two-axle diesel a different timbre from
  // the electric traction harmonics, especially at idle.
  const exhaust = band(train, 3.8);
  let previous = null,
    lastHold = 0,
    announcement;
  function announce(index) {
    const now = ctx.currentTime;
    for (const [i, f] of [659, 880, 988].entries()) {
      const bell = ctx.createOscillator(),
        g = ctx.createGain(),
        t = now + 0.2 * i;
      bell.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.052, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.81);
      bell.connect(g).connect(out);
      bell.start(t);
      bell.stop(t + 0.82);
    }
    const speech = window.speechSynthesis;
    const voice = speech
      ?.getVoices()
      .find((v) => v.localService && v.lang.startsWith("cs"));
    if (!voice || speech.speaking || speech.pending) return;
    const message = new SpeechSynthesisUtterance(
      "Příští stanice. " + names[index] + ".",
    );
    message.lang = voice.lang;
    message.voice = voice;
    message.volume = 0.56;
    announcement = message;
    message.onend = () => {
      if (message === announcement) announcement = null;
    };
    speech.speak(message);
  }
  function silence() {
    if (announcement) {
      window.speechSynthesis.cancel();
      announcement = null;
    }
    set(out.gain, 0, 0.026);
    previous = null;
  }
  function update({
    distance,
    speed,
    hold,
    suburban,
    tunnel,
    bridge,
    trackside,
    cab,
    pan,
    range,
    radial,
    passing,
  }) {
    const moving = hold > 0 ? 0 : speed / 16.7;
    const approach = stops.findIndex((d) => d >= distance);
    const remaining = stops[approach] - distance;
    if (
      previous !== null &&
      distance >= previous &&
      distance - previous < 30 &&
      approach > 0 &&
      remaining <= 175 &&
      stops[approach] - previous > 175
    )
      announce(approach);
    previous = distance;
    const proximity = trackside ? 0.12 + 0.88 / (1 + range / 29) : 1;
    const pitch = trackside ? 343 / (343 + radial) : 1;
    const braking = clamp(1 - remaining / 128) * moving;
    const power = clamp(moving * 1.55);
    set(out.gain, 0.82);
    set(cabin.frequency, cab ? 3200 : 14500);
    set(send.gain, tunnel * 0.95 + 0.06);
    set(train.pan, trackside ? pan * 0.9 : 0);
    rolling((98 + moving * 122) * pitch, (0.04 + moving * 0.35) * proximity);
    rattle(
      (690 + moving * 350) * pitch,
      moving * (0.083 + bridge * 0.18) * proximity,
    );
    wind(1840, moving * moving * 0.035 * proximity);
    const hz = suburban ? 74 + moving * 224 : 36 + moving * 38;
    motor(hz * pitch, proximity * (suburban ? 0.012 + 0.022 * power : 0.048));
    harmonic(
      hz * pitch * (suburban ? 2.013 : 2.99),
      proximity * (suburban ? 0.012 : 0.02) * power,
    );
    diesel(
      hz * 0.51 * pitch,
      suburban ? 0 : proximity * (0.062 + 0.083 * power),
    );
    exhaust(hz * 1.52, suburban ? 0 : proximity * (0.19 + 0.23 * power));
    rail(
      moving * (suburban ? 1.32 : 1.04) * pitch,
      (0.29 + bridge * 0.18) * power * proximity,
    );
    brake(1920 + moving * 220, braking * 0.34 * proximity);
    squeal(1080 + moving * 120, braking * 0.052 * proximity);
    hiss(3080, hold > 1.82 && hold <= lastHold ? 0.125 * proximity : 0);
    lastHold = hold;
    const level = passing ? 1 / (1 + (passing.range / 22) ** 2) : 0;
    const shift = passing ? 343 / (343 + passing.radial) : 1;
    set(other.pan, passing?.pan ?? 0);
    rush(410 * shift, 0.54 * level);
    axles(1.43 * shift, 0.26 * level);
    whine(249 * shift, 0.048 * level);
  }
  return { update, silence, resume: () => ctx.resume() };
}
