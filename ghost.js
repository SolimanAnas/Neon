/*
 * The line a run flew, small enough to travel in a link. The angle is
 * sampled every few metres of rail, not every few moments, so a ghost
 * passes each gate where its pilot did even if only one of you boosts.
 */
(function (root) {
  "use strict";
  const STEP = 4; // rail units between samples
  const LIMIT = 360; // samples, about 75 seconds on Starter
  const REACH = 1.8; // most the angle can change in one sample
  const HALF = 31;
  const LETTERS =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const UNIT = REACH / HALF;
  const valid = (line) =>
    typeof line === "string" &&
    line.length > 0 &&
    line.length <= LIMIT &&
    /^[\w-]+$/.test(line) &&
    !line.includes("_");

  class Recorder {
    constructor() {
      this.reset();
    }
    reset() {
      this.line = "";
      this.angle = 0; // where playback will be, so errors never build up
      this.distance = 0;
      this.theta = 0;
    }
    // Call each frame with the total distance flown and the current angle.
    add(distance, theta) {
      while (this.line.length < LIMIT) {
        const at = (this.line.length + 1) * STEP;
        if (at > distance) break;
        const share = (at - this.distance) / (distance - this.distance);
        const angle = this.theta + (theta - this.theta) * share;
        const move = Math.max(
          -HALF,
          Math.min(HALF, Math.round((angle - this.angle) / UNIT)),
        );
        this.angle += move * UNIT;
        this.line += LETTERS[move + HALF];
      }
      this.distance = distance;
      this.theta = theta;
    }
  }

  function play(line) {
    const angles = [0];
    for (const letter of line)
      angles.push(angles.at(-1) + (LETTERS.indexOf(letter) - HALF) * UNIT);
    const end = line.length * STEP;
    return {
      end,
      // The angle at a distance, or null once the line has ended.
      at(distance) {
        if (distance > end) return null;
        const i = Math.min(line.length - 1, Math.floor(distance / STEP));
        const share = distance / STEP - i;
        // Curve through the neighbours, so turns look flown, not folded.
        const p = (n) => angles[Math.max(0, Math.min(line.length, n))];
        const a = p(i),
          b = p(i + 1);
        const m = (b - p(i - 1)) / 2,
          n = (p(i + 2) - a) / 2;
        const s2 = share * share,
          s3 = s2 * share;
        return (
          a * (2 * s3 - 3 * s2 + 1) +
          m * (s3 - 2 * s2 + share) +
          b * (3 * s2 - 2 * s3) +
          n * (s3 - s2)
        );
      },
    };
  }

  const api = { STEP, LIMIT, UNIT, valid, Recorder, play };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonGhost = api;
})(globalThis);
