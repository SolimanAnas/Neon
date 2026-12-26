// Ship paints. One shader patch covers every hull, so a paint needs no images
// and changes nothing about how a ship flies.
(function (root) {
  "use strict";
  // finish, two colours, trim light, metalness, roughness, glow
  const looks = {
    carbon: [1, 0x11151d, 0x39434f, 0xff5d3a, 0.55, 0.34, 0.1],
    crimson: [0, 0xe31735, 0x8a0b22, 0xffb0a0, 0.4, 0.3, 0.32],
    chrome: [6, 0xf2f8ff, 0x5b6f8a, 0xffffff, 0.8, 0.16, 0.3],
    gold: [6, 0xffc53d, 0xa85f06, 0xffe9a8, 0.75, 0.2, 0.34],
    ember: [2, 0xff7a1c, 0x1b0d0c, 0xffc06a, 0.35, 0.42, 0.42],
    holo: [3, 0x8fd8ff, 0xff9af0, 0xe9fbff, 0.6, 0.2, 0.4],
    galaxy: [4, 0x120a35, 0xb04dff, 0xb9a2ff, 0.4, 0.32, 0.6],
    prism: [5, 0xffffff, 0xffffff, 0xffffff, 0.35, 0.25, 0.5],
    daybreak: [7, 0xffc83a, 0xff2f8e, 0xff9ec4, 0.35, 0.3, 0.45],
  };

  function create(THREE) {
    const uniforms = {
      paintFinish: { value: -1 },
      paintA: { value: new THREE.Color() },
      paintB: { value: new THREE.Color() },
      paintBody: { value: new THREE.Vector3() },
      paintClock: { value: 0 },
    };
    function patch(shader) {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 paintAt;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\npaintAt = position;");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform float paintFinish, paintClock;
          uniform vec3 paintA, paintB, paintBody;
          varying vec3 paintAt;
          vec3 spectrum(float x) {
            return .56 + .44 * cos(6.2832 * (x + vec3(0., .33, .67)));
          }
          float grain(vec2 p) {
            vec3 q = fract(vec3(p.xyx) * .1031);
            q += dot(q, q.yzx + 33.33);
            return fract((q.x + q.y) * q.z);
          }
          float cloudy(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f *= f * (3. - 2. * f);
            return mix(mix(grain(i), grain(i + vec2(1., 0.)), f.x),
                       mix(grain(i + vec2(0., 1.)), grain(i + 1.), f.x), f.y);
          }
          vec3 paintColour(vec3 n, vec3 v) {
            vec2 p = paintAt.xz;
            float facing = abs(dot(n, v));
            if (paintFinish < .5) return mix(paintB, paintA, smoothstep(.05, .85, facing));
            if (paintFinish < 1.5) {
              vec2 w = p * 95.;
              float over = step(.5, fract((floor(w.x) + floor(w.y)) * .5));
              float thread = mix(abs(fract(w.x) - .5), abs(fract(w.y) - .5), over);
              return mix(paintB, paintA, .2 + thread * 1.6);
            }
            if (paintFinish < 2.5) {
              float wave = p.y * 26. + abs(p.x) * 20. + 1.1 * sin(p.x * 46.) + .8 * cloudy(p * 34.);
              return mix(paintA, paintB, smoothstep(-.12, .12, sin(wave)));
            }
            if (paintFinish < 3.5)
              return mix(mix(paintA, paintB, .5), spectrum(facing * 1.1 + p.y * 1.6 + p.x * .9), .72);
            if (paintFinish < 4.5) {
              float dust = cloudy(p * 11. + 4.) * .65 + cloudy(p * 27.) * .35;
              vec2 grid = p * vec2(70., 44.), cell = floor(grid);
              float star = step(.86, grain(cell + 7.))
                * (1. - smoothstep(.06, .2, length(grid - cell - .5)));
              vec3 sky = mix(paintA, paintB, smoothstep(.42, .82, dust));
              return mix(sky, vec3(.25, .75, 1.), smoothstep(.62, .9, cloudy(p * 9. + 21.)) * .6) + star * .9;
            }
            if (paintFinish > 6.5) {
              // A low sun: gold along the body, pink at the wingtips, cut by
              // dark bands that widen outwards.
              float wide = clamp(abs(p.x) * 4.6, 0., 1.);
              float band = abs(fract(p.y * 9. + .25) - .5);
              float cut = mix(.05, .2, wide);
              vec3 sun = mix(paintA, paintB, smoothstep(.12, .8, wide));
              return mix(vec3(.13, .03, .25), sun, smoothstep(cut, cut + .06, band));
            }
            if (paintFinish > 5.5) {
              // Polished metal: bright sky, a dark horizon line, lit ground.
              float h = reflect(-v, n).y * .5 + .5 + .09 * sin(p.y * 17. + p.x * 9.);
              float sky = smoothstep(.5, .56, h) * (1. - .4 * smoothstep(.6, .95, h));
              float ground = .75 * smoothstep(.1, .44, h) * (1. - smoothstep(.45, .5, h));
              vec3 metal = mix(paintB, paintA, max(sky, ground));
              return metal + smoothstep(.55, .6, h) * (1. - smoothstep(.6, .7, h)) * .4;
            }
            return spectrum(p.y * 1.5 + abs(p.x) * .8 - paintClock * .22);
          }`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          if (paintFinish > -.5) {
            vec3 coat = paintColour(normal, normalize(vViewPosition));
            // Keep the panel lines and lamps that the ship's own map carries.
            float lamp = clamp(dot(totalEmissiveRadiance, vec3(.4)), 0., 1.);
            diffuseColor.rgb = coat;
            metalnessFactor = paintBody.x;
            roughnessFactor = paintBody.y;
            totalEmissiveRadiance = coat * (paintBody.z + lamp * .35);
          }`,
        )
        .replace(
          "gl_FragColor = vec4( outgoingLight, diffuseColor.a );",
          `if (paintFinish > -.5) {
            // Walls seen edge-on mirror white light; keep them in colour.
            float shine = dot(outgoingLight, vec3(.3, .5, .2));
            outgoingLight = mix(outgoingLight,
              diffuseColor.rgb * min(.16 + shine * 1.5, 1.35), .8);
          }
          gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,
        );
    }
    return {
      dress(material) {
        if (material.onBeforeCompile === patch) return;
        material.onBeforeCompile = patch;
        material.needsUpdate = true;
      },
      // Returns the trim light, or null when the ship keeps its theme colours.
      set(id) {
        const look = Object.hasOwn(looks, id ?? "") ? looks[id] : null;
        uniforms.paintFinish.value = look ? look[0] : -1;
        if (!look) return null;
        uniforms.paintA.value.setHex(look[1]);
        uniforms.paintB.value.setHex(look[2]);
        uniforms.paintBody.value.set(look[4], look[5], look[6]);
        return look[3];
      },
      tick(dt) {
        uniforms.paintClock.value = (uniforms.paintClock.value + dt) % 1000;
      },
      uniforms,
    };
  }
  const api = { looks, create };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonPaint = api;
})(globalThis);
