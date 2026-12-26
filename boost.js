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
      if (this.source !== source) return false;
      return this.stop(now);
    }
    stop(now) {
      this.source = null;
      if (!this.active(now)) return false;
      this.end = now;
      return true;
    }
  }

  // Reuse one noise buffer per audio context. A low rumble under the
  // rushing air keeps the jet audible even at low turbine speeds.
  function createJet(context) {
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1, 2 * rate, rate);
    const samples = buffer.getChannelData(0);
    const cutoff = 1 - Math.exp(-2 * Math.PI * 210 / rate);
    let low = 0;
    for (let i = 0; i < samples.length; i++) {
      const noise = Math.random() * 2 - 1;
      low += cutoff * (noise - low);
      const phase = 2 * Math.PI * i / rate;
      samples[i] = 3 * low + 0.35 * noise +
        0.045 * Math.sin(116 * phase) + 0.018 * Math.sin(712 * phase);
    }

    let voice;
    return (on, immediate = false) => {
      const now = context.currentTime;
      if (!on) {
        if (!voice) return;
        const { source, gain } = voice;
        voice = null;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0, now, immediate ? 0.005 : 0.035);
        source.playbackRate.setTargetAtTime(0.6, now, 0.06);
        source.stop(now + (immediate ? 0.025 : 0.18));
        return;
      }
      if (voice) return;
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.playbackRate.setValueAtTime(0.56, now);
      source.playbackRate.setTargetAtTime(1.18, now, 0.16);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(650, now);
      filter.frequency.setTargetAtTime(3400, now, 0.1);
      gain.gain.setValueAtTime(0, now);
      gain.gain.setTargetAtTime(0.21, now, 0.025);
      gain.gain.setTargetAtTime(0.13, now + 0.14, 0.18);
      source.connect(filter).connect(gain).connect(context.destination);
      source.start(now);
      voice = { source, gain };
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

  const api = { Boost, createJet, hasChord, clearance, sweptHit };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailBoost = api;
})(typeof window !== "undefined" ? window : globalThis);
