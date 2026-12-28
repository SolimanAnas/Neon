/* Controller support: DualShock 4, DualSense, Xbox and other pads with the
 * standard Gamepad API layout. This is a separate input adapter. Touch, tilt
 * and keys work as before, and the game is only told what they would tell it. */
(function (root) {
  "use strict";

  const DEAD = 0.18; // play around the middle of a stick
  const FULL = 0.92; // worn sticks stop short of 1
  const PUSH = 0.55, LET_GO = 0.35; // the stick as a D-pad, without flicker
  const PULL = 0.35, EASE = 0.2; // R2 / RT, the same way
  const WAKE = 0.3; // a stick push that counts in flight, past any drift
  const WAIT = 380, EVERY = 130; // a held direction in a menu
  const map = { confirm: 0, back: 1, prev: 4, next: 5, boost: 7, pause: 9, up: 12, down: 13, left: 14, right: 15 };
  const arrows = new Set(["up", "down", "left", "right"]);
  const keys = {
    playstation: { confirm: "✕", back: "○", prev: "L1", next: "R1", boost: "R2" },
    xbox: { confirm: "A", back: "B", prev: "LB", next: "RB", boost: "RT" },
  };
  // The second tip is for a pad whose trigger may not come through.
  const tips = {
    playstation: ["Hold R2 to Boost · Options to pause", "Hold ✕ or R2 to Boost · Options to pause"],
    xbox: ["Hold RT to Boost · Menu to pause", "Hold A or RT to Boost · Menu to pause"],
    early: ["Hold A to Boost"], // the first Xbox One S firmware
  };
  // Every sentence written here, so the translation check can find them.
  const words = ["Select", "Back", "Continue", "Menu", "Level", "Tabs", "Tap or press a key for sound",
    "Controller disconnected.", "This browser can’t read that controller.", ...Object.values(tips).flat()];

  // Anything that isn't Sony's gets the A and B letters most pads carry.
  const brand = (id = "") =>
    /054c|sony|playstation|dualsense|dualshock|^wireless controller/i.test(id) ? "playstation" : "xbox";

  // Chromium's Android input adapter maps common buttons to canonical indices
  // even when it cannot label the pad standard. Do not guess that a Linux
  // touchscreen is Android: desktop-site mode can mask the real platform.
  function androidMapping(navigator = {}, capacitor) {
    if (capacitor?.isNativePlatform?.() === true && capacitor?.getPlatform?.() === "android") return true;
    const ua = navigator.userAgent || "";
    const hints = navigator.userAgentData;
    const chromium = /(?:Chrome|Chromium)\//i.test(ua) ||
      hints?.brands?.some(({ brand }) => brand === "Chromium");
    return !!chromium && (/\bAndroid\b/i.test(ua) || hints?.platform === "Android");
  }

  const usable = (pad, android) =>
    pad.mapping === "standard" || (android && pad.mapping === "" &&
      pad.buttons.length >= 16 && pad.axes.length >= 4);

  // Buttons that count as well. Android can lose the triggers of a pad without
  // the label, so A boosts too. Some Android driver combinations for the first
  // Xbox One S firmware lose triggers and report LB/RB as View/Menu.
  function spares(pad, android) {
    if (android && /045e.*02e0/i.test(pad.id)) return { boost: 0, prev: 8, next: 9 };
    return android && pad.mapping === "" ? { boost: 0 } : {};
  }

  function tip(pad, android) {
    const also = spares(pad, android);
    return also.prev ? tips.early[0] : tips[brand(pad.id)][also.boost === undefined ? 0 : 1];
  }

  // A stick's sideways reading as steering, from -1 to 1.
  function steer(x) {
    const size = Math.abs(x) - DEAD;
    return size > 0 ? Math.sign(x) * Math.min(1, size / (FULL - DEAD)) : 0;
  }

  function holding(pad, held, android) {
    const now = new Set(), also = spares(pad, android);
    for (const [name, index] of Object.entries(map)) {
      const down = (button) => !!button && (name === "boost"
        ? (button.value ?? Number(button.pressed)) > (held.has(name) ? EASE : PULL)
        : button.pressed);
      if (down(pad.buttons[index]) || down(pad.buttons[also[name]])) now.add(name);
    }
    const x = pad.axes[0] || 0, y = pad.axes[1] || 0;
    const sideways = Math.abs(x) > Math.abs(y);
    const way = sideways ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up";
    if (Math.abs(sideways ? x : y) > (held.has(way) ? LET_GO : PUSH)) now.add(way);
    return now;
  }

  // Turns snapshots of a pad into presses and releases. What is already held on
  // the first reading is not a press: it has to be let go first.
  function reader(android) {
    let held = new Set(), fresh = true;
    const next = new Map();
    return {
      reset() {
        held = new Set();
        next.clear();
        fresh = true;
      },
      read(pad, time) {
        const now = holding(pad, held, android), down = [], up = [];
        for (const name of now) {
          if (!held.has(name)) {
            if (!fresh) down.push(name);
            next.set(name, fresh ? Infinity : time + WAIT);
          } else if (arrows.has(name) && time >= next.get(name)) {
            down.push(name);
            next.set(name, time + EVERY);
          }
        }
        for (const name of held) if (!now.has(name)) up.push(name);
        held = now;
        fresh = false;
        return { down, up, held: now };
      },
    };
  }

  // The box to move to from one box in a direction, or -1.
  function nearest(from, boxes, way) {
    const across = way === "left" || way === "right";
    const sign = way === "right" || way === "down" ? 1 : -1;
    const [near, far, side, end] = across ? ["left", "right", "top", "bottom"] : ["top", "bottom", "left", "right"];
    let best = -1, least = Infinity;
    boxes.forEach((box, i) => {
      const ahead = ((box[near] + box[far] - from[near] - from[far]) / 2) * sign;
      if (ahead <= 1) return;
      const gap = Math.max(0, sign > 0 ? box[near] - from[far] : from[near] - box[far]);
      const aside = Math.max(0, box[side] - from[end], from[side] - box[end]);
      // Left and right stay on the row they are on.
      if (across && aside > 60) return;
      const drift = Math.abs(box[side] + box[end] - from[side] - from[end]) / 2;
      const score = gap + aside * 4 + drift * 0.3 + ahead * 0.05;
      if (score < least) {
        least = score;
        best = i;
      }
    });
    return best;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { brand, androidMapping, usable, spares, tip, steer, reader, nearest, words };
    return;
  }

  const document = root.document;
  const $ = (id) => document.getElementById(id);
  const android = androidMapping(root.navigator, root.Capacitor);
  const input = reader(android);
  let game = null, active = null, running = false;
  let using = false, used = false, blurred = false, hinted = false;
  let padAt = -1e9, backAt = -1e9, nativeAt = -1e9, backHeld = false;
  let last = "", shown = "", bar;

  function allPads() {
    try {
      return [...(root.navigator.getGamepads?.() ?? [])].filter((pad) => pad?.connected);
    } catch {
      return []; // blocked by the browser or an embedding page
    }
  }
  const pads = () => allPads().filter((pad) => usable(pad, android));
  const current = () => (active === null ? undefined : pads().find((pad) => pad.index === active));
  const touched = (pad, push) =>
    pad.buttons.some((button) => button.pressed) ||
    Math.abs(pad.axes[0] || 0) > push || Math.abs(pad.axes[1] || 0) > push;
  const busy = (pad) => touched(pad, PUSH);
  // "page" is a help page, which never connects a game.
  const state = () => (game ? game.state() : $("menu") ? "boot" : "page");

  // ---------- what the cursor can move over ----------
  function layer() {
    const open = document.activeElement?.closest?.("dialog[open]") ??
      [...document.querySelectorAll("dialog[open]")].at(-1);
    if (open) return open;
    for (const id of ["pause", "over", "menu"]) {
      const screen = $(id);
      if (screen && !screen.classList.contains("hide") && !screen.inert) return screen;
    }
    return $("menu") ? null : document.body;
  }
  function targets(top) {
    const found = [...top.querySelectorAll("button, a[href], input, select, textarea, [role=radio]")];
    const toast = $("updateToast");
    if (top.id === "menu" && toast && !toast.hidden) found.push(...toast.querySelectorAll("button"));
    return found.filter((element) => !element.disabled && !element.closest("[hidden], [inert]") &&
      element.getClientRects().length && root.getComputedStyle(element).visibility !== "hidden");
  }
  // Boxes as the player sees them, also when the page is turned sideways.
  function box(element) {
    const r = element.getBoundingClientRect();
    return document.body.classList.contains("rotated")
      ? { left: r.top, right: r.bottom, top: root.innerWidth - r.right, bottom: root.innerWidth - r.left }
      : r;
  }
  function onScreen(element, reach = 0) {
    const r = element.getBoundingClientRect();
    return r.bottom > -reach && r.top < root.innerHeight + reach;
  }
  function preferred(top, list) {
    const first = (...choices) => choices.find((element) => element && list.includes(element));
    if (top.id === "menu") return first($("play"));
    if (top.id === "over") return first($("continueHeart"), $("again"));
    if (top.id === "pause") return first($("resume"));
    return first(top.querySelector("[role=radio][aria-checked=true]"),
      top.querySelector("nav [aria-pressed=true]"), top.querySelector("[autofocus]")) ??
      (game ? list[0] : list.find((element) => onScreen(element)));
  }
  function focus(element) {
    if (!element) return;
    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  }
  function scroll(from, amount) {
    for (let element = from; element; element = element.parentElement)
      if (element.scrollHeight > element.clientHeight + 1 &&
          /auto|scroll/.test(root.getComputedStyle(element).overflowY)) {
        element.scrollTop += amount;
        return;
      }
    // The Hangar scrolls inside, below its tabs.
    const inner = (from.closest?.("dialog") ?? from).querySelector?.(".gear-scroll");
    if (inner) inner.scrollTop += amount;
    else root.scrollBy(0, amount);
  }
  function slide(range, way) {
    const before = range.value;
    const rtl = root.getComputedStyle(range).direction === "rtl";
    if ((way === "right") !== rtl) range.stepUp();
    else range.stepDown();
    if (range.value !== before)
      for (const type of ["input", "change"]) range.dispatchEvent(new root.Event(type, { bubbles: true }));
  }

  // ---------- buttons ----------
  // A help page is mostly text: move to a link that is near, or else read on.
  function browse(top, way) {
    const links = targets(top), step = way === "up" || way === "left" ? -1 : 1;
    const at = links.indexOf(document.activeElement);
    const next = at >= 0 && onScreen(links[at])
      ? links[at + step]
      : (step > 0 ? links : [...links].reverse()).find((link) => onScreen(link));
    if (next && onScreen(next, root.innerHeight * 0.35)) focus(next);
    else if (way === "up" || way === "down") scroll(top, step * root.innerHeight * 0.35);
  }
  function move(top, way) {
    if (!game) return browse(top, way);
    const vertical = way === "up" || way === "down", sign = way === "up" || way === "left" ? -1 : 1;
    const list = targets(top), from = document.activeElement;
    if (!list.includes(from)) return focus(preferred(top, list) ?? list[0]);
    if (from.type === "range" && !vertical) return slide(from, way);
    const rest = list.filter((element) => element !== from);
    const at = nearest(box(from), rest.map(box), way);
    if (at >= 0) focus(rest[at]);
    else if (vertical) scroll(from, sign * 120);
  }
  function confirm(top) {
    const list = targets(top), element = document.activeElement;
    if (!list.includes(element) || (!game && !onScreen(element))) focus(preferred(top, list));
    else if (element.type !== "range") element.click();
  }
  function back(top, time) {
    backAt = time;
    // The Android app may have answered this same press already.
    if (time - nativeAt < 500) return;
    if (top.tagName === "DIALOG") top.close();
    else if (game) game.back();
    else if (root.history.length > 1) root.history.back();
    else root.location.href = "./";
  }
  // L1 and R1: the Hangar's sections, or the level on the home screen.
  function turn(top, step) {
    if (top.id === "menu") return $(step > 0 ? "nextLevel" : "prevLevel")?.click();
    if (top.id !== "hangar") return;
    const tabs = [...top.querySelectorAll("nav [data-page]")];
    const at = tabs.findIndex((tab) => tab.getAttribute("aria-pressed") === "true");
    const tab = tabs[(at + step + tabs.length) % tabs.length];
    tab.click();
    focus(tab);
  }
  function press(name, time) {
    const now = state();
    if (now === "boot") return;
    if (now === "play") {
      if (name === "boost") game.boost(true);
      else if (name === "pause") game.pause();
      return;
    }
    const top = layer();
    if (!top) return;
    if (name === "pause") {
      if (top.id === "pause") game.resume();
    } else if (arrows.has(name)) move(top, name);
    else if (name === "confirm") confirm(top);
    else if (name === "back") back(top, time);
    else if (name === "prev" || name === "next") turn(top, name === "next" ? 1 : -1);
  }

  // ---------- prompts ----------
  function style() {
    const sheet = document.createElement("style");
    sheet.textContent = `
      .pad-prompts { display: none; flex-wrap: wrap; justify-content: center; gap: 4px 16px;
        font: 500 13px "Chakra Petch", sans-serif; color: #eef7ff; pointer-events: none; }
      body.pad .pad-prompts:not(:empty) { display: flex; }
      .pad-prompts > span { display: inline-flex; align-items: center; gap: 5px; }
      .pad-prompts kbd { display: inline-grid; place-items: center; min-width: 22px; height: 22px;
        box-sizing: border-box; padding: 0 5px; border: 1.5px solid #ffffffaa; border-radius: 11px;
        background: #091427; font: 700 12px "Chakra Petch", sans-serif; }
      body > .pad-prompts { position: fixed; z-index: 8; inset: auto 0 calc(var(--safe-bottom, 0px) + 6px); }
      dialog > .pad-prompts { position: sticky; bottom: 0; flex: none; grid-column: 1 / -1;
        margin-top: 8px; padding: 5px 0; background: #050f23f2; }
      body.pad :focus { outline: 3px solid #fff !important; outline-offset: 2px !important; }
      body.pad .ov { padding-bottom: 42px; }
      body.pad #menu:not(.hide) { padding-bottom: calc(max(8px, var(--safe-bottom)) + 32px); }
    `;
    document.head.append(sheet);
    bar = document.createElement("div");
    bar.className = "pad-prompts";
  }
  function prompts(now, top) {
    const k = keys[brand(current()?.id)];
    let items = [];
    if (using && top && now !== "play" && now !== "boot") {
      const select = [[k.confirm], "Select"], previous = [k.prev, k.next];
      // The Arabic help pages have no translator of their own.
      if (!game) items = [[[k.back], !root.NeonLang && document.documentElement.lang === "ar" ? "رجوع" : "Back"]];
      else if (top.id === "menu") items = [select, [previous, "Level"]];
      else if (top.id === "pause") items = [select, [[k.back], "Continue"]];
      else if (top.id === "over") items = [select, [[k.back], "Menu"]];
      else if (top.id === "hangar") items = [select, [[k.back], "Back"], [previous, "Tabs"]];
      else items = [select, [[k.back], "Back"]];
    }
    const silent = items.length > 0 && !!game?.muted();
    const host = top?.tagName === "DIALOG" ? top : document.body;
    const next = JSON.stringify([top?.id, items, silent]);
    if (next === shown && bar.parentNode === host) return;
    shown = next;
    bar.innerHTML = items.map(([buttons, label]) =>
      `<span>${buttons.map((key) => `<kbd translate="no">${key}</kbd>`).join("")}<span>${label}</span></span>`,
    ).join("") + (silent ? "<span>Tap or press a key for sound</span>" : "");
    host.append(bar);
  }

  // Which input the player is using now. Returns true when a pad takes over.
  function use(on) {
    if (using === on) return false;
    using = on;
    document.body.classList.toggle("pad", on);
    if (on) {
      used = true;
      game?.sound();
    } else prompts(state(), layer());
    return on;
  }
  function notice(text) {
    const element = $("padNotice");
    if (element) element.textContent = text;
  }
  // The pad in use is gone: nothing stays held, and a run stops safely.
  function dropped() {
    active = null;
    backHeld = false;
    input.reset();
    if (!game) return;
    game.boost(false);
    if (using) {
      if (state() === "play") game.pause();
      notice("Controller disconnected.");
    }
    if (!pads().length) use(false);
  }

  function frame(time) {
    const list = pads();
    let pad = list.find((one) => one.index === active);
    if (active !== null && !pad) dropped();
    if (!list.length) {
      running = false;
      return;
    }
    root.requestAnimationFrame(frame);
    // A window in the background takes no input, from a pad as from keys.
    if (blurred) return;
    // With two pads, the one being touched is the one in use.
    const other = list.find((one) => one.index !== active && busy(one));
    if (!pad || (other && !busy(pad))) {
      game?.boost(false); // whatever the last pad was holding
      pad = other ?? list[0];
      active = pad.index;
      input.reset();
    }
    const { down, up, held } = input.read(pad, time);
    let woke = false;
    if (down.length || touched(pad, state() === "play" ? WAKE : PUSH)) {
      padAt = time;
      woke = use(true);
    }
    for (const name of up) {
      if (name === "boost") game?.boost(false);
      if (name === "back") backAt = time;
    }
    backHeld = held.has("back");
    // The press that brings the cursor back does not also choose something, and
    // the one that starts a run does not also Boost.
    const was = state();
    for (const name of down)
      if (state() === was && (!woke || name === "pause" || name === "boost")) press(name, time);

    const now = state();
    const top = now === "play" || now === "boot" ? null : layer();
    if (using && top) {
      // A new screen gets the cursor.
      const at = document.activeElement;
      // The update notice sits outside the home screen but belongs to it.
      const inside = top.contains(at) || (top.id === "menu" && !!$("updateToast")?.contains(at));
      if (game && (at === top || !inside)) focus(preferred(top, targets(top)));
      if (Math.abs(pad.axes[3] || 0) > DEAD) scroll(top, pad.axes[3] * 14);
    }
    if (using && now === "play" && last !== "play" && !hinted) {
      hinted = true;
      game.hint(tip(pad, android));
    }
    last = now;
    prompts(now, top);
  }

  function run() {
    if (running || !pads().length) return;
    running = true;
    root.requestAnimationFrame(frame);
  }

  style();
  root.addEventListener("gamepadconnected", ({ gamepad }) => {
    if (!usable(gamepad, android)) {
      game?.notice("This browser can’t read that controller.");
      return;
    }
    notice("");
    // A pad appears because it was pressed. On Android that press is often over
    // by now, so answer it here with the cursor.
    if (state() !== "play") use(true);
    run();
  });
  root.addEventListener("gamepaddisconnected", ({ gamepad }) => {
    if (gamepad.index !== active) return;
    dropped();
    prompts(state(), layer());
  });
  // Touch, mouse and keys take the screen back, and can turn sound on. A touch
  // only counts as the player's go-ahead for sound when the finger lifts.
  const unlock = () => {
    if (used) game?.sound();
  };
  root.addEventListener("pointerup", unlock, true);
  root.addEventListener("pointerdown", () => {
    blurred = false;
    use(false);
  }, true);
  root.addEventListener("keydown", (event) => {
    // Some browsers also send keys for pad buttons.
    if (event.key?.startsWith("Gamepad") || root.performance.now() - padAt < 120) return;
    blurred = false;
    unlock();
    use(false);
  }, true);
  root.addEventListener("blur", () => {
    blurred = true;
    backHeld = false;
    input.reset();
  });
  root.addEventListener("focus", () => (blurred = false));
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) run();
  });

  root.NeonGamepad = {
    connect(handlers) {
      game = handlers;
      run();
    },
    // The button to name in a tip, or null when no pad is in use.
    boostKey() {
      const pad = using ? current() : undefined;
      if (!pad) return null;
      const k = keys[brand(pad.id)];
      return spares(pad, android).boost === undefined ? k.boost : k.confirm;
    },
    // Sideways input for this frame, from -1 to 1.
    steering() {
      const pad = blurred || !using ? undefined : current();
      if (!pad) return 0;
      const left = pad.buttons[map.left]?.pressed, right = pad.buttons[map.right]?.pressed;
      return left !== right ? (right ? 1 : -1) : steer(pad.axes[0]);
    },
    // Android's Back and a pad's B can be one press. False: already answered.
    nativeBack() {
      const time = root.performance.now();
      if (backHeld || time - backAt < 500) return false;
      nativeAt = time;
      return true;
    },
  };
  run();
})(typeof window !== "undefined" ? window : globalThis);
