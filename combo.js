/* Near misses: skim a wall without touching it, and chain them for points. */
(function (root) {
  "use strict";
  const CLOSE = 0.14; // radians between the hull and the wall, about 8 degrees
  const WINDOW = 5; // seconds to find the next one
  const MAX_BONUS = 5;

  class Combo {
    constructor() {
      this.reset();
    }
    reset() {
      this.count = 0;
      this.total = 0;
      this.longest = 0;
      this.until = 0;
    }
    // Call once per cleared gate. Returns the points earned, 0 if not close.
    pass(now, clearance) {
      if (!(clearance >= 0 && clearance < CLOSE)) return 0;
      this.count = now <= this.until ? this.count + 1 : 1;
      this.until = now + WINDOW;
      this.total++;
      this.longest = Math.max(this.longest, this.count);
      return Math.min(MAX_BONUS, this.count);
    }
    crash() {
      this.until = this.count = 0;
    }
  }

  const api = { CLOSE, WINDOW, MAX_BONUS, Combo };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonCombo = api;
})(globalThis);
