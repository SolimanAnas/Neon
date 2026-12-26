/*
 * Writes the replay clip as a standard MP4 (H.264 and AAC) with WebCodecs.
 * Frames are encoded one by one with exact times, so a slow phone takes
 * longer to make the clip but never drops part of it.
 */
(function (root) {
  "use strict";
  const FPS = 30;
  const SCALE = 90000; // video ticks per second
  const RATE = 48000; // audio samples per second
  const AAC = 1024; // samples in each AAC packet

  // ---------- MP4 boxes ----------
  const join = (parts) => {
    const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
    let at = 0;
    for (const part of parts) {
      out.set(part, at);
      at += part.length;
    }
    return out;
  };
  const u8 = (...values) => Uint8Array.from(values);
  const u16 = (...values) => u8(...values.flatMap((v) => [(v >> 8) & 255, v & 255]));
  const u32 = (...values) => {
    const out = new Uint8Array(values.length * 4);
    const view = new DataView(out.buffer);
    values.forEach((v, i) => view.setUint32(i * 4, v));
    return out;
  };
  const text = (value) => Uint8Array.from(value, (c) => c.charCodeAt(0));
  const box = (type, ...parts) => {
    const body = join(parts);
    return join([u32(body.length + 8), text(type), body]);
  };
  const full = (type, flags, ...parts) => box(type, u32(flags), ...parts);
  const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

  function esds(config, bitrate) {
    const part = (tag, ...body) => {
      const data = join(body);
      return join([u8(tag, data.length), data]);
    };
    return full(
      "esds",
      0,
      part(
        3,
        u16(1),
        u8(0),
        part(4, u8(0x40, 0x15, 0, 0, 0), u32(bitrate, bitrate), part(5, config)),
        part(6, u8(2)),
      ),
    );
  }

  // track: { video, samples: [{ data, key }], scale, step, description, ... }
  function trak(track, id, offsets) {
    const { video, samples, scale, step } = track;
    const length = samples.length * step;
    const seconds = Math.round((length / scale) * 1000);
    const w = track.width || 0,
      h = track.height || 0;
    const entry = video
      ? box(
          "avc1",
          u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(w, h),
          u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xffff),
          box("avcC", track.description),
        )
      : box(
          "mp4a",
          u32(0), u16(0, 1), u32(0, 0), u16(track.channels, 16), u32(0, scale * 65536),
          esds(track.description, track.bitrate),
        );
    const keys = samples.flatMap((s, i) => (s.key ? [i + 1] : []));
    return box(
      "trak",
      full("tkhd", 3, u32(0, 0, id, 0, seconds, 0, 0), u16(0, 0, video ? 0 : 0x100, 0), MATRIX, u32(w * 65536, h * 65536)),
      box(
        "mdia",
        full("mdhd", 0, u32(0, 0, scale, length), u16(0x55c4, 0)),
        full("hdlr", 0, u32(0), text(video ? "vide" : "soun"), u32(0, 0, 0), text("NeonRail\0")),
        box(
          "minf",
          video ? full("vmhd", 1, u32(0, 0)) : full("smhd", 0, u32(0)),
          box("dinf", full("dref", 0, u32(1), full("url ", 1))),
          box(
            "stbl",
            full("stsd", 0, u32(1), entry),
            full("stts", 0, u32(1, samples.length, step)),
            ...(video ? [full("stss", 0, u32(keys.length, ...keys))] : []),
            full("stsc", 0, u32(1, 1, 1, 1)),
            full("stsz", 0, u32(0, samples.length, ...samples.map((s) => s.data.length))),
            full("stco", 0, u32(samples.length, ...offsets)),
          ),
        ),
      ),
    );
  }

  // The index goes first, so apps can start playing before reading it all.
  function mp4(tracks) {
    const head = box("ftyp", text("isom"), u32(512), text("isomiso2avc1mp41"));
    // Interleave by time, as players expect.
    const order = tracks
      .flatMap((track, n) =>
        track.samples.map((sample, i) => ({ n, i, sample, at: (i * track.step) / track.scale })),
      )
      .sort((a, b) => a.at - b.at || a.n - b.n);
    const longest = Math.max(...tracks.map((t) => (t.samples.length * t.step) / t.scale));
    const index = (start) => {
      const offsets = tracks.map((t) => new Array(t.samples.length));
      let at = start;
      for (const { n, i, sample } of order) {
        offsets[n][i] = at;
        at += sample.data.length;
      }
      return box(
        "moov",
        full("mvhd", 0, u32(0, 0, 1000, Math.round(longest * 1000), 0x10000), u16(0x100, 0), u32(0, 0), MATRIX, u32(0, 0, 0, 0, 0, 0, tracks.length + 1)),
        ...tracks.map((track, n) => trak(track, n + 1, offsets[n])),
      );
    };
    const size = index(0).length;
    const data = join(order.map(({ sample }) => sample.data));
    return join([head, index(head.length + size + 8), u32(data.length + 8), text("mdat"), data]);
  }

  // ---------- encoding ----------
  const PROFILES = ["avc1.42E01F", "avc1.42001F", "avc1.4D401F"];
  const SOUND = { codec: "mp4a.40.2", sampleRate: RATE, numberOfChannels: 2, bitrate: 128000 };
  // Settings this device can encode, or null.
  async function settings(width, height, sound) {
    try {
      if (!root.VideoEncoder || !root.VideoFrame) return null;
      if (sound && !(await root.AudioEncoder.isConfigSupported(SOUND)).supported) return null;
      for (const codec of PROFILES) {
        const config = {
          codec, width, height,
          framerate: FPS,
          bitrate: 5000000,
          avc: { format: "avc" },
        };
        if ((await root.VideoEncoder.isConfigSupported(config)).supported) return config;
      }
    } catch {}
    return null;
  }

  const bytes = (source) =>
    ArrayBuffer.isView(source)
      ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength).slice()
      : new Uint8Array(source).slice();
  function collector(track, Encoder, config) {
    const encoder = new Encoder({
      output(chunk, meta) {
        const description = meta?.decoderConfig?.description;
        if (description) track.description = bytes(description);
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        track.samples.push({ data, key: chunk.type === "key" });
      },
      error(error) {
        track.error = error;
      },
    });
    encoder.configure(config);
    return encoder;
  }
  function check(track) {
    if (track.error) throw track.error;
  }

  async function encodeSound(buffer) {
    const track = {
      samples: [], scale: RATE, step: AAC, channels: 2, bitrate: SOUND.bitrate,
    };
    const encoder = collector(track, root.AudioEncoder, SOUND);
    const size = 4800;
    for (let at = 0; at < buffer.length; at += size) {
      const frames = Math.min(size, buffer.length - at);
      const data = new Float32Array(frames * 2);
      for (let c = 0; c < 2; c++)
        data.set(buffer.getChannelData(c).subarray(at, at + frames), c * frames);
      const piece = new root.AudioData({
        format: "f32-planar",
        sampleRate: RATE,
        numberOfFrames: frames,
        numberOfChannels: 2,
        timestamp: Math.round((at / RATE) * 1e6),
        data,
      });
      encoder.encode(piece);
      piece.close();
    }
    await encoder.flush();
    encoder.close();
    check(track);
    return track;
  }

  function writer(canvas, config, sound) {
    const track = {
      video: true, samples: [], scale: SCALE, step: SCALE / FPS,
      width: config.width, height: config.height,
    };
    const encoder = collector(track, root.VideoEncoder, config);
    let count = 0;
    return {
      // Wait for the encoder instead of filling the phone's memory.
      full: () => encoder.encodeQueueSize > 3,
      add() {
        check(track);
        const frame = new root.VideoFrame(canvas, {
          timestamp: Math.round((count * 1e6) / FPS),
          duration: Math.round(1e6 / FPS),
        });
        try {
          encoder.encode(frame, { keyFrame: count % (FPS * 2) === 0 });
        } finally {
          frame.close();
        }
        count++;
      },
      async finish() {
        await encoder.flush();
        encoder.close();
        check(track);
        if (track.samples.length !== count || !track.description)
          throw Error("Frames were lost");
        const tracks = [track];
        if (sound) tracks.push(await encodeSound(sound));
        return new File([mp4(tracks)], "neon-rail.mp4", { type: "video/mp4" });
      },
      close() {
        if (encoder.state !== "closed") encoder.close();
      },
    };
  }

  const api = { FPS, RATE, SCALE, AAC, mp4, settings, writer };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonClipFile = api;
})(typeof window !== "undefined" ? window : globalThis);
