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
 *     obstacle, an open arc of this obstacle can be reached in the time
 *     between the two at the level's share of the maximum steering speed
 *     (SAFETY on the easiest levels, up to MAX_STEER on the hardest). When
 *     the normal spacing is too short, the obstacle is pushed further back to
 *     give that time.
 *  3. Its main opening moves at most VIEW from the previous one, so on the
 *     normal path the opening stays on the visible side of the rail instead
 *     of hiding behind it.
 *
 * Difficulty: the main opening is made to move by at least a share of the
 * steering the time allows (the level's `drift`, rising with time), and
 * blades are aimed at the line the player is flying, so staying still is
 * never safe for long. Gates narrow and spinners speed up as a run goes on.
 *
 * Runs in the browser (window.NeonRailObstacles) and in Node (module.exports)
 * so scripts/check-gaps.js can test the same code the game uses.
 */
(function (root) {
  const TAU = Math.PI * 2;
  const HIT = 0.07; // ship's collision half-width (radians)
  const TURN = 3.3; // maximum steering speed (radians per second)
  const SAFETY = 0.6; // share of TURN a player is expected to need
  const MAX_STEER = 0.78; // highest share of TURN any level may ask for
  const MIN_OPEN = Math.PI / 3; // 60 degrees
  const MIN_HALF_GAP = 0.62; // smallest gate half-gap: 2 * (0.62 - HIT) = 63 degrees
  const NOTCH_HALF_GAP = 0.52; // second, tighter exit for walls that wrap the rail
  const VIEW = 1.5; // how far the main opening may move between obstacles
  const MAX_EXTRA = 0.9; // most extra seconds an obstacle may be pushed back
  const SPIN_BLADE = 0.27;
  const N = 720; // sample points around the rail (half a degree apart)
  const STEP = TAU / N;

  const wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

  function hits(parts, a) {
    for (const p of parts) if (Math.abs(wrap(a - p.c)) < p.w + HIT) return true;
    return false;
  }

  // 1 where the ship can be without touching any wall of any colour.
  function freeMask(ob) {
    const m = new Uint8Array(N);
    for (let i = 0; i < N; i++) m[i] = hits(ob.parts, i * STEP) ? 0 : 1;
    return m;
  }

  // 1 where a player could survive passing the obstacle. Every wall is
  // solid. Spinners turn, so any angle can be safe at the moment one passes.
  function passMask(ob) {
    if (ob.spin) return new Uint8Array(N).fill(1);
    return freeMask(ob);
  }

  // Share of the maximum steering speed a level expects a player to use. It
  // rises slowly through a run, so even the easier levels end eventually.
  function steerShare(tune, t) {
    const s = tune && Number.isFinite(tune.steer) ? tune.steer : SAFETY;
    const rise = tune && Number.isFinite(tune.steer) ? (t || 0) * 0.0012 : 0;
    return Math.min(MAX_STEER, Math.max(SAFETY, s + rise));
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

  // Open a real cutout in the wall opposite the main opening. Rendering and
  // collision both use these two pieces, so there is no invisible middle wall.
  function notchedWall(c, w, k, h) {
    const half = (w - NOTCH_HALF_GAP) / 2;
    const offset = NOTCH_HALF_GAP + half;
    return [
      { c: c - offset, w: half, k, h },
      { c: c + offset, w: half, k, h },
    ];
  }

  function createGenerator(random) {
    random = random || Math.random;
    const rnd = (a, b) => a + random() * (b - a);
    const pick = (list) => list[Math.floor(random() * list.length)];
    const col = () => (random() < 0.5 ? "a" : "b");
    let lastGap = 0,
      lastSide = 1,
      prevPass = startMask(0);

    function build(type, g, t, line) {
      const back = g + Math.PI;
      const hg = Math.max(MIN_HALF_GAP, rnd(0.78, 0.95) - t * 0.006);
      // a blade across the line the player is flying, so they must move
      if (type === "blade")
        return {
          parts: [
            {
              c: line + rnd(-0.2, 0.2),
              w: Math.min(0.75, rnd(0.34, 0.52) + t * 0.002),
              k: "solid",
            },
          ],
        };
      // two blades forming a corridor around the new opening
      if (type === "pair") {
        const w = rnd(0.4, 0.55);
        return {
          parts: [
            { c: g + hg + w, w, k: "solid" },
            { c: g - hg - w, w, k: "solid" },
          ],
        };
      }
      if (type === "gate")
        return { parts: notchedWall(back, Math.PI - hg, "solid", 0.9) };
      if (type === "spinner") {
        const c = random() * TAU;
        return {
          parts: [0, 1, 2].map((i) => ({
            c: c + (i * TAU) / 3,
            w: SPIN_BLADE,
            k: "solid",
          })),
          spin:
            (random() < 0.5 ? -1 : 1) *
            rnd(0.9 + Math.min(t, 90) * 0.004, 1.3 + Math.min(t, 90) * 0.012),
          rot: random() * TAU,
        };
      }
      if (type === "colour")
        return { parts: notchedWall(back, Math.PI - hg, col(), 1.05) };
      if (type === "split") {
        const k = col(),
          w = (Math.PI - hg - NOTCH_HALF_GAP) / 2;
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
          ...notchedWall(back, sw, "solid", 0.95),
          { c: g + hg + w, w, k, h: 0.95 },
          { c: g - hg - w, w, k, h: 0.95 },
        ],
      };
    }

    function check(ob, secs, share) {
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
      const extraSecs = Math.max(0, need / (TURN * share) - secs);
      return { open, need, extraSecs };
    }

    // `tune` comes from the level profile: `steer` is the share of the
    // maximum steering speed to plan for, `drift` the least share of the
    // reachable distance the opening must move.
    function next(t, secs, tune) {
      const share = steerShare(tune, t);
      const drift = Math.min(
        0.85,
        (tune && Number.isFinite(tune.drift) ? tune.drift : 0) + t * 0.004,
      );
      const pool = ["blade", "blade", "pair", "gate"];
      if (t > 5) pool.push("spinner");
      if (t > 7) pool.push("colour", "split", "pair");
      if (t > 22) pool.push("colourgate", "split", "spinner", "blade");
      const shift = Math.min(VIEW, TURN * share * secs);
      const line = lastGap;
      for (let attempt = 0; attempt < 40; attempt++) {
        const type =
          attempt < 30 ? pick(pool) : pick(["blade", "pair", "spinner"]);
        // zig-zag: move the opening away from where the player is, usually
        // to the other side from the last move
        const side = random() < 0.65 ? -lastSide : lastSide;
        const lo = attempt < 20 ? drift : 0;
        const g = lastGap + side * shift * rnd(lo, 1);
        const ob = build(type, g, t, line);
        const r = check(ob, secs, share);
        if (r.open < MIN_OPEN || r.extraSecs > MAX_EXTRA) continue;
        prevPass = passMask(ob);
        if (!ob.spin) {
          lastSide = side;
          lastGap = wrap(g);
        }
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
      lastSide = random() < 0.5 ? -1 : 1;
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
    steerShare,
    wrap,
    TAU,
    HIT,
    TURN,
    SAFETY,
    MAX_STEER,
    MIN_OPEN,
    VIEW,
    MAX_EXTRA,
    STEP,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailObstacles = api;
})(typeof window !== "undefined" ? window : globalThis);
