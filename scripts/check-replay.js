// The crash replay: what the tape keeps, how it plays back, and the clip plan.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = require("../replay.js");
const near = (a, b, d = 1e-6) => assert(Math.abs(a - b) <= d, a + " is not " + b);

// A run at any frame rate keeps the last seconds, and little else.
for (const fps of [24, 60, 120]) {
  const tape = new R.Tape();
  let x = 0,
    looks = 0;
  for (let i = 0; i < fps * 20; i++) {
    x += 1 / fps;
    if (i % fps === 0) tape.event("tone", x);
    tape.add(1 / fps, () => (looks++, { x }), i === fps * 20 - 1);
  }
  assert(tape.length >= R.SECONDS - 1e-6 && tape.length < R.SECONDS + 0.06);
  assert(tape.frames.length <= R.SECONDS * 65, "too many samples at " + fps);
  assert(looks <= 20 * 65);
  assert(tape.events.length >= 5 && tape.events.length <= 7);
  assert(tape.events.every((e) => e.at >= tape.frames[0].at));
  // Playback is continuous, whatever moment is asked for.
  const start = 20 - tape.length;
  for (let time = 0; time <= tape.length; time += 0.0037) {
    const { a, b, mix } = tape.at(time);
    near(a.x + (b.x - a.x) * mix, start + time, 1e-6);
  }
  assert.equal(tape.at(99).b, tape.frames.at(-1));
  tape.reset();
  assert.equal(tape.length, 0);
}

for (const length of [1, 2.5, 6]) {
  const p = R.plan(length);
  assert.equal(p.time(0), 0);
  near(p.time(p.crashAt), length);
  near(p.time(p.end), length);
  for (let at = 0; at < length; at += 0.01) near(p.time(p.when(at)), at);
  assert(p.slowAt < p.crashAt && p.crashAt < p.cardAt && p.cardAt < p.end);
  assert(p.end < 12, "clip too long");
  let last = 0;
  for (let s = 0; s < p.end; s += 0.01) {
    assert(p.time(s) >= last && p.time(s) - last < 0.0101);
    last = p.time(s);
  }
}

const recorder = (...types) => ({ isTypeSupported: (type) => types.includes(type) });
assert.match(R.format(recorder("video/webm", "video/mp4")), /mp4/);
assert.equal(R.format(recorder("video/webm")), "video/webm");
assert.equal(R.format(recorder()), null);
assert.equal(R.format(undefined), null);
assert.equal(R.canFilm(), false);

// The MP4: every sample must sit exactly where the index says it does.
const F = require("../clip-file.js");
const sample = (n, size, key) => ({ data: new Uint8Array(size).fill(n), key });
const video = {
  video: true, scale: F.SCALE, step: F.SCALE / F.FPS, width: 720, height: 1280,
  description: Uint8Array.of(1, 66, 224, 31),
  samples: Array.from({ length: 90 }, (_, i) => sample(i + 1, 50 + i, i % 60 === 0)),
};
const audio = {
  scale: F.RATE, step: F.AAC, channels: 2, bitrate: 128000,
  description: Uint8Array.of(0x11, 0x90),
  samples: Array.from({ length: 141 }, (_, i) => sample(i + 100, 9 + (i % 5), true)),
};
const inside = new Set(["moov", "trak", "mdia", "minf", "stbl", "dinf"]);
function boxes(bytes, from = 0, to = bytes.length, found = []) {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  while (from < to) {
    const size = view.getUint32(from);
    const type = String.fromCharCode(...bytes.subarray(from + 4, from + 8));
    assert(size >= 8 && from + size <= to, "bad size for " + type);
    found.push({ type, from: from + 8, to: from + size });
    if (inside.has(type)) boxes(bytes, from + 8, from + size, found);
    from += size;
  }
  assert.equal(from, to);
  return found;
}
for (const tracks of [[video], [video, audio]]) {
  const file = F.mp4(tracks);
  const list = boxes(file);
  const view = new DataView(file.buffer);
  assert(list.findIndex((b) => b.type === "moov") < list.findIndex((b) => b.type === "mdat"));
  assert.equal(list.filter((b) => b.type === "trak").length, tracks.length);
  const sizes = list.filter((b) => b.type === "stsz"),
    places = list.filter((b) => b.type === "stco");
  tracks.forEach((track, n) => {
    assert.equal(view.getUint32(places[n].from + 4), track.samples.length);
    track.samples.forEach(({ data }, i) => {
      assert.equal(view.getUint32(sizes[n].from + 12 + i * 4), data.length);
      const at = view.getUint32(places[n].from + 8 + i * 4);
      assert.deepEqual(file.subarray(at, at + data.length), data);
    });
  });
  const stss = list.find((b) => b.type === "stss");
  assert.deepEqual([1, 2, 3].map((i) => view.getUint32(stss.from + i * 4)), [2, 1, 61]);
}

