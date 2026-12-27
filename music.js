// One stereo loop per player. The audio clock keeps the beat independent
// of rendering, game speed and Boost. Never suspend the shared effects context.
(function (root) {
  "use strict";
  const titles = Object.freeze({
    starter: "First Light",
    cruise: "Coastline",
    velocity: "Slipstream",
    rush: "Afterburn",
    overdrive: "Ion Storm",
    redline: "Escape Speed",
    burrow: "Moon Jump",
  });

  function createPlayer() {
    let track, voice, tail;
    let offset = 0;

    function cutTail() {
      if (!tail) return;
      try { tail.source.stop(tail.context.currentTime); } catch {}
      try { tail.gain.disconnect(); } catch {}
      tail = null;
    }
    function pause(immediate = false) {
      if (track) track.request = null;
      if (immediate) cutTail();
      if (!voice) return;
      const { context, source, gain, start } = voice;
      const now = context.currentTime;
      offset = (offset + now - start) % source.buffer.duration;
      cutTail();
      tail = voice;
      voice = null;
      if (immediate) {
        cutTail();
      } else {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0, now, 0.008);
        source.stop(now + 0.045);
      }
    }

    function reset() {
      pause();
      track?.controller.abort();
      track = null;
      offset = 0;
    }

    function play(context, level, volume) {
      if (track && track.level !== level) reset();
      if (!context || !volume || !titles[level]) return pause();
      if (!track) {
        const controller = new AbortController();
        const current = { level, controller };
        track = current;
        current.ready = fetch("assets/music/" + level + ".mp3", {
          signal: controller.signal,
        })
          .then((response) => {
            if (!response.ok) throw new Error("Track unavailable");
            return response.arrayBuffer();
          })
          .then((bytes) => context.decodeAudioData(bytes));
      }

      // A pause, a fast retry or a return to the menu may beat the download.
      // Only the most recent play request can start an audio source.
      const request = {};
      const pending = track;
      pending.request = request;
      pending.ready
        .then((buffer) => {
          if (track?.request !== request || voice) return;
          cutTail();
          const source = context.createBufferSource();
          const gain = context.createGain();
          const start = context.currentTime;
          source.buffer = buffer;
          source.loop = true;
          gain.gain.setValueAtTime(0, start);
          gain.gain.linearRampToValueAtTime(0.38 * volume, start + 0.04);
          source.connect(gain).connect(context.musicOut ?? context.out ?? context.destination);
          const { duration } = buffer;
          offset = ((offset % duration) + duration) % duration || 0;
          source.start(start, offset);
          voice = { context, source, gain, start };
        })
        .catch(() => {
          // A missing or unsupported file must never prevent a run or its SFX.
          if (track === pending) reset();
        });
    }

    // The replay clip goes back to the music of its first second, slows it
    // with the picture, then leaves the player where it was.
    return {
      play,
      pause,
      reset,
      position: () => offset,
      buffer: () => track?.ready,
      seek(seconds) {
        offset = seconds;
      },
      slow(rate) {
        voice?.source.playbackRate.setTargetAtTime(
          rate,
          voice.context.currentTime,
          0.05,
        );
      },
    };
  }

  const api = { titles, createPlayer };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailMusic = api;
})(globalThis);
