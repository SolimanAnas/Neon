// The Daily Rail, incoming challenge and share sheets.
window.NeonShare = function (game) {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const rules = window.NeonChallenge;
  const levels = window.NeonRailLevels;
  const nameKey = "neonrail-nickname";
  const t = window.NeonLang?.t || ((text) => text);
  const today = () => window.NeonPilot.calendar(new Date()).daily;
  let storage = null;
  try {
    storage = window.localStorage;
  } catch {}
  const record = rules.record(storage);
  const nickname = $("nickname");
  try {
    nickname.value = rules.cleanName(storage.getItem(nameKey));
  } catch {}
  nickname.maxLength = rules.NAME_LENGTH;

  // ---------- Daily Rail ----------
  function menu() {
    const daily = rules.daily(today());
    const { best } = record.get(daily.day);
    const { days } = game.streak();
    $("dailyBadge").textContent = best ? "✓" : days ? "🔥" + days : "•";
    $("openDaily").setAttribute(
      "aria-label",
      "Daily Rail " +
        daily.number +
        (best ? ", best " + rules.clock(best) + " seconds" : ", not played") +
        (days ? ", " + days + "-day streak" : ""),
    );
    receive();
  }
  function showStreak() {
    const { days, best, today, lastChance } = game.streak();
    $("streakDays").textContent = days ? "🔥 " + days + "-day streak" : "Start a streak";
    $("streakHint").textContent = today
      ? "Today is done. Come back tomorrow."
      : lastChance
        ? "You missed yesterday. Play today to keep your streak."
        : days
          ? "Play today to add a day."
          : "Finish one Daily run a day. Missing a single day is fine.";
    const { streakGifts, paints } = window.NeonPilot;
    const names = {
      gems: (n) => "◆ " + n + " gems",
      paint: (id) => paints[id][0] + " paint",
      badge: (id) => window.NeonBadges.catalog[id][0] + " badge",
    };
    $("streakGifts").replaceChildren(
      ...streakGifts.map(([goal, kind, gift]) => {
        const item = document.createElement("li");
        const step = document.createElement("b");
        item.classList.toggle("done", best >= goal);
        step.textContent = best >= goal ? "✓ Earned" : "Day " + goal;
        item.append(step, names[kind](gift));
        return item;
      }),
    );
  }
  function showDaily() {
    const daily = rules.daily(today());
    const { best, tries } = record.get(daily.day);
    $("dailyTitle").textContent = "Daily Rail #" + daily.number;
    $("dailyLevel").textContent = levels.get(daily.level).label;
    $("dailyBest").textContent = best
      ? "Your best " +
        rules.clock(best) +
        "s · " +
        tries +
        (tries === 1 ? " try" : " tries")
      : "Not played yet today";
    $("shareDaily").hidden = !best;
    showStreak();
    if (!$("dailySheet").open) $("dailySheet").showModal();
  }
  $("openDaily").onclick = showDaily;
  $("playDaily").onclick = () => {
    const daily = rules.daily(today());
    $("dailySheet").close();
    game.play({
      ...daily,
      time: record.get(daily.day).best,
      from: "",
      own: true,
    });
  };
  $("shareDaily").onclick = () => {
    const daily = rules.daily(today());
    const { best } = record.get(daily.day);
    if (!best) return;
    $("dailySheet").close();
    open({ ...daily, time: best });
  };

  // ---------- incoming links ----------
  let incoming = null;
  let incomingHash = "";
  const native = window.Capacitor?.isNativePlatform?.() === true;
  const pendingKey = "neon-native-pending-challenge";
  function pendingLink() {
    if (!native) return "";
    try { return sessionStorage.getItem(pendingKey) || ""; } catch { return ""; }
  }
  const problems = {
    newer: "This challenge needs the latest version. Update the game, then open the link again.",
    older: "This challenge is from an older version. Ask your friend for a new link.",
    broken: "This challenge link is incomplete. Ask your friend to send it again.",
  };
  function readLink(hash = pendingLink() || location.hash) {
    if (incoming && incomingHash === hash) return;
    const found = rules.decode(hash, today());
    if (!found) return;
    incoming = found;
    incomingHash = hash;
    // Native intents do not change the URL. Keep unanswered links across
    // reloads and run-history navigation, without reopening an answered link.
    if (native) {
      try { sessionStorage.setItem(pendingKey, hash); } catch {}
    }
    receive();
  }
  // The link stays in the address until it is answered, so a phone that
  // reloads the page first does not lose the challenge.
  function clearLink() {
    incomingHash = "";
    if (native) {
      try { sessionStorage.removeItem(pendingKey); } catch {}
    }
    try {
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search,
      );
    } catch {}
  }
  function receive() {
    if (!incoming || !game.atMenu()) return;
    if (incoming.error) {
      $("menuFeedback").textContent = problems[incoming.error];
      clearLink();
      incoming = null;
      return;
    }
    for (const sheet of document.querySelectorAll("dialog[open]"))
      sheet.close();
    const who = incoming.from || "A friend";
    $("challengeFrom").textContent = who + " lasted";
    $("challengeTime").textContent = rules.clock(incoming.time) + "s";
    $("challengeLevel").textContent =
      (incoming.day ? "Daily Rail #" + incoming.number + " · " : "") +
      levels.get(incoming.level).label;
    const opens = !incoming.day && !game.levelOpen(incoming.level);
    $("challengeUnlock").hidden = !opens;
    $("challengeUnlock").textContent =
      "🔓 Accept to unlock " + levels.get(incoming.level).label;
    $("challengeSheet").showModal();
  }
  $("acceptChallenge").onclick = () => {
    const challenge = incoming;
    incoming = null;
    clearLink();
    $("challengeSheet").close();
    if (challenge) game.play(challenge);
  };
  $("challengeSheet").addEventListener("close", () => {
    // A second link reopens the sheet before this event arrives.
    if ($("challengeSheet").open || !incoming) return;
    incoming = null;
    clearLink();
  });
  addEventListener("hashchange", () => readLink(location.hash));

  // ---------- sharing ----------
  let run = null,
    scene = null,
    picture = null,
    drawing = 0;
  const canvas = $("shareCard");
  const say = (text) => ($("shareStatus").textContent = text);
  function link() {
    return rules.publicLink({ ...run, name: nickname.value });
  }
  const message = (run, address) =>
    rules.message(
      { ...run, streak: run.day === today() ? game.streak().days : 0 },
      address,
    );
  const text = () => t(message(run, link()));

  function draw() {
    const g = canvas.getContext("2d");
    const { width: w, height: h } = canvas;
    const { a, b, ship, rank, badge } = game.look();
    const back = g.createLinearGradient(0, 0, 0, h);
    back.addColorStop(0, "#030714");
    back.addColorStop(0.55, "#0b1a3c");
    back.addColorStop(1, "#02030a");
    g.fillStyle = back;
    g.fillRect(0, 0, w, h);
    if (scene) {
      const scale = Math.max(w / scene.width, h / scene.height);
      const sw = w / scale,
        sh = h / scale;
      g.drawImage(
        scene,
        (scene.width - sw) / 2,
        (scene.height - sh) / 2,
        sw,
        sh,
        0,
        0,
        w,
        h,
      );
    }
    const shade = g.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, "#02061af2");
    shade.addColorStop(0.46, "#02061ab0");
    shade.addColorStop(0.62, "#02061a20");
    shade.addColorStop(0.8, "#02061a90");
    shade.addColorStop(1, "#02061af5");
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);

    const line = (value, y, size, color, weight = 700) => {
      value = t(value);
      g.fillStyle = color;
      do {
        g.font = `${weight} ${size}px "Chakra Petch", system-ui, sans-serif`;
        size -= 4;
      } while (g.measureText(value).width > w - 120 && size > 20);
      g.fillText(value, w / 2, y);
    };
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    line("NEON RAIL", 130, 76, a);
    const name = rules.cleanName(nickname.value);
    line(name ? name + " lasted" : "I lasted", 262, 54, "#ffffff", 500);
    g.shadowColor = a;
    g.shadowBlur = 44;
    line(rules.clock(run.time) + "s", 458, 208, "#ffffff");
    g.shadowBlur = 0;
    line(
      (run.day ? "Daily Rail #" + run.number + " · " : "") +
        levels.get(run.level).label,
      546,
      50,
      b,
    );
    if (badge) {
      // Above the ship, which sits in the lower half of the picture.
      window.NeonBadges.draw(g, badge.id, w / 2 - 66, 592, 132);
      line(badge.name, 776, 44, badge.color);
    }
    line("Can you beat it?", h - 170, 82, "#ffffff");
    line(ship + " · " + rank, h - 98, 40, "#c9dcff", 500);
    line("solimananas.github.io/Neon", h - 44, 34, a, 500);
    canvas.setAttribute(
      "aria-label",
      "Share picture: " + rules.clock(run.time) + " seconds",
    );
    picture = null;
    const turn = ++drawing;
    canvas.toBlob((blob) => {
      if (turn === drawing && blob)
        picture = new File([blob], "neon-rail.png", { type: "image/png" });
    }, "image/png");
  }

  function open(result) {
    run = result;
    scene = game.snapshot();
    say("");
    draw();
    $("shareSheet").showModal();
    $("sendShare").hidden = !navigator.share;
    $("copyShare").classList.toggle("ghost", !!navigator.share);
  }
  nickname.addEventListener("input", () => {
    try {
      storage.setItem(nameKey, rules.cleanName(nickname.value));
    } catch {}
    if (run) draw();
  });
  async function copy() {
    try {
      await navigator.clipboard.writeText(text());
      say("Copied. Paste it in a chat.");
    } catch {
      say("Couldn’t copy automatically. Copy this: " + link());
    }
  }
  $("copyShare").onclick = copy;
  $("sendShare").onclick = async () => {
    // The link goes in the text. Some apps drop a separate URL field.
    try {
      await navigator.share({ text: text() });
      say("");
    } catch (error) {
      if (error?.name !== "AbortError") copy();
    }
  };
  $("shareImage").onclick = () => {
    if (!picture) return say("Preparing the picture. Try again in a moment.");
    return send(picture, text(), say, "picture");
  };
  async function send(file, text, say, kind) {
    const data = { files: [file], text };
    if (navigator.canShare?.(data)) {
      try {
        if (native) say("Opening share…");
        await navigator.share(data);
        if (native) say("Share sheet closed.");
        return;
      } catch (error) {
        if (error?.name === "AbortError") {
          if (native) say("Ready to share.");
          return;
        }
      }
    }
    // A blob download link is not a reliable Android WebView export.
    // Keep the generated file available for retry, and never claim it saved.
    if (native) {
      say("Couldn’t share the " + kind + ". Try again, or share the challenge link.");
      return;
    }
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(file);
    anchor.download = file.name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 10000);
    say(kind === "video" ? "Video download requested." : "Picture download requested.");
  }

  return {
    menu,
    open,
    readLink,
    record,
    today,
    name: () => rules.cleanName(nickname.value),
    sendClip(result, file, say) {
      const address = rules.publicLink(result);
      return send(file, t(message(result, address)), say, "video");
    },
  };
};
