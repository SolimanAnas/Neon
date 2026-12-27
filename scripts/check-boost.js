const assert = require("node:assert/strict");
const { Boost, createJet, hasChord, sweptHit } = require("../boost.js");
const levels = require("../levels.js");
const b = new Boost();
assert.equal(b.advance(0, 1), 1);
assert.equal(b.trigger(1, "touch"), true);
assert.equal(b.advance(1, 2), 2);
assert.equal(b.trigger(2, "key:b"), false);
assert.equal(b.release(2, "key:b"), false);
assert.equal(b.active(61), true);
assert.equal(b.advance(2, 61), 118);
assert.equal(b.total, 60);
assert.equal(b.takeMissionCredits(), 20);
assert.equal(b.takeMissionCredits(), 0);
assert.equal(b.release(61, "touch"), true);
assert.equal(b.active(61), false);
assert.equal(b.trigger(61, "key:b"), true);
assert.equal(b.release(61, "touch"), false);
assert.equal(b.advance(61, 61.25), 0.5);
assert.equal(b.stop(61.25), true);
assert.equal(b.stop(61.25), false);
assert.equal(b.advance(61.25, 62), 0.75);
assert.equal(b.total, 60.25);
assert.equal(b.takeMissionCredits(), 0);

// A hold crossing only part of a frame earns only that much time.
b.reset();
assert.equal(b.total, 0);
assert.equal(b.trigger(0.25, "key: "), true);
assert.equal(b.release(0.75, "key: "), true);
assert.equal(b.advance(0, 1), 1.5);
assert.equal(b.active(0.24), false);
assert.equal(b.active(0.25), true);
assert.equal(b.active(0.75), false);
assert.equal(b.total, 0.5);
b.trigger(1, "touch");
b.reset();
assert.equal(b.active(1), false);
assert.equal(b.trigger(0, "touch"), true);

// A hold that starts while the course stands still waits for it, unless it is
// let go or the input is reset first.
b.reset();
assert.equal(b.takeWaiting(), null);
b.wait("touch");
assert.equal(b.active(0), false);
b.release(0, "key:b");
assert.equal(b.takeWaiting(), "touch");
assert.equal(b.takeWaiting(), null);
for (const letGo of [() => b.release(0, "touch"), () => b.stop(0), () => b.reset()]) {
  b.wait("touch");
  letGo();
  assert.equal(b.takeWaiting(), null);
}

// Mission credit follows actual movement, never gesture count or idle time.
b.reset();
for (let i = 0; i < 100; i++) {
  assert.equal(b.trigger(0, "touch"), true);
  assert.equal(b.release(0, "touch"), true);
}
assert.equal(b.takeMissionCredits(), 0);
assert.equal(b.advance(0, 10), 10);
assert.equal(b.takeMissionCredits(), 0);
b.trigger(10, "touch");
assert.equal(b.advance(10, 11.25), 2.5);
b.release(11.25, "touch");
assert.equal(b.takeMissionCredits(), 0);
assert.equal(b.advance(11.25, 20), 8.75);
b.trigger(20, "key:b");
assert.equal(b.advance(20, 21.75), 3.5);
assert.equal(b.takeMissionCredits(), 1);
// No advance while paused, reviving or in a Rabbit Hole: no extra credit.
assert.equal(b.takeMissionCredits(), 0);
assert.equal(b.advance(21.75, 27.75), 12);
assert.equal(b.takeMissionCredits(), 2);
assert.equal(b.takeMissionCredits(), 0);
b.reset();
assert.equal(b.takeMissionCredits(), 0);
b.trigger(0, "touch");
for (let frame = 1; frame <= 180; frame++) {
  b.advance((frame - 1) / 60, frame / 60);
  assert.equal(b.takeMissionCredits(), frame === 180 ? 1 : 0);
}

