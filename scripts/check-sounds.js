"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const { createSounds, driveBank, places, note } = require("../sounds.js");
const { createJet } = require("../boost.js");

// Every sound the game asks for exists, and none is shipped unused.
const page = read("index.html");
const asked = new Set(["engine", "thrust", "ignite", "crash", "crash_pixels", "crash_fireworks", "crash_hole",
  "purchase", "found", ...require("../vault.js").powerKeys, "portal"]);
for (const [, args] of page.matchAll(/\b(?:sfx|ui|sound)\(([^\n]*)/g))
  for (const [, name] of args.matchAll(/"([a-z_]+)"/g))
    if (!["play", "true", "aria-pressed", "newbest"].includes(name)) asked.add(name);
assert.deepEqual([...asked].sort(), Object.keys(places).sort());

// The places follow each other without overlap, inside a small file that is
// kept for offline play.
let end = 4410;
for (const [name, [start, length]] of Object.entries(places)) {
  assert(start > end && length > 500, "Bad place for " + name);
  end = start + length;
}
const size = fs.statSync(path.join(root, "assets/audio/sounds.mp3")).size;
assert(size < 450000, "The sound file has grown to " + size);
assert(read("sw.js").includes('"assets/audio/sounds.mp3"') && read("sw.js").includes('"sounds.js"'));

assert.equal(note(0), 1);
assert(note(4) > note(3) && note(99) === note(9));

const started = [], destinations = [];
const param = () => ({ value: 1, setValueAtTime() {}, setTargetAtTime(v) { this.value = v; }, cancelScheduledValues() {} });
const makeContext = () => ({
  currentTime: 0,
  destination: {},
  createBuffer: (channels, length) => {
    const data = new Float32Array(length);
    return { length, getChannelData: () => data };
  },
  createGain: () => ({ gain: param(), connect: (n) => { destinations.push(n); return n; }, disconnect() { this.cut = true; } }),
  createBiquadFilter: () => ({ frequency: param(), connect: (n) => n }),
  createBufferSource() {
    const node = { playbackRate: param(), connect: (n) => n, start(t) { this.started = t; }, stop(t) { this.stopped = t; } };
    started.push(node);
    return node;
  },
});
// A decoder that adds its own silence in front, as MP3 decoders may.
const LATE = 1105;
global.OfflineAudioContext = function () {
  return {
    ...makeContext(),
    decodeAudioData: async () => {
      const data = new Float32Array(end + LATE + 100);
      data[4410 + LATE] = 0.8;
      for (const [start] of Object.values(places)) data[start + LATE + 10] = 0.5;
      return { sampleRate: 44100, getChannelData: () => data };
    },
  };
};

async function test() {
  global.fetch = async () => ({ ok: false });
  const warn = console.warn;
  console.warn = () => {};
  const missing = createSounds();
  assert.equal(await missing.ready, false);
  console.warn = warn;
  const context = makeContext();
  assert.equal(missing.play(context, "gem"), false, "The game must fall back to its tones");
  assert.equal(missing.jet(), null);
  missing.createEngine(context)(true, 20);
  assert.equal(started.length, 0);

  global.fetch = async () => ({ ok: true, arrayBuffer: async () => null });
  const sounds = createSounds();
  assert.equal(sounds.play(context, "gem"), false, "Not ready yet");
  assert.equal(await sounds.ready, true);
  const driveFor = driveBank(sounds);
  assert.equal(driveFor("plasma"), sounds);
  for (const key of Object.keys(require("../vault.js").drives)) {
    if (key === "plasma") continue;
    const file = "assets/audio/" + key + ".mp3";
    assert(read("sw.js").includes('"' + file + '"'));
    assert(fs.statSync(path.join(root, file)).size > 0);
    const kit = driveFor(key);
    assert.equal(await kit.ready, true);
    assert.equal(driveFor(key), kit);
    assert.equal(kit.jet().thrust.length, places.thrust[1]);
    assert.equal(kit.jet().ignite.length, places.ignite[1]);
    assert(!kit.play(context, "gem"), "Drive files cannot replace other effects");
  }
  context.sfxOut = {};
  context.musicOut = {};
  assert(sounds.play(context, "gem", 1.5));
  assert.equal(destinations.at(-1), context.sfxOut, "One-shots use the independent SFX bus");
  assert.equal(started[0].buffer.length, places.gem[1]);
  assert.equal(started[0].buffer.getChannelData(0)[10], 0.5, "Decoder delay must not move a sound");
  assert.equal(started[0].playbackRate.value, 1.5);
  assert.equal(started[0].started, 0);
  sounds.play(context, "gem");
  assert.equal(started.length, 1, "The same sound twice in one moment");
  sounds.play(makeContext(), "gem");
  assert.equal(started.length, 2, "A clip's mix is separate from the game");
  for (let i = 1; i <= 14; i++) {
    context.currentTime = i * 0.04;
    sounds.play(context, "gem");
  }
  assert.equal(started.filter((s) => s.started > 0 && s.stopped === undefined).length, 10, "Bursts must not pile up");
  const offlineVoice = started[1];
  const liveVoices = started.filter((v) => v !== offlineVoice);
  sounds.stop(context);
  assert(liveVoices.every((v) => v.stopped === context.currentTime), "Mute cuts all live samples, including fading cap tails");
  assert.equal(offlineVoice.stopped, undefined, "Mute cannot stop a separate replay context");
  assert(sounds.play(context, "gem"), "Rapid unmute can play a fresh cue");
  assert.equal(started.at(-1).started, context.currentTime);

  started.length = 0;
  const engine = sounds.createEngine(context);
  engine(false);
  engine(true, 13);
  engine(true, 30);
  assert.equal(started.length, 1);
  assert(started[0].loop && started[0].playbackRate.value > 1);
  engine(false);
  assert(started[0].stopped > context.currentTime);
  engine(false, 0, true);
  assert.equal(started[0].stopped, context.currentTime, "Mute kills a fading engine tail");
  engine(true, 20);
  engine(false, 0, true);
  assert.equal(started[1].stopped, context.currentTime, "Mute kills an active engine");

  started.length = 0;
  const jet = createJet(context, sounds);
  jet(true);
  jet(true);
  assert.equal(started.length, 2, "Boost is one roar and one ignition");
  assert.equal(started[0].loop, true);
  assert(!started[1].loop);
  jet(false);
  assert(started.every((s) => s.stopped > context.currentTime));
  jet(false, true);
  assert(started.every((s) => s.stopped === context.currentTime), "Mute and pause stop Boost at once");
  // An explicitly requested preview uses its own output instead of the
  // muted flight bus. No active or fading voice survives Stop.
  const previewBus = {};
  destinations.length = started.length = 0;
  const previewEngine = sounds.createEngine(context, previewBus);
  const previewJet = createJet(context, sounds, previewBus);
  previewEngine(true, 22);
  previewJet(true);
  assert(destinations.includes(previewBus));
  assert(!destinations.includes(context.sfxOut));
  previewEngine(false, 0, true);
  previewJet(false, true);
  assert(started.every((source) => source.stopped === context.currentTime));

  const previewSource = page.slice(
    page.indexOf("        function previewDrive("),
    page.indexOf("        // Plain tones"),
  );
  const previewEvents = [];
  const makePreview = new Function(
    "events",
    `
    const sfxOn = false, musicOn = false;
    const context = {
      state: "running", out: {},
      createGain() {
        return { connect: () => events.push("connect"), disconnect: () => events.push("disconnect") };
      },
    };
    let ac = context;
    const au = (forced) => events.push(["au", forced]);
    const kit = {
      ready: Promise.resolve(true),
      createEngine: (ctx, output) => (on) => events.push(["engine", on, !!output]),
    };
    const driveFor = () => kit;
    const boostRules = {
      createJet: (ctx, selected, output) => (on) => events.push(["jet", on, !!output]),
    };
    let timerId = 0;
    const scheduled = new Map();
    const setTimeout = (fn, ms) => { scheduled.set(++timerId, {fn, ms}); return timerId; };
    const clearTimeout = (id) => scheduled.delete(id);
    ${previewSource}
    return { previewDrive, scheduled, preferences: () => [sfxOn, musicOn] };
  `,
  )(previewEvents);
  const cancelPreview = makePreview.previewDrive("plasma", (why) =>
    previewEvents.push(["done", why]),
  );
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(previewEvents.slice(0, 3), [
    ["au", true],
    "connect",
    ["engine", true, true],
  ]);
  assert.deepEqual(makePreview.preferences(), [false, false]);
  assert.equal(makePreview.scheduled.size, 4);
  cancelPreview();
  assert.equal(makePreview.scheduled.size, 0);
  assert(previewEvents.includes("disconnect"));

  // A truncated sprite must not leave half a kit active.
  const goodDecoder = global.OfflineAudioContext;
  global.OfflineAudioContext = function () {
    const data = new Float32Array(places.gem[0] + LATE + 100);
    data[4410 + LATE] = .8;
    return { ...makeContext(), decodeAudioData: async () => ({
      sampleRate: 44100, getChannelData: () => data,
    }) };
  };
  console.warn = () => {};
  const truncated = createSounds();
  assert.equal(await truncated.ready, false);
  assert.equal(truncated.play(context, "engine"), false, "Reject partial kit atomically");
  console.warn = warn;
  global.OfflineAudioContext = goodDecoder;
  // Fast-forward the deadline instead of delaying CI by eight seconds.
  const realTimer = global.setTimeout;
  global.fetch = () => new Promise(() => {});
  global.setTimeout = (fn) => realTimer(fn, 1);
  try {
    assert.equal(await createSounds().ready, false, "Stalled preload must resolve to fallback");
  } finally {
    global.setTimeout = realTimer;
  }
  // The live master gate, fallback cleanup and boost cutoff are all wired
  // together in the actual entry point rather than in an unused helper.
  assert(page.includes("ac.sfxOut.gain.setValueAtTime(0, ac.currentTime)"));
  assert(page.includes("ac.sfxOut.gain.setValueAtTime(1, ac.currentTime)"));
  assert(page.includes("sounds.stop(ac);") && page.includes("renderEngine(false, 0, true);"));
  assert(page.includes("trackFallback(context, o, g);") && page.includes("fallbackVoices.clear();"));
  // Fresh installs see setup. Legacy and split preferences survive upgrades.
  const preferences = page.slice(page.indexOf("        let needsAudioSetup"), page.indexOf("        function openMenu()"));
  const readPreferences = new Function("values", `
    let sfxOn = true, musicOn = false;
    const localStorage = { getItem(key) { return values[key] ?? null; } };
    ${preferences}
    return [needsAudioSetup, sfxOn, musicOn];
  `);
  assert.deepEqual(readPreferences({}), [true, true, false]);
  assert.deepEqual(readPreferences(null), [true, true, false], "Blocked storage uses fresh defaults");
  assert.deepEqual(readPreferences({ "neonrail-sound": "off" }), [false, false, false]);
  assert.deepEqual(readPreferences({ "neonrail-sound": "on" }), [false, true, true]);
  assert.deepEqual(readPreferences({ "neonrail-sfx": "off", "neonrail-music-enabled": "on" }), [false, false, true]);
  // The speaker opens the same dialog without changing the current mix.
  const speaker = page.slice(page.indexOf('        soundButton.addEventListener("click"'), page.indexOf('        for (const id of ["pauseSound"'));
  let openCount = 0;
  new Function("soundButton", "audioSetup", "$", speaker)(
    { addEventListener(event, handler) { assert.equal(event, "click"); handler(); } },
    { showModal() { openCount++; } }, () => ({}),
  );
  assert.equal(openCount, 1);
  // Exercise the real entry point's preference transitions with mock buses.
  // Toggling one channel must never stop or reopen the other.
  const fn = page.slice(page.indexOf("        function setAudio("), page.indexOf('        soundButton.addEventListener("click", () => {'));
  const isolate = new Function("events", `
    let sfxOn = true, musicOn = true, state = "pause";
    const prefs = {};
    const localStorage = { setItem(k,v) { prefs[k] = v; } };
    const ac = { currentTime: 1, sfxOut: { gain: { setValueAtTime(v) { events.push(["sfx",v]); } } },
      musicOut: { gain: { setValueAtTime(v) { events.push(["music",v]); } } } };
    const syncSound = () => {}, au = () => {}, ui = () => {}, renderBoost = () => {}, playMusic = () => {};
    const silenceGame = () => events.push(["sfx",0]);
    const music = { pause(v) { events.push(["music-pause",v]); } };
    const bonusMusic = { pause() {} };
    ${fn}
    return { setAudio, prefs };
  `);
  const changes = [], audio = isolate(changes);
  audio.setAudio(false, true);
  assert.deepEqual(changes.splice(0), [["sfx",0]]);
  assert.equal(audio.prefs["neonrail-music-enabled"], "on");
  audio.setAudio(true, false);
  assert.deepEqual(changes.splice(0), [["sfx",1],["music",0],["music-pause",true]]);
  assert.equal(audio.prefs["neonrail-sfx"], "on");
  audio.setAudio(true, true);
  assert.deepEqual(changes.splice(0), [["music",1]]);
  audio.setAudio(false, false);
  assert.deepEqual(changes.splice(0), [["sfx",0],["music",0],["music-pause",true]]);
  assert.equal(audio.prefs["neonrail-sound"], "off");
  // A delayed optional drive must neither silence the ship nor override
  // a newer selection. Test the actual selector before scoring a replay.
  const selectorSource = page.slice(
    page.indexOf("        let drive = sounds;"),
    page.indexOf("        // Use the actual flight voices"),
  );
  const kits = {};
  for (const key of ["classic", "ion", "void"]) {
    kits[key] = {};
    kits[key].ready = new Promise((resolve) => (kits[key].resolve = resolve));
  }
  const selector = new Function(
    "kits",
    `
    const sounds = { name: "plasma", ready: Promise.resolve(true) };
    const driveFor = (key) => kits[key] ?? sounds;
    const collection = { equipped: {} };
    let engineSound, jetSound;
    ${selectorSource}
    return {
      select(key) { collection.equipped.drive = key; selectDrive(); },
      active: () => drive,
      ready: () => driveReady,
      base: sounds,
    };
  `,
  )(kits);
  selector.select("classic");
  assert.equal(selector.active(), selector.base);
  selector.select("ion");
  kits.classic.resolve(true);
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(selector.active(), selector.base);
  kits.ion.resolve(true);
  assert.equal(await selector.ready(), kits.ion);
  assert.equal(selector.active(), kits.ion);
  selector.select("void");
  assert.equal(selector.active(), selector.base);
  kits.void.resolve(false);
  assert.equal(await selector.ready(), selector.base);
  assert.equal(selector.active(), selector.base);

  // Test the actual replay scorer with a synthetic event list and track
  // object: neither group may be included when its own switch is off.
  const scoreSource = page.slice(page.indexOf("          async function score("), page.indexOf("          // Puts the crash scene back"));
  const calls = [];
  const score = new Function("calls", `
    const driveReady = Promise.resolve({});
    const tape = { frames: [{ at: 0, boosting: false }, { at: 1, boosting: true }], length: 3 };
    const sounds = { get ready() { calls.push("sfx"); return Promise.resolve(); } };
    const music = { buffer() { calls.push("music"); return Promise.resolve({duration: 8}); } };
    const speed = 13, RATE = 44100;
    const mix = (_, __, cues) => cues.length;
    ${scoreSource}
    return score;
  `)(calls);
  const plan = { when: t => t, slowAt: 3, crashAt: 4, cardAt: 5, end: 6 };
  const events = [{ kind: "sfx", at: 1, data: ["gem", 1] }];
  assert.equal(await score({plan, events, song: 3, audio: {sfx: false, music: true, volume: .5}}), 2);
  assert.deepEqual(calls.splice(0), ["music"]);
  assert.equal(await score({plan, events, song: 3, audio: {sfx: true, music: false, volume: .5}}), 6);
  assert.deepEqual(calls.splice(0), ["sfx"]);
  assert.equal(await score({plan, events, song: 3, audio: {sfx: false, music: false, volume: .5}}), 0);
  assert.deepEqual(calls, []);
  assert(page.includes("if (audio.sfx) {") && page.includes("audio.music ? await Promise.resolve"));
  assert(page.includes('localStorage.getItem("neonrail-sfx")') && page.includes('localStorage.getItem("neonrail-music-enabled")'));
  assert(page.includes('id="homeMusic"') && page.includes('id="pauseMusic"') && page.includes('id="homeSfx"'));
  console.log("Sound effects: coverage, timing, fallback, engine, Boost, mute, separate buses and preload deadline passed.");
}
test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
