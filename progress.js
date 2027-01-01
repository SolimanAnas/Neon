/* A portable, local-only snapshot. Never read or replace sibling apps' keys. */
(function (root) {
  "use strict";
  const levels = ["starter", "cruise", "velocity", "rush", "overdrive", "redline"];
  const keys = Object.freeze([
    "neonrail-best",
    ...levels.filter((level) => level !== "velocity").map((level) => "neonrail-best-" + level),
    "neonrail-level-points", "neonrail-unlock-times", "neonrail-challenge-levels",
    "neonrail-vault", "neonrail-pilot-v1", "neonrail-daily-v1",
    "neonrail-level", "neonrail-theme", "neonrail-ship",
    "neonrail-sound", "neonrail-music-volume", "neonrail-tilt-sensitivity",
    "neonrail-nickname",
  ]);
  // Selections only: an unknown one falls back to the default, so it never blocks a restore.
  const choices = ["neonrail-level", "neonrail-theme", "neonrail-ship"];
  const maxLength = 65536;
  const object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const count = (value) => Number.isSafeInteger(value) && value >= 0;
  const real = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0;
  function valid(key, raw) {
    if (typeof raw !== "string" || raw.length > maxLength) return false;
    if (key.startsWith("neonrail-best"))
      return raw.trim() !== "" && real(Number(raw));
    if (key === "neonrail-sound") return ["on", "off"].includes(raw);
    if (key === "neonrail-level") return levels.includes(raw);
    if (key === "neonrail-theme") return ["mid", "frost", "aurora", "acid", "sun", "tokyo", "mars", "vice", "atlantis", "saturn"].includes(raw);
    if (key === "neonrail-ship") return ["arrow", "interceptor", "twin", "viper", "falcon", "spectre", "titan", "eclipse", "phantomX"].includes(raw);
    if (key === "neonrail-nickname") return Array.from(raw).length <= 16;
    if (key === "neonrail-music-volume" || key === "neonrail-tilt-sensitivity")
      return raw.trim() !== "" && count(Number(raw)) && Number(raw) <= 100;
    let data;
    try { data = JSON.parse(raw); } catch { return false; }
    if (key === "neonrail-challenge-levels")
      return Array.isArray(data) && data.every((level) => levels.includes(level));
    if (!object(data)) return false;
    if (key === "neonrail-level-points" || key === "neonrail-unlock-times")
      return Object.entries(data).every(([level, value]) =>
        levels.includes(level) && (key === "neonrail-level-points" ? count(value) : real(value)));
    if (key === "neonrail-vault")
      return Array.isArray(data.found) && data.found.every((value) => typeof value === "string") &&
        (data.goldenRuns === undefined || count(data.goldenRuns)) &&
        ["hull", "trail", "drive"].every((slot) => data[slot] == null || typeof data[slot] === "string");
    if (key === "neonrail-pilot-v1")
      return ["xp", "gems", "gates", "shattered", "longest", "wins"].every((field) =>
        data[field] === undefined || count(data[field])) &&
        (data.gemsEarned === undefined || (count(data.gemsEarned) && data.gemsEarned >= (data.gems || 0))) &&
        (data.earningsEstimated === undefined || typeof data.earningsEstimated === "boolean") &&
        ["shuffleTrail", "shuffleWreck"].every(field => data[field] === undefined || typeof data[field] === "boolean") &&
        ["owned", "paints", "wrecks"].every((field) => data[field] === undefined ||
          (Array.isArray(data[field]) && data[field].every((value) => typeof value === "string"))) &&
        ["trail", "paint", "wreck", "badge"].every((field) => data[field] == null || typeof data[field] === "string") &&
        (data.streak === undefined || (object(data.streak) &&
          ["day", "days", "best"].every((field) => count(data.streak[field])))) &&
        ["daily", "weekly"].every((period) => data[period] === undefined ||
          (object(data[period]) && Number.isSafeInteger(data[period].serial) &&
          object(data[period].scores) && Object.values(data[period].scores).every(count)));
    if (key === "neonrail-daily-v1")
      return Number.isSafeInteger(data.day) && count(data.best) && count(data.tries);
    return false;
  }
  function snapshot(storage) {
    const saves = {};
    for (const key of keys) {
      const value = storage.getItem(key);
      if (value !== null) saves[key] = value;
    }
    return saves;
  }
  function parse(text) {
    if (typeof text !== "string" || text.length > maxLength) throw Error("Backup is too large.");
    let backup;
    try { backup = JSON.parse(text); } catch { throw Error("Invalid backup. Use a Neon Rail backup."); }
    if (!object(backup) || backup.app !== "Neon Rail" || backup.version !== 1 || !object(backup.saves))
      throw Error("Unsupported Neon Rail backup.");
    // A newer version may have worlds, ships or settings this one lacks. Skip those, keep the progress.
    const entries = Object.entries(backup.saves).filter(([key, value]) => keys.includes(key)
      ? !(choices.includes(key) && typeof value === "string" && !valid(key, value))
      : !key.startsWith("neonrail-"));
    if (!entries.length || entries.some(([key, value]) => !keys.includes(key) || !valid(key, value)))
      throw Error("Backup has missing or invalid save data.");
    return Object.fromEntries(entries);
  }
  function exportSave(storage) {
    const text = JSON.stringify({ app: "Neon Rail", version: 1, saves: snapshot(storage) });
    parse(text); // don't offer a corrupted or unsupported backup
    return text;
  }
  function restore(storage, text) {
    const data = parse(text);
    const before = snapshot(storage);
    try {
      for (const key of keys) {
        if (Object.hasOwn(data, key)) storage.setItem(key, data[key]);
        else storage.removeItem(key);
      }
      // A restricted storage provider may silently ignore a write.
      for (const key of keys)
        if (storage.getItem(key) !== (data[key] ?? null)) throw Error("Write failed.");
    } catch {
      try {
        for (const key of keys) storage.removeItem(key);
        for (const [key, value] of Object.entries(before)) storage.setItem(key, value);
      } catch {
        throw Error("Storage failed and could not be restored. Keep your backup and try again.");
      }
      throw Error("Could not restore progress. Previous saves were kept.");
    }
  }

  const api = { keys, maxLength, exportSave, parse, restore };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonProgress = api;
})(typeof window !== "undefined" ? window : globalThis);
