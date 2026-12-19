// Run rules are independent of rendering. Only discoveries and cosmetics persist.
(function (root) {
  "use strict";
  const items = {
    magnet: {
      name: "Gem Magnet", color: "#42f7ff", duration: 8,
      hint: "Pull nearby gems to your ship for 8 seconds.",
    },
    warp: {
      name: "Time Warp", color: "#65ffad", duration: 5,
      hint: "Slow the rail by 40% for 5 seconds. Steer at full speed.",
    },
    phantom: {
      name: "Phantom Mode", color: "#bf9aff", duration: 4,
      hint: "Pass through walls for 4 seconds without spending a shield.",
    },
    shock: {
      name: "Shockwave", color: "#ff9852",
      hint: "Shatter the next three gates. Broken gates earn no points.",
    },
    white: {
      name: "White Rabbit", color: "#e5f8ff", slot: "hull", reward: "Moon ice hull",
      hint: "Look for two pale ears in an opening after 12 seconds.",
    },
    gold: {
      name: "Golden Bunny", color: "#ffce50", slot: "trail", reward: "Golden exhaust",
      hint: "Survive a minute for a one-in-a-hundred chance.",
    },
    comet: {
      name: "Comet Bunny", color: "#59baff", slot: "trail", reward: "Ice-blue exhaust",
      hint: "Start a run in each of the five themes in one session.",
    },
    portal: {
      name: "Rabbit Hole", color: "#cb92ff",
      hint: "Follow the White Rabbit through a violet ring.",
      reward: "15 seconds of bonus crystals",
    },
  };
  const powerKeys = ["magnet", "warp", "phantom", "shock"];
  const bonusSeconds = 15;
  const tolerance = 0.27;
  const storageKey = "neonrail-vault";

  function collection(storage) {
    let data;
    try { data = JSON.parse(storage.getItem(storageKey)); } catch {}
    const found = new Set(Object.keys(items).filter(
      (key) => Array.isArray(data?.found) && data.found.includes(key),
    ));
    const equipped = {};
    for (const key of found) {
      const slot = items[key].slot;
      if (slot && data[slot] === key) equipped[slot] = key;
    }
    function save() {
      try {
        storage.setItem(storageKey, JSON.stringify({ found: [...found], ...equipped }));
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
    return { found, equipped, discover, equip };
  }

  // Try the centre of a stationary opening, then the closest reachable
  // offset. Leave space for the full pickup width, the hull and a margin.
  function placement(gates, speed, api) {
    for (let i = 1; i < gates.length; i++) {
      const gate = gates[i], prev = gates[i - 1];
      if (gate.z > -Math.max(15, speed) || gate.heart != null || gate.spin || prev.spin ||
          !Number.isFinite(gate.gap) || !Number.isFinite(prev.gap)) continue;
      const time = (prev.z - gate.z - 1.4) / speed;
      const budget = (time - 0.12) * api.TURN * 0.81;
      const from = prev.heart ?? prev.gap;
      for (const delta of [0, .15, -.15, .3, -.3, .45, -.45]) {
        const angle = api.wrap(gate.gap + delta);
        if (Math.abs(api.wrap(angle - from)) > budget) continue;
        if (gate.parts.every(p =>
          Math.abs(api.wrap(angle - p.c)) >= p.w + api.HIT + tolerance + .045
        )) return { z: gate.z + 1, angle };
      }
    }
    return null;
  }

  class Run {
    constructor(random = Math.random) {
      this.random = random;
      this.reset();
    }
    reset(comet = false) {
      this.power = null;
      this.end = this.charges = 0;
      this.nextPower = 2;
      this.nextRabbit = 12;
      this.goldenRoll = false;
      this.pending = comet ? "comet" : null;
      this.offer = null;
      this.bonus = 0;
      this.crystals = 0;
      this.checkAt = 0;
    }
    tick(t) {
      if (this.power && this.power !== "shock" && t >= this.end)
        this.power = null;
    }
    plan(t, gates, speed, api) {
      if (this.offer || this.bonus || t < this.checkAt) return;
      this.checkAt = t + .2;
      if (!this.goldenRoll && t >= 60 && !this.pending) {
        this.goldenRoll = true;
        if (this.random() < .01) this.pending = "gold";
      }
      if (!this.pending && t >= this.nextRabbit) {
        this.nextRabbit = t + 24;
        if (this.random() < .2) this.pending = "white";
      }
      if (this.power || (!this.pending && t < this.nextPower)) return;
      const slot = placement(gates, speed, api);
      if (!slot) return;
      const roll = this.random();
      const key = this.pending || (roll < .38 ? "magnet" : roll < .7 ? "warp"
        : roll < .89 ? "phantom" : "shock");
      this.offer = { ...slot, key };
      this.pending = null;
    }
    resolve(t, caught) {
      const key = this.offer.key;
      this.offer = null;
      this.checkAt = t + .4;
      if (powerKeys.includes(key)) this.nextPower = t + 20 + this.random() * 12;
      if (!caught) return;
      if (powerKeys.includes(key)) {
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
    breakGate(gate) {
      if (this.power !== "shock" || gate.broken || gate.counted || gate.z > -.5)
        return false;
      gate.broken = true;
      if (--this.charges === 0) this.power = null;
      return true;
    }
  }
  const api = { items, powerKeys, tolerance, bonusSeconds, collection, placement, Run };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonVault = api;
})(globalThis);
