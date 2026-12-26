// UI strings and SVG paths come only from the game's fixed catalog. Save data
// enters the view through validated numbers and catalog keys.
window.NeonHangar = function (pilot, ships, loadout) {
  const $ = (id) => document.getElementById(id);
  const { trails, paints, reward } = window.NeonPilot;
  const { emblem, worn } = window.NeonBadges;
  const dialog = $("hangar");
  const content = $("gearList");
  const gem = '<span class="currency" aria-label="gems">◆</span>';
  let tab = "fleet";
  let initialShips = [];
  let initialBadges = [];
  let runGeneration = 0;
  let buying = false;
  const bar = (value) =>
    '<div class="xp-track"><i style="width:' + value * 100 + '%"></i></div>';

  function rankLine() {
    const { rank, title, progress, need } = pilot.status();
    const prize =
      rank === 1
        ? "Viper"
        : Object.values(paints).find((paint) => paint[2] === rank + 1)?.[0];
    const next = (prize ? prize + " + " : "") + reward(rank + 1) + " gems";
    return `<div class="pilot-line"><strong>Rank ${rank} · ${title}</strong>
      <b>${gem} ${pilot.data.gems}</b></div>
      ${bar(progress)}
      <small>${need ? need + " XP to " + next : "Maximum rank reached"}</small>`;
  }
  function menu() {
    pilot.refresh();
    const { rank, persistent } = pilot.status();
    $("shipName").innerHTML = persistent
      ? `<span>Rank ${rank}</span><span>${gem} ${pilot.data.gems}</span>`
      : "Storage unavailable · session only";
    $("hangarShip").textContent = ships[loadout.ship()].label;
    const count = ["daily", "weekly"]
      .flatMap(pilot.missions)
      .filter((g) => g.done).length;
    $("missionCount").textContent = count + "/6";
  }
  // Grid coordinates in assets/ui/hangar.webp, independent of display order.
  const thumbnails = {
    arrow: "0 0", interceptor: "50% 0", twin: "100% 0",
    viper: "0 50%", falcon: "50% 50%", spectre: "100% 50%",
    titan: "0 100%", eclipse: "50% 100%", phantomX: "100% 100%",
  };
  function fleet() {
    const locks = loadout.locks();
    return Object.entries(ships)
      .map(([id, spec]) => {
        const active = loadout.ship() === id;
        return `<button data-ship="${id}" aria-pressed="${active}" ${locks[id] ? "disabled" : ""}>
        <span class="craft" aria-hidden="true" style="background-position:${thumbnails[id]}"></span>
        <strong>${spec.label}</strong>
        <small>${locks[id] || (active ? "Equipped" : "Equip")}</small></button>`;
      })
      .join("");
  }

  function engines() {
    const active = pilot.data.trail;
    const base = loadout.vaultTrail() || "Theme";
    const shapes = {
      solar: "M4 19Q27 -6 90 19Q40 11 29 24L40 30Z",
      frost: "M5 20 26 11 43 20 26 29ZM48 20 60 15 75 20 60 25Z",
      dark: "M4 18Q19 0 44 18T95 18Q72 42 44 22T4 24Z",
      bolt: "M3 19 43 10 37 19 80 12 64 21 97 19 48 29 57 20 23 29 29 21Z",
      dust: "M10 18H55V22H10ZM40 4 42 10 48 12 42 14 40 20 38 14 32 12 38 10ZM68 18 71 24 77 26 71 28 68 34 65 28 59 26 65 24Z",
      fire: "M6 10 90 15 6 20ZM6 21 90 26 6 31Z",
      void: "M7 16H85V24H7ZM30 2 40 20 30 38 36 20ZM54 5 63 20 54 35 58 20Z",
      pulse: "M6 15H33V25H6ZM39 16H57V24H39ZM63 17H76V23H63ZM82 18H92V22H82Z",
    };
    const row = (id, title, color, owned, price, selected) => {
      const cost = price - pilot.data.gems;
      const action = selected
        ? "Equipped"
        : owned
          ? "Equip"
          : "Buy · " + gem + " " + price;
      return `<button data-engine="${id}" style="--jet:${color}" aria-pressed="${selected}"
        ${!owned && cost > 0 ? "disabled" : ""}>
        <svg class="plume" viewBox="0 0 100 40" aria-hidden="true">
          <path d="${shapes[id] || "M5 14 94 20 5 26Z"}" fill="var(--jet)"/>
          <path d="M6 18 36 20 6 22Z" fill="white"/>
        </svg><strong>${title}</strong><small>${action}</small></button>`;
    };
    return (
      row("", base, "#a8ecff", true, 0, !active) +
      Object.entries(trails)
        .map(([id, [title, color, , price]]) =>
          row(
            id,
            title,
            color,
            pilot.data.owned.includes(id),
            price,
            active === id,
          ),
        )
        .join("")
    );
  }
  // The preview tints the equipped ship's own thumbnail.
  function paintShop() {
    const active = pilot.data.paint;
    const craft = thumbnails[loadout.ship()];
    const base = loadout.vaultHull();
    const row = (id, title, swatch, note, open) =>
      `<button data-paint="${id}" aria-pressed="${(active || "") === id}" ${open ? "" : "disabled"}>
        <span class="coat" aria-hidden="true" style="--craft:${craft};--coat:${swatch}"><i></i></span>
        <strong>${title}</strong><small>${(active || "") === id ? "Equipped" : note}</small></button>`;
    return (
      row("", base || "Theme colours", "linear-gradient(#a8ecff, #4a86d8)", "Equip", true) +
      Object.entries(paints)
        .map(([id, [title, price, rank, swatch, days]]) => {
          if (pilot.ownsPaint(id)) return row(id, title, swatch, "Equip", true);
          if (price === null) return row(id, title, swatch, "🔒 " + (days ? days + "-day Daily streak" : "Rank " + rank), false);
          return row(id, title, swatch, "Buy · " + gem + " " + price, price <= pilot.data.gems);
        })
        .join("")
    );
  }
  function badgeWall() {
    const all = loadout.badges();
    const shown = worn(all, pilot.data.badge)?.id;
    return all
      .map(
        (b) => `<button data-badge="${b.id}" aria-pressed="${b.id === shown}" ${b.done ? "" : "disabled"}>
        ${emblem(b.id)}<strong>${b.name}</strong>
        <small>${b.hint}</small>
        <small class="state">${b.id === shown ? "On your share card" : b.done ? "Tap to show" : b.goal > 1 ? b.value + " / " + b.goal : "Not yet"}</small></button>`,
      )
      .join("");
  }
  function missions() {
    return ["daily", "weekly"]
      .map((type) => {
        const daily = type === "daily";
        const goals = pilot.missions(type);
        return `<section><h3>${daily ? "Daily" : "Weekly"} <small>${daily ? "Resets at midnight" : "Resets Monday"}</small></h3>
        ${goals
          .map(
            (g) => `<article class="${g.done ? "done" : ""}">
          <div class="pilot-line"><strong>${g.label}</strong><b>${g.value}/${g.target}</b></div>
          ${bar(g.value / g.target)}
          <small>${g.done ? "Earned" : "Reward"} · ${g.xp} XP &nbsp; ${gem} ${g.gems}</small>
        </article>`,
          )
          .join("")}
        ${daily ? "<p>" + (goals.every((g) => g.done) ? "Daily bonus earned" : "Complete all three") + " · +10 gems</p>" : ""}
      </section>`;
      })
      .join("");
  }
  function render() {
    menu();
    $("pilotStats").innerHTML = rankLine();
    for (const b of dialog.querySelectorAll("[data-page]"))
      b.setAttribute("aria-pressed", String(tab === b.dataset.page));
    content.className = tab;
    content.innerHTML = {
      fleet,
      paints: paintShop,
      engines,
      goals: missions,
      badges: badgeWall,
    }[tab]();
    $("gearHelp").textContent = {
      fleet: "All ships handle the same.",
      paints: "Paints fit every ship. Earn them with gems, ranks or a Daily streak.",
      badges: "Your badge appears on the picture you send to friends.",
      engines:
        "Spend saved gems to unlock a trail permanently. Shields use their own meter.",
      goals: "Rewards are automatic. Missions follow your device’s local time.",
    }[tab];
  }
  function show(page) {
    tab = page;
    render();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  $("openHangar").onclick = () => show("fleet");
  $("openMissions").onclick = () => show("goals");
  $("closeHangar").onclick = () => dialog.close();
  // The backdrop targets the dialog itself, as do gaps between its cards.
  // Only dismiss a tap that starts and ends outside the visible panel.
  function onBackdrop(event) {
    if (event.target !== dialog) return false;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    return event.clientX < left || event.clientX > right ||
      event.clientY < top || event.clientY > bottom;
  }
  let startedOutside = false;
  dialog.addEventListener("pointerdown", (event) => {
    startedOutside = onBackdrop(event);
  });
  dialog.addEventListener("click", (event) => {
    if (startedOutside && onBackdrop(event)) dialog.close();
    startedOutside = false;
  });
  dialog.querySelector("nav").onclick = (event) => {
    const b = event.target.closest("[data-page]");
    if (b) show(b.dataset.page);
  };
  content.onclick = async (event) => {
    const b = event.target.closest("button");
    if (!b || b.disabled || buying) return;
    const { ship, engine, paint, badge } = b.dataset;
    if (ship) loadout.pick(ship);
    else if (badge) await pilot.wear(badge);
    else if (engine !== undefined || paint !== undefined) {
      buying = true;
      try {
        if (paint !== undefined) await loadout.paint(paint || null);
        else await loadout.exhaust(engine || null);
      } finally {
        buying = false;
      }
    }
    const index = Array.from(content.children).indexOf(b);
    render();
    content.children[index]?.focus({ preventScroll: true });
  };
  // Also handle a menu left open across a local calendar boundary.
  setInterval(() => {
    if (!$("menu").classList.contains("hide") && pilot.refresh()) {
      if (dialog.open) render();
      else menu();
    }
  }, 15000);

  function begin() {
    const generation = ++runGeneration;
    function snapshot() {
      if (generation !== runGeneration) return;
      initialShips = Object.entries(loadout.locks())
        .filter(([, locked]) => locked)
        .map(([id]) => id);
      initialBadges = loadout.badges().filter((b) => !b.done).map((b) => b.id);
    }
    const begun = pilot.begin();
    if (begun?.then) begun.then(snapshot);
    else snapshot();
  }
  async function results() {
    const generation = runGeneration;
    await pilot.ready();
    if (generation !== runGeneration) return;
    const { xp, gems, before, completed, lastGoal, streakDay } = pilot.summary();
    const { rank } = pilot.status();
    const unlocked = initialShips
      .filter((id) => !loadout.locks()[id])
      .map((id) => ships[id].label);
    const awards = [];
    if (rank > before) awards.push("Rank up!");
    if (streakDay?.days > 1) awards.push("🔥 " + streakDay.days + "-day streak");
    for (const [title, , needed, , days] of Object.values(paints))
      if (
        (needed > before && needed <= rank) ||
        (days > streakDay?.before && days <= streakDay.best)
      )
        unlocked.push(title + " paint");
    if (unlocked.length) awards.push(unlocked.join(", ") + " unlocked");
    const earned = loadout
      .badges()
      .filter((b) => b.done && initialBadges.includes(b.id))
      .map((b) => b.name);
    if (earned.length)
      awards.push((earned.length > 1 ? "Badges" : "Badge") + ": " + earned.join(", "));
    if (completed)
      awards.push(
        completed +
          (completed === 1 ? " mission complete" : " missions complete"),
      );
    const progress =
      lastGoal && lastGoal.value < lastGoal.target
        ? `<small>${lastGoal.type === "daily" ? "Daily" : "Weekly"} · ${lastGoal.label} · ${lastGoal.value}/${lastGoal.target}</small>`
        : "";
    $("runRewards").innerHTML =
      `<div class="pilot-line"><strong>Run rewards</strong>
      <b>+${xp} XP &nbsp; +${gems} ${gem}</b></div>
      ${awards.length ? "<em>" + awards.join(" · ") + "</em>" : ""}
      ${rankLine()}${progress}`;
  }
  menu();
  return { menu, begin, results };
};
