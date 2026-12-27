// Tokyo in cherry blossom season. A lantern koi swims above Fuji while the
// canal district passes underneath. The banks, trees and lantern boats share
// one geometry buffer and a mirrored pass on higher-memory devices.
(function (root) {
  "use strict";

  const LOOP = 168,
    GROUND = -5.8,
    FALL = 23;
  const FONT = '"Noto Sans JP","Noto Sans CJK JP","Yu Gothic","Hiragino Sans",sans-serif';

  // Shop signs, read from top to bottom: [text, accentColor, style].
  const SIGNS = [
    ["ネオン", "#ff4da6", "neon"],
    ["ラーメン", "#ffaa2b", "box"],
    ["東京", "#ff4538", "lantern"],
    ["カラオケ", "#2de2ff", "arcade"],
    ["ゲーム", "#3cffaa", "arcade"],
    ["居酒屋", "#ff6b35", "lantern"],
    ["新宿", "#ff52b8", "box"],
    ["珈琲", "#ffd275", "neon"],
    ["ホテル", "#9b7bff", "neon"],
    ["渋谷", "#38d8ff", "box"],
    ["寿司", "#ff595e", "lantern"],
    ["電気", "#ffe14d", "arcade"],
  ];

  // Without a Japanese font every letter comes out as the same empty box.
  function hasLetters(document) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 24;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    const print = (letter) => {
      g.clearRect(0, 0, 24, 24);
      g.font = "20px " + FONT;
      g.fillText(letter, 1, 19);
      return g.getImageData(0, 0, 24, 24).data.join();
    };
    return print("東") !== print("ン");
  }

  // Geometric katakana-inspired vector glyphs when a device lacks CJK fonts.
  function drawFallbackGlyph(g, cx, cy, size, seed) {
    const s = size * 0.34;
    const mode = seed % 6;
    g.beginPath();
    if (mode === 0) {
      g.moveTo(cx - s, cy - s * 0.7); g.lineTo(cx + s, cy - s * 0.7);
      g.moveTo(cx - s * 0.85, cy); g.lineTo(cx + s * 0.85, cy);
      g.moveTo(cx, cy - s * 0.7); g.lineTo(cx, cy + s * 0.9);
      g.moveTo(cx - s * 0.75, cy + s * 0.75); g.lineTo(cx + s * 0.75, cy + s * 0.75);
    } else if (mode === 1) {
      g.moveTo(cx - s * 0.85, cy - s * 0.75); g.lineTo(cx + s * 0.85, cy - s * 0.75);
      g.lineTo(cx + s * 0.55, cy + s * 0.85);
      g.moveTo(cx - s * 0.7, cy - s * 0.1); g.lineTo(cx + s * 0.65, cy - s * 0.1);
    } else if (mode === 2) {
      g.rect(cx - s * 0.75, cy - s * 0.75, s * 1.5, s * 1.3);
      g.moveTo(cx - s * 0.75, cy - s * 0.1); g.lineTo(cx + s * 0.75, cy - s * 0.1);
      g.moveTo(cx, cy - s * 0.95); g.lineTo(cx, cy + s * 0.9);
    } else if (mode === 3) {
      g.moveTo(cx - s * 0.8, cy - s * 0.75); g.lineTo(cx + s * 0.8, cy - s * 0.75);
      g.moveTo(cx, cy - s * 0.75); g.lineTo(cx - s * 0.4, cy + s * 0.85);
      g.moveTo(cx + s * 0.15, cy - s * 0.1); g.lineTo(cx + s * 0.85, cy + s * 0.85);
    } else if (mode === 4) {
      g.moveTo(cx - s * 0.75, cy - s * 0.7); g.lineTo(cx + s * 0.75, cy - s * 0.7);
      g.moveTo(cx - s * 0.75, cy + s * 0.7); g.lineTo(cx + s * 0.75, cy + s * 0.7);
      g.moveTo(cx - s * 0.45, cy - s * 0.7); g.lineTo(cx - s * 0.45, cy + s * 0.7);
      g.moveTo(cx + s * 0.45, cy - s * 0.7); g.lineTo(cx + s * 0.45, cy + s * 0.7);
    } else {
      g.moveTo(cx - s * 0.85, cy - s * 0.6); g.lineTo(cx + s * 0.85, cy - s * 0.6);
      g.moveTo(cx - s * 0.6, cy + s * 0.1); g.lineTo(cx + s * 0.75, cy + s * 0.1);
      g.moveTo(cx + s * 0.25, cy - s * 0.9); g.lineTo(cx + s * 0.25, cy + s * 0.85);
      g.lineTo(cx - s * 0.35, cy + s * 0.6);
    }
    g.stroke();
  }

  function signSheet(document, lowMemory) {
    const cellW = lowMemory ? 84 : 168;
    const cellH = lowMemory ? 384 : 640;
    const canvas = document.createElement("canvas");
    canvas.width = cellW * SIGNS.length;
    canvas.height = cellH;
    const g = canvas.getContext("2d");
    const readable = hasLetters(document);
    const s = cellW / 128;
    g.textAlign = "center";
    g.textBaseline = "middle";

    SIGNS.forEach(([word, color, style], i) => {
      const x = i * cellW;
      const pad = 6 * s;
      const innerW = cellW - pad * 2;
      const innerH = cellH - pad * 2;

      g.fillStyle = style === "lantern" ? "#16060d" : "#070511";
      g.fillRect(x, 0, cellW, cellH);

      if (style === "box") {
        // Backlit Kabukicho acrylic lightbox with glowing color face & crisp dark kanji.
        const grad = g.createLinearGradient(x, pad, x, cellH - pad);
        grad.addColorStop(0, color);
        grad.addColorStop(0.5, "#fff4f8");
        grad.addColorStop(1, color);
        g.fillStyle = color;
        g.fillRect(x + pad, pad, innerW, innerH);
        g.globalAlpha = 0.24;
        g.fillStyle = grad;
        g.fillRect(x + pad + 4 * s, pad + 4 * s, innerW - 8 * s, innerH - 8 * s);
        g.globalAlpha = 1;
        g.strokeStyle = "#ffffff";
        g.lineWidth = 3 * s;
        g.strokeRect(x + pad + 5 * s, pad + 5 * s, innerW - 10 * s, innerH - 10 * s);
        g.fillStyle = "#0e0618";
        g.fillRect(x + pad + 8 * s, pad + 10 * s, innerW - 16 * s, 14 * s);
        g.fillRect(x + pad + 8 * s, cellH - pad - 24 * s, innerW - 16 * s, 14 * s);
      } else if (style === "lantern") {
        // Traditional vermilion/gold izakaya vertical board with warm lantern glow.
        const glow = g.createRadialGradient(
          x + cellW / 2, cellH * 0.5, 10 * s,
          x + cellW / 2, cellH * 0.5, cellH * 0.52,
        );
        glow.addColorStop(0, color + "60");
        glow.addColorStop(1, "#10050b");
        g.fillStyle = glow;
        g.fillRect(x + pad, pad, innerW, innerH);
        g.shadowColor = color;
        g.shadowBlur = 14 * s;
        g.strokeStyle = color;
        g.lineWidth = 6 * s;
        g.strokeRect(x + pad + 6 * s, pad + 6 * s, innerW - 12 * s, innerH - 12 * s);
        g.strokeStyle = "#ffe6b0";
        g.lineWidth = 2 * s;
        g.strokeRect(x + pad + 14 * s, pad + 14 * s, innerW - 28 * s, innerH - 28 * s);
      } else if (style === "arcade") {
        // Neon arcade sign with glowing inner tube + dotted perimeter bulbs.
        const bg = g.createLinearGradient(x, 0, x, cellH);
        bg.addColorStop(0, "#0b061d");
        bg.addColorStop(0.5, "#170b30");
        bg.addColorStop(1, "#080415");
        g.fillStyle = bg;
        g.fillRect(x + pad, pad, innerW, innerH);
        g.shadowColor = color;
        g.shadowBlur = 16 * s;
        g.strokeStyle = color;
        g.lineWidth = 5 * s;
        g.strokeRect(x + pad + 8 * s, pad + 8 * s, innerW - 16 * s, innerH - 16 * s);
        g.shadowBlur = 6 * s;
        g.fillStyle = "#fff7f2";
        const dots = 12;
        for (let d = 0; d <= dots; d++) {
          const dy = pad + 16 * s + ((innerH - 32 * s) * d) / dots;
          g.fillRect(x + pad + 2 * s, dy - 2 * s, 4 * s, 4 * s);
          g.fillRect(x + cellW - pad - 6 * s, dy - 2 * s, 4 * s, 4 * s);
        }
      } else {
        // Classic double-tube Shinjuku neon box.
        g.fillStyle = "#060410";
        g.fillRect(x + pad, pad, innerW, innerH);
        g.shadowColor = color;
        g.shadowBlur = 18 * s;
        g.strokeStyle = color;
        g.lineWidth = 6 * s;
        g.strokeRect(x + pad + 7 * s, pad + 7 * s, innerW - 14 * s, innerH - 14 * s);
        g.shadowBlur = 6 * s;
        g.strokeStyle = "#fff6fc";
        g.lineWidth = 2 * s;
        g.strokeRect(x + pad + 7 * s, pad + 7 * s, innerW - 14 * s, innerH - 14 * s);
      }

      const letters = [...word];
      const marginY = style === "box" ? 40 * s : 30 * s;
      const spanY = cellH - marginY * 2;
      const step = spanY / letters.length;

      letters.forEach((letter, n) => {
        const y = marginY + step * (n + 0.5);
        const fontSize = Math.min(82 * s, step * 0.84);
        if (style === "box") {
          g.shadowColor = "#ffffff";
          g.shadowBlur = 5 * s;
          g.fillStyle = "#0c0516";
          g.strokeStyle = "#0c0516";
          if (readable) {
            g.font = `900 ${fontSize}px ${FONT}`;
            g.fillText(letter, x + cellW / 2, y, innerW * 0.78);
          } else {
            g.lineWidth = 7 * s;
            g.lineCap = "round";
            drawFallbackGlyph(g, x + cellW / 2, y, fontSize, i * 5 + n);
          }
        } else {
          const passes = [
            [color, 22 * s, 9 * s],
            [color, 10 * s, 6 * s],
            ["#fff9f4", 4 * s, 3 * s],
          ];
          for (const [fill, blur, strokeW] of passes) {
            g.fillStyle = fill;
            g.strokeStyle = fill;
            g.shadowColor = color;
            g.shadowBlur = blur;
            if (readable) {
              g.font = `900 ${fontSize}px ${FONT}`;
              g.fillText(letter, x + cellW / 2, y, innerW * 0.74);
            } else {
              g.lineWidth = strokeW;
              g.lineCap = "round";
              drawFallbackGlyph(g, x + cellW / 2, y, fontSize, i * 5 + n);
            }
          }
        }
      });
      g.shadowBlur = 0;
    });
    return canvas;
  }

  // Signs hang from front-row buildings, facing the player.
  // rows: [x, z, width, depth, height]
  function hangSigns(rows) {
    const list = [];
    rows.forEach(([x, z, w, d, h], i) => {
      if (Math.abs(x) > 22) return;
      const side = Math.sign(x);
      let low = GROUND + 4.1 + (i % 3) * 0.65;
      for (let n = 0; n < 3; n++) {
        const wide = 1.32 + ((i * 7 + n * 3) % 4) * 0.18;
        const tall = wide * (3.4 + ((i + n) % 2) * 0.45);
        if (low + tall > GROUND + h - 1.2) break;
        const cx = x - side * (w / 2 + wide / 2 + 0.3);
        if (Math.abs(cx) - wide / 2 <= 6.8) break;
        list.push({
          x: cx,
          y: low + tall / 2,
          z: z + d * 0.24 - n * 0.35,
          home: z,
          wide,
          tall,
          side,
          wallX: x - side * (w / 2),
          face: (i * 5 + n * 7) % SIGNS.length,
        });
        low += tall + 0.52;
      }
    });
    return list;
  }

  // Shared GLSL helpers: deterministic hash/noise, coupled height-aware aerial
  // perspective, and filmic highlight roll-off (luminous white-hot neon cores
  // without harsh RGB clipping, preserving deep midnight shadow detail).
  const sharedGLSL = `
    const vec3 MOON_DIR = normalize(vec3(-.12, .48, -.87));
    const vec3 TOWER_DIR = normalize(vec3(.24, .22, -.94));
    float hash(vec2 p) {
      vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float soft(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
                 mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
    }
    // Filmic ACES-like shoulder that preserves deep blacks and turns bright
    // HDR emissives (>1.0) into luminous cores without muddy shadows.
    vec3 filmic(vec3 x) {
      vec3 a = max(vec3(0.), x);
      return (a * (2.51 * a + .04)) / (a * (2.43 * a + .59) + .14);
    }
    // Height-and-azimuth coupled Tokyo rain aerial perspective: dense warm
    // magenta-plum mist hugs the canal, thinning into midnight indigo aloft.
    vec3 aerialMist(vec3 col, float dist, float worldY, float worldX) {
      float hAbove = max(0., worldY - (${GROUND.toFixed(1)}));
      float heightFactor = .34 + .66 * exp(-hAbove * .095);
      float density = smoothstep(18., 128., dist) * heightFactor;
      vec3 lowMist = mix(vec3(.058, .20, .47), vec3(.41, .092, .32), smoothstep(-16., 18., worldX));
      vec3 highMist = vec3(.04, .057, .20);
      vec3 scatter = mix(lowMist, highMist, smoothstep(2., 24., hAbove));
      return mix(col, scatter, clamp(density * .86, 0., .92));
    }
    // Coupled raindrop impact ripple gradient for wet water & asphalt puddles.
    vec2 rainRippleGrad(vec2 uv, float t) {
      vec2 grad = vec2(0.);
      for (int i = 0; i < 2; i++) {
        float layer = float(i);
        vec2 cell = uv * (1.35 + layer * .72) + vec2(layer * 5.3, layer * 2.9);
        vec2 id = floor(cell);
        vec2 center = .22 + .56 * vec2(hash(id + 3.1), hash(id + 8.7));
        vec2 d = fract(cell) - center;
        float dist = length(d);
        float phase = fract(t * (1.15 + .35 * hash(id + 1.4)) + hash(id) * 6.28);
        float radius = phase * .46;
        float ring = exp(-abs(dist - radius) * 26.) * (1. - phase) * smoothstep(.01, .08, dist);
        float wave = sin((dist - radius) * 58.) * ring;
        grad += (d / max(.01, dist)) * wave * (.65 - layer * .2);
      }
      return grad;
    }`;

  // Share the swimming motion between the koi and its glow in the clouds.
  const swim = `
    float sway(float t, float clock) {
      float flex = smoothstep(.04,1.55,t);
      return .106*sin(t*3.95+.1)-.074*t+.064*sin(clock*.53)
           + (.027+.095*flex)*cos(clock*1.18-t*5.7)
           + .022*flex*flex*sin(clock*2.36-t*8.);
    }
    float drift(float clock) {
      return .095*sin(clock*.36);
    }`;

  // Shared midnight Tokyo sky (rainclouds, moon with Mie corona, Mt. Fuji,
  // Tokyo Tower, Skytree, distant bay monorail, 3-layer skyline)
  // and rain-pocked Sumida canal with analytic ripple normal reflections.
  const backdrop = `
    varying vec3 ray, eye;
    uniform float clock, travel;
    const vec2 TOWER = vec2(.108, .0);
    const vec2 MOON = vec2(-.031, .204);
    const vec2 FUJI = vec2(-.036, .0);
    ${sharedGLSL}

    ${swim}
    vec3 tokyoTower(vec3 sky, vec2 p) {
      float dx = p.x - TOWER.x;
      float h = p.y;

      // Smooth unbounded sodium-vermilion Mie scatter halo radiating into rain mist.
      vec2 center = vec2(dx * 1.12, h - .195);
      float d2 = dot(center, center);
      float aura = (exp(-d2 * 24.) * .56 + exp(-d2 * 6.5) * .16) * smoothstep(-.02, .07, h);
      sky += vec3(.63, .075, .06) * aura;

      if (abs(dx) > .12 || h < -.01 || h > .49) return sky;

      // Tapered Eiffel curve up to h = .362, then slender broadcast mast to .445.
      float bodyH = clamp(h / .362, 0., 1.);
      float halfW = .0033 + .066 * pow(max(.0001, 1. - bodyH), 2.25);
      float ax = abs(dx);

      if (h >= .358 && h <= .445) {
        float mastW = mix(.0032, .0009, clamp((h - .358) / .087, 0., 1.));
        float mast = 1. - smoothstep(mastW * .6, mastW * 1.5, ax);
        float band = step(.5, fract(h * 46.));
        vec3 col = mix(vec3(1.45, .42, .20), vec3(1.55, 1.38, 1.22), band);
        sky = mix(sky, col, mast * .95);
      }

      // Red aviation beacon pulsing at the spire tip with HDR core.
      float tip = length(vec2(dx, h - .445));
      float pulse = .60 + .40 * sin(clock * 2.8);
      sky += vec3(1.8, .32, .22) * (1.25 * exp(-tip * 300.) + .40 * exp(-tip * 44.)) * pulse;

      if (h > .0 && h < .363 && ax < halfW + .004) {
        float archR = length(vec2(dx * 1.18, h * 1.12));
        float inArch = 1. - smoothstep(.031, .035, archR);
        float inside = (1. - smoothstep(halfW - .002, halfW + .0015, ax)) * (1. - inArch);

        float leg = 1. - smoothstep(.0014, .0036, abs(ax - halfW * .88));
        float innerLeg = (1. - smoothstep(.001, .0024, abs(ax - halfW * .42))) * smoothstep(.024, .04, halfW);
        float u = dx / max(.004, halfW);
        float tierY = h * 46.;
        float crossA = abs(fract(u * 1.35 + tierY * .55) - .5);
        float crossB = abs(fract(u * 1.35 - tierY * .55) - .5);
        float horiz = abs(fract(tierY * .55) - .5);
        float truss = max(1. - smoothstep(.04, .13, min(crossA, crossB)),
                          (1. - smoothstep(.03, .10, horiz)) * .85);
        float steel = clamp(max(max(leg, innerLeg * .82), truss * .80) * inside, 0., 1.);

        float stripe = floor(h * 19.5);
        float isWhite = step(.5, mod(stripe, 2.)) * step(.045, h);
        vec3 litSteel = mix(vec3(1.72, .19, .022), vec3(1.72, .82, .36), isWhite);
        // Upward floodlights intensely brighten the structure near both observation decks.
        litSteel *= .80 + .55 * exp(-abs(h - .155) * 13.) + .45 * exp(-abs(h - .288) * 18.);
        sky = mix(sky, vec3(.032, .014, .064), inside * .77);
        sky = mix(sky, litSteel, steel * smoothstep(.0, .035, h));
      }

      // Main Deck (h ~ .154) and Top Deck (h ~ .288) with warm HDR panoramic windows.
      for (int k = 0; k < 2; k++) {
        float dy = h - (k == 0 ? .154 : .288);
        float dw = k == 0 ? .024 : .011;
        float dh = k == 0 ? .0098 : .0064;
        if (abs(dy) < dh + .004 && ax < dw + .004) {
          float deck = (1. - smoothstep(dw - .0015, dw + .0015, ax))
                     * (1. - smoothstep(dh - .0012, dh + .0012, abs(dy)));
          float win = (1. - smoothstep(dh * .42, dh * .55, abs(dy)))
                    * step(.24, fract(dx * 320.));
          float rim = 1. - smoothstep(dh * .68, dh * .95, abs(dy));
          vec3 dcol = vec3(.18, .06, .10);
          dcol = mix(dcol, vec3(1.85, 1.48, .88), win * .96);
          dcol += vec3(1.4, .52, .22) * (1. - rim) * .52;
          sky = mix(sky, dcol, deck);
        }
      }
      return sky;
    }

    vec3 sky(vec2 p) {
      float h = p.y;
      // Deep blue overhead, with a rose-coloured light dome above the bay.
      vec3 c = mix(vec3(.94,.16,.34), vec3(.115,.048,.265), smoothstep(.055,.28,h));
      c = mix(c, vec3(.012,.053,.18), smoothstep(.22,.38,h));
      c = mix(c, vec3(.006,.008,.052), smoothstep(.35,.68,h));
      float blue = 1. - smoothstep(-.34,.10,p.x);
      c += vec3(.018,.23,.46)*blue*exp(-abs(h-.24)*5.);
      vec2 sc = p*57.;
      float star = hash(floor(sc));
      float d = length(fract(sc)-.5);
      c += vec3(.82,.87,1.) * smoothstep(.86,.995,star) * exp(-d*22.) * smoothstep(.18,.36,h);

      // The moon rises behind Fuji. Keep its lower limb warm through the mist.
      vec2 q = (p-MOON)/.108;
      float r = length(q);
      float rim = abs(r-1.);
      c += vec3(.94,.12,.20)*(.52*exp(-rim*2.2)+.11*exp(-rim*.6));
      c += vec3(1.32,.46,.21)*.54*exp(-rim*16.);
      if (r < 1.02) {
        float m = .56*soft(q*3.+5.1)+.28*soft(q*8.4)+.16*soft(q*22.);
        vec3 disc = mix(vec3(1.37,.17,.14),vec3(2.45,1.57,.95),smoothstep(-.63,.96,q.y));
        disc *= .74+.44*m-.27*smoothstep(.62,.76,m);
        disc += vec3(1.6,1.25,.79)*exp(-rim*35.);
        c = mix(c,disc,1.-smoothstep(.987,1.008,r));
      }

      // Moonlit, wind-sheared clouds. The blue rim on the left separates
      // the fins from the dark rooftops even on narrow portrait screens.
      vec2 uv = vec2(p.x*5.+clock*.029,h*34.+p.x*.97);
      uv.y += soft(uv*.54)*1.6;
      float cl = .55*soft(uv)+.30*soft(uv*2.5)+.15*soft(uv*5.);
      #ifndef COMPACT
        cl += .065*(soft(uv*11.-clock*.045)-.5);
      #endif
      float veil = smoothstep(.51,.76,cl)*smoothstep(.08,.2,h)*(1.-smoothstep(.48,.83,h));
      vec3 vapour = mix(vec3(.28,.038,.175),vec3(.016,.19,.38),blue);
      vapour += vec3(1.2,.24,.19)*exp(-rim*1.62);
      c = mix(c,vapour,veil*(.25+.64*smoothstep(.81,1.35,r)));
      c += vec3(.54,.27,.38)*exp(-abs(cl-.6)*27.)*veil*exp(-rim*1.1);
      // Small gold embers drifting above the water and behind the koi.
      vec2 cell = vec2(p.x*21.+clock*.15,h*19.-clock*.31);
      float seed = hash(floor(cell));
      vec2 mote = fract(cell)-.5+.25*sin(seed*53.+clock*.64);
      c += vec3(1.65,.44,.08)*exp(-length(mote)*18.)*smoothstep(.78,.99,seed)*smoothstep(.15,.35,h);

      // A diffuse reflection of the koi in the rain haze, following its spine.
      vec2 fish = (p-vec2(.0183,.362))/.219;
      float along = drift(clock)-fish.x;
      float spine = sway(along,clock);
      float halo = exp(-abs(fish.y-spine)*6.) * smoothstep(-.26,.19,along)
                 * (1.-smoothstep(1.24,1.89,along));
      c += vec3(1.,.205,.045)*halo*.68;
      // A few pinpoint highlights in the wake, with a soft falloff between them.
      if (along > .6 && along < 2.55) {
        vec2 trail = vec2(along*12.-clock*1.74, (fish.y-spine)*9.);
        vec2 centre = fract(trail)-.5;
        float flicker = hash(floor(trail));
        float light = exp(-abs(fish.y-spine)*3.)*smoothstep(.6,1.2,along)
                    * (1.-smoothstep(1.6,2.55,along));
        c += vec3(1.8,.69,.11)*light*smoothstep(.53,.89,flicker)*exp(-length(centre)*7.);
      }
      // Snow runs down radial gullies. A second, closer ridge masks the
      // base so the mountain stays distinct from the lower city silhouettes.
      float x = p.x-FUJI.x;
      if (abs(x)<.34 && h<.21) {
        float rise = .19*exp(-pow(max(.0001,abs(x)/.139),1.24));
        float top = min(rise,.172+.0025*sin(x*187.)+.0016*sin(x*320.));
        top += (soft(vec2(x*139.,2.))-.5)*.004;
        float ravine = x / max(.033,.202-h);
        float gullies = soft(vec2(ravine*5.5,h*13.))*.57 + soft(vec2(ravine*17.,h*43.))*.43;
        float shade = smoothstep(-.085,.066,x+.049*(gullies-.5));
        vec3 stone = mix(vec3(.12,.13,.35),vec3(.018,.021,.11),shade)*(.6+gullies);
        vec3 snow = mix(vec3(1.3,.66,.70),vec3(.17,.19,.47),shade);
        float cap = smoothstep(.133,.154,h+.06*(gullies-.5));
        stone = mix(stone,snow*(.25+gullies),cap);
        stone += vec3(.88,.32,.28)*exp(-abs(h-top)*486.);
        stone = mix(vec3(.59,.12,.34),stone,smoothstep(.018,.115,h));
        float scarf=soft(vec2(x*14.+clock*.052,h*95.));
        stone=mix(stone,vec3(.67,.27,.52),.44*scarf*exp(-abs(h-.105)*76.));
        c = mix(c,stone,1.-smoothstep(top-.001,top+.001,h));
        float foot = .044+.03*soft(vec2(p.x*20.,4.))+.014*soft(vec2(p.x*61.,9.));
        c = mix(c,vec3(.165,.062,.244),1.-smoothstep(foot-.002,foot,h));
      }

      // Distant Tokyo Skytree needle on the far left horizon (wide landscape accent).
      float sx = abs(p.x + .42);
      if (sx < .03 && h > .0 && h < .38) {
        float sw = .0014 + .011 * pow(max(.0001, 1. - h / .35), 1.9);
        float spire = 1. - smoothstep(sw * .6, sw * 1.4, sx);
        float deckA = (1. - smoothstep(.005, .007, sx)) * (1. - smoothstep(.003, .005, abs(h - .185)));
        float deckB = (1. - smoothstep(.0035, .005, sx)) * (1. - smoothstep(.002, .0035, abs(h - .248)));
        vec3 skyCol = vec3(.14, .22, .40) + vec3(.28, 1.15, 1.45) * (.52 * deckA + .78 * deckB + .28 * smoothstep(.12, .33, h));
        c = mix(c, skyCol, max(spire * .78, max(deckA, deckB)));
        float sTip = length(vec2(p.x + .42, h - .355));
        c += vec3(1.5, .28, .22) * exp(-sTip * 210.) * (.55 + .45 * sin(clock * 2.4 + 1.8));
      }

      // Tokyo Tower on the right bank.
      c = tokyoTower(c, p);

      // Three distant Tokyo skyline layers with tiny illuminated windows, aviation dots & far monorail.
      if (h < .145) {
        float valley = smoothstep(.045, .26, abs(p.x));
        for (int i = 0; i < 3; i++) {
          float layer = float(i);
          float scale = 58. - layer * 16.;
          vec2 blk = vec2(p.x * scale + layer * 13.7, layer);
          float k = hash(floor(blk));
          float u = fract(blk.x);
          float roof = .010 + (.024 + .058 * valley) * k * (1. - layer * .16);
          roof += .010 * step(.78, k) * step(abs(u - .5), .24);
          float mask = 1. - smoothstep(roof - .0012, roof + .0012, h);
          vec3 bcol = mix(vec3(.22, .095, .28), vec3(.048, .035, .13), layer * .48);
          vec2 wgrid = vec2(p.x * (scale * 5.), h * 260.);
          float wlit = step(.72, hash(floor(wgrid) + layer * 19.))
                     * step(.25, fract(wgrid.x)) * step(.3, fract(wgrid.y))
                     * smoothstep(.007, .022, roof - h);
          vec3 wcol = mix(vec3(1.3, .92, .56), vec3(.38, 1.15, 1.4), step(.68, hash(floor(wgrid) + 7.)));
          wcol = mix(wcol, vec3(1.35, .42, .85), step(.84, hash(floor(wgrid) + 31.)));
          bcol += wcol * wlit * (.18 + .24 * layer);
          bcol = mix(vec3(.42, .16, .38), bcol, smoothstep(.0, .052, h));
          c = mix(c, bcol, mask);
          if (k > .80) {
            float blink = .5 + .5 * sin(clock * 2.5 + k * 25.);
            vec2 tip = vec2((floor(blk.x) + .5 - layer * 13.7) / scale, roof + .005);
            c += vec3(1.5, .24, .20) * exp(-length(p - tip) * 340.) * blink * .78;
          }
        }
        // Subtle elevated Yurikamome / bay monorail train gliding along the far horizon bridge.
        float bridge = exp(-abs(h - .017) * 420.) * smoothstep(.03, .14, abs(p.x));
        float trainPos = fract(p.x * .65 - clock * .055);
        float cars = smoothstep(.42, .44, trainPos) * (1. - smoothstep(.53, .55, trainPos))
                   * step(.15, fract(trainPos * 55.));
        c += vec3(1.35, .95, .64) * bridge * cars * .95;
      }
      return c;
    }

    vec3 wetGround(vec2 p) {
      float h = -p.y;
      float range = (eye.y - (${GROUND.toFixed(1)})) / max(.022, h);
      vec2 uv = vec2(eye.x + p.x * range, range);
      float along = range - eye.z + travel;

      // Coupled wind-driven canal swell + analytic raindrop impact ripple normals!
      float t = clock * .62;
      vec2 wave = vec2(uv.x * 1.12 - t * .22, uv.y * 4.6);
      float swell = soft(wave * .28 + vec2(0., t * .42));
      float ripple = soft(wave + vec2(t * .32, 1.9 * swell)) - .5;
      vec2 dropGrad = vec2(0.);
      #ifndef COMPACT
        ripple += (soft(wave * 2.9 - vec2(t * .55, -t * .38)) - .5) * .42;
        dropGrad = rainRippleGrad(vec2(uv.x * .95, along * .35), clock)
                 * smoothstep(.035, .18, h) * (1. - smoothstep(.45, .82, h));
      #endif
      // Horizon-barcode suppression: fade high-frequency wave slope smoothly near h = 0.
      float cut = smoothstep(.024, .17, h);
      ripple *= cut;
      float chop = (swell - .5) * cut;
      float slopeX = ripple * .09 + chop * .038 + dropGrad.x * .028;

      // Fresnel grazing reflectance on dark midnight water.
      float fresnel = .18 + .82 * pow(max(.0001, 1. - clamp(h * 1.35, 0., 1.)), 3.2);
      vec3 deepWater = mix(vec3(.028, .042, .12), vec3(.009, .012, .038), smoothstep(.10, .62, h));
      vec3 skyRef = mix(vec3(.22, .11, .34), vec3(.032, .048, .17), smoothstep(.0, .28, h + ripple * .05));
      vec3 c = mix(deepWater, skyRef, fresnel * .85);
      c *= 1. + ripple * .42 + chop * .18;
      // Raindrop ring specular highlights catching moonlight & neon sky!
      c += vec3(.42, .56, .95) * length(dropGrad) * .55;

      // Shimmering HDR reflection column of Tokyo Tower's orange-coral light in the canal.
      float towerRef = abs(p.x - TOWER.x + slopeX);
      float towerW = .016 + h * .070;
      float towerPath = exp(-towerRef / towerW) * (1. - smoothstep(.10, .48, h));
      c += vec3(1.55, .44, .20) * towerPath * (.42 + .65 * max(0., ripple + .25));

      // Moonlight glints near the centre of the canal.
      float moonRef = abs(p.x - MOON.x + slopeX * 1.15);
      float moonPath = exp(-moonRef / (.022 + h * .082)) * (1. - smoothstep(.14, .54, h));
      c += vec3(1.42, .32, .24) * moonPath * (.26 + .52 * max(0., ripple + .2));

      // Phase-locked neon waterfront reflections streaking from both embankments into the canal.
      float side = abs(uv.x);
      float quay = along + (p.x < 0. ? 7. : 0.) + 1.8 * ripple + dropGrad.y * .9;
      float blockPhase = fract(quay / 14.);
      float bankGlow = smoothstep(2.2, 9.5, side + 2.8 * ripple) * smoothstep(.022, .14, h);
      float colourPick = hash(vec2(mod(floor(quay / 14.), 12.), p.x < 0. ? 3. : 9.));
      vec3 neonCol = mix(vec3(1.45, .28, .74), vec3(.16, 1.18, 1.45), step(.40, colourPick));
      neonCol = mix(neonCol, vec3(1.45, .82, .22), step(.74, colourPick));
      c += neonCol * bankGlow * (.16 + .82 * smoothstep(.12, .52, ripple + .22 * chop)
          + .38 * exp(-22. * abs(blockPhase - .35)));

      // Soft humid neon canal mist hugging the far horizon waterline.
      c += vec3(.30, .089, .29) * exp(-h * 20.) * .48;

      // Subtle darker center trough directly beneath the rail for crisp obstacle readability.
      c *= .66 + .34 * smoothstep(0., 5.2, side);
      return c;
    }

    void main() {
      vec2 p = ray.xy / max(.01, -ray.z);
      vec3 c = p.y >= 0. ? sky(p) : wetGround(p);
      // Outer upper corners darken gently behind the flight HUD.
      c *= 1. - .18 * smoothstep(.48, .96, length(p));
      c = filmic(c);
      gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - .5) / 255., 1.);
    }`;

  // The compact tier is fill-rate bound, not just triangle bound. Retain the
  // moon, Fuji, tower, city silhouette and reflected neon with fewer per-pixel
  // noise samples and no detailed ripple normals or moving sky embellishments.
  const compactBackdrop = `
    varying vec3 ray, eye;
    uniform float clock, travel;
    ${sharedGLSL}
    const vec2 TOWER = vec2(.108, .0);
    const vec2 MOON = vec2(-.031, .204);
    const vec2 FUJI = vec2(-.036, .0);
    // Same horizon coordinates and tapered tower silhouette as the full scene.
    vec3 skyline(vec3 c, vec2 p) {
      float h = p.y, dx = p.x - TOWER.x;
      float bodyH = clamp(h / .362, 0., 1.);
      float halfW = .0033 + .066 * (1.-bodyH)*(1.-bodyH);
      float ax = abs(dx);
      float aura = 1.-smoothstep(.0,.22,length(vec2(dx,h-.195)));
      c += vec3(.43,.065,.045)*aura*aura;
      if (h >= .0 && h < .363 && ax < halfW + .004) {
        float arch = 1.-smoothstep(.031,.035,length(vec2(dx*1.18,h*1.12)));
        float inside = (1.-smoothstep(max(.0,halfW-.002),halfW+.002,ax))*(1.-arch);
        float leg = 1.-smoothstep(.0014,.0038,abs(ax-halfW*.88));
        float u = dx / max(.004,halfW), tier = h*25.;
        float crossbar = 1.-smoothstep(.045,.16, min(abs(fract(u*.68+tier)-.5),abs(fract(u*.68-tier)-.5)));
        vec3 steel = mix(vec3(1.5,.18,.035),vec3(1.65,.72,.32),step(.5,mod(floor(h*19.5),2.)));
        c = mix(c,vec3(.032,.014,.064),inside*.77);
        c = mix(c,steel,max(leg,crossbar*.70)*inside);
      }
      if (h >= .358 && h <= .445) {
        float mastW = mix(.0032,.0009,clamp((h-.358)/.087,0.,1.));
        c = mix(c,vec3(1.55,.56,.24),1.-smoothstep(mastW*.6,mastW*1.5,ax));
      }
      float deckA = (1.-smoothstep(.022,.025,ax))*(1.-smoothstep(.006,.01,abs(h-.154)));
      float deckB = (1.-smoothstep(.009,.012,ax))*(1.-smoothstep(.004,.007,abs(h-.288)));
      c = mix(c,vec3(1.72,.87,.42),max(deckA,deckB));
      return c;
    }
    void main() {
      vec2 p = ray.xy / max(.01,-ray.z);
      float h = p.y;
      vec3 c;
      if (h >= 0.) {
        c = mix(vec3(.94,.16,.34),vec3(.115,.048,.265),smoothstep(.055,.28,h));
        c = mix(c,vec3(.012,.053,.18),smoothstep(.22,.38,h));
        c = mix(c,vec3(.006,.008,.052),smoothstep(.35,.68,h));
        float blue = 1.-smoothstep(-.34,.10,p.x);
        c += vec3(.018,.23,.46)*blue*(1.-smoothstep(.0,.40,abs(h-.24)));
        vec2 q = (p-MOON)/.108;
        float r = length(q), rim = abs(r-1.);
        float glow = 1.-smoothstep(.0,.65,rim);
        c += vec3(.92,.22,.14)*glow*glow*.70;
        if (r < 1.015) {
          vec3 disc = mix(vec3(1.37,.17,.14),vec3(2.45,1.57,.95),smoothstep(-.63,.96,q.y));
          c = mix(c,disc*(.86+.22*soft(q*4.5+5.1)),1.-smoothstep(.987,1.008,r));
        }
        vec2 uv = vec2(p.x*5.+clock*.015,h*29.+p.x*.97);
        float cloud = soft(uv);
        float veil = smoothstep(.54,.80,cloud)*smoothstep(.08,.2,h)*(1.-smoothstep(.48,.83,h));
        c = mix(c,mix(vec3(.42,.065,.22),vec3(.026,.19,.38),blue),veil*.58);
        float x = p.x-FUJI.x;
        if (abs(x)<.34 && h<.21) {
          float slope = abs(x)/.139;
          float top = min(.19/(1.+slope*slope*2.1),.173);
          vec3 stone = mix(vec3(.18,.13,.32),vec3(.035,.025,.11),smoothstep(-.095,.065,x));
          vec3 snow = mix(vec3(.87,.44,.54),vec3(.17,.19,.47),smoothstep(-.05,.065,x));
          float ridge=soft(vec2(x*7./max(.03,.21-h),h*12.));
          stone = mix(stone,snow,smoothstep(.12,.154,h+.052*(ridge-.5)))*(.66+.69*ridge);
          stone += vec3(.28,.11,.17)*exp(-abs(h-.086)*42.);
          c = mix(c,stone,1.-smoothstep(top-.002,top+.0015,h));
        }
        if (h < .145) {
          // One broad dark skyline layer with lit windows, rather than three.
          float valley = smoothstep(.045,.26,abs(p.x));
          vec2 blk = vec2(p.x*58.,0.);
          float k = hash(floor(blk));
          float roof = .012+(.030+.065*valley)*k;
          vec2 wgrid = vec2(p.x*290.,h*260.);
          float wlit = step(.76,hash(floor(wgrid)))*step(.25,fract(wgrid.x))*step(.3,fract(wgrid.y));
          vec3 buildings = vec3(.067,.029,.13)+vec3(.9,.51,.4)*wlit*.32;
          c = mix(c,buildings,1.-smoothstep(roof-.0012,roof+.0012,h));
        }
        c = skyline(c,p);
      } else {
        h = -h;
        float range = (eye.y - (${GROUND.toFixed(1)}))/max(.022,h);
        float waterX = eye.x+p.x*range;
        float along = range-eye.z+travel;
        float raindrop=soft(vec2(waterX*1.2,along*3.-clock*.62));
        float wave = .62*sin(along*2.2-clock*1.7+waterX*.64)+.76*(raindrop-.5);
        float cut = smoothstep(.024,.17,h);
        float ripple = wave*cut*.038;
        float fade = 1.-smoothstep(.14,.54,h);
        c = mix(vec3(.22,.11,.34),vec3(.009,.012,.038),smoothstep(.0,.48,h));
        float towerPath = 1.-smoothstep(.008,.041+h*.10,abs(p.x-TOWER.x+ripple));
        float moonPath = 1.-smoothstep(.008,.055+h*.09,abs(p.x-MOON.x+ripple));
        c += (vec3(1.10,.31,.14)*towerPath+vec3(.81,.20,.16)*moonPath)*fade*(.48+.30*wave);
        float bank = smoothstep(2.2,9.5,abs(waterX))*smoothstep(.022,.14,h);
        vec3 neon = mix(vec3(.96,.18,.54),vec3(.12,.84,1.12),step(.5,fract((along+(p.x<0.?7.:0.))/28.)));
        c += neon*bank*(.08+.5*wave*wave+.27*smoothstep(.58,.8,raindrop));
        c *= .66+.34*smoothstep(0.,5.2,abs(waterX));
      }
      c *= 1.-.18*smoothstep(.48,.96,length(p));
      gl_FragColor = vec4(filmic(c),1.);
    }`;

  // Shared vertex transform with real surface normals for the Tokyo canyon & mirror.
  const cityVertex = `
    attribute vec3 tint;
    attribute vec2 tag;
    uniform float travel;
    varying vec3 colour, place, norm, eyeVec;
    varying vec2 st;
    varying float kind, depth, distanceToWrap;
    void main() {
      vec3 p = position;
      distanceToWrap = mod(tag.x + travel + 132., ${LOOP}.0);
      p.z += distanceToWrap - 132. - tag.x;
      st = uv;
      kind = tag.y;
      depth = -p.z;
      place = p;
      norm = normal;
      #ifdef MIRROR
        p.y = 2. * (${GROUND.toFixed(1)}) - p.y;
      #endif
      colour = tint;
      vec4 mv = modelViewMatrix * vec4(p, 1.);
      eyeVec = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`;

  const cityFragment = `
    uniform sampler2D petals;
    varying vec3 colour, place, norm, eyeVec;
    varying vec2 st;
    varying float kind, depth, distanceToWrap;
    uniform float clock;
    ${sharedGLSL}

    // Wet dielectric lighting: cool silver moonlight key + warm Tokyo Tower rim
    // + Fresnel rain-wet sky sheen + contact AO near deck & waterline.
    vec3 wetLight(vec3 albedo, vec3 n, vec3 V, float wetness) {
      float moonDiff = max(0., dot(n, MOON_DIR));
      float towerDiff = max(0., dot(n, TOWER_DIR));
      float skyFill = .5 + .5 * n.y;
      vec3 H = normalize(MOON_DIR + V);
      float spec = pow(max(.0001, dot(n, H)), mix(18., 56., wetness));
      float fres = pow(max(.0001, 1. - abs(dot(n, V))), 3.5);
      // Contact AO darkening where walls meet the promenade deck (GROUND + 0.72).
      float deckH = max(0., place.y - (${(GROUND + 0.72).toFixed(2)}));
      float contactAO = .62 + .38 * smoothstep(0., 1.8, deckH);
      vec3 lit = albedo * (vec3(.24, .22, .38) * skyFill + vec3(.58, .66, .92) * moonDiff * .62
               + vec3(.62, .22, .38) * towerDiff * .36) * contactAO;
      // Wet rain-glaze reflections of moonlight and humid magenta/cyan street glow.
      lit += vec3(.62, .74, 1.05) * spec * wetness * .42;
      lit += mix(vec3(.16, .62, .92), vec3(.88, .24, .58), step(0., place.x)) * fres * wetness * .36;
      return lit;
    }

    vec3 towerFacade(vec3 base, vec3 n, vec3 V) {
      vec2 pane = fract(st);
      vec2 box = abs(pane - .5);
      float aa = clamp(depth * .0022, .012, .16);
      float win = (1. - smoothstep(.33 - aa, .37 + aa, box.x))
                * (1. - smoothstep(.24 - aa, .28 + aa, box.y));
      vec2 cell = floor(st);
      float bSeed = floor(base.r * 97. + base.b * 41.);
      float floorSeed = hash(vec2(cell.y, bSeed));
      float room = hash(cell + bSeed * .37);
      float office = hash(floor(cell / vec2(3., 1.)) + 13.);
      float lit = step(.60, office * .55 + floorSeed * .45) * step(.26, room);
      lit = max(lit, step(.95, room));
      float service = step(mod(cell.y + floor(base.g * 19.), 11.), .55);
      lit *= 1. - service;

      // Rain-slicked dark architectural glass with crisp Fresnel sky reflection.
      float fres = pow(max(.0001, 1. - abs(dot(n, V))), 3.2);
      vec3 skyTint = mix(vec3(.04, .05, .14), vec3(.099, .076, .256), smoothstep(.0, 1., pane.y));
      vec3 darkGlass = skyTint * (.7 + .9 * fres);

      // Authentic HDR Tokyo interiors: warm tungsten, soft office daylight & occasional neon lounge.
      vec3 warmRoom = mix(vec3(1.42, .80, .38), vec3(1.52, 1.32, .96), room);
      vec3 accentRoom = mix(vec3(.24, 1.25, 1.55), vec3(1.48, .40, .92), step(.50, floorSeed));
      vec3 litCol = mix(warmRoom, accentRoom, step(.76, hash(vec2(floor(cell.y / 3.), 17.))));
      litCol *= (.54 + .46 * smoothstep(.1, .85, pane.y)) * (.80 + .20 * step(.06, box.x));

      vec3 wall = wetLight(base * 1.45, n, V, .62);
      wall *= 1. - .38 * smoothstep(.84, .94, pane.y);
      // Rainwater drip streaks running down dark concrete piers.
      float streak = smoothstep(.76, .95, hash(vec2(floor(st.x * 3.), 3.)));
      wall += vec3(.14, .20, .36) * streak * .24;
      wall = mix(wall, mix(darkGlass, litCol, lit), win);

      // Subtle architectural diagonal exoskeleton bracing on cyber-glass towers (kind ~ 2).
      if (kind > 1.5 && base.b > .20) {
        float diagA = abs(fract((st.x + st.y) * .25) - .5);
        float diagB = abs(fract((st.x - st.y) * .25) - .5);
        float brace = 1. - smoothstep(.015, .042, min(diagA, diagB));
        wall = mix(wall, wetLight(vec3(.16, .18, .32), n, V, .85), brace * .65);
      }

      // Slim HDR neon cornice/ribbon lines + local bounced wall spill around the tube!
      vec3 neon = kind < 1.5 ? vec3(1.55, .32, .82) : vec3(.16, 1.28, 1.55);
      float band = abs(fract(st.y / 6.) - .03);
      wall += neon * (.34 * exp(-12. * band) + .85 * (1. - smoothstep(.004, .016, band))) * .52;

      // Local practical light bounce from streetlamps, signs and storefronts below!
      float lowBounce = exp(-max(st.y, 0.) * .24);
      vec3 streetSpill = mix(vec3(.78, .22, .48), vec3(.16, .62, .86), kind - 1.);
      float lampSpill = exp(-abs(fract((place.z + 7.) / 7.) - .5) * 4.5) * exp(-max(st.y, 0.) * .38);
      wall += streetSpill * lowBounce * .38 + vec3(.82, .48, .22) * lampSpill * .26;
      return wall;
    }

    vec3 shrineSurface(vec3 base, vec3 n, vec3 V) {
      if (base.r > .65) {
        vec2 g = fract(st * vec2(1.4, 1.35));
        vec2 b = abs(g - .5);
        float wood = max(step(.41, b.x), step(.40, b.y));
        float fine = max(step(.46, abs(fract(st.x * 2.8) - .5)), step(.46, abs(fract(st.y * 2.7) - .5)));
        // Eave soffit shadow darkens the top edge under the overhanging curved roof.
        float eaveAO = .68 + .32 * (1. - smoothstep(.62, .95, fract(st.y * .28)));
        float warmV = .65 + .35 * (1. - abs(fract(st.y * .32) - .5) * 1.4);
        vec3 paper = mix(vec3(1.15, .52, .22), vec3(1.52, 1.12, .56), clamp(warmV, 0., 1.));
        paper *= (.84 + .16 * (1. - length(g - .5))) * eaveAO;
        return mix(paper, vec3(.10, .04, .06), clamp(wood * .90 + fine * .45, 0., 1.));
      }
      // Wet curved slate-blue kawara roof tiles with moonlit specular ridge sheen!
      float rib = .5 + .5 * sin(st.x * 46.);
      float wet = pow(max(.0001, rib), 5.);
      vec3 roof = wetLight(base * 1.5, n, V, .88);
      return roof * (.70 + .35 * rib) + vec3(.38, .48, .86) * wet * .44;
    }

    vec3 storefront(vec3 base) {
      float curtain = step(.56, st.y);
      float panel = fract(st.x * 4.);
      float slit = smoothstep(.04, .09, abs(panel - .5));
      float crest = 1. - smoothstep(.14, .18, length(vec2(panel - .5, (st.y - .76) * 2.2)));
      vec3 interior = base * (1.35 + .28 * sin(st.x * 12.)) * (.72 + .34 * (1. - st.y));
      vec3 noren = mix(vec3(.08, .07, .20), base * .35, .45);
      noren = mix(noren, vec3(1.25, 1.18, 1.05), crest * .82);
      vec3 c = mix(interior, noren, curtain * slit);
      float frame = step(.46, abs(fract(st.x * 2.) - .5));
      return mix(c, vec3(.06, .04, .11), frame * .80);
    }

    vec3 lantern(vec3 base) {
      float y = st.y;
      float cap = step(.84, y) + step(y, .16);
      float width = .48-.44*pow(abs(2.*y-1.),4.);
      if (abs(st.x-.5)>max(.32,width)) discard;
      float ribs = .83 + .17 * cos(y * 38.);
      float dy = (y - .5) * 3.0;
      float center = exp(-dy * dy);
      vec3 glow = base * ribs * (1.42 + .78 * center) + vec3(1.48, .71, .16) * center * .53;
      // Gold filigree circles around the paper lanterns.
      float seal=abs(length((st-.5)*vec2(1.,1.5))-.226);
      glow=mix(glow,vec3(1.48,.82,.24),1.-smoothstep(.012,.044,seal));
      return mix(glow, vec3(.07, .04, .09), clamp(cap, 0., 1.));
    }

    vec3 billboard(vec3 base) {
      vec2 q = st;
      float border = step(.04, q.x) * step(q.x, .96) * step(.06, q.y) * step(q.y, .94);
      float led = (.86 + .14 * sin(q.y * 96. - clock * 8.)) * (.92 + .08 * sin(q.x * 120.));
      vec2 p = (q - .5) * vec2(1.8, 1.);
      // A neon cat on alternating arcade screens.
      vec2 cat = vec2(abs(p.x),p.y+.06);
      float ear = max(abs(cat.x-.213+.11*cat.y)-.119+.36*cat.y,-cat.y+.11);
      float face = min(length(cat*vec2(.83,1.))-.234,ear);
      float ring = exp(-abs(face)*52.);
      float smile = exp(-abs(length(cat-vec2(.045,-.05))-.048)*62.)*step(cat.y,-.05);
      float wink = exp(-abs(length(cat-vec2(.115,.006))-.046)*52.)*step(.005,cat.y);
      ring += wink+smile;
      if (base.g>.65) ring = exp(-abs(length(p)-.3)*29.);
      float stripe = step(.5, fract(q.x * 6. - clock * .45)) * smoothstep(.18, .22, q.y) * (1. - smoothstep(.32, .36, q.y));
      float eq = step(q.y, .24 + .52 * hash(vec2(floor(q.x * 14. + floor(clock * 1.4)), 2.)));
      vec3 alt = mix(vec3(.20, 1.25, 1.55), vec3(1.55, .32, .82), step(.5, base.b));
      vec3 bg = mix(vec3(.05, .035, .14), base * .48, smoothstep(.0, 1., q.y));
      vec3 screen = bg*.42 + base * eq * .73*smoothstep(.32,.51,cat.x) + alt * (ring * 1.45 + stripe * .26);
      screen += vec3(1.4, 1.32, 1.4) * ring * .55;
      screen *= led;
      return mix(vec3(.05, .04, .11), screen, border);
    }

    vec3 wetPromenade(vec3 base, vec3 V) {
      // Coupled wet-asphalt & puddle system: porous damp paving vs mirror puddles
      // with analytic raindrop impact ripples reflecting streetlamps & storefronts!
      vec2 tile = fract(st * vec2(1.6, 1.4));
      float seam = step(.94, tile.x) + step(.94, tile.y);
      float puddleRaw = soft(st * vec2(.42, .36) + vec2(0., 3.1));
      float puddle = smoothstep(.38, .64, puddleRaw);
      vec2 rGrad = vec2(0.);
      #ifndef COMPACT
        rGrad = rainRippleGrad(st * vec2(.75, .42), clock) * puddle;
      #endif
      vec3 n = normalize(vec3(rGrad.x * .35, 1., rGrad.y * .35));
      float fres = pow(max(.0001, 1. - abs(dot(n, V))), 3.4);

      // Contact AO darkening right alongside building bases (st.x ~ 2.2..3.6).
      float wallAO = 1. - .42 * exp(-abs(st.x - 2.3) * 1.8);
      vec3 c = base * (.46 + .18 * (1. - clamp(seam, 0., 1.))) * wallAO;

      // Wet obsidian asphalt specular sheen on standing puddles + crisp raindrop glints.
      c += vec3(.14, .12, .28) * puddle * (.30 + .82 * fres) + vec3(.48, .64, 1.0) * length(rGrad) * .48;

      // Inverse-square warm streetlamp pools + neon storefront reflections distorted by puddle ripples!
      float lampDist = abs(fract(st.y / 7. + .25) - .5) * 7. + abs(st.x - .45) * 1.2;
      float lampPool = 1. / (1. + lampDist * lampDist * 1.25);
      float shopBounce = smoothstep(1.4, 5.2, st.x);
      vec3 neonRef = mix(vec3(.96, .18, .54), vec3(.12, .84, 1.12), step(.5, fract((st.y + rGrad.y * 2.5) / 14.)));
      c += neonRef * (.06 + .44 * puddle * (.45 + .85 * fres)) * (.38 + .62 * shopBounce);
      c += vec3(1.18, .68, .28) * lampPool * (.26 + .72 * puddle);

      // Wet asphalt traffic light streaks gliding down the outer avenue.
      float road = exp(-abs(st.x - 1.65) * 2.5);
      float streakA = pow(max(.0001, sin((st.y - clock * 18.) * .45)), 16.);
      float streakB = pow(max(.0001, sin((st.y + clock * 15.) * .42 + 2.)), 16.);
      c += vec3(1.45, .20, .24) * road * streakA * .82 + vec3(1.4, 1.12, .82) * road * streakB * .62;
      return c;
    }

    void main() {
      float fade = smoothstep(0., 18., distanceToWrap);
      if (fade <= 0.) discard;
      vec3 n = normalize(norm);
      vec3 V = normalize(eyeVec);
      vec3 c = colour;
      if (kind > 9.5) {
        vec4 flower = texture2D(petals,st);
        if (flower.a < .46) discard;
        c = flower.rgb * flower.rgb * (1.1 + .57*st.y) * colour.r;
        c += vec3(.12,.037,.18)*st.y;
      } else if (kind > 8.5) {
        // True HDR self-luminous neon tubes, kerbs, lantern cores & finials!
        c = colour * 1.72;
      } else if (kind > 7.5) {
        c = wetPromenade(c, V);
      } else if (kind > 5.5) {
        c = billboard(c);
      } else if (kind > 4.5) {
        c = lantern(c);
      } else if (kind > 3.5) {
        c = storefront(c);
      } else if (kind > 2.5) {
        c = shrineSurface(c, n, V);
      } else if (kind > .5) {
        c = towerFacade(c, n, V);
      } else {
        // Dark wet stone/steel/cedar structural trim with moonlight, Fresnel & waterline darkening.
        float wetTide = 1. - .38 * exp(-max(0., place.y - (${GROUND.toFixed(1)})) * 2.2);
        c = wetLight(c * 1.45, n, V, .70) * wetTide;
      }
      // Height-and-azimuth coupled Tokyo rain aerial perspective + filmic tone curve!
      c = aerialMist(c, depth, place.y, place.x);
      c *= 1. - .18 * (1. - smoothstep(5., 18., depth));
      c = filmic(c);
      gl_FragColor = vec4(c, fade);
    }`;

  // A compact facade keeps the window grid, lanterns, neon cornices and pink
  // blossom texture but uses inexpensive directional shading and one room hash.
  const compactCity = `
    uniform sampler2D petals;
    varying vec3 colour, place, norm, eyeVec;
    varying vec2 st;
    varying float kind, depth, distanceToWrap;
    uniform float clock;
    ${sharedGLSL}
    void main() {
      float fade = smoothstep(0.,18.,distanceToWrap);
      if (fade <= 0.) discard;
      vec3 c = colour;
      float light = .48+.35*max(0.,dot(norm,MOON_DIR))+.20*max(0.,dot(norm,TOWER_DIR));
      if (kind > 9.5) {
        vec4 flower = texture2D(petals,st);
        if (flower.a < .46) discard;
        c = flower.rgb*flower.rgb*(1.1+.57*st.y)*colour.r+vec3(.12,.037,.18)*st.y;
      } else if (kind > 8.5) {
        c *= 1.72;
      } else if (kind > 7.5) {
        vec2 tile = fract(st*vec2(1.6,1.4));
        float seam = max(step(.94,tile.x),step(.94,tile.y));
        float bank = smoothstep(1.4,5.2,st.x);
        vec3 neon = mix(vec3(.96,.18,.54),vec3(.12,.84,1.12),step(.5,fract(st.y/14.)));
        float lamp = 1.-smoothstep(.0,3.5,abs(fract(st.y/7.+.25)-.5)*7.);
        c = c*(.52-.15*seam)+neon*(.08+.22*bank)+vec3(.83,.44,.16)*lamp*.35;
      } else if (kind > 5.5) {
        // Small arcade screens still glow but do not animate per-pixel icons.
        vec2 q = st-.5;
        float border = (1.-step(.46,abs(q.x)))*(1.-step(.44,abs(q.y)));
        float ring = 1.-smoothstep(.018,.045,abs(length(q*vec2(1.7,1.))-.24));
        c = mix(vec3(.05,.04,.11),colour*.52+vec3(1.3,.69,.8)*ring,border);
      } else if (kind > 4.5) {
        float y = abs(st.y-.5);
        if (abs(st.x-.5) > .48-.31*y*y*4.) discard;
        c *= (1.2+.64*(1.-smoothstep(.0,.5,y)))*(.87+.13*cos(st.y*38.));
        c = mix(c,vec3(.07,.04,.09),step(.34,y));
      } else if (kind > 3.5) {
        c *= 1.15-.26*step(.56,st.y);
        c *= 1.-.55*step(.45,abs(fract(st.x*4.)-.5));
      } else if (kind > 2.5) {
        vec2 box = abs(fract(st*vec2(1.4,1.35))-.5);
        c = c*light*1.45*(1.-.48*max(step(.41,box.x),step(.40,box.y)));
        if (colour.r>.65) c += vec3(.45,.23,.06);
      } else if (kind > .5) {
        vec2 box = abs(fract(st)-.5);
        float aa = clamp(depth*.0022,.012,.16);
        float win = (1.-smoothstep(.33-aa,.37+aa,box.x))*(1.-smoothstep(.24-aa,.28+aa,box.y));
        float room = hash(floor(st)+floor(colour.r*97.+colour.b*41.));
        vec3 roomCol = mix(vec3(1.42,.80,.38),vec3(.24,1.15,1.35),step(.87,room));
        c = mix(c*light*1.45,mix(vec3(.045,.052,.14),roomCol,step(.66,room)),win);
        float band = abs(fract(st.y/6.)-.03);
        vec3 neon = kind<1.5 ? vec3(1.55,.32,.82) : vec3(.16,1.28,1.55);
        c += neon*(1.-smoothstep(.005,.09,band))*.46;
      } else {
        c *= light*1.35;
      }
      // Cheap azimuth and height fog avoids transcendental aerial extinction.
      float mist = smoothstep(18.,128.,depth)*(1.-.66*smoothstep(0.,24.,place.y-(${GROUND.toFixed(1)})));
      vec3 tint = mix(vec3(.058,.20,.47),vec3(.41,.092,.32),smoothstep(-16.,18.,place.x));
      c = mix(c,tint,mist*.72);
      gl_FragColor = vec4(filmic(c),fade);
    }`;

  // Wet-puddle reflection reusing the exact same city buffers below GROUND.
  const cityReflection = `
    varying vec3 colour, place;
    varying float kind, depth, distanceToWrap;
    uniform float clock;
    ${sharedGLSL}
    void main() {
      if (kind > 9.5 || (kind > 7.5 && kind < 8.5)) discard;
      float h = max(0., place.y - (${GROUND.toFixed(1)}));
      float fade = exp(-h * .19) * smoothstep(0., 18., distanceToWrap) * (1. - smoothstep(24., 118., depth));
      if (fade < .01) discard;
      float wave = soft(vec2(place.x * 1.5, h * 7.5 - place.z * .72 + clock * .95));
      float rain = soft(vec2(place.x*5.1+clock*.32,h*18.-place.z*2.));
      float ripple = smoothstep(.19, .78, wave+.39*(rain-.5));
      float strength = mix(.72, .52 * ripple, smoothstep(.08, .85, h));
      float boost = kind > 8.5 ? 1.45 : kind > 3.5 ? 1.05 : kind > .5 ? .32 : .42;
      vec3 tint = filmic(mix(vec3(.04, .035, .11), colour * 1.35, boost));
      gl_FragColor = vec4(tint, strength * fade * .78);
    }`;

  // Paint one small, deterministic spray of sakura. Transparent gaps remain
  // between the flower clusters so the neon signs show through the branches.
  function blossomMap(THREE, document, compact) {
    const canvas = document.createElement("canvas");
    const size = compact ? 128 : 256;
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.scale(size, size);
    let seed = 9247;
    function rand() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const palette = ["#451448","#832255","#c6316a","#ef5295","#ff87b7","#ffbed3","#fff3dd"];
    function dab(x, y, r, tint) {
      ctx.fillStyle = palette[tint];
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2*Math.PI);
      ctx.fill();
    }
    for (let i = 0; i < (compact ? 48 : 94); i++) {
      const a = i * 2.4, r = .39*Math.sqrt(rand());
      const x = .5+r*Math.cos(a), y = .5+r*.86*Math.sin(a);
      const tone = Math.floor(3.1*(1-y) + rand());
      dab(x, y, .068, tone);
      for (let j = 0; j < (compact ? 12 : 32); j++) {
        const b = j * 2.4, d = .095*Math.sqrt(rand());
        const dx = d*Math.cos(b), dy = d*Math.sin(b);
        const color = Math.min(6, Math.max(0, tone + Math.floor(1.4 + rand()*1.7 - dy*19)));
        dab(x+dx, y+dy, .008+.016*rand(), color);
      }
    }
    return new THREE.CanvasTexture(canvas);
  }

  // Butterfly koi. Longitudinal distance runs from the nose (0) to the
  // tail stock (1). The fins and whiskers use the same swimming spine.
  function skyKoi(THREE, clock, compact) {
    const points = [], uv = [], kinds = [], indices = [];
    function patch(rows, cols, kind, sample) {
      const first = points.length / 3;
      for (let i = 0; i <= rows; i++) {
        for (let j = 0; j <= cols; j++) {
          const u = i / rows, v = j / cols;
          points.push(...sample(u, v, i));
          uv.push(u, v);
          kinds.push(kind);
          if (!i || !j) continue;
          const n = first + i * (cols + 1) + j;
          indices.push(n-cols-2, n-cols-1, n, n-cols-2, n, n-1);
        }
      }
    }
    // Length, height radius, width radius, and centre offset.
    const body = [
      [0,0,0,-.025],[.016,.043,.045,-.018],[.047,.074,.069,-.006],
      [.102,.103,.092,.002],[.19,.132,.103,.013],[.29,.143,.11,.017],
      [.39,.147,.108,.021],[.51,.132,.094,.02],[.67,.10,.068,.013],
      [.78,.073,.054,.006],[.90,.046,.037,.002],[.99,.035,.026,0],[1.03,0,0,0],
    ];
    const pi = Math.PI;
    patch(body.length-1, compact ? 8 : 18, 0, (_, v, i) => {
      const [x, height, width, lift] = body[i];
      return [x, lift + height * Math.cos(v*2*pi), width * Math.sin(v*2*pi)];
    });
    const steps = compact ? 5 : 16;
    for (const s of [-1,1]) {
      // Flowing forked caudal lobes with a scalloped trailing edge.
      patch(steps, 6, 1, (t,v) => {
        const reach = t*(.31+.37*Math.sin(v*1.93)+.028*Math.sin(v*6.28));
        const wave = Math.sin(pi*t);
        return [.91+reach, s*(.026*v+(.25*v-.024)*t+.044*wave*v),
          s*(.04*wave+.044*t*v)];
      });
      // Pectorals and smaller pelvic fins sweep back from the belly.
      for (const [start, span, width] of [[.24,.31,.21],[.61,.205,.135]]) {
        patch(steps, 5, 2, (t,v) => {
          const curve = t*(1-.43*v*v);
          return [start+span*curve+.073*v, -.012-.059*v-width*curve*(.71+.49*v)-.023*Math.sin(t*pi),
            s*((.086-.065*start)+width*t*(1-.72*v))];
        });
      }
      // A thin, curved pair of golden barbels.
      patch(steps, 1, 3, (t,v) => [
        .015+.105*t*t-.10*Math.sin(t*pi), -.036-.196*t+.091*t*t+(v-.5)*.011,
        s*(.022+t*.117),
      ]);
    }
    patch(steps, 5, 2, (t,v) => [
      .235+t*.53+v*.14, .124-.071*t+v*(.102*Math.sin(pi*t)+.02), .022*v*Math.sin(pi*t),
    ]);
    // Silk threads extend the tips of the two caudal lobes.
    for (const sign of [-1,1]) {
      patch(steps, 1, 4, (t,v) => [
        1.32+.52*t, sign*(.10+.109*Math.sin(t*3.5)+.058*t) + (v-.5)*.014*(1-.86*t), .04*sign,
      ]);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points,3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv,2));
    geometry.setAttribute("part", new THREE.Float32BufferAttribute(kinds,1));
    geometry.setIndex(indices);
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { clock },
      vertexShader: `
        uniform float clock;
        ${swim}
        attribute float part;
        varying vec3 local;
        varying vec2 sail;
        varying float kind;
        void main() {
          kind = part;
          sail = uv;
          local = position;
          float t = position.x;
          float phase = clock*1.18-t*5.7;
          float flex = smoothstep(.04,1.55,t);
          vec3 p = position;
          p.z += (.018+.24*flex)*sin(phase);
          p.y += sway(t,clock);
          if ((part>.5 && part<2.5) || part>3.5) {
            float fin = part>3.5 ? .65+uv.x : uv.x;
            p.z += .068*fin*sin(phase+fin*2.);
            p.y += .038*fin*cos(phase+fin);
          }
          p.x = -t + drift(clock);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
        }`,
      fragmentShader: compact ? `
        varying vec3 local;
        varying vec2 sail;
        varying float kind;
        ${sharedGLSL}
        void main() {
          vec3 ivory = vec3(2.24,1.58,.86), gold = vec3(2.42,.72,.083), red = vec3(1.87,.044,.021);
          vec3 c = gold;
          if (kind < .5) {
            float y = cos(sail.y*6.283185);
            float patchiness = soft(local.xy*12.);
            c = mix(ivory,red,smoothstep(.46,.53,patchiness+.12*y));
            c *= .68+.22*y;
            c += gold*.38*abs(y);
            vec2 eye = local.xy-vec2(.096,.017);
            c = mix(c,vec3(.025,.009,.071),1.-smoothstep(.012,.025,length(eye)));
          } else if (kind < 2.5) {
            float rib = abs(cos(sail.y*22.));
            c = mix(vec3(.53,.009,.087),red,sail.x)+gold*.42*rib;
          }
          gl_FragColor = vec4(filmic(c),1.);
        }` : `
        varying vec3 local;
        varying vec2 sail;
        varying float kind;
        ${sharedGLSL}
        void main() {
          vec2 p = local.xy;
          vec3 ivory = vec3(2.24,1.58,.86);
          vec3 gold = vec3(2.42,.72,.083);
          vec3 red = vec3(1.87,.044,.021);
          vec3 ink = vec3(.024,.009,.071);
          vec3 c = gold;
          if (kind < .5) {
            float y = cos(sail.y*6.283185);
            float rim = pow(abs(y),6.);
            float patchiness = .60*soft(p*10.4)+.30*soft(p*23.7)+.10*soft(p*57.);
            float spots = smoothstep(.46,.51,patchiness+.118*y);
            float crown = 1.-smoothstep(.082,.094,length((p-vec2(.155,.102))*vec2(1.,1.1)));
            c = mix(ivory,red,max(spots,crown));
            c = mix(c,ink,smoothstep(.66,.73,patchiness)*smoothstep(.23,.32,p.x));
            // Staggered arcs shed little glints of gold along the flanks.
            vec2 grid = vec2(p.x*25.,sail.y*24.);
            grid.x += .5*mod(floor(grid.y),2.);
            float arc = abs(fract(grid.x)-.76+pow(abs(fract(grid.y)-.5),2.));
            float scales = (1.-smoothstep(.018,.14,arc))*smoothstep(.19,.30,p.x);
            c *= .53+.20*y+.22*abs(sin(sail.y*6.283185));
            c += gold*(.26*scales+1.15*rim);
            c += vec3(.068,.026,.05);
            c += ivory*.28*exp(-abs(y-.63)*8.);
            float cheek = abs(length((p-vec2(.116,.032))*vec2(1.,.76))-.106);
            c = mix(c,vec3(.4,.062,.054),.72*smoothstep(.16,.21,p.x)*(1.-smoothstep(.002,.009,cheek)));
            float mouth = abs(p.y+.03+.22*p.x);
            c = mix(c,ink,(1.-smoothstep(.002,.009,mouth))*(1.-smoothstep(.035,.068,p.x)));
            vec2 eye = p-vec2(.096,.017);
            c = mix(c,ink,1.-smoothstep(.026,.034,length(eye)));
            c = mix(c,gold,1.-smoothstep(.019,.025,length(eye)));
            c = mix(c,ink,1.-smoothstep(.012,.019,length(eye)));
            c += ivory*(1.-smoothstep(.001,.008,length(eye-vec2(-.006,.008))));
          } else if (kind < 2.5) {
            float t = sail.x;
            float v = sail.y;
            float rib = pow(abs(cos(v*22.)),8.);
            float edge = min(min(v,1.-v),1.-t);
            c = mix(vec3(.53,.009,.087),red,smoothstep(.0,.68,t));
            c += gold*(.46*rib+.93*exp(-edge*25.));
            c += ivory*smoothstep(.74,1.,t)*(.44+.48*rib);
          }
          gl_FragColor = vec4(filmic(c),1.);
        }`,
    }));
    mesh.name = "Sky koi";
    mesh.position.set(.58,13.1,-29);
    mesh.scale.setScalar(6.94);
    mesh.frustumCulled = false;
    return mesh;
  }

  function make(THREE, { lowMemory, document }) {
    const group = new THREE.Group(); // turns with the horizon
    const weather = new THREE.Group(); // falls straight down
    group.visible = weather.visible = false;

    const travel = { value: 0 },
      clock = { value: 0 },
      pace = { value: 0 },
      moved = { value: 0 };

    // 1. Procedural sky + wet Sumida canal dome.
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(135, 20, 12),
      new THREE.ShaderMaterial({
        uniforms: { travel, clock },
        defines: lowMemory ? { COMPACT: 1 } : {},
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 ray, eye;
          void main() {
            eye = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix);
            ray = position - eye;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            gl_Position.z = gl_Position.w;
          }`,
        fragmentShader: lowMemory ? compactBackdrop : backdrop,
      }),
    );
    sky.renderOrder = 2;
    group.add(sky);

    // 2. Deterministic batched 3D Tokyo streetscape + real face normals + additive blooms.
    let seed = 421,
      origin = 0;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    const pos = [],
      norm = [],
      uv = [],
      tint = [],
      tag = [],
      indices = [];
    const gPos = [],
      gUv = [],
      gTint = [],
      gTag = [],
      gIndices = [];

    function quad(a, b, c, d, colour, shade = 1, kind = 0, u0 = 0, u1 = 1, v0 = 0, v1 = 1, nOverride = null) {
      const n = pos.length / 3;
      let nx, ny, nz;
      if (nOverride) {
        [nx, ny, nz] = nOverride;
      } else {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        nx = uy * vz - uz * vy;
        ny = uz * vx - ux * vz;
        nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;
      }
      pos.push(...a, ...b, ...c, ...d);
      for (let i = 0; i < 4; i++) norm.push(nx, ny, nz);
      uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      const ch = (shift) => Math.min(255, Math.round(((colour >> shift) & 255) * shade));
      const r = ch(16),
        g = ch(8),
        bVal = ch(0);
      for (let i = 0; i < 4; i++) {
        tint.push(r, g, bVal);
        tag.push(origin, kind);
      }
      indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }

    // Additive non-depth-writing glow halo (zero depth cutouts!).
    function halo(x, y, z, size, colour, strength = 1) {
      const n = gPos.length / 3;
      gPos.push(
        x - size, y - size, z,
        x + size, y - size, z,
        x + size, y + size, z,
        x - size, y + size, z,
      );
      gUv.push(0, 0, 1, 0, 1, 1, 0, 1);
      const ch = (shift) => Math.min(255, Math.round(((colour >> shift) & 255) * strength));
      const r = ch(16),
        g = ch(8),
        bVal = ch(0);
      for (let i = 0; i < 4; i++) {
        gTint.push(r, g, bVal);
        gTag.push(origin, size);
      }
      gIndices.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }

    // Oriented front/inward/cap box with accurate outward normals and HDR-lit tag option.
    function block(x, y, z, w, h, d, colour, kind = 0, lit = false) {
      const side = Math.sign(x) || 1;
      const inner = x - side * (w / 2),
        outer = 2 * x - inner;
      const front = z + d / 2,
        back = z - d / 2,
        top = y + h;
      const floors = Math.max(1, Math.round(h / 0.92));
      const colsW = Math.max(1, Math.round(w / 0.68));
      const colsD = Math.max(1, Math.round(d / 0.68));
      const k = lit && kind === 0 ? 9 : kind;
      quad(
        [inner, y, front], [outer, y, front], [outer, top, front], [inner, top, front],
        colour, lit ? 1 : 0.86, k, 0, colsW, 0, floors, [0, 0, 1],
      );
      quad(
        [inner, y, back], [inner, y, front], [inner, top, front], [inner, top, back],
        colour, 1, k, 0, colsD, 0, floors, [-side, 0, 0],
      );
      const cap = top < 1.65 ? top : y;
      const capN = top < 1.65 ? [0, 1, 0] : [0, -1, 0];
      quad(
        [inner, cap, front], [outer, cap, front], [outer, cap, back], [inner, cap, back],
        colour, lit ? 1 : top < 1.65 ? 0.94 : 0.56, lit ? 9 : 0, 0, 1, 0, 1, capN,
      );
    }

    // Curved upturned Japanese eaves (pagoda / shrine roof tier) with sloped roof normals.
    function curvedRoof(x, y, z, w, d, height, side) {
      const steps = lowMemory ? 2 : 4;
      const underCol = 0xd84236;
      const tileCol = 0x222645;
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps,
          t1 = (i + 1) / steps;
        const flare0 = 1.0 + 0.38 * (1 - t0) + 0.18 * Math.pow(1 - t0, 2.6);
        const flare1 = 1.0 + 0.38 * (1 - t1) + 0.18 * Math.pow(1 - t1, 2.6);
        const lift0 = i === 0 ? 0.25 : 0;
        const y0 = y + height * Math.pow(t0, 0.82) + lift0;
        const y1 = y + height * Math.pow(t1, 0.82);
        const inner0 = x - side * (w * 0.5 * flare0),
          outer0 = x + side * (w * 0.5 * flare0);
        const inner1 = x - side * (w * 0.5 * flare1),
          outer1 = x + side * (w * 0.5 * flare1);
        const f0 = z + d * 0.5 * flare0,
          b0 = z - d * 0.5 * flare0;
        const f1 = z + d * 0.5 * flare1,
          b1 = z - d * 0.5 * flare1;
        quad([inner0, y0, f0], [outer0, y0, f0], [outer1, y1, f1], [inner1, y1, f1], tileCol, 0.92, 3, 0, 2.5, 0, 1, [0, 0.72, 0.69]);
        quad([inner0, y0, b0], [inner0, y0, f0], [inner1, y1, f1], [inner1, y1, b1], tileCol, 1.0, 3, 0, 2.5, 0, 1, [-side * 0.70, 0.71, 0]);
        if (i === 0) {
          quad([inner0, y0 - 0.16, f0], [outer0, y0 - 0.16, f0], [outer0, y0, f0], [inner0, y0, f0], underCol, 1, 0, 0, 1, 0, 1, [0, 0, 1]);
          quad([inner0, y0 - 0.16, b0], [inner0, y0 - 0.16, f0], [inner0, y0, f0], [inner0, y0, b0], underCol, 1, 0, 0, 1, 0, 1, [-side, 0, 0]);
        }
      }
      // Sleek dark tiled ridge spine with subtle gold ornamental end finials.
      block(x, y + height - 0.04, z, w * 0.16, 0.24, d * 0.72, 0x26203d, 0);
      for (const endZ of [-d * 0.36, d * 0.36])
        block(x, y + height + 0.16, z + endZ, 0.16, 0.16, 0.16, 0xffc66b, 0, true);
    }

    // Glowing Japanese Chochin paper lantern + warm additive aura.
    function lantern(x, y, z, col, glow = true) {
      const r = 0.22,
        h = 0.58;
      quad([x - r, y - h, z], [x + r, y - h, z], [x + r, y, z], [x - r, y, z], col, 1, 5, 0, 1, 0, 1, [0, 0, 1]);
      quad([x, y - h, z - r], [x, y - h, z + r], [x, y, z + r], [x, y, z - r], col, 1, 5, 0, 1, 0, 1, [-Math.sign(x), 0, 0]);
      if (glow && !lowMemory) halo(x, y - h * 0.5, z, 0.78, col, 0.58);
    }

    // Iconic vermilion Torii gate framing shrine entrances along the promenade!
    function toriiGate(side, x, z, y) {
      const h = 4.2,
        span = 2.6;
      const vermilion = 0xe83b2e,
        stone = 0x1e1a2e;
      // Black stone kamebara pedestals + twin vermilion pillars.
      for (const dz of [-span * 0.44, span * 0.44]) {
        block(x, y, z + dz, 0.34, 0.48, 0.34, stone, 0);
        block(x, y + 0.48, z + dz, 0.22, h - 0.48, 0.22, vermilion, 0);
      }
      // Lower nuki tie-beam + central gakuzuka nameplate plaque.
      block(x, y + h - 0.85, z, 0.24, 0.22, span * 1.24, vermilion, 0);
      block(x, y + h - 0.65, z, 0.18, 0.65, 0.36, 0x161024, 0);
      block(x - side * 0.10, y + h - 0.55, z, 0.06, 0.42, 0.24, 0xffc864, 0, true);
      halo(x - side * 0.14, y + h - 0.55, z, 0.9, 0xff9248, 0.45);
      // Curved double-lintel kasagi top beam with dark roof cap & upturned tips!
      block(x, y + h - 0.12, z, 0.32, 0.24, span * 1.38, vermilion, 0);
      block(x, y + h + 0.12, z, 0.38, 0.14, span * 1.44, 0x19182e, 0);
      for (const tipZ of [-span * 0.72, span * 0.72])
        block(x, y + h + 0.22, z + tipZ, 0.34, 0.16, 0.30, 0x19182e, 0);
    }

    // Sculpted traditional Yakatabune (Tokyo lantern pleasure boat) moored on the canal!
    function yakatabune(side, z, scale) {
      origin = z;
      const x = side * 8.15; // inner hull >= 7.25 > 6
      const w = 1.58 * scale,
        l = 6.4 * scale,
        hullH = 0.54 * scale,
        cabH = 1.15 * scale;
      // Three-section tapered curved-prow cedar hull.
      const bow = z + l * 0.54,
        midF = z + l * 0.22,
        stern = z - l * 0.48;
      const inner = x - side * (w * 0.5),
        outer = x + side * (w * 0.5);
      const bowIn = x - side * (w * 0.24),
        bowOut = x + side * (w * 0.24);
      const y0 = GROUND + 0.02,
        y1 = GROUND + hullH,
        yBow = y1 + 0.26 * scale;
      // Midship hull side + curved raised bow prow.
      quad([inner, y0, stern], [inner, y0, midF], [inner, y1, midF], [inner, y1, stern - 0.12], 0x1c1428, 1, 0, 0, 1, 0, 1, [-side, 0, 0]);
      quad([inner, y0, midF], [bowIn, y0 + 0.08, bow], [bowIn, yBow, bow + 0.28], [inner, y1, midF], 0x261a34, 1, 0, 0, 1, 0, 1, [-side * 0.85, 0.1, 0.52]);
      quad([bowIn, y0 + 0.08, bow], [bowOut, y0 + 0.08, bow], [bowOut, yBow, bow + 0.28], [bowIn, yBow, bow + 0.28], 0x322042, 0.95, 0, 0, 1, 0, 1, [0, 0.25, 0.96]);
      // Timber deck + bow railing.
      quad([inner, y1, stern], [outer, y1, stern], [outer, y1, midF], [inner, y1, midF], 0x2b1e36, 0.85, 0, 0, 1, 0, 1, [0, 1, 0]);
      if (!lowMemory) {
        block(inner + side * 0.06, y1 + 0.22, midF + 0.65, 0.07, 0.07, 1.4, 0xd84236, 0);
        // Hanging lantern right off the upturned bowsprit!
        lantern(bowIn - side * 0.08, yBow + 0.25, bow + 0.22, 0xff4638, true);
      }
      // Warm glowing shoji cabin walls.
      const cw = w * 0.82,
        cl = l * 0.58;
      block(x, y1, z - 0.22, cw, cabH, cl, 0xffbe64, 3);
      curvedRoof(x, y1 + cabH, z - 0.22, cw * 1.06, cl * 1.06, 0.56 * scale, side);
      const lCount = lowMemory ? 3 : 6;
      const lx = x - side * (cw * 0.68);
      for (let k = 0; k < lCount; k++) {
        const lz = z - 0.22 - cl * 0.44 + (cl * 0.88 * k) / (lCount - 1);
        lantern(lx, y1 + cabH + 0.10, lz, k % 2 ? 0xff4638 : 0xffbe52, k % 2 === 0);
      }
    }

    const pink = 0xff4da6,
      cyan = 0x2de2ff,
      amber = 0xffb347,
      vermilion = 0xff4638;
    const frontRows = [];

    // Lean the trunk over the promenade and split it into staggered sprays.
    // The roots, lanterns and foliage all travel with the same quay segment.
    function cherry(side, z, scale) {
      function point(x, y, d) {
        return [side*(11.74 + x*scale), GROUND+.72+y*scale, z+d*scale];
      }
      function limb(a, b, r, tip) {
        const ring = ([x,y,z], w) => [[x-w,y,z],[x,y,z+w],[x+w,y,z],[x,y,z-w]];
        const low = ring(a,r*scale), high = ring(b,tip*scale);
        for (let i = 0; i < 4; i++) {
          const j = (i+1)%4;
          quad(low[i], low[j], high[j], high[i], 0x441839);
        }
      }
      const elbow = point(-.38,1.95,.22);
      const fork = point(-.17,3.38,.08);
      limb(point(0,0,0), elbow, .36,.21);
      limb(elbow, fork, .21,.15);
      const boughs = [
        [-1.92,3.86,.75,1.58], [.95,4.2,1.33,1.7], [-.77,5.46,.16,2.12],
        [-1.8,4.8,-1.2,1.65], [.5,5.26,-1.1,1.86], [-.5,4.24,1.96,1.47],
      ];
      for (let i = 0; i < (lowMemory ? 3 : boughs.length); i++) {
        const [x,y,d,r] = boughs[i];
        const tip = point(x,y,d);
        limb(i===0 ? elbow : fork, tip, .112,.035);
        const [cx,cy,tipZ] = tip;
        const cz = tipZ+.34;
        const w = r*scale, h = w*(.66+.12*Math.sin(z+i));
        const tilt = side*(.18+.24*Math.sin(i*5.));
        quad([cx-w,cy-h,cz-tilt],[cx+w,cy-h,cz+tilt],
          [cx+w,cy+h,cz+tilt],[cx-w,cy+h,cz-tilt],
          0xff92bd, .85+.15*Math.sin(i+z), 10, i%2, 1-i%2);
      }
      // A pair of festival lights on the low, canal-facing branch.
      for (const dx of lowMemory ? [-1.57] : [-1.75,-1.19]) {
        const k = (dx+.38)/(-1.92+.38);
        const [x,y,d] = point(dx,1.95+1.91*k,.22+.53*k);
        block(x,y-.87,d,.035,.87,.035,0x36112a);
        lantern(x,y-.87,d,dx < -1.65 ? amber : vermilion);
      }
    }

    function building(side, z, index, height, far) {
      origin = z;
      const style = index % 4; // 0: Zakkyo-biru, 1: Shibuya media tower, 2: Neo-Pagoda shrine, 3: Shinjuku twin/setback
      const neon = index % 2 ? pink : cyan;
      const altNeon = index % 2 ? cyan : pink;
      const wallCol = [0x1a1732, 0x1e183a, 0x171d38, 0x221738, 0x18213c][index % 5];
      const w = far ? 8.4 + (index % 3) * 1.4 : 5.4 + (index % 3) * 1.1;
      const d = far ? 9.6 + (index % 2) * 2.2 : 6.6 + (index % 3) * 0.9;
      const x = side * ((far ? 25.0 : 13.4) + w / 2 + random() * (far ? 3.2 : 1.0));
      const base = GROUND + 0.72;

      if (far) {
        // Towering Shinjuku skyscrapers: alternating stepped megatower & twin-spire metro tower!
        block(x, base, z, w, height, d, 0x14142c, 1 + (index % 2));
        const roof = base + height;
        block(x, roof, z, w + 0.22, 0.16, d + 0.22, neon, 0, true);
        if (index % 2 === 0 && !lowMemory) {
          // Twin gothic-cyber peaks inspired by Tokyo Metropolitan Government Building!
          const tw = w * 0.38, td = d * 0.44, th = 5.4 + (index % 3) * 1.4;
          for (const dz of [-d * 0.24, d * 0.24]) {
            block(x, roof + 0.16, z + dz, tw, th, td, 0x1b1636, 2);
            block(x, roof + 0.16 + th, z + dz, tw + 0.12, 0.14, td + 0.12, altNeon, 0, true);
            halo(x, roof + 0.6 + th, z + dz, 0.95, vermilion, 0.92);
          }
        } else {
          block(x, roof + 0.16, z, w * 0.66, 2.4 + (index % 3) * 1.2, d * 0.66, 0x1b1533, 1 + ((index + 1) % 2));
          const crown = roof + 2.56 + (index % 3) * 1.2;
          block(x, crown, z, w * 0.68, 0.14, d * 0.68, altNeon, 0, true);
          const mastH = 3.8 + (index % 3) * 1.8;
          block(x, crown + 0.14, z, 0.18, mastH, 0.18, 0x3b3556, 0);
          halo(x, crown + 0.2 + mastH, z, 1.15, vermilion, 0.95);
        }
        return;
      }

      if (style === 2) {
        // Traditional-meets-cyberpunk Neo-Pagoda / Shrine pavilion + vermilion Torii gate!
        const sh = Math.min(height, 14.0);
        const tier1 = sh * 0.42;
        const tier2 = sh * 0.34;
        block(x, base, z, w, tier1, d, 0x1f1224, 0);
        const faceX = x - side * (w / 2 + 0.03);
        const front1Z = z + d / 2 + 0.03;
        quad(
          [faceX, base + 0.45, z - d * 0.38], [faceX, base + 0.45, z + d * 0.38],
          [faceX, base + tier1 - 0.35, z + d * 0.38], [faceX, base + tier1 - 0.35, z - d * 0.38],
          0xffc266, 1, 3, 0, Math.round(d * 0.65), 0, Math.round(tier1 * 0.65), [-side, 0, 0],
        );
        quad(
          [x - w * 0.38, base + 0.45, front1Z], [x + w * 0.38, base + 0.45, front1Z],
          [x + w * 0.38, base + tier1 - 0.35, front1Z], [x - w * 0.38, base + tier1 - 0.35, front1Z],
          0xffc266, 0.82, 3, 0, Math.round(w * 0.65), 0, Math.round(tier1 * 0.65), [0, 0, 1],
        );
        for (const dz of [-d * 0.44, d * 0.44])
          block(faceX, base, z + dz, 0.32, tier1, 0.32, vermilion, 0);
        curvedRoof(x, base + tier1, z, w, d, 1.75, side);
        const y2 = base + tier1 + 1.75;
        const w2 = w * 0.72, d2 = d * 0.72;
        block(x, y2, z, w2, tier2, d2, 0x1e1124, 0);
        const face2X = x - side * (w2 / 2 + 0.03);
        const front2Z = z + d2 / 2 + 0.03;
        quad(
          [face2X, y2 + 0.3, z - d2 * 0.40], [face2X, y2 + 0.3, z + d2 * 0.40],
          [face2X, y2 + tier2 - 0.3, z + d2 * 0.40], [face2X, y2 + tier2 - 0.3, z - d2 * 0.40],
          0xffc266, 1, 3, 0, Math.round(d2 * 0.65), 0, Math.round(tier2 * 0.65), [-side, 0, 0],
        );
        quad(
          [x - w2 * 0.40, y2 + 0.3, front2Z], [x + w2 * 0.40, y2 + 0.3, front2Z],
          [x + w2 * 0.40, y2 + tier2 - 0.3, front2Z], [x - w2 * 0.40, y2 + tier2 - 0.3, front2Z],
          0xffc266, 0.85, 3, 0, Math.round(w2 * 0.65), 0, Math.round(tier2 * 0.65), [0, 0, 1],
        );
        for (const dz of [-d2 * 0.44, d2 * 0.44])
          block(face2X, y2, z + dz, 0.24, tier2, 0.24, vermilion, 0);
        curvedRoof(x, y2 + tier2, z, w * 0.74, d * 0.74, 1.55, side);
        // Tapered bronze sōrin finial spire crowning the pagoda!
        const peakY = y2 + tier2 + 1.75;
        block(x, peakY, z, 0.22, 1.65, 0.22, 0xffc66b, 0, true);
        if (!lowMemory) {
          // Vermilion Torii entrance standing proudly on the promenade before the shrine!
          toriiGate(side, x - side * (w * 0.5 + 1.65), z, base);
        }
        const lx = x - side * (w * 0.64);
        const count = lowMemory ? 2 : 5;
        for (let k = 0; k < count; k++) {
          const lz = z - d * 0.38 + (d * 0.76 * k) / Math.max(1, count - 1);
          lantern(lx, base + tier1 - 0.12, lz, k % 2 ? vermilion : amber);
        }
        return;
      }

      frontRows.push([x, z, w, d, height]);

      // Recessed ground-floor glowing ramen / izakaya / arcade storefront inset.
      const shopH = 2.65;
      const shopCol = [amber, pink, cyan, vermilion][index % 4];
      block(x, base, z, w, shopH, d, 0x141024, 0);
      const shopFace = x - side * (w / 2 + 0.04);
      const shopFront = z + d / 2 + 0.04;
      quad(
        [shopFace, base + 0.25, z - d * 0.42], [shopFace, base + 0.25, z + d * 0.42],
        [shopFace, base + shopH - 0.2, z + d * 0.42], [shopFace, base + shopH - 0.2, z - d * 0.42],
        shopCol, 1, 4, 0, 2, 0, 1, [-side, 0, 0],
      );
      quad(
        [x - w * 0.40, base + 0.25, shopFront], [x + w * 0.40, base + 0.25, shopFront],
        [x + w * 0.40, base + shopH - 0.2, shopFront], [x - w * 0.40, base + shopH - 0.2, shopFront],
        shopCol, 0.78, 4, 0, 2, 0, 1, [0, 0, 1],
      );
      block(x - side * 0.3, base + shopH, z, w + 0.7, 0.22, d + 0.4, 0x241a3c, 0);
      block(x - side * 0.3, base + shopH + 0.16, z, w + 0.78, 0.1, d + 0.48, shopCol, 0, true);

      // Main tower body above storefront.
      const bodyH = height - shopH;
      block(x, base + shopH, z, w, bodyH, d, wallCol, 1 + (index % 2));
      const roof = base + height;

      // Projecting vertical architectural pilasters for real raking parallax depth!
      if (!lowMemory) {
        const pilX = x - side * (w / 2 + 0.12);
        for (const dz of [-d * 0.36, 0, d * 0.36])
          block(pilX, base + shopH, z + dz, 0.22, bodyH, 0.26, 0x201c3a, 0);
      }

      // Glowing HDR cornice neon ribbon.
      block(x, roof, z, w + 0.22, 0.13, d + 0.22, neon, 0, true);

      // Vertical corner neon strip facing the rail.
      const cornerX = x - side * (w / 2 + 0.14);
      block(cornerX, base + shopH, z + d * 0.46, 0.13, bodyH, 0.13, neon, 0, true);
      if (!lowMemory)
        block(cornerX, base + shopH, z - d * 0.46, 0.11, bodyH, 0.11, altNeon, 0, true);

      if (style === 1) {
        // Shibuya Media Tower: glowing cyber-LED rooftop billboard!
        const bw = Math.max(4.6, d * 0.86),
          bh = 3.2;
        const bx = x - side * (w * 0.34);
        block(bx, roof + 0.13, z, 0.42, bh + 0.5, bw + 0.4, 0x120f22, 0);
        const face = bx - side * 0.24;
        quad(
          [face, roof + 0.35, z - bw / 2], [face, roof + 0.35, z + bw / 2],
          [face, roof + 0.35 + bh, z + bw / 2], [face, roof + 0.35 + bh, z - bw / 2],
          index % 3 === 0 ? cyan : pink, 1, 6, 0, 1, 0, 1, [-side, 0, 0],
        );
        const frontFace = z + d * 0.42;
        const fw = w * 0.88;
        quad(
          [x - fw / 2, roof + 0.35, frontFace], [x + fw / 2, roof + 0.35, frontFace],
          [x + fw / 2, roof + 0.35 + bh, frontFace], [x - fw / 2, roof + 0.35 + bh, frontFace],
          index % 2 ? pink : amber, 1, 6, 0, 1, 0, 1, [0, 0, 1],
        );
        if (!lowMemory) {
          for (const bz of [-bw * 0.38, bw * 0.38])
            block(bx + side * 0.4, roof + 0.13, z + bz, 0.14, bh + 0.6, 0.14, 0x2e2a4a, 0);
          for (let y = base + shopH + 4.0; y < roof - 1.5; y += 4.6)
            block(x - side * (w / 2 + 0.2), y, z, 0.40, 0.16, d * 0.78, 0x262142, 0);
        }
      } else if (style === 0) {
        // Zakkyo-biru: stepped penthouse, rooftop water tank, AC units, balconies & lanterns.
        block(x + side * 0.5, roof + 0.13, z - 0.5, w * 0.55, 1.8, d * 0.55, 0x1e1836, 0);
        if (!lowMemory) {
          block(x - side * 0.8, roof + 0.13, z + 1.1, 1.2, 1.4, 1.2, 0x353b58, 0);
          block(x - side * 0.8, roof + 1.53, z + 1.1, 1.32, 0.14, 1.32, 0x525a7a, 0);
          for (let y = base + shopH + 3.0; y < roof - 1.6; y += 3.2) {
            block(x - side * (w / 2 + 0.24), y, z, 0.50, 0.16, d * 0.74, 0x241e3e, 0);
            block(x - side * (w / 2 + 0.28), y + 0.16, z + d * 0.24, 0.36, 0.42, 0.65, 0x363654, 0);
          }
          lantern(x - side * (w / 2 + 0.52), base + shopH - 0.05, z + d * 0.32, vermilion);
          lantern(x - side * (w / 2 + 0.52), base + shopH - 0.05, z - d * 0.32, amber);
        }
      } else {
        // Shinjuku Setback Tower: stepped crown + blinking aviation spire.
        block(x, roof + 0.13, z, w * 0.72, 2.6, d * 0.74, wallCol, 1 + ((index + 1) % 2));
        block(x, roof + 2.73, z, w * 0.74, 0.14, d * 0.76, altNeon, 0, true);
        block(x, roof + 2.87, z, 0.14, 2.8, 0.14, 0x3d365a, 0);
        halo(x, roof + 5.7, z, 0.88, vermilion, 0.92);
        if (!lowMemory) {
          for (let y = base + shopH + 3.5; y < roof - 1.5; y += 3.8)
            block(x - side * (w / 2 + 0.20), y, z, 0.40, 0.16, d * 0.82, 0x262142, 0);
        }
      }
    }

    // Build both embankments of the midnight Tokyo canal.
    for (const side of [-1, 1]) {
      const heights = side > 0
        ? [17, 13, 21, 0, 15, 19, 12, 0, 18, 14, 22, 13]
        : [15, 20, 0, 14, 18, 12, 21, 16, 0, 19, 13, 17];
      for (let i = 0; i < 12; i++) {
        const z = -14 * i + (side < 0 ? 7 : 0);
        const n = side < 0 ? i + 2 : i;
        origin = z;

        const innerEdge = side * 9.5,
          outerEdge = side * 38.0;
        const fz = z + 7.02,
          bz = z - 7.02;
        const deckY = GROUND + 0.72;
        // Wet stone embankment seawall with accurate inward normal.
        quad(
          [innerEdge, GROUND, bz], [innerEdge, GROUND, fz],
          [innerEdge, deckY, fz], [innerEdge, deckY, bz],
          0x1a1732, 1, 0, 0, 3, 0, 1, [-side, 0, 0],
        );
        // Reflective rain-puddle promenade deck (kind = 8).
        quad(
          [innerEdge, deckY, fz], [outerEdge, deckY, fz],
          [outerEdge, deckY, bz], [innerEdge, deckY, bz],
          0x16142a, 1, 8, 0, 8, z, z + 14.04, [0, 1, 0],
        );
        // Glowing HDR neon canal edge strip.
        block(side * 9.56, GROUND + 0.58, z, 0.14, 0.12, 14.04, n % 2 ? pink : cyan, 0, true);

        // Hooded Japanese streetlamps + catenary festoon lanterns strung between poles!
        if (!lowMemory || i % 2 === 0) {
          const spots = lowMemory ? [z] : [z - 3.6, z + 3.4];
          for (const lz of spots) {
            block(side * 9.95, deckY, lz, 0.14, 3.15, 0.14, 0x262140, 0);
            block(side * 9.76, deckY + 3.12, lz, 0.56, 0.12, 0.22, 0x352e54, 0);
            const lampCol = (i + (lz > z ? 1 : 0)) % 3 === 0 ? cyan : amber;
            block(side * 9.64, deckY + 3.04, lz, 0.34, 0.09, 0.18, lampCol, 0, true);
            halo(side * 9.64, deckY + 2.96, lz, 1.25, lampCol, 0.68);
          }
          if (!lowMemory) {
            // Canal promenade low railing posts.
            block(side * 9.66, deckY + 0.58, z, 0.07, 0.07, 13.8, 0x30294c, 0);
            for (const pz of [-5.2, -1.7, 1.7, 5.2])
              block(side * 9.66, deckY, z + pz, 0.09, 0.62, 0.09, 0x272140, 0);
            // Graceful catenary festoon of warm glowing chochin lanterns between streetlamps!
            if (i % 3 === 0) {
              for (let k = 1; k <= 3; k++) {
                const t = k / 4;
                const lz = (z - 3.6) + 7.0 * t;
                const sag = 0.52 * 4 * t * (1 - t);
                lantern(side * 9.95, deckY + 3.02 - sag, lz, k === 2 ? amber : vermilion, false);
              }
            }
          }
        }

        // Moored sculpted Yakatabune lantern boats lining the canal alcoves!
        if (i % 4 === (side > 0 ? 3 : 2) && (!lowMemory || i < 6)) {
          yakatabune(side, z, 0.92 + random() * 0.18);
        }

        if (i % 2 === (side < 0 ? 0 : 1))
          cherry(side, z - 1.48, .94 + .13 * Math.sin(i*7.3));
        if (heights[i]) building(side, z, n, heights[i], false);
        if (i % (lowMemory ? 4 : 2) === 0)
          building(side, z - 5, n + 1, 27 + 16 * random(), true);
      }
    }

    // 3. Japanese Neon Signboards + steel wall-mounting brackets.
    const signList = hangSigns(frontRows);
    if (!lowMemory) {
      for (const s of signList) {
        origin = s.home;
        const bx = (s.wallX + s.x) * 0.5;
        const bw = Math.abs(s.wallX - s.x);
        for (const dy of [-s.tall * 0.34, s.tall * 0.34])
          block(bx, s.y + dy, s.z, bw, 0.08, 0.08, 0x2a2444, 0);
      }
    }

    const cityGeo = new THREE.BufferGeometry();
    for (const [name, data, size] of [
      ["position", pos, 3],
      ["normal", norm, 3],
      ["uv", uv, 2],
      ["tag", tag, 2],
    ])
      cityGeo.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    cityGeo.setAttribute("tint", new THREE.Uint8BufferAttribute(tint, 3, true));
    cityGeo.setIndex(indices);

    const cityMesh = new THREE.Mesh(
      cityGeo,
      new THREE.ShaderMaterial({
        uniforms: { travel, clock, petals: { value: blossomMap(THREE, document, lowMemory) } },
        defines: lowMemory ? { COMPACT: 1 } : {},
        vertexShader: cityVertex,
        fragmentShader: lowMemory ? compactCity : cityFragment,
        side: THREE.DoubleSide,
        transparent: true,
      }),
    );
    cityMesh.renderOrder = -2;
    cityMesh.frustumCulled = false;
    group.add(cityMesh);

    if (!lowMemory) {
      const mirror = new THREE.Mesh(
        cityGeo,
        new THREE.ShaderMaterial({
          uniforms: { travel, clock },
          defines: { MIRROR: 1 },
          vertexShader: cityVertex,
          fragmentShader: cityReflection,
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
        }),
      );
      mirror.renderOrder = -1;
      mirror.frustumCulled = false;
      group.add(mirror);
    }

    // Soft additive glow blooms for streetlamps, chochin lanterns and aviation beacons.
    const glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute("position", new THREE.Float32BufferAttribute(gPos, 3));
    glowGeo.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(gPos.length), 3));
    glowGeo.setAttribute("uv", new THREE.Float32BufferAttribute(gUv, 2));
    glowGeo.setAttribute("tag", new THREE.Float32BufferAttribute(gTag, 2));
    glowGeo.setAttribute("tint", new THREE.Uint8BufferAttribute(gTint, 3, true));
    glowGeo.setIndex(gIndices);
    const glowMesh = new THREE.Mesh(
      glowGeo,
      new THREE.ShaderMaterial({
        uniforms: { travel, clock },
        vertexShader: cityVertex,
        fragmentShader: `
          varying vec3 colour, place;
          varying vec2 st;
          varying float depth, distanceToWrap;
          uniform float clock;
          void main() {
            float r = length(st * 2. - 1.);
            if (r > 1.) discard;
            float fade = smoothstep(0., 18., distanceToWrap) * (1. - smoothstep(28., 124., depth));
            float pulse = .84 + .16 * sin(clock * 2.8 + place.x * .6);
            float halo = exp(-r * 3.8) * (1. - r * r) * pulse;
            gl_FragColor = vec4(colour * 1.2, halo * fade * .74);
          }`,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    );
    glowMesh.renderOrder = -0.35;
    glowMesh.frustumCulled = false;
    group.add(glowMesh);

    // Batched Japanese neon sign quads with height-coupled aerial perspective & filmic roll-off.
    const sPos = [],
      sUv = [],
      sOrigin = [],
      sPhase = [],
      sIdx = [];
    for (let k = 0; k < signList.length; k++) {
      const s = signList[k];
      const first = sPos.length / 3;
      const phase = (k * 1.618) % 6.283;
      for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
        sPos.push(s.x + a * s.wide * 0.96, s.y + b * s.tall, s.z - a * s.side * s.wide * 0.28);
        sUv.push((s.face + 0.02 + (a + 0.5) * 0.96) / SIGNS.length, b + 0.5);
        sOrigin.push(s.home);
        sPhase.push(phase);
      }
      sIdx.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
    const signGeo = new THREE.BufferGeometry();
    signGeo.setAttribute("position", new THREE.Float32BufferAttribute(sPos, 3));
    signGeo.setAttribute("uv", new THREE.Float32BufferAttribute(sUv, 2));
    signGeo.setAttribute("origin", new THREE.Float32BufferAttribute(sOrigin, 1));
    signGeo.setAttribute("phase", new THREE.Float32BufferAttribute(sPhase, 1));
    signGeo.setIndex(sIdx);

    const signMap = new THREE.CanvasTexture(signSheet(document, lowMemory));
    signMap.anisotropy = 4;

    const signVertex = `
      attribute float origin, phase;
      uniform float travel;
      varying vec2 at;
      varying vec3 worldPos;
      varying float near, away, sigPhase, heightAbove;
      void main() {
        at = uv;
        sigPhase = phase;
        float distWrap = mod(origin + travel + 132., ${LOOP}.0);
        vec3 p = position;
        p.z += distWrap - 132. - origin;
        worldPos = p;
        heightAbove = max(0., p.y - (${GROUND.toFixed(1)}));
        #ifdef MIRROR
          p.y = 2. * (${GROUND.toFixed(1)}) - p.y;
        #endif
        near = smoothstep(0., 18., distWrap);
        vec4 eye = modelViewMatrix * vec4(p, 1.);
        away = -eye.z;
        gl_Position = projectionMatrix * eye;
      }`;

    const signsMesh = new THREE.Mesh(
      signGeo,
      new THREE.ShaderMaterial({
        uniforms: { travel, clock, map: { value: signMap } },
        vertexShader: signVertex,
        fragmentShader: `
          uniform sampler2D map;
          uniform float clock;
          varying vec2 at;
          varying vec3 worldPos;
          varying float near, away, sigPhase;
          ${sharedGLSL}
          void main() {
            if (near <= 0.) discard;
            vec3 c = texture2D(map, at).rgb * 1.48;
            float hum = .96 + .04 * sin(clock * 4.5 + sigPhase * 5.);
            float buzz = 1. - .18 * step(.96, fract(sin(floor(clock * 9.) * 17.3 + sigPhase * 31.) * 4375.8))
                                  * step(4.8, sigPhase);
            c *= hum * buzz;
            c = aerialMist(c, away, worldPos.y, worldPos.x);
            gl_FragColor = vec4(filmic(c), near);
          }`,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    signsMesh.frustumCulled = false;
    signsMesh.renderOrder = -0.45;
    group.add(signsMesh);

    if (!lowMemory) {
      const signMirror = new THREE.Mesh(
        signGeo,
        new THREE.ShaderMaterial({
          uniforms: { travel, clock, map: { value: signMap } },
          defines: { MIRROR: 1 },
          vertexShader: signVertex,
          fragmentShader: `
            uniform sampler2D map;
            uniform float clock;
            varying vec2 at;
            varying float near, away, sigPhase, heightAbove;
            void main() {
              float fade = exp(-heightAbove * .19) * near * (1. - smoothstep(26., 112., away));
              if (fade < .01) discard;
              vec2 uv = at;
              uv.x += sin(heightAbove * 5.2 + clock * 2.6 + sigPhase) * .0035;
              vec3 c = texture2D(map, uv).rgb * 1.25;
              float ripple = .55 + .45 * sin(heightAbove * 9. - clock * 4.2 + sigPhase * 2.);
              gl_FragColor = vec4(c, fade * ripple * .48);
            }`,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        }),
      );
      signMirror.frustumCulled = false;
      signMirror.renderOrder = -0.85;
      group.add(signMirror);
    }

    group.add(skyKoi(THREE, clock, lowMemory));

    // 4. Weather group: coupled wind-angled parallax rain + wet rail splashes.
    const uniforms = { clock, pace, moved, travel };
    let rSeed = 7;
    const rnd = () => ((rSeed = (rSeed * 16807) % 2147483647) / 2147483647);
    function flakes(count, vertexShader, fragmentShader) {
      const spot = [],
        corner = [],
        index = [];
      for (let i = 0; i < count; i++) {
        const s = [rnd(), rnd(), rnd()];
        for (const c of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
          spot.push(...s);
          corner.push(...c);
        }
        index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(spot, 3));
      g.setAttribute("corner", new THREE.Float32BufferAttribute(corner, 2));
      g.setIndex(index);
      const mesh = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          uniforms,
          vertexShader,
          fragmentShader,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        }),
      );
      mesh.frustumCulled = false;
      weather.add(mesh);
      return mesh;
    }

    // Short-lived petals tumble down around the banks. Suppress them at
    // the vanishing point and in front of the player's ship.
    flakes(
      lowMemory ? 24 : 176,
      `
      attribute vec2 corner;
      uniform float clock, moved;
      varying vec2 leaf;
      varying float light;
      void main() {
        float phase = clock*(.82+position.y)+position.z*43.;
        float fall = fract(position.x+clock*.096);
        float side = position.y>.5 ? 1. : -1.;
        vec3 p = vec3(side*(10.-fall*8.2+sin(phase)*1.52),
          4.-fall*8.+.51*sin(phase),mod(position.z*46.+moved,46.)-43.);
        vec4 a = modelViewMatrix*vec4(p,1.);
        leaf = vec2(corner.x,corner.y*2.-1.);
        float angle = phase*1.7;
        vec2 blade = leaf*vec2(.36+.36*abs(sin(phase)),1.);
        a.xy += mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*blade*.094;
        light = smoothstep(.02,.15,fall)*(1.-smoothstep(.68,.96,fall))
              * smoothstep(2.,5.,-a.z)*(1.-smoothstep(19.,41.,-a.z))
              * smoothstep(.12,.31,abs(a.x)/max(.1,-a.z));
        gl_Position = projectionMatrix*a;
      }`,
      `
      varying vec2 leaf;
      varying float light;
      void main() {
        float notch=.29*exp(-abs(leaf.x)*7.)*smoothstep(.12,.55,leaf.y);
        float edge = length(vec2(leaf.x,leaf.y+.14*leaf.x*leaf.x+notch));
        gl_FragColor = vec4(1.,.45+.24*leaf.y,.65,light*(1.-smoothstep(.65,1.,edge))*.87);
      }`,
    );

    // Neon-lit falling rain sharing the canal's wind vector, calmer in center sightline.
    flakes(
      lowMemory ? 120 : 1180,
      `
      attribute vec2 corner;
      uniform float clock, pace, moved;
      varying float light, across, sideTint;
      void main() {
        float fall = ${FALL.toFixed(1)} * (.82 + .36 * position.x);
        vec3 p = vec3(
          (position.x * 34.) - 17. - 1.6 * position.y,
          mod(position.y * 22. - clock * fall, 22.) - 7.5,
          mod(position.z * 46. + moved, 46.) - 43.);
        vec3 path = vec3(-1.6, -fall, pace) * .024;
        vec4 a = modelViewMatrix * vec4(p, 1.);
        vec4 b = modelViewMatrix * vec4(p - path, 1.);
        vec3 side = normalize(cross(b.xyz - a.xyz, a.xyz));
        vec4 at = mix(a, b, corner.y);
        at.xyz += side * corner.x * (.006 + .00065 * -a.z);
        across = corner.x;
        sideTint = smoothstep(-9., 9., p.x);
        float centerCalm = .44 + .56 * smoothstep(0., 4.6, abs(p.x));
        light = smoothstep(.7, 3., -a.z) * (1. - smoothstep(22., 44., -a.z))
              * (1. - corner.y * .84) * centerCalm / (1. + pace * .030);
        gl_Position = projectionMatrix * at;
      }`,
      `
      varying float light, across, sideTint;
      void main() {
        vec3 tint = mix(vec3(.64, .88, 1.), vec3(1., .74, .94), sideTint);
        gl_FragColor = vec4(tint, light * (1. - across * across) * .56);
      }`,
    );

    // Expanding concentric wet rings + glistening micro-droplet bead on top of the neon rail.
    if (!lowMemory) flakes(
      140,
      `
      attribute vec2 corner;
      uniform float clock, pace;
      varying vec2 at;
      varying float life, tintPick;
      float rand(float n) { return fract(sin(n * 91.345) * 4375.85); }
      void main() {
        float beat = clock / .32 + position.x * 9.;
        float turn = floor(beat);
        life = fract(beat);
        tintPick = rand(turn + position.x * 31.);
        float a = (rand(turn + position.y * 77.) - .5) * 2.1;
        float z = 2. - 28. * pow(max(.0001, rand(turn * 1.7 + position.z * 53.)), 1.55) + life * .32 * pace;
        at = vec2(corner.x, corner.y * 2. - 1.);
        float size = .014 + life * .060;
        vec3 up = vec3(sin(a), cos(a), 0.);
        vec3 p = up * 1.012 + vec3(up.y, -up.x, 0.) * at.x * size + vec3(0., 0., z + at.y * size);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
      `
      varying vec2 at;
      varying float life, tintPick;
      void main() {
        float r = length(at);
        float ring = smoothstep(.42, .70, r) * (1. - smoothstep(.76, 1., r));
        float bead = (1. - smoothstep(.0, .28, r)) * (1. - smoothstep(.0, .35, life));
        vec3 col = mix(vec3(.78, .90, 1.), vec3(1., .72, .92), step(.5, tintPick));
        gl_FragColor = vec4(col, (ring * .66 + bead * .80) * (1. - life));
      }`,
    );

    return {
      group,
      weather,
      show(on, calm) {
        group.visible = on;
        weather.visible = on && !calm;
      },
      update(dt, dz, calm) {
        travel.value = (travel.value + dz) % LOOP;
        if (calm) return;
        clock.value = (clock.value + dt) % 3600;
        moved.value = (moved.value + dz) % 46;
        if (dt > 0) pace.value += (Math.min(60, dz / dt) - pace.value) * Math.min(1, dt * 8);
      },
      uniforms,
      travel,
      triangles: indices.length / 3,
    };
  }

  const api = { SIGNS, LOOP, hangSigns, make };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonTokyo = api;
})(typeof window !== "undefined" ? window : globalThis);
