// Badges are read from progress that is already saved, so earning one needs no
// extra bookkeeping. The chosen badge also appears on the share picture.
(function (root) {
  "use strict";
  // name, colour, goal, fact, hint, emblem path on a 100 × 100 grid
  const catalog = {
    redline: ["Redline Survivor", "#ff5470", 45, "redline",
      "Last 45 seconds on Redline",
      "M54 20 30 55H47L42 81 70 43H53Z"],
    untouchable: ["Untouchable", "#6fe9ff", 90, "longest",
      "Fly 90 seconds unassisted in one life",
      "M50 19 77 29V50Q77 71 50 83 23 71 23 50V29ZM50 31 34 37V50Q34 63 50 71 66 63 66 50V37Z"],
    gates: ["Gate Crasher", "#ffb44a", 500, "gates",
      "Clear 500 gates across all your runs",
      "M24 78V42A26 26 0 0 1 76 42V78H62V43A12 12 0 0 0 38 43V78ZM45 78V55H55V78Z"],
    rabbits: ["Rabbit Hunter", "#d9b8ff", 3, "rabbits",
      "Find all three bunnies in the Vault",
      "M38 47C24 22 36 10 45 43H55C64 10 76 22 62 47Q74 55 70 69L59 80H41L30 69Q26 55 38 47Z"],
    rival: ["Rival Slayer", "#7dffa8", 1, "wins",
      "Beat a friend’s challenge",
      "M23 20 34 22 54 48 47 55 25 32ZM77 20 66 22 34 64 26 60 20 66 34 80 40 74 37 67 75 32ZM60 55 53 62 63 72 60 77 66 82 82 66 77 60 72 64Z"],
    streak: ["Daily Devotee", "#ffe04a", 14, "streak",
      "Reach a 14-day Daily Rail streak",
      "M53 15C57 33 77 42 75 62 74 77 63 85 50 85 37 85 25 76 25 61 25 50 32 44 35 34 40 39 42 43 44 46 49 37 53 28 53 15ZM50 77C58 77 63 71 62 63 61 56 54 53 52 46 48 54 39 57 39 66 39 73 44 77 50 77Z"],
    fleet: ["Fleet Commander", "#8fa8ff", 9, "ships",
      "Unlock all nine ships",
      "M50 17 61 47 82 62V70L58 64 55 78H45L42 64 18 70V62L39 47Z"],
  };
  const list = (facts) =>
    Object.entries(catalog).map(([id, [name, color, goal, fact, hint]]) => {
      const value = Math.min(goal, Math.floor(facts[fact] || 0));
      return { id, name, color, goal, hint, value, done: value >= goal };
    });
  // Until the player picks one, the last badge in the list they have earned.
  const worn = (badges, chosen) =>
    badges.find((b) => b.done && b.id === chosen) ||
    badges.filter((b) => b.done).pop() ||
    null;
  const hex = "M50 4 90 27V73L50 96 10 73V27Z";
  function emblem(id) {
    const [, color, , , , path] = catalog[id];
    return `<svg class="badge" viewBox="0 0 100 100" aria-hidden="true">
      <path d="${hex}" fill="${color}" fill-opacity=".16" stroke="${color}" stroke-width="4"/>
      <path d="M11 27 50 5l39 22" fill="none" stroke="#fff" stroke-width="2"/>
      <path d="${path}" fill="${color}" fill-rule="evenodd"/></svg>`;
  }
  function draw(g, id, x, y, size) {
    const [, color, , , , path] = catalog[id];
    g.save();
    g.translate(x, y);
    g.scale(size / 100, size / 100);
    const frame = new Path2D(hex);
    g.fillStyle = "#081530e6";
    g.fill(frame);
    g.lineWidth = 4;
    g.strokeStyle = g.fillStyle = color;
    g.stroke(frame);
    g.fill(new Path2D(path), "evenodd");
    g.restore();
  }
  const api = { catalog, list, worn, emblem, draw };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonBadges = api;
})(globalThis);
