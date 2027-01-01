// Renders the sound effects into assets/audio/sounds.mp3 and writes where each
// one starts into sounds.js. Needs ffmpeg and local copies of the two tools:
//   python <sfx-skill>/scripts/sfx.py render scripts/sounds/flight.json --output <flight>
//   node scripts/sounds/build.mjs <flight> <plinkfx>
// SFX Skill (MIT): github.com/owoevan-dev/sfx-skill. PlinkFX (MIT, sounds CC0):
// github.com/maximilianfeix/plinkfx. Only their output ships with the game.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { plasma } from "./plasma.mjs";

const RATE = 44100,
  GAP = 0.13,
  HEAD = 0.2;
const [flight, plinkfx, wavFolder] = process.argv.slice(2);
const root = path.join(import.meta.dirname, "../..");
const load = (file) => import(pathToFileURL(path.join(plinkfx, file)));
const { render } = await load("src/core/synth.ts");
const { wav } = await load("src/core/wav.ts");
const { measure } = await load("src/meter.ts");

// Loudest moment of each sound in LUFS. The music plays at about -26.
const levels = {
  engine: -37,
  thrust: -24.5,
  ignite: -20.5,
  crash: -17,
  crash_pixels: -22,
  crash_fireworks: -20.5,
  crash_hole: -20.5,
  shield_hit: -21,
  shatter: -22,
  gem: -29,
  crystal: -29,
  near: -30,
  heart: -25,
  shield: -25,
  magnet: -25,
  warp: -25,
  phantom: -25,
  shock: -24,
  found: -25,
  portal: -24,
  revive: -25,
  target: -25,
  purchase: -25,
  equip: -28,
  denied: -27,
  tap: -32,
  step: -32,
  tick: -37,
  open: -30,
  close: -31,
  on: -30,
  off: -31,
  world: -28,
  launch: -25,
  pause: -29,
  resume: -29,
  result: -27,
  rank: -24,
};
const loops = ["engine", "thrust"],
  SEAM = 0.1;

function decode(file) {
  const raw = execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-i",
      file,
      "-ac",
      "1",
      "-ar",
      String(RATE),
      "-f",
      "f32le",
      "-",
    ],
    { maxBuffer: 1 << 28 },
  );
  return new Float32Array(
    raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length),
  );
}
function wavOf(folder, id) {
  const found = fs
    .readdirSync(folder, { recursive: true })
    .find((f) => new RegExp(`(^|[\\\\/])${id}(_0?1|-0?1)?\\.wav$`).test(f));
  if (!found) throw Error("No render of " + id);
  return path.join(folder, found);
}

const propulsion = plasma(RATE);
const recipes = JSON.parse(
  fs.readFileSync(path.join(import.meta.dirname, "interface.json"), "utf8"),
);
const parts = [],
  places = {},
  report = [];
let at = HEAD;
for (const [name, level] of Object.entries(levels)) {
  let data =
    propulsion[name] ??
    (recipes[name]
      ? render(recipes[name], { sampleRate: RATE })
      : decode(wavOf(flight, name)));
  const before = measure(data, RATE);
  const loop = loops.includes(name);
  const gain = 10 ** ((level - before.lufsMax) / 20);
  data = data.map((v) => v * gain);
  // The hardest hits round off their peaks instead of losing their weight.
  if (level - before.lufsMax > -2 - before.truePeak)
    data = data.map((v) => 0.78 * Math.tanh(v / 0.78));
  if (!loop) {
    // Leave out what nobody can hear, with a short fade.
    const floor =
      10 ** (-50 / 20) *
      data.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
    let last = data.length - 1;
    while (Math.abs(data[last]) < floor) last--;
    data = data.slice(0, last + 1);
    const fade = Math.min(Math.round(0.03 * RATE), data.length >> 1);
    for (let i = 0; i < fade; i++) data[data.length - 1 - i] *= i / fade;
  }
  const now = measure(data, RATE),
    length = data.length / RATE;
  if (wavFolder)
    fs.writeFileSync(path.join(wavFolder, name + ".wav"), wav(data, RATE));
  if (loop) {
    // Lossy sound is least exact at its edges, so a loop carries its own
    // neighbourhood on both sides and the game cuts the middle.
    const seam = Math.round(SEAM * RATE),
      long = new Float32Array(data.length + 2 * seam);
    long.set(data.subarray(data.length - seam));
    long.set(data, seam);
    long.set(data.subarray(0, seam), seam + data.length);
    data = long;
  }
  places[name] = [
    Math.round((at + (loop ? SEAM : 0)) * RATE),
    Math.round(length * RATE),
  ];
  parts.push([Math.round(at * RATE), data]);
  at += data.length / RATE + GAP;
  report.push(
    [
      name,
      length.toFixed(2) + "s",
      now.lufsMax.toFixed(1) + " LUFS",
      now.truePeak.toFixed(1) + " dBTP",
      Math.round(now.centroid) + " Hz",
      level - now.lufsMax > 1 ? "under its level" : "",
    ].join("\t"),
  );
}
const all = new Float32Array(Math.ceil(at * RATE));
// A click at a known place: decoders disagree on the silence before an MP3.
const CLICK = Math.round((HEAD * RATE) / 2);
for (let i = -20; i <= 20; i++)
  all[CLICK + i] = 0.8 * (0.5 + 0.5 * Math.cos((Math.PI * i) / 20));
for (const [start, data] of parts) all.set(data, start);
const temp = path.join(
  fs.mkdtempSync(path.join(os.tmpdir(), "neon-sounds-")),
  "all.wav",
);
fs.writeFileSync(temp, wav(all, RATE));
const target = path.join(root, "assets/audio/sounds.mp3");
fs.mkdirSync(path.dirname(target), { recursive: true });
execFileSync("ffmpeg", [
  "-v",
  "error",
  "-y",
  "-i",
  temp,
  "-ac",
  "1",
  "-c:a",
  "libmp3lame",
  "-b:a",
  "80k",
  "-map_metadata",
  "-1",
  "-fflags",
  "+bitexact",
  target,
]);
fs.rmSync(path.dirname(temp), { recursive: true });
const script = path.join(root, "sounds.js");
if (fs.existsSync(script)) {
  const text = fs.readFileSync(script, "utf8");
  const rows = Object.entries(places)
    .map(([name, place]) => `    ${name}: [${place.join(", ")}],`)
    .join("\n");
  const next = text.replace(
    /(\/\/ <places>\r?\n)[\s\S]*?( *\/\/ <\/places>)/,
    (_, a, b) =>
      `${a}    // Written by scripts/sounds/build.mjs: first sample and length at 44.1 kHz.\n${rows}\n${b}`,
  );
  if (next === text && !text.includes(rows))
    throw Error("No place list in sounds.js");
  fs.writeFileSync(script, next);
}
console.log(report.join("\n"));
console.log(`${at.toFixed(1)} s, ${fs.statSync(target).size} bytes`);
