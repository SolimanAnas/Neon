/* Batched low-poly city architecture. The mesh is scenery only. */
(function (root) {
  "use strict";
  const palette = {
    mid: [0x101d38, 0x244a74, 0x36baff, 0xf0c885, 0x152746],
    frost: [0x253c50, 0x50718b, 0xc6f7ff, 0xf4e7c8, 0x304a64],
    aurora: [0x092b37, 0x226063, 0x54dfbd, 0xd9e6bb, 0x122e3e],
    acid: [0x252037, 0x544068, 0xc9f65b, 0xe0b2ff, 0x2a2043],
    sun: [0x292334, 0x6b4951, 0xffb35c, 0xffd7a3, 0x40303f],
  };
  function make(THREE, lowMemory) {
    const pos = [],
      uv = [],
      normal = [],
      props = [],
      index = [];
    let seed = 1;
    function face(a, b, c, d, n, w, h, kind) {
      const i = pos.length / 3;
      for (const [j, v] of [a, b, c, d].entries()) {
        pos.push(...v);
        normal.push(...n);
        props.push(kind, seed);
        uv.push(j === 1 || j === 2 ? w : 0, j >= 2 ? h : 0);
      }
      index.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    // Tapered trapezoidal floors allow contrasting crowns, cornices and stepped bases.
    function tier(x, z, y, w, d, h, tw = w, td = d, kind = 0) {
      const a = [x - w / 2, y, z - d / 2],
        b = [x + w / 2, y, z - d / 2],
        c = [x + w / 2, y, z + d / 2],
        q = [x - w / 2, y, z + d / 2];
      const A = [x - tw / 2, y + h, z - td / 2],
        B = [x + tw / 2, y + h, z - td / 2],
        C = [x + tw / 2, y + h, z + td / 2],
        Q = [x - tw / 2, y + h, z + td / 2];
      face(q, c, C, Q, [0, 0, 1], w, h, kind);
      face(b, a, A, B, [0, 0, -1], w, h, kind);
      face(c, b, B, C, [1, 0, 0], d, h, kind);
      face(a, q, Q, A, [-1, 0, 0], d, h, kind);
      face(Q, C, B, A, [0, 1, 0], tw, td, 1);
    }
    function octTier(x, z, y, w, d, h, tw = w, td = d, kind = 0) {
      const corners = (W, D, Y) => {
        const a = W * 0.5,
          b = D * 0.5,
          k = Math.min(W, D) * 0.17;
        return [
          [-a + k, -b],
          [a - k, -b],
          [a, -b + k],
          [a, b - k],
          [a - k, b],
          [-a + k, b],
          [-a, b - k],
          [-a, -b + k],
        ].map(([X, Z]) => [x + X, Y, z + Z]);
      };
      const bottom = corners(w, d, y),
        top = corners(tw, td, y + h);
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8,
          a = bottom[i],
          b = bottom[j],
          dx = b[0] - a[0],
          dz = b[2] - a[2],
          len = Math.hypot(dx, dz);
        face(b, a, top[i], top[j], [dz / len, 0, -dx / len], len, h, kind);
        face(
          [x, y + h, z],
          top[j],
          top[i],
          [x, y + h, z],
          [0, 1, 0],
          tw,
          td,
          1,
        );
      }
    }
    function lightBand(x, z, y, w, d, h = 0.13) {
      tier(x, z, y, w, d, h, w, d, 2);
    }
    function tower(x, z, w, d, h, style) {
      seed++;
      const y = -8.2;
      tier(x, z, y, w * 1.18, d * 1.14, 2.3, w * 1.05, d * 1.06, 1);
      if (style === 0) {
        // Sculpted tapered office tower framed in metal with a stepped crown.
        octTier(x, z, y + 2, w, d, h * 0.72, w * 0.81, d * 0.84);
        octTier(
          x,
          z,
          y + 2 + h * 0.72,
          w * 0.84,
          d * 0.87,
          0.14,
          w * 0.84,
          d * 0.87,
          2,
        );
        octTier(
          x,
          z,
          y + 2 + h * 0.72 + 0.14,
          w * 0.81,
          d * 0.84,
          h * 0.23 - 0.14,
          w * 0.53,
          d * 0.64,
        );
        octTier(
          x,
          z,
          y + 2 + h * 0.95,
          w * 0.56,
          d * 0.67,
          0.6,
          w * 0.52,
          d * 0.62,
          1,
        );
        octTier(
          x,
          z,
          y + 2 + h * 0.95 + 0.6,
          w * 0.55,
          d * 0.65,
          0.12,
          w * 0.55,
          d * 0.65,
          2,
        );
        tier(x, z, y + 2 + h * 0.95 + 0.72, 0.28, 0.28, 2.4, 0.12, 0.12, 1);
        for (const dx of [-0.22, 0.22])
          tier(
            x + dx,
            z,
            y + 2 + h * 0.76,
            0.09,
            0.09,
            h * 0.18,
            0.05,
            0.05,
            2,
          );
        tier(x, z, y + 5 + h * 0.95, 0.22, 0.22, 0.22, 0.22, 0.22, 2);
      } else if (style === 1) {
        // Terraced tower with bright setback lines and deep vertical ribs.
        tier(x, z, y + 2, w, d, h * 0.36);
        lightBand(x, z, y + 2 + h * 0.36, w * 1.03, d * 1.03, 0.12);
        tier(x + 0.28, z, y + 2 + h * 0.36 + 0.12, w * 0.75, d * 0.8, h * 0.34);
        lightBand(
          x + 0.28,
          z,
          y + 2 + h * 0.7 + 0.12,
          w * 0.77,
          d * 0.82,
          0.13,
        );
        tier(
          x - 0.18,
          z,
          y + 2 + h * 0.7 + 0.25,
          w * 0.47,
          d * 0.56,
          h * 0.3,
          w * 0.44,
          d * 0.51,
        );
        tier(
          x - 0.18,
          z,
          y + 2 + h + 0.25,
          w * 0.49,
          d * 0.58,
          0.48,
          w * 0.44,
          d * 0.53,
          1,
        );
        lightBand(x - 0.18, z, y + 2 + h + 0.73, w * 0.45, d * 0.54, 0.12);
      } else if (style === 2) {
        // Paired glass blades joined by a sky bridge, all safely outside the rail.
        const a = x - w * 0.28,
          b = x + w * 0.28,
          bw = w * 0.47;
        tier(a, z, y + 2, bw, d, h, bw * 0.83, d * 0.83);
        tier(b, z + 0.6, y + 2, bw, d * 0.86, h * 0.76, bw * 0.86, d * 0.82);
        tier(x, z + 0.2, y + 2 + h * 0.49, w, d * 0.39, 1.1, w, d * 0.39, 1);
        lightBand(x, z + 0.2, y + 2 + h * 0.49 + 1.1, w, d * 0.4, 0.12);
        lightBand(a, z, y + 2 + h, bw * 0.86, d * 0.86, 0.14);
        lightBand(b, z + 0.6, y + 2 + h * 0.76, bw * 0.88, d * 0.84, 0.14);
      } else {
        // Broad industrial/exchange building with mechanical penthouse.
        tier(x, z, y + 2, w, d, h, w * 0.94, d * 0.94);
        tier(x, z, y + 2 + h, w * 0.98, d * 0.98, 0.45, w * 0.9, d * 0.9, 1);
        lightBand(x, z, y + 2 + h + 0.45, w * 0.91, d * 0.91, 0.11);
        tier(
          x + w * 0.12,
          z,
          y + 2 + h + 0.56,
          w * 0.38,
          d * 0.38,
          1.4,
          w * 0.32,
          d * 0.32,
          1,
        );
      }
    }
    const buildings = [
      [-16.8, -27, 5.5, 5.7, 16, 0],
      [17, -23, 6.5, 5.5, 12.4, 1],
      [-23, -36, 7.5, 6, 21.3, 2],
      [24, -35, 6, 6.2, 19, 0],
      [-12.7, -45, 4.2, 5.4, 10.5, 3],
      [14.3, -44, 5.4, 5.1, 15.0, 2],
      [-32, -52, 8.7, 7.3, 17.3, 1],
      [31, -54, 7.4, 6.2, 14.2, 3],
      [-16, -65, 7.5, 6.8, 23.4, 1],
      [16, -66, 5.3, 6.5, 20.0, 0],
      [-26, -75, 6.1, 7.5, 12.4, 3],
      [27, -75, 7.4, 6.2, 23.2, 2],
      [-44, -72, 10, 8, 17.5, 0],
      [49, -74, 8, 8, 19.3, 1],
      [-13.5, -88, 4.8, 6.1, 13.5, 2],
      [14.5, -88, 5.2, 6.1, 11.8, 1],
      [-36, -95, 8.1, 7, 22.8, 0],
      [38, -92, 7.8, 7.5, 16.8, 3],
      [-20, -110, 6.9, 8, 10.5, 3],
      [24, -111, 8, 8, 16.9, 0],
      [-48, -109, 9.5, 7.5, 19, 1],
      [53, -105, 7.5, 8, 21.8, 2],
    ];
    buildings.forEach((row, i) => {
      if (!lowMemory || i < 12 || i % 2 === 0) tower(...row);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("facade", new THREE.Float32BufferAttribute(props, 2));
    g.setIndex(index);
    const m = new THREE.ShaderMaterial({
      uniforms: {
        wall: { value: new THREE.Color() },
        reflection: { value: new THREE.Color() },
        neon: { value: new THREE.Color() },
        warm: { value: new THREE.Color() },
        haze: { value: new THREE.Color() },
      },
      extensions: { derivatives: true },
      vertexShader: `
      attribute vec2 facade;
      varying vec2 cells; varying vec2 data; varying vec3 faceNormal; varying vec3 vp;
      void main(){ cells=uv; data=facade; faceNormal=normal; vec4 p=modelViewMatrix*vec4(position,1.); vp=p.xyz; gl_Position=projectionMatrix*p; }`,
      fragmentShader: `
      uniform vec3 wall,reflection,neon,warm,haze;
      varying vec2 cells; varying vec2 data; varying vec3 faceNormal; varying vec3 vp;
      float rand(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+floor(data.y+.5)*17.31)*43758.5453);}
      void main(){
        float distanceToEye=length(vp);
        float faceLight=.52+.39*max(faceNormal.z,0.)+.21*max(-faceNormal.x,0.)+.18*max(faceNormal.y,0.);
        vec3 c=wall*faceLight;
        if(data.x<.5){
          float cladding=mod(floor(data.y+.5),3.);
          vec2 grid=cells/vec2(cladding<.5?.56:cladding<1.5?1.14:.82,cladding<.5?1.32:cladding<1.5?.91:1.10);
          vec2 f=fract(grid), id=floor(grid);
          float r=rand(id);
          vec2 aa=clamp(fwidth(grid)*.7,vec2(.012),vec2(.23));
          float edgeX=cladding<.5?.055:cladding<1.5?.035:.1;
          float edgeY=cladding<.5?.065:cladding<1.5?.19:.13;
          float glass=smoothstep(edgeX-aa.x,edgeX+aa.x,f.x)*(1.-smoothstep(1.-edgeX-aa.x,1.-edgeX+aa.x,f.x))*smoothstep(edgeY-aa.y,edgeY+aa.y,f.y)*(1.-smoothstep(1.-edgeY-aa.y,1.-edgeY+aa.y,f.y));
          float band=pow(max(0.,sin(cells.y*.21+data.y*.7+cells.x*.20)),4.);
          float skyReflection=(.21+band*.60+.12*f.y)*faceLight;
          vec3 panel=mix(c,reflection,skyReflection);
          float lit=smoothstep(cladding<.5?.83:.71,.91,r);
          vec3 room=mix(neon,warm,step(.79,r));
          float interior=lit*(.35+.65*smoothstep(.1,.8,f.y));
          panel=mix(panel,room,interior*.76);
          c=mix(c*.8,panel,glass);
          // Recessed mullions and brushed aluminum slab edges.
          float mullion=1.-smoothstep(.030,.105,min(f.x,1.-f.x));
          float floorLine=1.-smoothstep(.025,.09,min(f.y,1.-f.y));
          c+=reflection*(mullion*.10+floorLine*.09)*faceLight;
          float strip=pow(1.-abs(2.*f.x-1.),14.)*step(.985,rand(vec2(id.x,0.0)));
          c+=neon*strip*.25;
        } else if(data.x>1.5) {
          c=mix(neon,vec3(1.),.22)*(.68+.32*faceLight);
        } else {
          c=mix(wall,reflection,.21+.14*sin(cells.y*.8))*faceLight;
          c+=reflection*(1.-smoothstep(.04,.12,abs(fract(cells.x*.9)-.5)))*.08;
        }
        float mist=smoothstep(24.,150.,distanceToEye);
        c=mix(c,haze,mist*.53);
        gl_FragColor=vec4(c,1.);
      }`,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.userData.setTheme = (key) => {
      const p = palette[key] || palette.mid;
      ["wall", "reflection", "neon", "warm", "haze"].forEach((n, i) =>
        m.uniforms[n].value.setHex(p[i]),
      );
    };
    mesh.userData.setTheme("mid");
    return mesh;
  }
  const api = { make };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NeonRailCity = api;
})(typeof window !== "undefined" ? window : globalThis);
