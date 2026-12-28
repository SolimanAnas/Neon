// Controller input: deadzone, presses, repeats, prompts and menu movement.
const assert = require("node:assert/strict");
const { brand, androidMapping, usable, spares, tip, steer, reader, nearest, words } = require("../gamepad.js");
const lang = require("../lang.js");

// Whose button names to show.
for (const id of [
  "Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)",
  "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)",
  "054c-05c4-Wireless Controller",
  "DualSense Wireless Controller Extended Gamepad",
  "Wireless Controller Extended Gamepad",
]) assert.equal(brand(id), "playstation", id);
for (const id of [
  "Xbox 360 Controller (XInput STANDARD GAMEPAD)",
  "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)",
  "Xbox Wireless Controller Extended Gamepad",
  "8BitDo Pro 2",
  undefined,
]) assert.equal(brand(id), "xbox", String(id));

// The stick: nothing near the middle, full turn before the rim.
assert.equal(steer(0), 0);
assert.equal(steer(0.17), 0);
assert.equal(steer(-0.17), 0);
assert.equal(steer(NaN), 0);
assert(steer(0.3) > 0 && steer(0.3) < 0.25);
assert(steer(0.6) > steer(0.3));
assert.equal(steer(0.92), 1);
assert.equal(steer(1), 1);
assert.equal(steer(-1), -1);

const pad = ({ buttons = {}, x = 0, y = 0 } = {}) => ({
  mapping: "standard",
  axes: [x, y, 0, 0],
  buttons: Array.from({ length: 17 }, (_, i) => {
    const value = Number(buttons[i] ?? 0);
    return { pressed: value > 0.5, value };
  }),
});
const at = (input, state, time) => input.read(pad(state), time);

// Platform gating: Chrome/WebView on actual Android, never arbitrary Linux
// touchscreens or non-Chromium browsers. Android tablets in desktop-site mode
// can advertise Linux in both hints and UA, so only standard pads are safe.
const desktop = { userAgent: "Mozilla/5.0 (X11; Linux x86_64) Chrome/145.0.0.0", platform: "Linux x86_64", maxTouchPoints: 10, userAgentData: { platform: "Linux", brands: [{ brand: "Chromium" }] } };
const androidUA = { userAgent: "Mozilla/5.0 (Linux; Android 15) Chrome/145.0.0.0" };
assert(androidMapping(androidUA));
assert(androidMapping({ ...desktop, userAgentData: { platform: "Android", brands: [{ brand: "Chromium" }] } }));
assert(androidMapping(desktop, { isNativePlatform: () => true, getPlatform: () => "android" }));
assert(!androidMapping(desktop));
assert(!androidMapping({ userAgent: "Mozilla/5.0 (Android 15; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0" }));
assert(!androidMapping(desktop, { isNativePlatform: () => false, getPlatform: () => "web" }));
assert(!androidMapping(desktop, { isNativePlatform: () => true, getPlatform: () => "ios" }));
assert(!androidMapping({}));

// Android's Chromium adapter maps common buttons even on unlabelled pads.
const named = (id, mapping, state) => ({ ...pad(state), id, mapping });
const eightBit = (state) => named("8BitDo Pro 2 (Vendor: 2dc8 Product: 6003)", "", state);
const xbox = (state) => named("Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)", "standard", state);
const early = (state) => named("Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02e0)", "standard", state);
assert(usable(xbox(), false) && usable(xbox(), true));
assert(usable(eightBit(), true));
assert(!usable(eightBit(), false), "unknown order on a computer");
assert(!usable(eightBit(), androidMapping(desktop)), "touchscreen Linux cannot enable fallback");
assert(usable(xbox(), androidMapping(desktop)), "standard desktop pads are unaffected");
assert(!usable({ ...eightBit(), mapping: "xr-standard" }, true));
assert.deepEqual(spares(eightBit(), false), {}, "no fallback buttons on desktop");
assert(!usable({ ...eightBit(), axes: [0, 0] }, true) && !usable({ ...eightBit(), buttons: [] }, true), "not a gamepad");

