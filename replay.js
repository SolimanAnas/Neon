/*
 * The crash replay clip. During a run the game only logs where things were.
 * The last seconds are redrawn, and filmed, when the player asks for a clip,
 * so an ordinary run never pays for the video.
 */
(function (root) {
  "use strict";
  const SECONDS = 6; // of the run to keep
  const RATE = 40; // samples per second; the replay fills in between
  const SHORTEST = 1;
  // Clip timing, in seconds: slow motion into the crash, then the end card.
  const SLOW = 0.6,
    SPEED = 0.4,
    AFTER = 1.5,
    CARD = 2.5;

  class Tape {
    constructor() {
      this.reset();
    }
    reset() {
      this.clock = 0;
      this.frames = [];
      this.events = [];
    }
    get length() {
      return this.frames.length ? this.clock - this.frames[0].at : 0;
    }
    // look() is only called for the frames that are kept.
    add(dt, look, final = false) {
      this.clock += dt;
      const { frames, events } = this;
      if (!final && frames.length && this.clock - frames.at(-1).at < 1 / RATE - 0.002)
        return;
      frames.push({ ...look(), at: this.clock });
      const oldest = this.clock - SECONDS;
      while (frames.length > 2 && frames[1].at <= oldest) frames.shift();
      while (events.length && events[0].at < frames[0].at) events.shift();
    }
    event(kind, data) {
      this.events.push({ at: this.clock, kind, data });
    }
    // The two samples around a moment, counted from the start of the tape.
    at(time) {
      const { frames } = this;
      const at = frames[0].at + time;
      let low = 0,
        high = frames.length - 1;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (frames[middle].at < at) low = middle + 1;
        else high = middle;
      }
      const b = frames[low],
        a = frames[Math.max(0, low - 1)];
      const gap = b.at - a.at;
      const mix = gap ? Math.max(0, Math.min(1, (at - a.at) / gap)) : 1;
      return { a, b, mix };
    }
  }

  // What the clip shows at each moment.
  function plan(length) {
    const slow = Math.min(SLOW, length);
    const slowAt = length - slow;
    const crashAt = slowAt + slow / SPEED;
    const cardAt = crashAt + AFTER;
    return {
      slowAt,
      crashAt,
      cardAt,
      end: cardAt + CARD,
      time: (s) =>
        s < slowAt ? s : Math.min(length, slowAt + (s - slowAt) * SPEED),
      // When a moment of the tape comes up in the clip.
      when: (at) => (at < slowAt ? at : slowAt + (at - slowAt) / SPEED),
    };
  }

  // Mixes the clip's sound ahead of time. cues: [{ at, play(context) }], in
  // clip seconds. Each one runs with the context's clock at its own moment.
  async function mix(seconds, rate, cues) {
    const context = new root.OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
    const quantum = 128 / rate;
    const groups = new Map();
    for (const cue of cues) {
      const slot = Math.max(0, Math.round(cue.at / quantum));
      if (slot * quantum >= seconds) continue;
      if (!groups.has(slot)) groups.set(slot, []);
      groups.get(slot).push(cue);
    }
    for (const [slot, list] of groups)
      context.suspend(slot * quantum).then(() => {
        for (const cue of list) {
          try {
            cue.play(context);
          } catch {}
        }
        context.resume();
      });
    return context.startRendering();
  }

  // Live recording is the backup for browsers without WebCodecs.
  // Apps accept MP4 most widely. WebM is for browsers that cannot make it.
  const FORMATS = [
    "video/mp4;codecs=avc1.42E01F,mp4a.40.2",
    "video/mp4;codecs=avc1.64001F,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  function format(Recorder = root.MediaRecorder) {
    if (typeof Recorder?.isTypeSupported !== "function") return null;
    return FORMATS.find((type) => Recorder.isTypeSupported(type)) || null;
  }
  const canFilm = () =>
    typeof root.VideoEncoder === "function" ||
    typeof root.HTMLCanvasElement?.prototype.captureStream === "function" &&
    !!format();

  // A video encoder drops frames while it starts, which froze the first second
  // of a clip. So record a moment of the opening picture, pause until the
  // encoder is awake, and only then let the action start.
  const HOLD = 0.12,
    WARM = 1.7;
  function film(canvas, sound) {
    const type = format();
    const stream = canvas.captureStream(30);
    for (const track of sound?.getAudioTracks() || []) stream.addTrack(track);
    const recorder = new root.MediaRecorder(stream, {
      mimeType: type,
      videoBitsPerSecond: 4500000,
      audioBitsPerSecond: 128000,
    });
    const chunks = [];
    recorder.ondataavailable = (event) => {
      if (event.data?.size) chunks.push(event.data);
    };
    const file = new Promise((resolve, reject) => {
      recorder.onerror = (event) => reject(event.error || Error("Recording failed"));
      recorder.onstop = () => {
        for (const track of stream.getVideoTracks()) track.stop();
        const plain = type.split(";")[0];
        if (!chunks.length) return reject(Error("Empty recording"));
        resolve(
          new File(chunks, "neon-rail." + (plain === "video/mp4" ? "mp4" : "webm"), {
            type: plain,
          }),
        );
      };
    });
    recorder.start();
    return {
      file,
      pause() {
        if (recorder.state === "recording") recorder.pause();
      },
      resume() {
        if (recorder.state === "paused") recorder.resume();
      },
      stop() {
        if (recorder.state !== "inactive") recorder.stop();
      },
    };
  }

  // ---------- drawing ----------
  const ease = (x) => {
    const v = Math.max(0, Math.min(1, x));
    return v * v * (3 - 2 * v);
  };
  function writer(g, w) {
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    return (value, y, size, color, weight = 700, glow = "") => {
      value = root.NeonLang?.t(value) ?? value;
      do {
        g.font = `${weight} ${size}px "Chakra Petch", system-ui, sans-serif`;
        size -= 2;
      } while (g.measureText(value).width > w - 70 && size > 16);
      g.shadowColor = glow || "#020617";
      g.shadowBlur = glow ? 30 : 10;
      g.fillStyle = color;
      g.fillText(value, w / 2, y);
      g.shadowBlur = 0;
    };
  }
  /*
   * info: { a, b, clock, level, name, badge, ship, rank, close, closeAge,
   * flash, card }. The canvas is laid out on a 720 x 1280 grid.
   */
  function draw(g, scene, info) {
    const { width, height } = g.canvas;
    const w = 720,
      h = 1280;
    g.setTransform(width / w, 0, 0, height / h, 0, 0);
    g.fillStyle = info.sky;
    g.fillRect(0, 0, w, h);
    g.drawImage(scene, 0, 0, w, h);
    const line = writer(g, w);
    const card = ease(info.card / 0.35);
    if (card < 1) {
      g.globalAlpha = 1 - card;
      const shade = g.createLinearGradient(0, 0, 0, 300);
      shade.addColorStop(0, "#02061acc");
      shade.addColorStop(1, "#02061a00");
      g.fillStyle = shade;
      g.fillRect(0, 0, w, 300);
      line("NEON RAIL", 82, 38, info.a);
      line(info.clock + "s", 186, 100, "#ffffff", 700, info.a);
      line(info.level, 232, 32, info.b);
      if (info.close && info.closeAge < 0.8) {
        g.globalAlpha = (1 - card) * (1 - ease((info.closeAge - 0.45) / 0.35));
        line(info.close, 640 - 40 * ease(info.closeAge / 0.8), 58, "#ffffff", 700, info.b);
      }
      g.globalAlpha = 1;
    }
    if (info.flash > 0) {
      g.fillStyle = `rgba(255,255,255,${0.32 * info.flash})`;
      g.fillRect(0, 0, w, h);
    }
    if (!card) return;
    g.globalAlpha = card;
    g.fillStyle = "#02061ac8";
    g.fillRect(0, 0, w, h);
    line("NEON RAIL", 190, 68, info.a);
    line(info.name ? info.name + " lasted" : "I lasted", 372, 44, "#ffffff", 500);
    line(info.clock + "s", 520, 150, "#ffffff", 700, info.a);
    line(info.level, 586, 38, info.b);
    if (info.badge) {
      root.NeonBadges.draw(g, info.badge.id, w / 2 - 56, 640, 112);
      line(info.badge.name, 798, 34, info.badge.color);
    }
    line("Can you beat it?", 930, 72, "#ffffff");
    line(info.ship + " · " + info.rank, 990, 32, "#c9dcff", 500);
    line("Play free in your browser", 1086, 32, "#ffffff", 500);
    line("solimananas.github.io/Neon", 1134, 38, info.a);
    g.globalAlpha = 1;
  }

  // ---------- the sheet ----------
  // game: { result(), film(canvas, done), stop(), send(result, file, say) }
  function sheet(game) {
    const $ = (id) => document.getElementById(id);
    const dialog = $("clipSheet"),
      canvas = $("clipCanvas"),
      video = $("clipVideo"),
      button = $("sendClip");
    const say = (text) => ($("clipStatus").textContent = text);
    let file = null,
      result = null,
      address = "",
      busy = false,
      generation = 0;
    // Rendering and final encoding have separate lifetimes. A closed sheet
    // or changed run must never accept an earlier promise's result.
    function invalidate() {
      generation++;
      busy = false;
      game.stop();
    }
    function forget() {
      invalidate();
      file = null;
      result = null;
      video.removeAttribute("src");
      video.load();
      if (address) URL.revokeObjectURL(address);
      address = "";
    }
    // Play it as friends will hear it, or silently if the browser insists.
    function play() {
      video.muted = false;
      video.play().catch(() => {
        video.muted = true;
        video.play().catch(() => {});
      });
    }
    function show() {
      video.hidden = !file;
      canvas.hidden = !!file;
      button.disabled = busy;
      button.textContent = file || busy ? "Share video" : "Try again";
      dialog.style.setProperty("--done", file ? 1 : 0);
    }
    async function make() {
      const mine = ++generation;
      const current = () => mine === generation && dialog.open;
      const captured = { ...game.result() };
      busy = true;
      show();
      say("Making your clip. Keep the game open.");
      try {
        const made = await game.film(canvas, (done) => {
          if (current()) dialog.style.setProperty("--done", done);
        });
        if (!current()) return;
        result = captured;
        file = made;
        address = URL.createObjectURL(file);
        video.src = address;
        play();
        say("Ready to share.");
      } catch (error) {
        if (!current()) return;
        if (error?.name === "AbortError") say("The clip was interrupted.");
        else {
          console.warn("Neon Rail clip:", error);
          say("This device couldn’t make the video. Try again, or share the picture from Challenge a friend.");
        }
      }
      if (!current()) return;
      busy = false;
      show();
    }
    button.onclick = () => {
      if (busy) return;
      if (!file) return make();
      const mine = generation;
      return game.send(result, file, (message) => {
        if (mine === generation && dialog.open) say(message);
      });
    };
    dialog.addEventListener("close", () => {
      // The close event is queued; it may arrive after a new opening.
      if (dialog.open) return;
      if (busy) invalidate();
      video.pause();
    });
    return {
      forget,
      open() {
        if (busy) return;
        dialog.showModal();
        if (!file) return make();
        show();
        say("Ready to share.");
        play();
      },
    };
  }

  const api = { SECONDS, SHORTEST, Tape, plan, mix, format, canFilm, HOLD, WARM, film, draw, sheet };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonReplay = api;
})(typeof window !== "undefined" ? window : globalThis);
