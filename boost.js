/* Gesture and timing shared with the boost regression checks. */
(function (root) {
  "use strict";
  const DURATION = 2.4;
  const RECHARGE = 5;

  class Boost {
    constructor() {
      this.reset();
    }
    reset() {
      this.start = 0;
      this.end = 0;
      this.ready = 0;
      this.total = 0;
      this.source = null;
    }
    trigger(now, source = null) {
      if (now < this.ready) return false;
      this.start = now;
      this.source = source;
      this.end = now + DURATION;
      this.ready = this.end + RECHARGE;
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
    fraction(now) {
      if (this.active(now)) return (this.end - now) / DURATION;
      return Math.max(0, Math.min(1, 1 - (this.ready - now) / RECHARGE));
    }
    release(now, source) {
      if (this.source !== source) return false;
      return this.stop(now);
    }
    stop(now) {
      this.source = null;
      if (!this.active(now)) return false;
      this.end = now;
      this.ready = now + RECHARGE;
      return true;
    }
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

  const api = { DURATION, RECHARGE, Boost, hasChord, clearance, sweptHit };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailBoost = api;
})(typeof window !== "undefined" ? window : globalThis);