// The jet starts its layers once per hold, shares one buffer across
// restarts, and stops every layer even when the game is paused.
const started = [];
const outputs = [];
let buffers = 0;
const param = () => ({
  setValueAtTime() {},
  setTargetAtTime() {},
  cancelScheduledValues() {},
});
const source = (extra) => {
  const node = {
    ...extra,
    connect: (next) => next,
    start(time) { this.started = time; },
    stop(time) { this.stopped = time; },
  };
  started.push(node);
  return node;
};
const context = {
  sampleRate: 44100,
  currentTime: 0,
  createBuffer(channels, length) {
    buffers++;
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { data, getChannelData: (channel) => data[channel] };
  },
  createBufferSource: () => source({ playbackRate: param() }),
  createOscillator: () => source({ frequency: param() }),
  createBiquadFilter: () => ({ frequency: param(), connect: (node) => node }),
  destination: {},
  createGain: () => ({
    gain: param(),
    connect(node) {
      if (node === context.destination) outputs.push(this);
      return node;
    },
    disconnect() { this.disconnected = true; },
  }),
};
const jet = createJet(context);
jet(false);
assert.equal(started.length, 0);
jet(true);
const layers = started.length;
assert(layers > 2);
context.currentTime = 9;
jet(true);
assert.equal(started.length, layers, "holding must not stack voices");
assert(started.every((node) => node.started === 0 && node.stopped === undefined));
const loops = started.filter((node) => node.buffer);
assert(loops.length && loops.every((node) => node.loop === true));
for (const samples of loops[0].buffer.data) {
  let peak = 0;
  for (const value of samples) {
    assert(Number.isFinite(value));
    peak = Math.max(peak, Math.abs(value));
  }
  assert(peak > 0.2 && peak <= 1, "exhaust level " + peak);
}
jet(false);
assert(started.every((node) => node.stopped > 9 && node.stopped <= 9.7));
jet(true);
assert(started.slice(0, layers).every((node) => node.stopped === 9));
assert.equal(outputs[0].disconnected, true, "restart cuts prior release tail");
const again = started.slice(layers);
assert.equal(again.length, layers);
assert(again.every((node) => node.started === 9));
assert.equal(buffers, 1);
jet(false, true);
assert(again.every((node) => node.stopped === 9));
assert(outputs[1].disconnected, "immediate stop disconnects active voice");

// Pause/mute after release must also stop a tail with no active Boost input.
context.currentTime = 10;
jet(true);
const releasing = started.slice(2 * layers);
jet(false);
assert(releasing.every((node) => node.stopped === 10.6));
context.currentTime = 10.1;
jet(false, true);
assert(releasing.every((node) => node.stopped === 10.1));
assert(outputs[2].disconnected);

// Rapid restart never retains more than one output, even within the tail.
for (let i = 0; i < 25; i++) {
  context.currentTime = 11 + i * .01;
  jet(true);
  assert.equal(outputs.filter((o) => !o.disconnected).length, 1);
  jet(false);
}
jet(false, true);
assert.equal(outputs.filter((o) => !o.disconnected).length, 0);
assert.equal(buffers, 1);

// A natural tail completion disconnects it; a late earlier onended must not
// clear the newer voice/tail.
context.currentTime = 20;
jet(true);
const old = started.slice(-layers);
jet(false);
jet(true);
const latest = started.slice(-layers);
jet(false);
old[0].onended();
jet(false, true);
assert(latest.every((node) => node.stopped === 20));
assert.equal(outputs.filter((o) => !o.disconnected).length, 0);
context.currentTime = 25;
jet(true);
const natural = started.slice(-layers);
jet(false);
natural[0].onended();
assert.equal(outputs.filter((o) => !o.disconnected).length, 0);


const fingers = (...p) =>
  new Map(p.map(([side, finger], i) => [i, { side, finger }]));
assert.equal(hasChord(fingers([-1, true], [-1, true])), false);
assert.equal(hasChord(fingers([-1, true], [1, false])), false);
assert.equal(hasChord(fingers([-1, true], [1, true])), true);
assert.equal(sweptHit(-2, 4, 0.4, -0.39, 0.8, 0.1), true);
assert.equal(sweptHit(-2, 4, 0.4, -0.7, 0.2, 0.1), false);
assert.equal(sweptHit(-2, 4, 0.4, Math.PI * 2 - 0.1, 0.2, 0.1), true);
assert.equal(sweptHit(-2, 1, 0.4, 0, 0, 0.1), false);
assert(levels.get("starter").start >= 12.4);
assert(levels.get("cruise").start > levels.get("starter").start);
console.log(
  "2× held motion, instant retrigger, mission credits, jet playback, chord rules, collision sweep and early-level pace passed.",
);
