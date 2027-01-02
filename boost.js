/* Gesture and timing shared with the boost regression checks. */
(function (root) {
  "use strict";
  class Boost {
    constructor() {
      this.reset();
    }
    reset() {
      this.start = 0;
      this.end = 0;
      this.total = 0;
      this.missionCredits = 0;
      this.source = null;
      this.waiting = null;
    }
    // A hold that begins while the course stands still (lining up after a
    // heart, or in the Rabbit Hole) starts Boost when the course moves again.
    wait(source) {
      this.waiting = source;
    }
    takeWaiting() {
      const source = this.waiting;
      this.waiting = null;
      return source;
    }
    trigger(now, source = null) {
      if (this.active(now)) return false;
      this.start = now;
      this.source = source;
      // Hold until release. Keep the interval for exact gate-crossing times.
      this.end = Infinity;
      return true;
    }
    active(now) {
      return now >= this.start && now < this.end;
    }
    advance(from, to) {
      const boosted = Math.max(
        0,
        Math.min(this.end, to) - Math.max(this.start, from),
      );
      this.total += boosted;
      return to - from + boosted;
    }
    // Credit actual run-clock Boost time, not input events. Partial holds
    // accumulate across a run; a continuing life keeps the same total.
    takeMissionCredits() {
      const earned = Math.floor((this.total + 1e-9) / 3);
      const pending = Math.max(0, earned - this.missionCredits);
      this.missionCredits += pending;
      return pending;
    }
    release(now, source) {
      if (this.waiting === source) this.waiting = null;
      if (this.source !== source) return false;
      return this.stop(now);
    }
    stop(now) {
      this.source = this.waiting = null;
      if (!this.active(now)) return false;
      this.end = now;
      return true;
    }
  }

  // A repeatable reward after six seconds of real powered flight. Partial
  // holds accumulate; a hit (including a shield impact) loses only the fill.
  // This never alters speed, the run clock, inputs or paid currency.
  const RUSH_SECONDS = 6;
  class Rush {
    constructor() { this.reset(); }
    reset(enabled = false) {
      this.enabled = enabled;
      this.seconds = 0;
    }
    hit() { this.seconds = 0; }
    get progress() { return this.enabled ? Math.min(1, this.seconds / RUSH_SECONDS) : 0; }
    advance(boostedSeconds, eligible) {
      if (!this.enabled || !eligible || !Number.isFinite(boostedSeconds) || boostedSeconds <= 0) return 0;
      this.seconds += boostedSeconds;
      const rewards = Math.floor((this.seconds + 1e-9) / RUSH_SECONDS);
      this.seconds = Math.max(0, this.seconds - rewards * RUSH_SECONDS);
      return rewards;
    }
  }

  // Two seconds of rough stereo exhaust that loops without a click.
  function exhaust(context) {
    const rate = context.sampleRate;
    const length = 2 * rate;
    const seam = Math.floor(rate * 0.12);
    const buffer = context.createBuffer(2, length, rate);
    const pole = (hz) => 1 - Math.exp((-2 * Math.PI * hz) / rate);
    const deep = pole(140),
      body = pole(900),
      flutter = pole(18);
    for (let channel = 0; channel < 2; channel++) {
      const raw = new Float32Array(length + seam);
      let low = 0,
        mid = 0,
        swell = 0,
        crackle = 0;
      for (let i = 0; i < raw.length; i++) {
        const noise = Math.random() * 2 - 1;
        low += deep * (noise - low);
        mid += body * (noise - mid);
        swell += flutter * (noise - swell);
        // Sparse sharp pops give the flame its tearing edge.
        if (Math.random() < 90 / rate) crackle = 0.5 + 0.7 * Math.random();
        crackle *= 0.985;
        const roar = 5 * low + 2.1 * mid + 0.16 * noise + crackle * noise * 0.8;
        raw[i] = 0.62 * Math.tanh(roar * (1 + 9 * swell));
      }
      const samples = buffer.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        const mix = Math.min(1, i / seam) * (Math.PI / 2);
        samples[i] =
          i < seam
            ? raw[i] * Math.sin(mix) + raw[length + i] * Math.cos(mix)
            : raw[i];
      }
    }
    return buffer;
  }

  // Boost sound: an ignition thump, a roar with rushing air above it, and a
  // turbine that spools up while held and winds down on release. The buffer
  // is built once per audio context and shared by every hold. With the game's
  // recorded sounds the ignition and roar come from those instead.
  function createJet(context, sounds, output) {
    let buffer = sounds?.jet() ? null : exhaust(context);
    let voice, tail;
    // Stop and disconnect prior voices synchronously. A normal release gets
    // its wind-down, but a new hold, mute, or pause must never layer it.
    function cut(current, now) {
      if (!current) return;
      current.out.disconnect();
      for (const source of current.sources) {
        try {
          source.stop(now);
        } catch {
          // A source whose scheduled end has already passed is silent.
        }
      }
    }
    // Natural completion releases the destination connection and reference.
    // A late end event from an older voice cannot clear a newer tail.
    function finish(current) {
      current.sources[0].onended = () => {
        current.out.disconnect();
        if (tail === current) tail = null;
      };
      return current;
    }
    return (on, immediate = false) => {
      const now = context.currentTime;
      if (!on) {
        if (immediate) {
          cut(voice, now);
          cut(tail, now);
          voice = tail = null;
          return;
        }
        if (!voice) return;
        cut(tail, now);
        tail = voice;
        const { sources, turbines, roar, tone, out } = voice;
        voice = null;
        out.gain.cancelScheduledValues(now);
        out.gain.setTargetAtTime(0, now, 0.11);
        roar.playbackRate.setTargetAtTime(0.5, now, 0.16);
        tone.frequency.cancelScheduledValues(now);
        tone.frequency.setTargetAtTime(380, now, 0.12);
        for (const { osc, idle } of turbines) {
          osc.frequency.cancelScheduledValues(now);
          osc.frequency.setTargetAtTime(idle, now, 0.2);
        }
        for (const source of sources) source.stop(now + 0.6);
        return;
      }
      if (voice) return;
      cut(tail, now);
      tail = null;
      const out = context.createGain();
      out.gain.setValueAtTime(0, now);
      out.gain.setTargetAtTime(1, now, 0.012);
      out.connect(output ?? context.sfxOut ?? context.out ?? context.destination);
      const sources = [];
      const level = (peak, hold, attack, settle, fall = 0.22) => {
        const gain = context.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.setTargetAtTime(peak, now, attack);
        gain.gain.setTargetAtTime(hold, now + settle, fall);
        gain.connect(out);
        return gain;
      };
      const filter = (type, from, to, time) => {
        const node = context.createBiquadFilter();
        node.type = type;
        node.frequency.setValueAtTime(from, now);
        node.frequency.setTargetAtTime(to, now, time);
        return node;
      };
      const loop = (from, to, time) => {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.playbackRate.setValueAtTime(from, now);
        source.playbackRate.setTargetAtTime(to, now, time);
        sources.push(source);
        return source;
      };

      const kit = sounds?.jet();
      if (kit) {
        buffer = kit.thrust;
        const roar = loop(0.72, 1, 0.16);
        const tone = filter("lowpass", 700, 12000, 0.12);
        roar.connect(tone).connect(level(1, 1, 0.05, 0.1));
        const ignite = context.createBufferSource();
        ignite.buffer = kit.ignite;
        ignite.connect(level(1, 1, 0.001, 0.1));
        sources.push(ignite);
        voice = finish({ sources, turbines: [], roar, tone, out });
        for (const source of sources) source.start(now);
        return;
      }
      buffer ??= exhaust(context);
      const roar = loop(0.6, 1.06, 0.2);
      const tone = filter("lowpass", 420, 2600, 0.13);
      roar.connect(tone).connect(level(0.3, 0.2, 0.02, 0.16));
      loop(1.2, 1.7, 0.3)
        .connect(filter("highpass", 900, 2400, 0.25))
        .connect(level(0.16, 0.085, 0.05, 0.2));

      const oscillator = (type, from, to, time, gain) => {
        const osc = context.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(from, now);
        osc.frequency.setTargetAtTime(to, now, time);
        osc.connect(gain);
        sources.push(osc);
        return osc;
      };
      // Slightly detuned pairs beat against each other like spinning blades.
      const whine = level(0.02, 0.026, 0.18, 0.5);
      const turbines = [
        [290, 940],
        [293, 951],
        [580, 1893],
      ].map(([idle, full]) => ({
        idle,
        osc: oscillator("triangle", idle, full, 0.34, whine),
      }));
      oscillator("sine", 150, 44, 0.07, level(0.2, 0, 0.006, 0.05, 0.08));

      voice = finish({ sources, turbines, roar, tone, out });
      for (const source of sources) source.start(now);
    };
  }

  function hasChord(pointers) {
    let left = false;
    let right = false;
    for (const p of pointers.values()) {
      if (!p.finger) continue;
      if (p.side < 0) left = true;
      if (p.side > 0) right = true;
    }
    return left && right;
  }

  // Test the angular sweep only while the ship overlaps the wall's depth.
  // Returns the angle left between the two, below zero for a hit.
  function clearance(z, dz, depth, relativeAngle, sweep, halfWidth) {
    if (z > depth || z + dz < -depth) return Infinity;
    const from = dz > 0 ? Math.max(0, (-depth - z) / dz) : 0;
    const to = dz > 0 ? Math.min(1, (depth - z) / dz) : 1;
    const mid = relativeAngle + sweep * ((from + to) / 2);
    const wrapped = Math.atan2(Math.sin(mid), Math.cos(mid));
    return Math.abs(wrapped) - (halfWidth + (Math.abs(sweep) * (to - from)) / 2);
  }
  const sweptHit = (...args) => clearance(...args) < 0;

  const api = { Boost, Rush, RUSH_SECONDS, createJet, hasChord, clearance, sweptHit };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailBoost = api;
})(typeof window !== "undefined" ? window : globalThis);