// Where a trigger can be lost, A boosts too. Everywhere else it only chooses.
const pressed = (make, buttons, android = true) => {
  const input = reader(android);
  input.read(make(), 0);
  return input.read(make({ buttons }), 10).down;
};
assert.deepEqual(pressed(xbox, { 0: 1 }), ["confirm"]);
assert.deepEqual(pressed(xbox, { 7: 1 }), ["boost"]);
assert.deepEqual(pressed(eightBit, { 0: 1 }), ["confirm", "boost"]);
assert.deepEqual(pressed(eightBit, { 7: 1 }), ["boost"]);
const alt = reader(true);
alt.read(eightBit(), 0);
assert.deepEqual(alt.read(eightBit({ buttons: { 0: 1 } }), 10).down, ["confirm", "boost"]);
assert.deepEqual(alt.read(eightBit({ buttons: { 0: 1, 7: 1 } }), 20).down, []);
assert(!alt.read(eightBit({ buttons: { 7: 1 } }), 30).up.includes("boost"));
assert(alt.read(eightBit(), 40).up.includes("boost"), "either fallback hold releases correctly");
alt.reset();
assert.deepEqual(alt.read(eightBit({ buttons: { 0: 1 } }), 50).down, [], "reconnect does not activate held Boost");
assert.deepEqual(pressed(early, { 0: 1 }), ["confirm", "boost"]);
assert.deepEqual(pressed(early, { 8: 1 }), ["prev"]);
assert.deepEqual(pressed(early, { 9: 1 }), ["next", "pause"]);
assert.deepEqual(pressed(early, { 0: 1 }, false), ["confirm"], "read correctly on a computer");
assert.deepEqual(spares(xbox(), true), {});
assert.equal(tip(xbox(), true), "Hold RT to Boost · Menu to pause");
assert.equal(tip(eightBit(), true), "Hold A or RT to Boost · Menu to pause");
assert.equal(tip(early(), true), "Hold A to Boost");
assert.equal(tip(named("Wireless Controller", "", {}), true), "Hold ✕ or R2 to Boost · Options to pause");

// What is held when the pad appears is not a press.
let input = reader();
assert.deepEqual(at(input, { buttons: { 0: 1, 7: 1 } }, 0).down, []);
assert.deepEqual(at(input, { buttons: { 0: 1, 7: 1 } }, 500).down, []);
assert.deepEqual(at(input, {}, 600).up.sort(), ["boost", "confirm"]);
assert.deepEqual(at(input, { buttons: { 0: 1 } }, 700).down, ["confirm"]);
// A button is one press, however long it is held.
assert.deepEqual(at(input, { buttons: { 0: 1 } }, 2000).down, []);
assert.deepEqual(at(input, {}, 2010).up, ["confirm"]);
input.reset();
assert.deepEqual(at(input, { buttons: { 9: 1 } }, 2020).down, []);

// R2 / RT starts at a light pull and lets go only near rest.
input = reader();
at(input, {}, 0);
assert.deepEqual(at(input, { buttons: { 7: 0.3 } }, 10).down, []);
assert.deepEqual(at(input, { buttons: { 7: 0.4 } }, 20).down, ["boost"]);
assert.deepEqual(at(input, { buttons: { 7: 0.25 } }, 30).up, []);
assert.deepEqual(at(input, { buttons: { 7: 0.1 } }, 40).up, ["boost"]);

// A held direction steps once, waits, then repeats.
input = reader();
at(input, {}, 0);
const presses = [];
for (let time = 10; time <= 700; time += 10)
  if (at(input, { buttons: { 13: 1 } }, time).down.includes("down")) presses.push(time);
assert.deepEqual(presses, [10, 390, 520, 650]);

// The stick works as a D-pad, on its stronger axis, without flicker.
input = reader();
at(input, {}, 0);
assert.deepEqual(at(input, { x: 0.5 }, 10).down, []);
assert.deepEqual(at(input, { x: 0.7, y: 0.6 }, 20).down, ["right"]);
assert.deepEqual(at(input, { x: 0.45, y: 0.1 }, 30).down, []);
assert.deepEqual(at(input, { x: 0.45, y: 0.1 }, 30).up, []);
assert.deepEqual(at(input, { x: 0.2 }, 40).up, ["right"]);
assert.deepEqual(at(input, { y: -0.9 }, 50).down, ["up"]);

// Moving through a menu: a row of three, one button under the middle.
const box = (left, top, width = 80, height = 40) => ({ left, top, right: left + width, bottom: top + height });
const row = [box(0, 0), box(100, 0), box(200, 0), box(100, 60)];
const rest = (i) => row.filter((_, other) => other !== i);
const go = (i, way) => {
  const found = nearest(row[i], rest(i), way);
  return found < 0 ? -1 : row.indexOf(rest(i)[found]);
};
assert.equal(go(0, "right"), 1);
assert.equal(go(1, "right"), 2);
assert.equal(go(2, "right"), -1);
assert.equal(go(1, "left"), 0);
assert.equal(go(1, "down"), 3);
assert.equal(go(0, "down"), 3);
assert.equal(go(3, "up"), 1);
assert.equal(go(0, "up"), -1);
// Left and right never leave for a far row.
assert.equal(nearest(box(0, 0), [box(200, 300)], "right"), -1);

// Every sentence the adapter shows has Arabic.
for (const text of words) lang.arabic(text);
assert.deepEqual([...lang.missing], [], "no Arabic for these");

console.log("Controller: deadzone, presses, repeats, prompts and menu movement hold.");
