// Build optional Vault drives with the same click, cuts and loudness as sounds.mp3.
// git show 0ae8a01:assets/audio/sounds.mp3 > /tmp/classic.mp3
// node scripts/sounds/drives.mjs <plinkfx> /tmp/classic.mp3
import { execFileSync } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sounds from "../../sounds.js";

const { measure } = await import(
  pathToFileURL(path.resolve(process.argv[2], "src/meter.ts"))
);
const { sin, cos, tanh, exp, PI } = Math;
const rate = 44100,
  tau = 2 * PI;
const levels = { engine: -37, thrust: -24.5, ignite: -20.5 };
const [start, length] = sounds.places.ignite;
const samples = start + length + Math.round(0.1 * rate);
const raw = ["-ar", String(rate), "-ac", "1", "-f", "f32le"];
function encode(key, data) {
  const target = path.resolve(
    import.meta.dirname,
    "../../assets/audio/" + key + ".mp3",
  );
  execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      ...raw,
      "-i",
      "-",
      "-c:a",
      "libmp3lame",
      "-b:a",
      "80k",
      "-fflags",
      "+bitexact",
      target,
    ],
    { input: data },
  );
}

// Whole harmonics around the loop keep the modulation continuous across each wrap.
const voices = {
  ion: {
    engine: (u) =>
      sin(272 * u + 0.4 * sin(5 * u)) +
      0.42 * sin(544 * u) +
      0.22 * sin(278 * u),
    thrust: (u) =>
      sin(288 * u + 0.65 * sin(576 * u)) +
      0.55 * sin(582 * u) +
      0.28 * sin(1164 * u + sin(288 * u)),
    ignite: (sweep) => sweep(915, -730, 0.12),
  },
  reactor: {
    engine: (u) => tanh(1.6 * sin(192 * u) + sin(384 * u) + 0.5 * sin(587 * u)),
    thrust: (u) =>
      tanh(
        1.6 * sin(189 * u + sin(8 * u)) +
          0.92 * sin(378 * u) +
          0.74 * sin(575 * u) +
          0.4 * sin(217 * u),
      ),
    ignite: (sweep) => sweep(75, 310, 0.042) + 0.6 * sweep(97, 520, 0.085),
  },
  solar: {
    engine: (u) =>
      sin(392 * u) + 0.47 * sin(588 * u + sin(6 * u)) + 0.2 * sin(986 * u),
    thrust: (u) =>
      sin(378 * u + 0.7 * sin(567 * u)) +
      0.4 * sin(756 * u + sin(19 * u)) +
      0.27 * sin(1138 * u),
    ignite: (sweep) => sweep(1460, -1240, 0.21) + 0.65 * sweep(970, -840, 0.16),
  },
  void: {
    engine: (u) =>
      sin(224 * u + sin(9 * u)) + 0.55 * sin(448 * u) + 0.3 * sin(679 * u),
    thrust(u) {
      const beat = (x) => (0.5 + 0.5 * cos(x)) ** 6;
      const pulse = 0.35 + beat(12 * u) + 0.65 * beat(12 * u - 2.3);
      return (
        pulse *
        tanh(
          1.4 * sin(216 * u) +
            sin(432 * u + 0.8 * sin(12 * u)) +
            0.55 * sin(655 * u),
        )
      );
    },
    ignite: (sweep) => sweep(65, 860, 0.055) + sweep(49, 180, 0.19),
  },
};

for (const [key, voice] of Object.entries(voices)) {
  const data = new Float32Array(samples);
  for (let i = -20; i <= 20; i++)
    data[4410 + i] = 0.4 * (1 + cos((PI * i) / 20));
  for (const [name, level] of Object.entries(levels)) {
    const [offset, size] = sounds.places[name];
    const loop = name !== "ignite";
    const part = Float32Array.from({ length: size }, (_, i) => {
      if (loop) return voice[name]((tau * i) / size);
      const t = i / rate;
      const sweep = (low, span, decay) =>
        sin(tau * (low * t + span * decay * (1 - exp(-t / decay))));
      return (
        (1 - exp(-t / 0.003)) *
        Math.min(1, (size - 1 - i) / 1323) *
        tanh(
          1.5 * sweep(52, 196, 0.045) * exp(-t / 0.15) +
            voice.ignite(sweep) * exp(-t / 0.14),
        )
      );
    });
    const gain = 10 ** ((level - measure(part, rate).lufsMax) / 20);
    const pad = loop ? rate / 10 : 0;
    for (let i = -pad; i < size + pad; i++)
      data[offset + i] = gain * part[(i + size) % size];
  }
  encode(key, data);
}
// Retain only the original propulsion sounds, before the first crash.
const legacy = execFileSync(
  "ffmpeg",
  ["-v", "error", "-i", process.argv[3], ...raw, "-"],
  { maxBuffer: 1 << 24 },
);
encode("classic", legacy.subarray(0, samples * 4));
