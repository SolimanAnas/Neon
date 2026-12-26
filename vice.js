// Vice Coast: procedural waterfront scenery for the existing flight camera.
(function (root) {
  "use strict";
  function make(THREE, { lowMemory }) {
    const group = new THREE.Group();
    group.visible = false;
    const clock = { value: 0 },
      travel = { value: 0 };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(126, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 v;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){vec3 d=normalize(v);float h=d.y,a=atan(d.x,-d.z);
 vec3 c=mix(vec3(.99,.55,.37),vec3(.72,.29,.49),smoothstep(-.025,.24,h));c=mix(c,vec3(.14,.19,.40),smoothstep(.18,.66,h));c=mix(c,vec3(.025,.065,.16),smoothstep(.62,1.,h));
 float sun=acos(clamp(dot(d,normalize(vec3(-.19,.075,-1.))),-1.,1.));
 c+=vec3(.22,.11,.015)*exp(-sun*6.0);
 c=mix(c,vec3(1.,.87,.56),1.-smoothstep(.071,.074,sun));
 float n=noise(vec2(a*4.,h*39.))+noise(vec2(a*10.,h*74.))*.35;
 float cloud=smoothstep(.67,1.06,n)*smoothstep(.11,.17,h)*(1.-smoothstep(.36,.56,h));
 c=mix(c,vec3(.28,.13,.30),cloud*.62);c+=vec3(.25,.09,.09)*cloud*(1.-smoothstep(.22,.5,h));
 gl_FragColor=vec4(c,1.);}`,
      }),
    );
    sky.renderOrder = 2;
    group.add(sky);
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 280),
      new THREE.ShaderMaterial({
        uniforms: { clock, travel },
        vertexShader: `varying vec3 v,eye;void main(){v=(modelMatrix*vec4(position,1.)).xyz;eye=(viewMatrix*vec4(v,1.)).xyz;gl_Position=projectionMatrix*vec4(eye,1.);}`,
        fragmentShader: `varying vec3 v,eye;uniform float clock,travel;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){float dist=length(eye),z=v.z-travel;
 float wave=sin(z*1.7+sin(v.x*.4)*2.+clock*.4)*.5+.5;
 float ripple=noise(vec2(v.x*.65,z*2.9+clock*.3));
 vec3 c=mix(vec3(.025,.14,.20),vec3(.10,.43,.47),smoothstep(.10,.92,wave*.55+ripple*.45));
 float sun=exp(-abs(v.x+.19*dist)*.24)*pow(max(.0,wave*.75+ripple*.25),3.)*(.55+.45*smoothstep(0.,80.,dist));
 c+=vec3(.95,.44,.18)*sun*.72;
 float coastal=exp(-abs(abs(v.x)-12.)*.29)*pow(ripple,4.);
 c+=mix(vec3(.1,.88,.85),vec3(.95,.2,.52),step(0.,v.x))*coastal*.65;
 c=mix(c,vec3(.44,.25,.36),smoothstep(70.,125.,dist));gl_FragColor=vec4(c,1.);}`,
      }),
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -8.3, -60);
    ocean.renderOrder = 1;
    group.add(ocean);
    // Vertex-colored batches: one draw call per repeated waterfront block.
    let seed = 313;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexColors: true,
      vertexShader: `varying vec3 col;varying float f;void main(){col=color;vec4 eye=modelViewMatrix*vec4(position,1.);f=length(eye.xyz);gl_Position=projectionMatrix*eye;}`,
      fragmentShader: `varying vec3 col;varying float f;void main(){gl_FragColor=vec4(mix(col,vec3(.52,.29,.39),smoothstep(42.,130.,f)*.84),1.);}`,
    });
    const palette = [0xab6177, 0x568e96, 0xc28a73, 0x82749c, 0x527b9f];
    const neon = [0x64fff1, 0xff72b5, 0xffe8a4, 0x67ddff];
    const color = (hex, m = 1) => {
      const c = new THREE.Color(hex).convertLinearToSRGB();
      return [Math.min(1, c.r * m), Math.min(1, c.g * m), Math.min(1, c.b * m)];
    };
    const rows = [];
    for (let row = 0; row < (lowMemory ? 7 : 9); row++) {
      const pos = [],
        cols = [];
      function tri(a, b, c, hex, m = 1) {
        const q = color(hex, m);
        pos.push(...a, ...b, ...c);
        cols.push(...q, ...q, ...q);
      }
      function quad(a, b, c, d, hex, m) {
        tri(a, b, c, hex, m);
        tri(a, c, d, hex, m);
      }
      function box(x, y, z, w, h, d, hex) {
        const a = x - w / 2,
          b = x + w / 2,
          c = y + h,
          e = z - d / 2,
          f = z + d / 2;
        quad([a, y, f], [b, y, f], [b, c, f], [a, c, f], hex, 1);
        quad([b, y, e], [a, y, e], [a, c, e], [b, c, e], hex, 0.7);
        quad([a, y, e], [a, y, f], [a, c, f], [a, c, e], hex, 0.76);
        quad([b, y, f], [b, y, e], [b, c, e], [b, c, f], hex, 0.85);
        quad([a, c, e], [a, c, f], [b, c, f], [b, c, e], hex, 1.06);
      }
      function palm(x, z, h, lean) {
        let base = -7.6;
        const centers = [];
        const segments = lowMemory ? 5 : 7;
        for (let i = 0; i <= segments; i++) {
          const t = i / segments;
          centers.push([x + lean * t * t, base + h * t, z + 0.5 * t * t]);
        }
        for (let i = 0; i < segments; i++) {
          let a = centers[i],
            b = centers[i + 1],
            r = 0.19 - (0.075 * i) / segments;
          for (let k = 0; k < 6; k++) {
            let u = (k * Math.PI) / 3,
              v = ((k + 1) * Math.PI) / 3;
            quad(
              [a[0] + r * Math.cos(u), a[1], a[2] + r * Math.sin(u)],
              [a[0] + r * Math.cos(v), a[1], a[2] + r * Math.sin(v)],
              [
                b[0] + r * 0.92 * Math.cos(v),
                b[1],
                b[2] + r * 0.92 * Math.sin(v),
              ],
              [
                b[0] + r * 0.92 * Math.cos(u),
                b[1],
                b[2] + r * 0.92 * Math.sin(u),
              ],
              0x432a3c,
              0.8 + 0.13 * (k % 3),
            );
          }
        }
        const p = centers[segments];
        const fronds = lowMemory ? 7 : 10;
        for (let k = 0; k < fronds; k++) {
          const a = (k * 2 * Math.PI) / fronds + rnd() * 0.24,
            l = 2.9 + rnd() * 1.6;
          const point = (t) => [
            p[0] + Math.cos(a) * l * t,
            p[1] + Math.sin(Math.PI * t) * 1.05 - 0.95 * t * t,
            p[2] + Math.sin(a) * l * t,
          ];
          for (let j = 0; j < segments; j++) {
            const t = j / segments,
              u = (j + 1) / segments,
              A = point(t),
              B = point(u),
              w = 0.52 * Math.sin(Math.PI * (t + 0.07)) * (1 - t * 0.35),
              w2 = 0.52 * Math.sin(Math.PI * (u + 0.07)) * (1 - u * 0.35);
            for (const sign of [-1, 1]) {
              const C = [
                  A[0] - Math.sin(a) * w * sign,
                  A[1] - 0.22,
                  A[2] + Math.cos(a) * w * sign,
                ],
                D = [
                  B[0] - Math.sin(a) * w2 * sign,
                  B[1] - 0.22,
                  B[2] + Math.cos(a) * w2 * sign,
                ];
              quad(
                A,
                B,
                D,
                C,
                sign > 0 ? 0x183c48 : 0x102b37,
                0.88 + (j % 3) * 0.06,
              );
            }
          }
        }
      }
      function hotel(x, z, w, d, h, side, i) {
        const b = -7.6,
          c = palette[i % palette.length],
          n = neon[i % neon.length];
        box(x, b, z, w, h, d, c);
        box(x, b + h, z, w * 0.72, 1.25, d * 0.77, c);
        box(x, b + h + 1.25, z, w * 0.44, 1.0, d * 0.49, c);
        box(x, b + h + 0.03, z, w * 1.05, 0.16, d * 1.05, n);
        box(x, b + h + 0.37, z, w * 0.87, 0.08, d * 0.92, n);
        box(x, b + h + 1.25, z, w * 0.76, 0.1, d * 0.8, n);
        box(x, b + 0.3, z, w + 1.1, 0.45, d + 0.65, 0x49465c);
        for (let floor = 1; floor < h / 1.45; floor++) {
          let y = b + floor * 1.45;
          box(x, y, z, w * 1.018, 0.09, d * 1.018, 0xffddca);
          for (let k = 0; k < Math.floor(w - 0.5); k += lowMemory ? 2 : 1) {
            if ((floor + k + i) % 5 === 0) continue;
            const gx = x - w / 2 + 0.55 + k;
            if (gx > x + w / 2 - 0.25) continue;
            box(
              gx,
              y + 0.22,
              z + d / 2 + 0.022,
              0.49,
              0.68,
              0.048,
              (floor + k + i) % 3 ? 0x25445b : 0xffd48f,
            );
          }
          for (let k = 0; k < Math.floor(d - 0.5); k += lowMemory ? 2 : 1) {
            if ((floor + k + i) % 4 === 0) continue;
            box(
              x - side * (w / 2 + 0.026),
              y + 0.22,
              z - d / 2 + 0.55 + k,
              0.046,
              0.68,
              0.55,
              (floor + k) % 3 ? 0x284258 : 0xf9b77d,
            );
          }
        }
        // Vertical central Art Deco fin, horizontal balcony strips.
        box(x, b + 0.8, z + d / 2 + 0.18, 0.7, h - 1.0, 0.38, c);
        box(x, b + 1.1, z + d / 2 + 0.42, 0.15, h - 1.6, 0.13, n);
        box(x - 0.3, b + 1.1, z + d / 2 + 0.42, 0.07, h - 1.6, 0.11, n);
        box(x + 0.3, b + 1.1, z + d / 2 + 0.42, 0.07, h - 1.6, 0.11, n);
        for (let j = 0; j < 3; j++)
          box(
            x,
            b + 1.35 + j * 0.34,
            z + d / 2 + 0.24,
            w * 0.77,
            0.12,
            0.12,
            n,
          );
      }
      for (const side of [-1, 1]) {
        const x = side * 18.0;
        box(x, -8.4, 0, 13, 0.8, 17.9, 0x504259);
        box(side * 11.6, -7.64, 0, 1.3, 0.16, 17.9, 0x957381);
        box(side * 11.0, -7.48, 0, 0.11, 0.09, 17.9, 0x63fce0);
        const h = 6.8 + rnd() * 9.0;
        if ((row + (side === 1 ? 1 : 0)) % 4 !== 3)
          hotel(
            side * (16.8 + rnd() * 2.2),
            -1.5,
            5.7 + rnd() * 2.5,
            7.5,
            h,
            side,
            row + (side === 1 ? 2 : 0),
          );
        if (row % 2 === 0)
          hotel(side * 26.8, 4.8, 6.8, 7.8, 13 + rnd() * 8.0, side, row + 3);
        palm(side * 12.0, 4.3 + rnd() * 2, 10.6 + rnd() * 3.2, side * 0.9);
        if ((row + side) % 3 !== 0)
          palm(side * 12.7, -7.6 + rnd() * 3, 9.5 + rnd() * 3.3, -side * 0.8);
        // Low marina craft outside the flight corridor.
        if (row % 2 === 0) {
          let xx = side * 7.6;
          box(xx, -8.1, -5, 1.35, 0.5, 4.8, 0xe5e0d9);
          box(xx, -7.6, -5, 1.03, 0.6, 2.2, 0xffe3c4);
          box(xx, -7.0, -4.7, 0.9, 0.17, 1.0, 0x2f6685);
          box(xx, -6.83, -4.7, 0.05, 1.0, 0.05, 0xeee9d2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat);
      m.position.z = 12 - row * 18;
      m.frustumCulled = false;
      group.add(m);
      rows.push(m);
    }
    return {
      group,
      rows,
      clock,
      travel,
      triangles: rows.reduce(
        (n, m) => n + m.geometry.attributes.position.count / 3,
        0,
      ),
      show(on) {
        group.visible = on;
      },
      update(dt, dz, calm) {
        travel.value = (travel.value + dz) % 162;
        if (!calm) clock.value = (clock.value + dt) % 3600;
        for (const m of rows) {
          m.position.z += dz;
          if (m.position.z > 30) m.position.z -= rows.length * 18;
        }
      },
    };
  }
  const api = { make };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonVice = api;
})(typeof window !== "undefined" ? window : globalThis);
