/*
 * Neon Rail obstacle generator.
 *
 * Every obstacle is made of wall arcs ("parts") around the rail. An arc is
 * centred on angle `c` and covers `c - w` to `c + w`. Angles are radians,
 * 0 is the top of the rail where the ship starts.
 *
 * Rules the generator enforces for every obstacle:
 *  1. It leaves an open arc of at least MIN_OPEN (60 degrees) with no wall of
 *     any colour, measured after the ship's own collision width.
 *  2. From every angle where a player could have survived the previous
 *     obstacle (including passing a colour wall by switching colour), an open
 *     arc of this obstacle can be reached in the time between the two at
 *     SAFETY times the maximum steering speed. When the normal spacing is too
 *     short, the obstacle is pushed further back to give that time.
 *  3. Its main opening moves at most VIEW from the previous one, so on the
 *     normal path the opening stays on the visible side of the rail instead
 *     of hiding behind it.
 *
 * Runs in the browser (window.NeonRailObstacles) and in Node (module.exports)
 * so scripts/check-gaps.js can test the same code the game uses.
 */
(function (root) {
  const TAU = Math.PI * 2;
  const HIT = 0.07; // ship's collision half-width (radians)
  const TURN = 3.3; // maximum steering speed (radians per second)
  const SAFETY = 0.6; // share of TURN a player is expected to need
  const MIN_OPEN = Math.PI / 3; // 60 degrees
  const MIN_HALF_GAP = 0.62; // smallest gate half-gap: 2 * (0.62 - HIT) = 63 degrees
  const VIEW = 1.5; // how far the main opening may move between obstacles
  const MAX_EXTRA = 0.9; // most extra seconds an obstacle may be pushed back
  const SPIN_BLADE = 0.27;
  const N = 720; // sample points around the rail (half a degree apart)
  const STEP = TAU / N;

  const wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

  function hits(parts, a, solidOnly) {
    for (const p of parts) {
      if (solidOnly && p.k !== "solid") continue;
      if (Math.abs(wrap(a - p.c)) < p.w + HIT) return true;
    }
    return false;
  }

  // 1 where the ship can be without touching any wall of any colour.
  function freeMask(ob) {
    const m = new Uint8Array(N);
    for (let i = 0; i < N; i++) m[i] = hits(ob.parts, i * STEP, false) ? 0 : 1;
    return m;
  }

  // 1 where a player could survive: colour walls count as passable because
  // the player can switch to their colour. Spinners turn, so any angle can be
  // safe at the moment one passes.
  function passMask(ob) {
    const m = new Uint8Array(N);
    if (ob.spin) return m.fill(1);
    for (let i = 0; i < N; i++) m[i] = hits(ob.parts, i * STEP, true) ? 0 : 1;
    return m;
  }

  function startMask(theta) {
    const m = new Uint8Array(N);
    m[((Math.round(theta / STEP) % N) + N) % N] = 1;
    return m;
  }

  // Longest run of open samples around the circle, in radians.
  function largestOpen(mask) {
    let best = 0,
      run = 0;
    for (let i = 0; i < 2 * N; i++) {
      if (mask[i % N]) {
        run++;
        if (run > best) best = run;
      } else run = 0;
    }
    return Math.min(best, N) * STEP;
  }

  // For each sample, the angle to the nearest open sample.
  function distanceTo(mask) {
    const d = new Float64Array(N).fill(Infinity);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < N; i++) {
        if (mask[i]) d[i] = 0;
        else d[i] = Math.min(d[i], d[(i + N - 1) % N] + 1);
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = N - 1; i >= 0; i--) {
        d[i] = Math.min(d[i], d[(i + 1) % N] + 1);
      }
    }
    return d;
  }

  // Worst-case steering a player needs to get from anywhere in `from` to an
  // open part of `to`, in radians.
  function steerNeeded(from, to) {
    const d = distanceTo(to);
    let worst = 0;
    for (let i = 0; i < N; i++) if (from[i] && d[i] > worst) worst = d[i];
    return worst * STEP;
  }

  // The narrowest open arc a spinner ever leaves, whatever its rotation.
  function spinnerOpen() {
    return TAU / 3 - 2 * (SPIN_BLADE + HIT);
  }

  function createGenerator(random) {
    random = random || Math.random;
    const rnd = (a, b) => a + random() * (b - a);
    const pick = (list) => list[Math.floor(random() * list.length)];
    const col = () => (random() < 0.5 ? "a" : "b");
    let lastGap = 0,
      prevPass = startMask(0);

    function build(type, g, t) {
      const back = g + Math.PI;
      const hg = Math.max(MIN_HALF_GAP, rnd(0.82, 0.95) - t * 0.004);
      if (type === "blade")
        return {
          parts: [{ c: back + rnd(-1, 1), w: rnd(0.32, 0.5), k: "solid" }],
        };
      if (type === "pair")
        return {
          parts: [
            { c: g + Math.PI / 2 + 0.15, w: 0.36, k: "solid" },
            { c: g - Math.PI / 2 - 0.15, w: 0.36, k: "solid" },
          ],
        };
      if (type === "gate")
        return { parts: [{ c: back, w: Math.PI - hg, k: "solid", h: 0.9 }] };
      if (type === "spinner") {
        const c = random() * TAU;
        return {
          parts: [0, 1, 2].map((i) => ({
            c: c + (i * TAU) / 3,
            w: SPIN_BLADE,
            k: "solid",
          })),
          spin:
            (random() < 0.5 ? -1 : 1) * rnd(0.8, 1.2 + Math.min(t, 60) * 0.01),
          rot: random() * TAU,
        };
      }
      if (type === "colour")
        return { parts: [{ c: back, w: Math.PI - hg, k: col(), h: 1.05 }] };
      if (type === "split") {
        const k = col(),
          w = (Math.PI - hg) / 2;
        return {
          parts: [
            { c: g + hg + w, w, k, h: 1.05 },
            { c: g - hg - w, w, k: k === "a" ? "b" : "a", h: 1.05 },
          ],
        };
      }
      // colourgate: solid block opposite the opening, colour arcs between
      const sw = 1.0,
        w = (Math.PI - sw - hg) / 2,
        k = col();
      return {
        parts: [
          { c: back, w: sw, k: "solid", h: 0.95 },
          { c: g + hg + w, w, k, h: 0.95 },
          { c: g - hg - w, w, k, h: 0.95 },
        ],
      };
    }

    function check(ob, secs) {
      let open, need;
      if (ob.spin) {
        open = spinnerOpen();
        // a spinner always has an opening within one blade of any angle
        need = SPIN_BLADE + HIT;
      } else {
        const free = freeMask(ob);
        open = largestOpen(free);
        need = steerNeeded(prevPass, free);
      }
      const extraSecs = Math.max(0, need / (TURN * SAFETY) - secs);
      return { open, need, extraSecs };
    }

    function next(t, secs) {
      const pool = ["blade", "blade", "pair", "gate"];
      if (t > 5) pool.push("spinner");
      if (t > 7) pool.push("colour", "split", "colour");
      if (t > 22) pool.push("colourgate", "split", "spinner");
      const shift = Math.min(VIEW, TURN * SAFETY * secs);
      for (let attempt = 0; attempt < 40; attempt++) {
        const type =
          attempt < 30 ? pick(pool) : pick(["blade", "pair", "spinner"]);
        const g = lastGap + rnd(-shift, shift);
        const ob = build(type, g, t);
        const r = check(ob, secs);
        if (r.open < MIN_OPEN || r.extraSecs > MAX_EXTRA) continue;
        prevPass = passMask(ob);
        if (!ob.spin) lastGap = wrap(g);
        return Object.assign(ob, {
          type,
          gap: ob.spin ? null : wrap(g),
          spin: ob.spin || 0,
          rot: ob.rot || 0,
          open: r.open,
          need: r.need,
          extraSecs: r.extraSecs,
        });
      }
      throw new Error("no obstacle fits");
    }

    function reset(theta) {
      lastGap = theta || 0;
      prevPass = startMask(lastGap);
    }

    return { next, reset };
  }

  const api = {
    createGenerator,
    freeMask,
    passMask,
    largestOpen,
    steerNeeded,
    wrap,
    TAU,
    HIT,
    TURN,
    SAFETY,
    MIN_OPEN,
    VIEW,
    MAX_EXTRA,
    STEP,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailObstacles = api;
})(typeof window !== "undefined" ? window : globalThis);