const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
for (const file of ["replay.js", "clip-file.js"]) {
  assert(read("sw.js").includes(`"${file}"`));
  assert(read("index.html").includes(`src="${file}"`));
}
// The first frame of a run can be stamped before the tap that started it.
// The run clock must start at zero, never below, and lose no later time.
{
  const page = read("index.html").replace(/\r\n/g, "\n");
  const from = page.indexOf("const frameMs = "), end = "last = Math.max(last, now);";
  assert(from > 0 && page.indexOf(end, from) > from);
  const step = new Function("now", "last", "state", "slowUntil",
    page.slice(from, page.indexOf(end, from) + end.length) + " return [dt, last];");
  let last = 1000, t = 0;
  for (const now of [900, 990, 1010, 1030, 1050]) {
    const [dt, next] = step(now, last, "play", 0);
    assert(dt >= 0 && next >= last, "time ran backwards");
    t += dt;
    last = next;
  }
  near(t, 0.05);
}
console.log("Replay: log at three frame rates, smooth playback, clip plan, MP4 index and video formats passed.");

async function checkSheetLifecycle() {
  const savedDocument = global.document, savedURL = global.URL;
  const elements = new Map(), exports = [], sent = [], revoked = [];
  const get = (id) => {
    if (!elements.has(id)) elements.set(id, {
      open: false,
      style: { setProperty() {} },
      removeAttribute(name) { delete this[name]; },
      load() {},
      play() { return Promise.resolve(); },
      pause() {},
      showModal() { this.open = true; },
      addEventListener(name, fn) { this[name + "Handler"] = fn; },
      close() { this.open = false; this.closeHandler(); },
    });
    return elements.get(id);
  };
  global.document = { getElementById: get };
  global.URL = {
    createObjectURL: (file) => "blob:" + file.name,
    revokeObjectURL: (url) => revoked.push(url),
  };
  try {
    let run = { seed: 111, time: 31, ghost: "a", name: "Pilot A" }, stops = 0;
    const sheet = R.sheet({
      result: () => run,
      film: (canvas, progress) => new Promise((resolve, reject) =>
        exports.push({ resolve, reject, progress })),
      stop: () => { stops++; },
      send: (result, file) => sent.push({ ...result, file: file.name }),
    });
    const dialog = get("clipSheet"), video = get("clipVideo"), button = get("sendClip");
    const first = sheet.open();
    dialog.close();
    assert(stops > 0);
    sheet.forget();
    run = { seed: 222, time: 45, ghost: "b", name: "Pilot B" };
    const second = sheet.open();
    // The encoder can resolve even after the canvas replay has been stopped.
    exports[0].progress(1);
    exports[0].resolve({ name: "old.mp4" });
    await first;
    assert(button.disabled);
    assert(video.hidden);
    assert.equal(video.src, undefined);
    exports[1].resolve({ name: "new.mp4" });
    await second;
    assert(!button.disabled);
    assert.equal(video.src, "blob:new.mp4");
    // Identity stays bound to the clip, even if the player changes the name.
    run.seed = 333;
    run.name = "Pilot C";
    button.onclick();
    assert.deepEqual(sent, [{ seed: 222, time: 45, ghost: "b", name: "Pilot B", file: "new.mp4" }]);
    dialog.close();
    sheet.open();
    assert.equal(exports.length, 2, "completed clip should reopen without encoding");
    sheet.forget();
    assert.deepEqual(revoked, ["blob:new.mp4"]);
    dialog.close();

    // A stale rejected encoder must not change the new sheet's busy/status.
    const third = sheet.open();
    dialog.close();
    const fourth = sheet.open();
    exports[2].reject(new Error("old encoder stopped"));
    await third;
    assert(button.disabled);
    assert.equal(get("clipStatus").textContent, "Making your clip. Keep the game open.");
    exports[3].resolve({ name: "final.mp4" });
    await fourth;
    assert.equal(video.src, "blob:final.mp4");
    dialog.close();
    sheet.forget();
  } finally {
    global.document = savedDocument;
    global.URL = savedURL;
  }
}
checkSheetLifecycle().then(() => {
  console.log("Replay sheet: cancelled exports, stale errors, captured challenge identity and cached reopen passed.");
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
