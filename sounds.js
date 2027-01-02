// The game's sound effects: one small file, decoded before the first tap and
// cut into ready-to-play buffers, so a sound starts with the tap that asked for
// it. Everything plays through context.out like the music, and works the same in
// the offline context that mixes a replay clip. Until the file is ready, or if it
// cannot load, play() returns false and the game uses its built-in tones.
(function (root) {
  "use strict";
  const RATE = 44100;
  // The build puts a click here. Decoders disagree on the silence before an MP3.
  const CLICK = 4410;
  const places = {
    // <places>
    // Written by scripts/sounds/build.mjs: first sample and length at 44.1 kHz.
    engine: [13230, 176400],
    thrust: [204183, 132300],
    ignite: [346626, 24020],
    crash: [376379, 37669],
    crash_pixels: [419781, 23631],
    crash_fireworks: [449145, 47675],
    crash_hole: [502553, 71828],
    shield_hit: [580114, 23790],
    shatter: [609637, 27574],
    gem: [642944, 17819],
    crystal: [666496, 19324],
    near: [691553, 11051],
    heart: [708337, 43152],
    shield: [757222, 38012],
    magnet: [800967, 33850],
    warp: [840550, 58463],
    phantom: [904746, 87637],
    shock: [998116, 43269],
    found: [1047118, 51881],
    portal: [1104732, 75814],
    revive: [1186279, 43848],
    target: [1235860, 41690],
    purchase: [1283283, 31166],
    equip: [1320182, 23702],
    denied: [1349617, 25640],
    tap: [1380990, 2506],
    step: [1389229, 2519],
    tick: [1397481, 883],
    open: [1404097, 22946],
    close: [1432776, 18373],
    on: [1456882, 6933],
    off: [1469548, 6517],
    world: [1481798, 45145],
    launch: [1532676, 38142],
    pause: [1576551, 27295],
    resume: [1609579, 27193],
    result: [1642505, 36651],
    rank: [1684889, 57447],
    // </places>
  };
  const loops = ["engine", "thrust"];
  // Heard often enough that an exact repeat would sound mechanical.
  const varied = ["tap", "step", "shatter", "shield_hit", "near"];
  // Rising pickups stay in tune: semitones of a major pentatonic scale.
  const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
  const note = (step) => 2 ** (scale[Math.max(0, Math.min(step, scale.length - 1))] / 12);

  function createSounds(url = "assets/audio/sounds.mp3", cuts = places) {
    const buffers = {};
    // Per context: when each sound last started, and what is still playing.
    const desks = new WeakMap();
    let loaded = false;

    function cut(context, all) {
      const data = all.getChannelData(0), scaleBy = all.sampleRate / RATE;
      const from = Math.round(CLICK * scaleBy);
      let click = 0;
      for (let i = 0; i < from * 1.8; i++)
        if (Math.abs(data[i]) > Math.abs(data[click])) click = i;
      if (Math.abs(data[click]) < 0.4) throw new Error("Sound file has no start mark");
      const shift = click - from;
      const parts = {};
      for (const [name, [start, length]] of Object.entries(cuts)) {
        const first = Math.round(start * scaleBy) + shift;
        const count = Math.round(length * scaleBy);
        if (first < 0 || first + count > data.length) throw new Error("Incomplete sound file");
        const part = data.slice(first, first + count);
        const edge = Math.min(Math.round(0.004 * all.sampleRate), part.length);
        if (!loops.includes(name))
          for (let i = 0; i < edge; i++) part[part.length - 1 - i] *= i / edge;
        const buffer = context.createBuffer(1, part.length, all.sampleRate);
        buffer.getChannelData(0).set(part);
        parts[name] = buffer;
      }
      Object.assign(buffers, parts);
      loaded = true;
    }

    // A stalled fetch or decoder must not hold replay export indefinitely.
    let expired = false, timer;
    const abort = typeof root.AbortController === "function" ? new root.AbortController() : null;
    const limit = new Promise((resolve) => {
      timer = setTimeout(() => {
        expired = true;
        abort?.abort();
        resolve(false);
      }, 8000);
    });
    const loading = (async () => {
      try {
        const context = new root.OfflineAudioContext(1, 1, RATE);
        const response = await root.fetch(url, abort ? { signal: abort.signal } : undefined);
        if (!response.ok) throw new Error("Sound file unavailable");
        const data = await context.decodeAudioData(await response.arrayBuffer());
        if (!expired) cut(context, data);
      } catch (error) {
        if (!expired) console.warn("Neon Rail sounds:", error);
      }
      return loaded;
    })();
    const ready = Promise.race([loading, limit]).finally(() => clearTimeout(timer));

    function desk(context) {
      if (!desks.has(context)) desks.set(context, { last: {}, playing: [], voices: new Set() });
      return desks.get(context);
    }

    function play(context, name, rate = 1, volume = 1) {
      const buffer = buffers[name];
      if (!buffer) return false;
      const { last, playing, voices } = desk(context), now = context.currentTime;
      // Two of the same in one moment would only be louder.
      if (now - last[name] < 0.03) return true;
      last[name] = now;
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = buffer;
      source.playbackRate.value = rate * (varied.includes(name) ? 0.98 + Math.random() * 0.04 : 1);
      gain.gain.value = volume;
      source.connect(gain).connect(context.sfxOut ?? context.out ?? context.destination);
      const voice = { source, gain };
      playing.push(voice);
      voices.add(voice);
      source.onended = () => {
        voices.delete(voice);
        const at = playing.indexOf(voice);
        if (at >= 0) playing.splice(at, 1);
        gain.disconnect();
      };
      // A burst of pickups drops its oldest sound instead of piling up.
      if (playing.length > 10) {
        const old = playing.shift();
        old.gain.gain.setTargetAtTime(0, now, 0.01);
        old.source.stop(now + 0.06);
      }
      source.start(now);
      return true;
    }

    // Stop active and fading one-shots, including voices dropped by the cap.
    // Context-specific so muting the live game cannot disturb an offline mix.
    function cutVoice(current, now) {
      if (!current) return;
      current.source.onended = null;
      try { current.source.stop(now); } catch {}
      try { current.gain.disconnect(); } catch {}
    }
    function stop(context) {
      const d = desks.get(context);
      if (!d) return;
      for (const voice of d.voices) cutVoice(voice, context.currentTime);
      d.voices.clear();
      d.playing.length = 0;
      d.last = {};
    }

    // The ship's own hum, quiet under the music. It rises with speed.
    function createEngine(context, output) {
      let voice, tail;
      return (on, speed = 13, immediate = false) => {
        const now = context.currentTime;
        if (!on) {
          if (immediate) {
            cutVoice(voice, now);
            cutVoice(tail, now);
            voice = tail = null;
            return;
          }
          if (!voice) return;
          cutVoice(tail, now);
          tail = voice;
          voice = null;
          tail.gain.gain.cancelScheduledValues(now);
          tail.gain.gain.setTargetAtTime(0, now, 0.05);
          tail.source.stop(now + 0.3);
          return;
        }
        if (!voice) {
          if (!buffers.engine) return;
          cutVoice(tail, now);
          tail = null;
          const source = context.createBufferSource(), gain = context.createGain();
          source.buffer = buffers.engine;
          source.loop = true;
          gain.gain.setValueAtTime(0, now);
          gain.gain.setTargetAtTime(1, now, 0.25);
          source.connect(gain).connect(output ?? context.sfxOut ?? context.out ?? context.destination);
          const current = { source, gain };
          source.onended = () => {
            if (tail === current) tail = null;
            if (voice === current) voice = null;
            gain.disconnect();
          };
          source.start(now);
          voice = current;
        }
        const pitch = Math.max(0.6, Math.min(1.4, 0.85 + (speed - 13) / 60));
        if (Math.abs(pitch - (voice.pitch ?? 0)) < 0.01) return;
        voice.pitch = pitch;
        voice.source.playbackRate.setTargetAtTime(pitch, now, 0.12);
      };
    }

    return {
      ready,
      play,
      stop,
      createEngine,
      // Boost builds its own voice from these two.
      jet: () => (loaded ? { ignite: buffers.ignite, thrust: buffers.thrust } : null),
    };
  }

  // Alternate files end just after ignition. Decode only the drives a player uses.
  function driveBank(base) {
    const cache = new Map([["plasma", base]]);
    const { engine, thrust, ignite } = places;
    return (key) => {
      if (!cache.has(key)) {
        const kit = createSounds("assets/audio/" + key + ".mp3", { engine, thrust, ignite });
        cache.set(key, kit);
        kit.ready.then(ok => { if (!ok) cache.delete(key); });
      }
      return cache.get(key);
    };
  }

  const api = { createSounds, driveBank, places, note };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailSounds = api;
})(typeof window !== "undefined" ? window : globalThis);
