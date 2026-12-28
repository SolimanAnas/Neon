// No server or wall-clock timers in the run rules. Calendar boundaries use
// local dates, so a daylight saving change cannot split a mission day.
(function (root) {
  "use strict";
  const key = "neonrail-pilot-v1";
  const titles = [
    [50, "Neon Master"],
    [40, "Cosmic Legend"],
    [30, "Star Captain"],
    [20, "Elite"],
    [15, "Commander"],
    [10, "Ace"],
    [5, "Navigator"],
    [1, "Rookie"],
  ];
  const trails = {
    solar: ["Solar Flare", "#ff8426", 1, 12],
    frost: ["Frostbite", "#69fff2", 2, 25],
    dark: ["Dark Matter", "#af65ff", 3, 45],
    bolt: ["Lightning", "#468aff", 4, 70],
    dust: ["Stardust", "#f6ebff", 5, 100],
    fire: ["Inferno", "#ff3745", 6, 140],
    void: ["Void", "#8355ff", 7, 200],
    pulse: ["Ion Pulse", "#55ff9b", 8, 280],
  };
  // name, gem price or null, rank or null, swatch, Daily streak if that is the way
  const paints = {
    carbon: ["Carbon", 20, null, "repeating-conic-gradient(#11151d 0 25%, #46515f 0 50%) 0 0 / 9px 9px"],
    crimson: ["Crimson", 40, null, "linear-gradient(160deg, #ff5a6e, #d3122f 45%, #5a0617)"],
    ember: ["Ember Tiger", null, 5, "repeating-linear-gradient(115deg, #ff7a1c 0 8px, #1b0d0c 8px 13px)"],
    chrome: ["Chrome", 90, null, "linear-gradient(170deg, #fff, #8ea2ba 45%, #f4f9ff 55%, #5d7087)"],
    holo: ["Hologram", null, 15, "linear-gradient(120deg, #7ff6ff, #a9a4ff 35%, #ff9af0 60%, #fff3a8)"],
    gold: ["Solid Gold", 160, null, "linear-gradient(165deg, #fff0b0, #ffb52e 45%, #9a5a08)"],
    galaxy: ["Galaxy", null, 30, "radial-gradient(circle at 35% 40%, #ff8bf5, #6b2bd6 38%, #120a35 75%)"],
    prism: ["Prism", null, 50, "linear-gradient(180deg, #ff5a5a, #ffd84a, #4dff88, #4ac8ff, #b56bff)"],
    daybreak: ["Daybreak", null, null, "repeating-linear-gradient(180deg, transparent 0 7px, #2a0b45 7px 9px), radial-gradient(circle at 50% 45%, #ffd23f 12%, #ff7a4d 38%, #ff2f8e 65%)", 7],
  };
  // Worlds that come with a rank: name, rank.
  const worlds = { tokyo: ["Tokyo", 10], mars: ["Mars", 25], vice: ["Vice Coast", 15], atlantis: ["Atlantis", 30], saturn: ["Saturn Orbit", 35] };
  // Crash effects: name, gem price, swatch. Every ship can always break up.
  const wrecks = {
    pixels: ["Pixel Burst", 60, "#7dffa8"],
    fireworks: ["Fireworks", 120, "#ff6fb5"],
    hole: ["Black Hole", 200, "#b98bff"],
  };
  // Days in a row on the Daily Rail. Rewards stay earned if a streak ends.
  const streakGifts = [
    [3, "gems", 15],
    [7, "paint", "daybreak"],
    [14, "badge", "streak"],
  ];
  // One missed day is forgiven: it adds nothing, but the streak goes on.
  const streakAlive = (last, day) => day - last <= 2 && day - last >= -1;
  const goals = [
    ["gates", "Clear gates without a hit", 20, 160],
    ["gems", "Collect gems", 8, 50],
    ["boost", "Boost flight · 3s per credit", 5, 35],
    ["power", "Catch power-ups", 3, 20],
    ["seconds", "Fly unassisted · seconds", 60, 480],
    ["fast", "Clear gates during Boost", 6, 40],
  ];
  const reward = (rank) => (rank % 5 === 0 ? 15 : 4);
  function threshold(rank) {
    return (rank - 1) * (26 + 5 * (rank - 2));
  }
  function rankAt(xp) {
    let rank = 1;
    while (rank < 50 && xp >= threshold(rank + 1)) rank++;
    return rank;
  }
  function calendar(date) {
    const day =
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
    return { daily: day, weekly: Math.floor((day + 3) / 7) };
  }
  const count = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);

  function create(storage, now = () => new Date(), locks) {
    const data = {
      xp: 0,
      gems: 0,
      gemsEarned: 0,
      earningsEstimated: false,
      gates: 0,
      shattered: 0,
      longest: 0,
      wins: 0,
      owned: [],
      trail: null,
      shuffleTrail: false,
      paints: [],
      paint: null,
      wrecks: [],
      wreck: null,
      shuffleWreck: false,
      badge: null,
      streak: { day: 0, days: 0, best: 0 },
    };
    // Some paints are bought with gems; the others come with a rank or a streak.
    const ownsPaint = (id) =>
      Object.hasOwn(paints, id ?? "") &&
      (data.paints.includes(id) ||
        (paints[id][2] !== null && rankAt(data.xp) >= paints[id][2]) ||
        data.streak.best >= (paints[id][4] ?? Infinity));
    let snapshot;
    let persistent = !!storage;
    let pending = Promise.resolve();

    function save() {
      if (!persistent) return;
      try {
        const serialized = JSON.stringify(data);
        storage.setItem(key, serialized);
        snapshot = serialized;
      } catch {
        persistent = false;
      }
    }

    // The browser save is shared by the installed app and other tabs. Merge
    // each action into the latest snapshot while holding the same origin lock.
    // On older browsers without Web Locks, at least never reuse a stale snapshot.
    function refresh() {
      let changed = false;
      let saved,
        reloaded = false;
      if (persistent) {
        try {
          const raw = storage.getItem(key) ?? null;
          if (raw !== snapshot) {
            snapshot = raw;
            try {
              saved = JSON.parse(raw);
            } catch {}
            for (const field of ["xp", "gems", "gates", "shattered", "longest", "wins"])
              data[field] = count(saved?.[field]);
            data.owned = Object.keys(trails).filter(
              (id) => Array.isArray(saved?.owned) && saved.owned.includes(id),
            );
            data.trail = data.owned.includes(saved?.trail) ? saved.trail : null;
            data.shuffleTrail = saved?.shuffleTrail === true;
            data.paints = Object.keys(paints).filter(
              (id) => Array.isArray(saved?.paints) && saved.paints.includes(id),
            );
            for (const field of ["day", "days", "best"])
              data.streak[field] = count(saved?.streak?.[field]);
            data.paint = ownsPaint(saved?.paint) ? saved.paint : null;
            data.wrecks = Object.keys(wrecks).filter(
              (id) => Array.isArray(saved?.wrecks) && saved.wrecks.includes(id),
            );
            data.wreck = data.wrecks.includes(saved?.wreck) ? saved.wreck : null;
            data.shuffleWreck = saved?.shuffleWreck === true;
            // Older saves recorded balance and permanent purchases, not earnings.
            const spent = [...data.owned.map(id => trails[id][3]),
              ...data.paints.map(id => paints[id][1] || 0),
              ...data.wrecks.map(id => wrecks[id][1])].reduce((sum, price) => sum + price, 0);
            const hasTotal = Number.isSafeInteger(saved?.gemsEarned) && saved.gemsEarned >= data.gems;
            data.gemsEarned = hasTotal ? saved.gemsEarned : Math.min(Number.MAX_SAFE_INTEGER, data.gems + spent);
            data.earningsEstimated = hasTotal ? saved.earningsEstimated === true : spent > 0;
            data.badge = typeof saved?.badge === "string" ? saved.badge : null;
            changed = reloaded = true;
          }
        } catch {
          persistent = false;
          changed = true;
        }
      }
      for (const [type, serial] of Object.entries(calendar(now()))) {
        if (!reloaded && data[type]?.serial === serial) continue;
        const source = reloaded ? saved?.[type] : data[type];
        const prev = source?.serial === serial ? source.scores : null;
        const scores = {};
        const offset = serial + (type === "weekly" ? 2 : 0);
        const stride = type === "weekly" ? 2 : 1;
        for (let i = 0; i < 3; i++) {
          const index =
            (((offset + i * stride) % goals.length) + goals.length) %
            goals.length;
          const id = goals[index][0];
          scores[id] = count(prev?.[id]);
        }
        data[type] = { serial, scores };
        changed = true;
      }
      return changed;
    }

    function change(action) {
      const run = () => {
        refresh();
        return action();
      };
      if (!locks || !persistent) return run();
      const request = locks.request(key, run);
      pending = request.catch(() => {});
      return request;
    }
    refresh();
    function missions(type) {
      const weekly = type === "weekly";
      return Object.entries(data[type].scores).map(([id, value]) => {
        const goal = goals.find((g) => g[0] === id);
        const target = goal[weekly ? 3 : 2];
        return {
          id,
          label: goal[1],
          target,
          value: Math.min(value, target),
          done: value >= target,
          xp: weekly ? 150 : 35,
          gems: weekly ? 20 : 4,
        };
      });
    }
    function status() {
      const rank = rankAt(data.xp);
      const title = titles.find(([min]) => rank >= min)[1];
      const need = rank < 50 ? threshold(rank + 1) - data.xp : 0;
      return {
        rank,
        title,
        need,
        persistent,
        progress: need
          ? (data.xp - threshold(rank)) /
            (threshold(rank + 1) - threshold(rank))
          : 1,
      };
    }
    let runXP, runGems, startRank, cleanSeconds, completed, lastGoal, streakDay;
    function beginRun() {
      startRank = rankAt(data.xp);
      runXP = runGems = cleanSeconds = completed = 0;
      lastGoal = null;
      streakDay = null;
    }
    beginRun();
    function summary() {
      return {
        xp: runXP,
        gems: runGems,
        before: startRank,
        completed,
        lastGoal,
        streakDay,
      };
    }
    // `day` is the day the run started, so a run across midnight still counts.
    function playDaily(day) {
      return change(() => {
        const { streak } = data;
        if (streak.day === day && streak.days) return;
        // A clock or time zone moved back never counts the same day twice.
        if (day === streak.day - 1 && streak.days) return;
        const before = streak.best;
        streak.days = streakAlive(streak.day, day) ? streak.days + 1 : 1;
        streak.day = day;
        streak.best = Math.max(before, streak.days);
        for (const [days, kind, gems] of streakGifts)
          if (kind === "gems" && before < days && streak.best >= days) {
            data.gems += gems;
            data.gemsEarned = Math.min(Number.MAX_SAFE_INTEGER, data.gemsEarned + gems);
            runGems += gems;
          }
        streakDay = { days: streak.days, best: streak.best, before };
        save();
      });
    }
    function streak() {
      const { daily } = calendar(now());
      const { day, days, best } = data.streak;
      const alive = days > 0 && streakAlive(day, daily);
      return {
        days: alive ? days : 0,
        best,
        today: alive && day >= daily,
        // Yesterday was missed, so today is the last chance.
        lastChance: alive && daily - day === 2,
      };
    }
    function addReward(event, boosted) {
      const xp = data.xp,
        gems = data.gems;
      const before = rankAt(xp);
      switch (event) {
        case "seconds":
          data.longest = Math.max(data.longest, ++cleanSeconds);
          data.xp += 2;
          break;
        case "gems":
          data.gems++;
          data.xp += 4;
          break;
        case "gates":
          data.gates++;
          data.xp += boosted ? 5 : 3;
          break;
        case "power":
          data.xp += 5;
          break;
        case "shatter":
          data.shattered++;
          break;
        case "boost":
          break;
        case "win":
          data.wins++;
          break;
        default:
          return;
      }
      for (const type of ["daily", "weekly"]) {
        const scores = data[type].scores;
        for (const goal of missions(type)) {
          if (
            goal.done ||
            (goal.id !== event &&
              !(goal.id === "fast" && event === "gates" && boosted))
          )
            continue;
          lastGoal = { ...goal, value: ++scores[goal.id], type };
          if (lastGoal.value < goal.target) continue;
          completed++;
          data.xp += goal.xp;
          data.gems += goal.gems;
          if (type === "daily" && missions(type).every((g) => g.done))
            data.gems += 10;
        }
      }
      const after = rankAt(data.xp);
      for (let n = before + 1; n <= after; n++) data.gems += reward(n);
      runXP += data.xp - xp;
      data.gemsEarned = Math.min(Number.MAX_SAFE_INTEGER, data.gemsEarned + data.gems - gems);
      runGems += data.gems - gems;
      save();
    }
    function requirements(redline, rabbits) {
      const rank = rankAt(data.xp);
      return {
        viper: rank < 2 && "Reach rank 2",
        falcon: data.gates < 100 && data.gates + "/100 clean gates",
        spectre:
          data.longest < 45 && data.longest + "/45s unassisted in one life",
        titan: data.shattered < 50 && data.shattered + "/50 gates shattered",
        eclipse: !redline && "Unlock Redline",
        phantomX: rabbits < 3 && rabbits + "/3 bunnies in Vault",
      };
    }
    function buyTrail(id) {
      if (!Object.hasOwn(trails, id) || data.owned.includes(id)) return false;
      const price = trails[id][3];
      if (price > data.gems) return false;
      data.gems -= price;
      data.owned.push(id);
      return true;
    }
    function buy(id) {
      return change(() => {
        if (!buyTrail(id)) return false;
        save();
        return true;
      });
    }
    function equip(id, allowPurchase = false, onPurchase) {
      return change(() => {
        const purchased = id !== null && !data.owned.includes(id);
        if (purchased && (!allowPurchase || !buyTrail(id))) return false;
        data.trail = id;
        data.shuffleTrail = false;
        save();
        if (purchased) onPurchase?.();
        return true;
      });
    }
    function equipPaint(id, allowPurchase = false, onPurchase) {
      return change(() => {
        const purchased = id !== null && !ownsPaint(id);
        if (purchased) {
          const price = Object.hasOwn(paints, id) ? paints[id][1] : null;
          if (!allowPurchase || price === null || price > data.gems)
            return false;
          data.gems -= price;
          data.paints.push(id);
        }
        data.paint = id;
        save();
        if (purchased) onPurchase?.();
        return true;
      });
    }
    function equipWreck(id, allowPurchase = false, onPurchase) {
      return change(() => {
        const purchased = id !== null && !data.wrecks.includes(id);
        if (purchased) {
          const price = Object.hasOwn(wrecks, id) ? wrecks[id][1] : Infinity;
          if (!allowPurchase || price > data.gems) return false;
          data.gems -= price;
          data.wrecks.push(id);
        }
        data.wreck = id;
        data.shuffleWreck = false;
        save();
        if (purchased) onPurchase?.();
        return true;
      });
    }
    // Shuffle is a preference, not an item purchase. Keep manual selections
    // and resolve an owned-only cosmetic snapshot at the start of each run.
    function setShuffle(slot, enabled) {
      if (slot !== "trail" && slot !== "wreck") return false;
      return change(() => {
        data[slot === "trail" ? "shuffleTrail" : "shuffleWreck"] = enabled === true;
        save();
        return true;
      });
    }
    function runEffects(previous = {}, random = Math.random) {
      const pick = (owned, last) => {
        const all = [null, ...owned];
        const choices = all.length > 1 ? all.filter(id => id !== last) : all;
        return choices[Math.min(choices.length - 1, Math.max(0, Math.floor(random() * choices.length)))];
      };
      return {
        trail: data.shuffleTrail ? pick(data.owned, previous.trail) : data.trail,
        wreck: data.shuffleWreck ? pick(data.wrecks, previous.wreck) : data.wreck,
      };
    }
    function wear(id) {
      return change(() => {
        data.badge = id;
        save();
      });
    }
    return {
      data,
      ownsPaint,
      equipPaint,
      equipWreck,
      setShuffle,
      runEffects,
      playDaily,
      streak,
      wear,
      status,
      summary,
      refresh,
      missions,
      requirements,
      buy,
      equip,
      begin: () => change(beginRun),
      earn: (event, boosted = false) => change(() => addReward(event, boosted)),
      ready: () => pending,
      crash: () =>
        change(() => {
          cleanSeconds = 0;
        }),
    };
  }
  const api = { create, trails, paints, wrecks, worlds, streakGifts, threshold, rankAt, reward, calendar };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonPilot = api;
})(globalThis);
