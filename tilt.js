/* Device-relative gravity, projected onto the game's horizontal axis. */
(function (root) {
  "use strict";
  const RAD = Math.PI / 180;
  const DEAD_ZONE = 3;
  const FRESH_MS = 1200;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const normalize = (angle) => ((angle % 360) + 360) % 360;

  function roll(beta, gamma, angle) {
    if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return null;
    const heading = normalize(angle) * RAD;
    const x = Math.sin(gamma * RAD) * Math.cos(beta * RAD);
    const down = Math.sin(beta * RAD);
    const horizontal = x * Math.cos(heading) + down * Math.sin(heading);
    return Math.asin(clamp(horizontal, -1, 1)) / RAD;
  }

  class Tilt {
    constructor(sensitivity = 50) {
      this.sensitivity = sensitivity;
      this.reset();
    }
    reset() {
      this.angle = null;
      this.neutral = null;
      this.latest = null;
      this.filtered = 0;
      this.at = -Infinity;
    }
    recenter(now) {
      this.neutral = now - this.at <= FRESH_MS ? this.latest : null;
      this.filtered = 0;
    }
    sample(beta, gamma, angle, now) {
      angle = normalize(angle);
      const reading = roll(beta, gamma, angle);
      if (reading === null) return false;
      const elapsed = now - this.at;
      this.latest = reading;
      this.at = now;
      if (this.angle !== angle || this.neutral === null) {
        this.angle = angle;
        this.neutral = reading;
        this.filtered = 0;
      } else {
        const offset = reading - this.neutral;
        this.filtered =
          elapsed > FRESH_MS
            ? offset
            : this.filtered +
              (offset - this.filtered) * (1 - Math.exp(-elapsed / 65));
      }
      return true;
    }
    steering(now) {
      if (now - this.at > FRESH_MS) return 0;
      const magnitude = Math.max(0, Math.abs(this.filtered) - DEAD_ZONE);
      const full = 34 - 0.23 * clamp(this.sensitivity, 0, 100);
      return Math.sign(this.filtered) * clamp(magnitude / (full - DEAD_ZONE), 0, 1);
    }
  }

  const api = { Tilt, roll };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailTilt = api;
})(typeof window !== "undefined" ? window : globalThis);
