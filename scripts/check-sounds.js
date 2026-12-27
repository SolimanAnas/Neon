"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const { createSounds, places, note } = require("../sounds.js");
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

const started = [];
const param = () => ({ value: 1, setValueAtTime() {}, setTargetAtTime(v) { this.value = v; }, cancelScheduledValues() {} });
const makeContext = () => ({
  currentTime: 0,
  destination: {},
  createBuffer: (channels, length) => {
    const data = new Float32Array(length);
    return { length, getChannelData: () => data };
  },
  createGain: () => ({ gain: param(), connect: (n) => n, disconnect() { this.cut = true; } }),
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
  assert(sounds.play(context, "gem", 1.5));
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
  assert(page.includes("ac.out.gain.setValueAtTime(0, ac.currentTime)"));
  assert(page.includes("ac.out.gain.setValueAtTime(1, ac.currentTime)"));
  assert(page.includes("sounds.stop(ac);") && page.includes("renderEngine(false, 0, true);"));
  assert(page.includes("trackFallback(context, o, g);") && page.includes("fallbackVoices.clear();"));
  console.log("Sound effects: coverage, offline copy, timing, fallback, engine, Boost, mute and preload deadline passed.");
}
test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
