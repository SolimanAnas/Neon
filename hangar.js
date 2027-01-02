// UI strings and SVG paths come only from the game's fixed catalog. Save data
// enters the view through validated numbers and catalog keys.
window.NeonHangar = function (pilot, ships, loadout) {
  const $ = (id) => document.getElementById(id);
  const { trails, paints, wrecks, worlds, reward } = window.NeonPilot;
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

  function nextRank() {
    const { rank, need } = pilot.status();
    if (!need) return "Maximum rank reached";
    // A rank can unlock both a paint and a world.
    const next = [
      rank === 1 && "Viper",
      Object.values(paints).find((paint) => paint[2] === rank + 1)?.[0],
      Object.values(worlds).find((world) => world[1] === rank + 1)?.[0],
      reward(rank + 1) + " gems",
    ].filter(Boolean).join(" + ");
    return need + " XP to " + next;
  }
  function rankLine() {
    const { rank, title, progress } = pilot.status();
    return `<div class="pilot-line"><strong>Rank ${rank} · ${title}</strong>
      <b>${gem} ${pilot.data.gems}</b></div>
      ${bar(progress)}
      <small>${nextRank()}</small>`;
  }
  // The results show the rank as a badge, and the bar fills from where the run
  // began. A new rank starts it from empty.
  function rankCard(before, xp) {
    const { rank, title, progress, need } = pilot.status();
    const { threshold } = window.NeonPilot;
    const span = need ? threshold(rank + 1) - threshold(rank) : 0;
    const from = !need ? 1 : rank > before ? 0 : Math.max(0, progress - xp / span);
    const tier = ["#ffd166", "#c79bff", "#5fe9ff", "#b7cbe6"][[40, 20, 10, 1].findIndex((min) => rank >= min)];
    return `<div class="rank-card${rank > before ? " up" : ""}" style="--tier:${tier};--from:${progress ? from / progress : 0}">
      <div class="rank-badge" role="img" aria-label="Rank ${rank}">
        <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4 90 27V73L50 96 10 73V27Z"/></svg><b aria-hidden="true">${rank}</b></div>
      <div><div class="pilot-line"><strong>${title}</strong><b>${gem} ${pilot.data.gems}</b></div>
      ${bar(progress)}
      <small>${nextRank()}</small></div></div>`;
  }
  function menu() {
    pilot.refresh();
    loadout.worldsChanged?.();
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

  function shuffleControls() {
    const icon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c5 0 7-12 12-12h3m-4-4 4 4-4 4"/></svg>';
    return '<div class="shuffle-controls">' +
      [["trail", "Exhaust shuffle", pilot.data.shuffleTrail], ["wreck", "Crash shuffle", pilot.data.shuffleWreck]]
        .map(([slot, label, on]) => `<button class="shuffle-toggle" data-shuffle="${slot}" aria-pressed="${on}">
          ${icon}<span><strong>${label}</strong><small>${on ? "On · owned only" : "Off · manual"}</small></span></button>`).join("") +
      '</div>';
  }
  function engines() {
    const active = pilot.data.shuffleTrail ? undefined : pilot.data.trail;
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
      shuffleControls() + "<h3>Exhaust</h3>" +
      row("", base, "#a8ecff", true, 0, active === null) +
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
        .join("") +
      "<h3>Crash</h3>" +
      crashes()
    );
  }
  function crashes() {
    const active = pilot.data.shuffleWreck ? undefined : pilot.data.wreck;
    const shapes = {
      "": "M8 28 24 20 28 30ZM32 8 42 6 38 18ZM44 24 60 20 56 32ZM64 8 78 12 68 18ZM80 24 94 22 88 32Z",
      pixels: "M44 14H56V26H44ZM30 4H38V12H30ZM62 4H70V12H62ZM26 26H34V34H26ZM66 26H74V34H66ZM12 14H18V20H12ZM82 14H88V20H82Z",
      fireworks: "M48 2H52V12H48ZM48 28H52V38H48ZM30 18H42V22H30ZM58 18H70V22H58ZM36 5 44 13 41 16 33 8ZM64 5 67 8 59 16 56 13ZM33 32 41 24 44 27 36 35ZM56 27 59 24 67 32 64 35Z",
      hole: "M50 3A15 15 0 0 1 50 33 15 15 0 0 1 50 3ZM50 7A11 11 0 0 0 50 29 11 11 0 0 0 50 7ZM3 27Q30 25 52 21 76 16 97 8 80 27 56 30 26 34 3 27Z",
    };
    return Object.entries({ "": ["Break-up", 0, "#ffb14a"], ...wrecks })
      .map(([id, [title, price, color]]) => {
        const selected = active === (id || null);
        const owned = !id || pilot.data.wrecks.includes(id);
        return `<button data-wreck="${id}" style="--jet:${color}" aria-pressed="${selected}"
        ${!owned && price > pilot.data.gems ? "disabled" : ""}>
        <svg class="plume" viewBox="0 0 100 40" aria-hidden="true">
          <path d="${shapes[id]}" fill="var(--jet)"/></svg><strong>${title}</strong>
        <small>${selected ? "Equipped" : owned ? "Equip" : "Buy · " + gem + " " + price}</small></button>`;
      })
      .join("");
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
  function bindDrives({ collection, select, preview }) {
    const { drives } = window.NeonVault;
    const grid = $("hangarDrives");
    const status = $("driveStatus");
    let playing, cancel;
    function stop(message = "") {
      cancel?.();
      cancel = undefined;
      if (playing) setPreviewState(playing, false);
      playing = undefined;
      status.textContent = message;
      if (message) status.scrollIntoView({ block: "nearest" });
    }
    dialog.addEventListener("close", () => stop());
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });

    function setPreviewState(button, active) {
      button.setAttribute("aria-pressed", String(active));
      button.closest(".drive-card").classList.toggle("preview-active", active);
      button.querySelector(".preview-state").hidden = !active;
    }
    const cards = Object.entries(drives).map(([key, drive]) => {
      const card = document.createElement("div");
      card.className = "drive-card";
      card.style.setProperty("--color", drive.color);
      card.innerHTML = `<button type="button" aria-pressed="false" class="listen">
          <svg class="drive-wave" viewBox="0 0 28 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">
            <path d="M4 10v4 M9 5v14 M14 2v20 M19 7v10 M24 10v4"/>
          </svg>
          <span class="drive-info">
            <strong></strong>
            <small class="drive-discovery">Discoveries · <bdi dir="ltr"></bdi></small>
            <small class="preview-state" hidden>Previewing</small>
          </span>
        </button>
        <button type="button" class="choose"></button>`;
      const listen = card.querySelector(".listen"), choose = card.querySelector(".choose");
      card.querySelector("strong").textContent = drive.name;
      listen.setAttribute("aria-label", "Preview " + drive.name);
      listen.addEventListener("click", () => {
        const same = playing === listen;
        stop();
        if (same) return;
        playing = listen;
        setPreviewState(listen, true);
        cancel = preview(key, stop);
      });
      // The padding around the native preview button is also a tap target,
      // but the separate Equip action must never trigger playback.
      card.addEventListener("click", (event) => {
        if (!event.target.closest("button")) listen.click();
      });
      choose.addEventListener("click", () => {
        if (!collection.equipDrive(key)) return;
        stop();
        select();
        render();
      });
      grid.append(card);
      return { key, card, choose };
    });
    function render() {
      for (const { key, card, choose } of cards) {
        const active = key === (collection.equipped.drive ?? "plasma");
        const unlocked = collection.unlocked(key);
        card.classList.toggle("equipped", active);
        card.classList.toggle("locked", !unlocked);
        card.querySelector(".drive-discovery").hidden = unlocked;
        card.querySelector("bdi").textContent = collection.found.size + " / " + drives[key].finds;
        choose.hidden = !unlocked;
        choose.setAttribute("aria-pressed", String(active));
        choose.textContent = active ? "Equipped" : "Equip";
        choose.setAttribute("aria-label", "Equip " + drives[key].name);
      }
    }
    return (visible) => {
      grid.hidden = !visible;
      if (visible) render();
      else stop();
    };
  }

  const showDrives = bindDrives(loadout.drives);
  function render() {
    menu();
    const { rank } = pilot.status();
    const nextWorld = Object.values(worlds).filter(([, needed]) => needed > rank)
      .sort((a, b) => a[1] - b[1])[0];
    $("pilotStats").innerHTML = rankLine() +
      `<div class="pilot-totals"><span>Total XP <b>${pilot.data.xp.toLocaleString("en-US")}</b></span>
      <span>Gems earned <b>${pilot.data.earningsEstimated ? "≈" : ""}${pilot.data.gemsEarned.toLocaleString("en-US")}</b></span></div>
      ${nextWorld ? `<small class="next-world">Next world: ${nextWorld[0]} · Rank ${nextWorld[1]}</small>` : ""}`;
    for (const b of dialog.querySelectorAll("[data-page]"))
      b.setAttribute("aria-pressed", String(tab === b.dataset.page));
    content.hidden = tab === "sounds";
    showDrives(tab === "sounds");
    content.className = tab;
    content.innerHTML = {
      fleet,
      paints: paintShop,
      engines,
      sounds: () => "",
      goals: missions,
      badges: badgeWall,
    }[tab]();
    $("gearHelp").textContent = {
      fleet: "All ships handle the same.",
      paints: "Paints fit every ship. Earn them with gems, ranks or a Daily streak.",
      badges: "Your badge appears on the picture you send to friends.",
      engines:
        "Shuffle owned effects each run, or pick a favorite.",
      sounds: "Tap a sound to preview. Tap again to stop.",
      goals: "Rewards are automatic. Missions follow your device’s local time.",
    }[tab];
  }
  function show(page) {
    tab = page;
    render();
    if (!dialog.open) {
      loadout.preview?.();
      dialog.showModal();
    }
    dialog.querySelector(".gear-scroll").scrollTop = 0;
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
    const { ship, engine, paint, wreck, badge, shuffle } = b.dataset;
    if (shuffle) {
      buying = true;
      try {
        const enabled = shuffle === "trail" ? pilot.data.shuffleTrail : pilot.data.shuffleWreck;
        await pilot.setShuffle(shuffle, !enabled);
      } finally { buying = false; }
      render();
      content.querySelectorAll("[data-shuffle]").forEach(control => {
        if (control.dataset.shuffle === shuffle) control.focus({ preventScroll: true });
      });
      return;
    }
    if (ship) loadout.pick(ship);
    else if (badge) await pilot.wear(badge);
    else if ([engine, paint, wreck].some((id) => id !== undefined)) {
      buying = true;
      try {
        if (paint !== undefined) await loadout.paint(paint || null);
        else if (wreck !== undefined) await loadout.wreck(wreck || null);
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
    for (const [title, needed] of Object.values(worlds))
      if (needed > before && needed <= rank) unlocked.push(title + " world");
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
      <span class="earned"><b>+${xp} XP</b><b><bdi>+${gems}</bdi> ${gem}</b></span></div>
      ${awards.length ? "<em>" + awards.join(" · ") + "</em>" : ""}
      ${rankCard(before, xp)}${progress}`;
  }
  menu();
  return { menu, begin, results };
};
