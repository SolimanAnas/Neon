"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { setImmediate: tick } = require("node:timers/promises");
const { order } = require("../levels.js");
const { titles, createPlayer } = require("../music.js");

assert.deepEqual(Object.keys(titles), [...order, "burrow"]);
const worker = fs.readFileSync(path.join(__dirname, "../sw.js"), "utf8");
for (const key of Object.keys(titles)) {
  const bytes = fs.readFileSync(
    path.join(__dirname, "../assets/music", key + ".mp3"),
  );
  assert.equal(bytes.toString("ascii", 0, 3), "ID3");
  assert(worker.includes('"' + key + '"'), "Missing offline track for " + key);
}

const downloads = [];
const sources = [];
global.fetch = (url, { signal }) =>
  new Promise((resolve) => {
    downloads.push({
      url,
      signal,
      finish: (ok = true) => resolve({ ok, arrayBuffer: () => url }),
    });
  });

const destinations = [];
const context = {
  currentTime: 0,
  musicOut: {},
  sfxOut: {},
  decodeAudioData: async (url) => ({ url, duration: 64 }),
  createBufferSource() {
    return {
      connect: (gain) => gain,
      start(time, offset) {
        this.offset = offset;
        sources.push(this);
      },
      stop(time) {
        this.stopped = time;
      },
    };
  },
  createGain() {
    return {
      connect(target) { destinations.push(target); },
      disconnect() {},
      gain: {
        setValueAtTime() {},
        linearRampToValueAtTime() {},
        cancelScheduledValues() {},
        setTargetAtTime() {},
      },
    };
  },
};

async function test() {
  const player = createPlayer();
  const play = (key, volume = 0.55) => player.play(context, key, volume);
  play("starter", 0);
  player.play(null, "starter", 0.55);
  assert.equal(downloads.length, 0);

  play("starter");
  player.pause();
  downloads[0].finish();
  await tick();
  assert.equal(sources.length, 0, "A late download played during pause");
  play("starter");
  play("starter");
  await tick();
  assert.equal(sources.length, 1);
  assert(sources[0].loop);
  assert.equal(destinations.at(-1), context.musicOut, "Music uses only its own bus");
  context.currentTime = 67;
  player.pause();
  assert(sources[0].stopped >= 67);
  player.pause(true);
  assert.equal(sources[0].stopped, 67, "Music mute cuts the fade tail immediately");
  context.currentTime = 80;
  play("starter");
  await tick();
  assert.equal(sources[1].offset, 3, "Pause must preserve the loop position");
  assert.equal(downloads.length, 1, "Reuse the decoded track on retry");

  play("rush");
  play("cruise");
  assert(downloads[1].signal.aborted);
  downloads[2].finish();
  downloads[1].finish();
  await tick();
  assert.equal(sources.length, 3);
  assert.equal(sources[2].buffer.url, "assets/music/cruise.mp3");
  assert.equal(sources[2].offset, 0);

  play("redline");
  player.pause();
  downloads[3].finish(false);
  await tick();
  play("redline");
  downloads[4].finish();
  await tick();
  assert.equal(sources.length, 4, "Recover after a failed download");
  player.reset();
  assert(sources[3].stopped);
  play("velocity");
  player.reset();
  downloads[5].finish();
  await tick();
  assert.equal(sources.length, 4, "Returning to the menu must cancel playback");
  console.log(
    "Soundtrack coverage, mute, pause, retries and level changes passed.",
  );
}
test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
