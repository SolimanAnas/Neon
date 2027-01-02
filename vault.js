// Run rules are independent of rendering. Only discoveries and cosmetics persist.
(function (root) {
  "use strict";
  const items = {
    magnet: {
      name: "Gem Magnet",
      color: "#42f7ff",
      duration: 8,
      hint: "Pull nearby gems to your ship for 8 seconds.",
    },
    warp: {
      name: "Time Warp",
      color: "#65ffad",
      duration: 5,
      hint: "Slow the rail by 40% for 5 seconds. Steer at full speed.",
    },
    phantom: {
      name: "Phantom Mode",
      color: "#bf9aff",
      duration: 4,
      hint: "Pass through walls for 4 seconds without spending a shield. Phased gates give no credit.",
    },
    shock: {
      name: "Shockwave",
      color: "#85adff",
      hint: "Shatter the next three gates. Broken gates earn no points.",
    },
    white: {
      name: "White Rabbit",
      color: "#e5f8ff",
      slot: "hull",
      reward: "Moon ice hull",
      hint: "Look for two pale ears in an opening after 12 seconds.",
    },
    gold: {
      name: "Golden Bunny",
      color: "#ffce50",
      slot: "trail",
      reward: "Golden exhaust",
      hint: "Survive a minute for a 1% chance, guaranteed by your 20th qualifying run.",
    },
    comet: {
      name: "Comet Bunny",
      color: "#59baff",
      slot: "trail",
      reward: "Ice-blue exhaust",
      hint: "Start a run in each of the five themes in one session.",
    },
    portal: {
      name: "Rabbit Hole",
      color: "#cb92ff",
      hint: "Follow the White Rabbit through a violet ring.",
      reward: "15 seconds of bonus crystals",
    },
  };
  // Drives are rewards for distinct finds, never extra pickups themselves.
  const drives = {
    plasma: { name: "Plasma Pulse", finds: 0, color: "#74faff" },
    classic: { name: "Classic Jet", finds: 1, color: "#b6caff" },
    ion: { name: "Ion Drive", finds: 2, color: "#65ffad" },
    reactor: { name: "Reactor", finds: 3, color: "#ff975e" },
    solar: { name: "Solar Flare", finds: 5, color: "#ffda62" },
    void: { name: "Void Hammer", finds: 8, color: "#d799ff" },
  };
  const powerKeys = ["magnet", "warp", "phantom", "shock"];
  const bonusSeconds = 15;
  const tolerance = 0.27;
  const goldenGuarantee = 20;
  const storageKey = "neonrail-vault";

  function collection(storage) {
    let data;
    try {
      data = JSON.parse(storage.getItem(storageKey));
    } catch {}
    const found = new Set(
      Object.keys(items).filter(
        (key) => Array.isArray(data?.found) && data.found.includes(key),
      ),
    );
    const equipped = {};
    const unlocked = key => Object.hasOwn(drives, key) && found.size >= drives[key].finds;
    if (unlocked(data?.drive)) equipped.drive = data.drive;
    function equipDrive(key) {
      if (!unlocked(key)) return false;
      equipped.drive = key;
      save();
      return true;
    }
    let goldenRuns = Number.isSafeInteger(data?.goldenRuns)
      ? Math.min(goldenGuarantee, Math.max(0, data.goldenRuns))
      : 0;
    for (const key of found) {
      const slot = items[key].slot;
      if (slot && data[slot] === key) equipped[slot] = key;
    }
    function save() {
      try {
        storage.setItem(
          storageKey,
          JSON.stringify({ found: [...found], ...equipped, goldenRuns }),
        );
      } catch {}
    }
    function discover(key) {
      if (!Object.hasOwn(items, key) || found.has(key)) return false;
      found.add(key);
      save();
      return true;
    }
    function equip(key) {
      const slot = items[key]?.slot;
      if (!slot || !found.has(key)) return;
      equipped[slot] = equipped[slot] === key ? null : key;
      save();
    }
    function qualifyForGold(random) {
      if (found.has("gold")) return false;
      goldenRuns = Math.min(goldenGuarantee, goldenRuns + 1);
      save();
      return goldenRuns >= goldenGuarantee || random() < 0.01;
    }
    return { found, equipped, discover, equip, unlocked, equipDrive, qualifyForGold };
  }

  // Try the centre of a stationary opening, then the closest reachable
  // offset. Leave space for the full pickup width, the hull and a margin.
  function placement(gates, speed, api) {
    for (let i = 1; i < gates.length; i++) {
      const gate = gates[i],
        prev = gates[i - 1];
      if (
        gate.z > -Math.max(15, speed) ||
        gate.heart != null ||
        gate.spin ||
        prev.spin ||
        !Number.isFinite(gate.gap) ||
        !Number.isFinite(prev.gap)
      )
        continue;
      const time = (prev.z - gate.z - 1.4) / speed;
      const budget = (time - 0.12) * api.TURN * 0.81;
      const from = prev.heart ?? prev.gap;
      for (const delta of [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45]) {
        const angle = api.wrap(gate.gap + delta);
        if (Math.abs(api.wrap(angle - from)) > budget) continue;
        if (
          gate.parts.every(
            (p) =>
              Math.abs(api.wrap(angle - p.c)) >=
              p.w + api.HIT + tolerance + 0.045,
          )
        )
          return { z: gate.z + 1, angle };
      }
    }
    return null;
  }

  const powerFor = (roll) =>
    roll < 0.38
      ? "magnet"
      : roll < 0.7
        ? "warp"
        : roll < 0.89
          ? "phantom"
          : "shock";

  // Use arrival time rather than a fixed world distance for the magnet.
  const magnetRange = speed => Math.max(12, speed * .9);
  function shieldAfterHit(gems) {
    return gems >= 5 ? { shield: true, gems: gems - 5 } : { shield: false, gems };
  }

  function canScoreGate(gate) {
    return !gate.counted && !gate.broken && !gate.phased;
  }

  class Run {
    constructor(random = Math.random) {
      this.random = random;
      this.reset();
    }
    reset(comet = false, firstPower = 2, rules = 2) {
      this.rules = rules;
      this.power = null;
      this.end = this.charges = 0;
      this.nextPower = firstPower;
      this.unlockTime = 0;
      this.nextRabbit = 12;
      this.goldenRoll = this.goldQueued = false;
      this.pending = comet ? "comet" : null;
      this.offer = null;
      this.bonus = 0;
      this.crystals = 0;
      this.checkAt = 0;
    }
    advanceUnlockTime(from, to) {
      // The run clock continues for scores and survival records. Only the unlock clock pauses.
      if (this.power === "shock") return;
      const eligibleFrom =
        this.power === "phantom" || this.power === "warp"
          ? Math.max(from, Math.min(to, this.end))
          : from;
      this.unlockTime += Math.max(0, to - eligibleFrom);
    }
    tick(t, qualifyForGold) {
      if (this.power && this.power !== "shock" && t >= this.end)
        this.power = null;
      if (qualifyForGold && !this.goldenRoll && t >= 60) {
        this.goldenRoll = true;
        this.goldQueued = qualifyForGold(this.random);
      }
    }
    plan(t, gates, speed, api) {
      if (this.offer || this.bonus || t < this.checkAt) return;
      this.checkAt = t + 0.2;
      if (!this.pending && !this.goldQueued && t >= this.nextRabbit) {
        this.nextRabbit = t + 24;
        if (this.random() < 0.2) this.pending = "white";
      }
      if (
        this.power ||
        (!this.pending && !this.goldQueued && t < this.nextPower)
      )
        return;
      const slot = placement(gates, speed, api);
      if (!slot) return;
      const roll = this.random();
      const key =
        this.pending ||
        (this.goldQueued
          ? "gold"
          : powerFor(roll));
      this.offer = { ...slot, key };
      if (key === "gold") this.goldQueued = false;
      else this.pending = null;
    }
    resolve(t, caught) {
      const key = this.offer.key;
      this.offer = null;
      this.checkAt = t + 0.4;
      // Infinity means the seeded course places the power-ups instead.
      if (powerKeys.includes(key) && this.nextPower !== Infinity)
        this.nextPower = t + 20 + this.random() * 12;
      if (!caught) return;
      if (powerKeys.includes(key)) {
        if (this.rules >= 3 && this.power) return;
        this.power = key;
        this.end = t + (items[key].duration || 0);
        this.charges = key === "shock" ? 3 : 0;
      } else if (key === "white") this.pending = "portal";
      else if (key === "portal") {
        this.bonus = bonusSeconds;
        this.crystals = 0;
      }
      return key;
    }
    // Called once, as a gate comes into range. On a slow frame it may already
    // be at the ship, so its position is no reason to leave it standing.
    breakGate(gate) {
      if (this.power !== "shock" || gate.broken || gate.counted) return false;
      gate.broken = true;
      if (--this.charges === 0) this.power = null;
      return true;
    }
  }
  const api = {
    items,
    drives,
    powerKeys,
    tolerance,
    bonusSeconds,
    collection,
    placement,
    powerFor,
    canScoreGate,
    magnetRange,
    shieldAfterHit,
    Run,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonVault = api;
})(globalThis);
