/*
 * Challenge links, the Daily Rail and share text. No server: a link carries
 * the course seed, level, time and nickname after the "#", which browsers
 * never send to the host. Times in a link are claims, not proof.
 */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const levels = node ? require("./levels.js") : root.NeonRailLevels;

  const ghosts = node ? require("./ghost.js") : root.NeonGhost;

  // v1 and v2 retain the original pickup layout. From v3 on, the version is
  // the rules version (with or without a ghost): v3 has the revised pickups,
  // v4 varied power-ups, v5 paying Boost lanes, v6 Boost Rush. Don't invalidate
  // existing links. The Daily Rail stays on v4, where lanes are only shown.
  const VERSION = 6;
  const OLDEST = 1;
  const BALANCED_DAY = 20815; // 28 December 2026, first complete day on new rules
  const VARIED_DAY = 20817; // 30 December 2026, once the update has spread
  const dailyRules = day => day >= VARIED_DAY ? 4 : day >= BALANCED_DAY ? 3 : 2;
  const linkRules = version => version >= 3 ? version : 2;
  const FIRST_DAY = 20809; // 22 December 2026, in days since 1970
  const MAX_TIME = 3600 * 100; // hundredths of a second
  const NAME_LENGTH = 16;
  // Monday to Sunday, gentle to hard. Every level here is open to everyone.
  const WEEK = [
    "starter",
    "cruise",
    "starter",
    "cruise",
    "velocity",
    "velocity",
    "rush",
  ];
  const storageKey = "neonrail-daily-v1";

  const cleanName = (name) =>
    Array.from(
      String(name ?? "")
        .normalize("NFC")
        .replace(/[^\p{L}\p{M}\p{N} _-]/gu, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
      .slice(0, NAME_LENGTH)
      .join("")
      .trim();

  function hash(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++)
      h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    return (h ^ (h >>> 13)) >>> 0;
  }
  const hundredths = (seconds) => Math.floor(seconds * 100 + 1e-6);
  const clock = (time) => (time / 100).toFixed(2);

  function daily(day) {
    return {
      day,
      rules: dailyRules(day),
      number: Math.max(1, day - FIRST_DAY + 1),
      seed: hash("neon-rail-daily-" + day),
      // Day 0, 1 January 1970, was a Thursday.
      level: WEEK[(((day + 3) % 7) + 7) % 7],
    };
  }

  function pack(name) {
    let raw = "";
    for (const byte of new TextEncoder().encode(name))
      raw += String.fromCharCode(byte);
    return btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  }
  function unpack(text) {
    const raw = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    return new TextDecoder().decode(
      Uint8Array.from(raw, (c) => c.charCodeAt(0)),
    );
  }

  // `run` is { seed, level, time } or { day, time }, plus an optional name.
  function encode(run) {
    const course = Number.isInteger(run.day)
      ? "d" + run.day.toString(36)
      : levels.order.indexOf(run.level) + run.seed.toString(36);
    const ghost = ghosts.valid(run.ghost) ? run.ghost : null;
    const rules = run.rules ?? (Number.isInteger(run.day) ? dailyRules(run.day) : VERSION);
    const body = [
      rules >= 3 ? rules : ghost ? 2 : 1,
      course,
      run.time.toString(36),
      pack(cleanName(run.name)),
      ...(ghost ? [ghost] : []),
    ].join(".");
    return "#c=" + body + "." + hash(body).toString(36).slice(0, 4);
  }

  // All shared links must open the public game, including those created
  // inside a Capacitor WebView whose HTTPS origin is localhost.
  function publicLink(run) {
    return "https://solimananas.github.io/Neon/" + encode(run);
  }

  // Returns null when there is no challenge, { error } for a link that
  // cannot be played, or the challenge.
  function decode(fragment, today) {
    if (!/^#c=/.test(fragment || "")) return null;
    const body = fragment.slice(3);
    const version = Number(body.split(".")[0]);
    if (Number.isInteger(version) && version > VERSION)
      return { error: "newer" };
    if (Number.isInteger(version) && version > 0 && version < OLDEST)
      return { error: "older" };
    const parts =
      /^(\d+)\.([0-9a-z]+)\.([0-9a-z]+)\.([\w-]*)(?:\.([\w-]+))?\.([0-9a-z]+)$/.exec(
        body,
      );
    if (!parts || !Number.isInteger(version) || version < OLDEST || version > VERSION) return { error: "broken" };
    const signed = body.slice(0, body.lastIndexOf("."));
    if (hash(signed).toString(36).slice(0, 4) !== parts[6])
      return { error: "broken" };
    const time = parseInt(parts[3], 36);
    if (!(time > 0 && time <= MAX_TIME)) return { error: "broken" };
    let from = "";
    try {
      from = cleanName(unpack(parts[4]));
    } catch {}
    const ghost = ghosts.valid(parts[5]) ? { ghost: parts[5] } : {};
    if (parts[2][0] === "d") {
      const day = parseInt(parts[2].slice(1), 36);
      // Allow a friend whose local date is already tomorrow.
      if (!(day >= FIRST_DAY && day <= today + 1)) return { error: "broken" };
      return { ...daily(day), rules: linkRules(version), time, from, ...ghost };
    }
    const level = levels.order[Number(parts[2][0])];
    const seed = parseInt(parts[2].slice(1), 36);
    if (!level || !(seed >= 0 && seed <= 0xffffffff))
      return { error: "broken" };
    return { day: null, number: null, seed, level, rules: linkRules(version), time, from, ...ghost };
  }

  // One square for each 10 seconds started, then the crash.
  function squares(time) {
    const count = Math.min(12, Math.ceil(time / 1000));
    let row = "";
    for (let i = 0; i < count; i++) row += i < 2 ? "🟦" : i < 4 ? "🟪" : "🟥";
    return row + "💥";
  }
  function message(run, link) {
    if (Number.isInteger(run.day))
      return (
        "NEON RAIL DAILY #" +
        daily(run.day).number +
        " ⚡ " +
        clock(run.time) +
        "s\n" +
        squares(run.time) +
        (run.streak > 1 ? "\n🔥 " + run.streak + "-day streak" : "") +
        "\nSame course, your turn: " +
        link
      );
    return (
      "I lasted " +
      clock(run.time) +
      "s on " +
      levels.get(run.level).label +
      " in Neon Rail ⚡\nSame course, your turn: " +
      link
    );
  }

  function verdict(time, target, from) {
    const who = from || "your friend";
    if (time > target)
      return "You beat " + who + " by " + clock(time - target) + "s!";
    if (time === target) return "Dead heat with " + who + "!";
    return clock(target - time) + "s behind " + who;
  }

  // Today's best and number of tries. A new day starts from nothing.
  function record(storage) {
    let data = null;
    try {
      data = JSON.parse(storage.getItem(storageKey));
    } catch {}
    const count = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0);
    function get(day) {
      return data?.day === day && (data.rules ?? 2) === dailyRules(day)
        ? { best: count(data.best), tries: count(data.tries) }
        : { best: 0, tries: 0 };
    }
    function set(day, values) {
      data = { day, rules: dailyRules(day), ...values };
      try {
        storage.setItem(storageKey, JSON.stringify(data));
      } catch {}
    }
    return {
      get,
      start(day) {
        const now = get(day);
        set(day, { ...now, tries: now.tries + 1 });
      },
      finish(day, time) {
        const now = get(day);
        if (time <= now.best) return false;
        set(day, { ...now, best: time });
        return true;
      },
    };
  }

  const api = {
    VERSION,
    OLDEST,
    FIRST_DAY,
    BALANCED_DAY,
    VARIED_DAY,
    dailyRules,
    WEEK,
    NAME_LENGTH,
    cleanName,
    hundredths,
    clock,
    daily,
    encode,
    publicLink,
    decode,
    squares,
    message,
    verdict,
    record,
  };
  if (node) module.exports = api;
  else root.NeonChallenge = api;
})(globalThis);
