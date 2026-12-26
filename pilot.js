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
      gates: 0,
      shattered: 0,
      longest: 0,
      owned: [],
      trail: null,
    };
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
            for (const field of ["xp", "gems", "gates", "shattered", "longest"])
              data[field] = count(saved?.[field]);
            data.owned = Object.keys(trails).filter(
              (id) => Array.isArray(saved?.owned) && saved.owned.includes(id),
            );
            data.trail = data.owned.includes(saved?.trail) ? saved.trail : null;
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
    let runXP, runGems, startRank, cleanSeconds, completed, lastGoal;
    function beginRun() {
      startRank = rankAt(data.xp);
      runXP = runGems = cleanSeconds = completed = 0;
      lastGoal = null;
    }
    beginRun();
    function summary() {
      return {
        xp: runXP,
        gems: runGems,
        before: startRank,
        completed,
        lastGoal,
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
    function equip(id, allowPurchase = false) {
      return change(() => {
        if (
          id !== null &&
          !data.owned.includes(id) &&
          (!allowPurchase || !buyTrail(id))
        )
          return false;
        data.trail = id;
        save();
        return true;
      });
    }
    return {
      data,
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
  const api = { create, trails, threshold, rankAt, reward, calendar };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonPilot = api;
})(globalThis);
