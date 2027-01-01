// Plasma Pulse. Whole cycles per loop keep both pitch modulation and the
// pulse envelope continuous when Web Audio wraps at any playback rate.
export function plasma(rate) {
  const { sin, exp, tanh, PI } = Math;
  const tau = 2 * PI;
  const loop = (seconds, sample) =>
    Float32Array.from({ length: rate * seconds }, (_, i) =>
      sample((tau * i) / (rate * seconds)),
    );

  const engine = loop(4, (u) => {
    const p = 328 * u + 0.33 * sin(5 * u) + 0.13 * sin(17 * u);
    return (
      sin(p + 0.36 * sin(2 * p)) +
      0.48 * sin(2 * p + 0.4 * sin(p)) +
      0.24 * sin(3 * p + 2 * sin(3 * u)) +
      0.15 * sin(5 * p) +
      0.23 * sin(336 * u)
    );
  });

  const thrust = loop(3, (u) => {
    const flutter = 0.32 * sin(11 * u) + 0.12 * sin(41 * u);
    const q = 339 * u + flutter;
    const pulse = (0.5 + 0.5 * sin(49 * u + 0.145 * flutter)) ** 2;
    const drive =
      sin(q + 1.25 * sin(509 * u + 1.5 * flutter)) +
      0.51 * sin(2 * q) +
      0.24 * sin(4 * q + 0.6 * sin(q));
    return tanh((0.43 + 0.75 * pulse) * drive);
  });

  // A short descending plasma snap above a slower bass impact.
  // Keep the existing 44.1 kHz sprite boundaries for every subsequent effect.
  const ignite = Float32Array.from(
    { length: Math.round((24020 * rate) / 44100) },
    (_, i) => {
      const t = i / rate;
      const sweep = (low, span, decay) =>
        tau * (low * t + span * decay * (1 - exp(-t / decay)));
      const hit = 1.75 * sin(sweep(52, 196, 0.045)) * exp(-t / 0.155);
      const snap =
        0.72 *
        sin(sweep(160, 1200, 0.068) + 2 * sin(sweep(113, -32, 0.16))) *
        exp(-t / 0.14);
      return tanh((1 - exp(-t / 0.003)) * (hit + snap));
    },
  );
  return { engine, thrust, ignite };
}
