// Flight coordinates in centimetres. Forward is -Z, up is +Y.
// Each wing station gives span, leading and trailing Z, lift and half-thickness.
// Separate fore and aft wings allow real gaps between the blades.
window.NeonFleet = (() => {
  const ships = {
    viper: {
      label: "Viper", width: 0.052, nose: -26, beam: 3.6, canopy: [2.5, 10],
      wings: [
        [[2, -12, 14, 1, 1.6], [8, 2, 16, 0, 1], [13, 13, 20, 1, 0.5], [14, 17, 22, 4, 0.2]],
      ],
      fin: [5.4, 9, 19, 8, 11, 6],
    },
    falcon: {
      label: "Falcon", width: 0.063, nose: -23, beam: 4.2, canopy: [3, 8],
      wings: [
        [[2, -5, 13, 1, 2], [9, -3, 10, 0, 1.4], [16, -7, 4, -1, 0.7], [20, -10, -5, 1, 0.2]],
        [[4, 10, 18, 1, 1], [14, 13, 18, 2, 0.3]],
      ],
      fin: [1, 6, 17, 3, 10, 5],
    },
    spectre: {
      label: "Spectre", width: 0.05, nose: -25, beam: 4.6, canopy: [3.2, 10],
      wings: [
        [[1, -20, 17, 1, 2], [7, -8, 16, 1, 1.6], [12, 0, 11, 0, 0.9],
         [18, 7, 15, -1, 0.5], [21, 11, 14, -2, 0.18]],
      ],
      fin: [7, 4, 14, 14, 5.5, 4],
    },
    titan: {
      label: "Titan", width: 0.07, nose: -21, beam: 5.4, canopy: [4, 8],
      wings: [
        [[3, -10, 16, 1, 2], [10, -13, 18, 1, 2.2], [15, -5, 16, 1, 1.5], [18, 2, 12, 3, 0.6]],
      ],
      fin: [12, 3, 15, 14, 10, 7],
    },
    eclipse: {
      label: "Eclipse", width: 0.057, nose: -22, beam: 3.9, canopy: [2.9, 9],
      wings: [
        [[3, 2, 18, 1, 1.5], [9, -1, 17, 1, 1.3], [14, -9, 12, 2, 1],
         [16, -18, 8, 3, 0.8], [18, -12, 4, 4, 0.5], [19, -7, -2, 5, 0.2]],
      ],
      fin: [5, 9, 18, 10, 8, 3],
    },
    phantomX: {
      label: "Phantom X", width: 0.075, nose: -26, beam: 4, canopy: [3.1, 11],
      wings: [
        [[2, -7, 9, 1, 1.6], [10, -9, 3, 2, 1], [16, -17, -8, 5, 0.6], [19, -21, -16, 7, 0.2]],
        [[3, -3, 13, 2, 1.5], [11, 6, 17, 3, 1.1], [19, 17, 22, 7, 0.25]],
      ],
      fin: [6, 6, 17, 10, 11, 5],
    },
  };

  function build(THREE, spec) {
    const group = new THREE.Group();
    const { nose, beam, canopy, width } = spec;
    const metal = (color, roughness, metalness) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const hull = metal(0x5374b0, 0.42, 0.36);
    hull.emissiveIntensity = 0.09;
    const silver = metal(0xb3cde9, 0.35, 0.38);
    const dark = metal(0x152238, 0.5, 0.42);
    const glass = metal(0x063766, 0.16, 0.25);
    glass.emissive.setHex(0x032044);
    const trim = new THREE.MeshBasicMaterial({ color: 0x64ffff });
    const core = new THREE.MeshBasicMaterial({ color: 0xf1ffff });
    group.userData = { hull, trim, panel: silver };

    // Batch surfaces by material. Each section is wound around its axis.
    const batches = new Map();
    // Shared vertices at a tip collapse a quad to one triangle.
    function quad(material, a, b, c, d, reverse = false) {
      if (!batches.has(material)) batches.set(material, []);
      const out = batches.get(material);
      if (a !== b && b !== c && a !== c) {
        if (reverse) out.push(...a, ...c, ...b);
        else out.push(...a, ...b, ...c);
      }
      if (c !== d && a !== d && a !== c) {
        if (reverse) out.push(...a, ...d, ...c);
        else out.push(...a, ...c, ...d);
      }
    }
    function join(a, b, finish, reverse = false) {
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length;
        quad(Array.isArray(finish) ? finish[i] : finish, a[i], a[j], b[j], b[i], reverse);
      }
    }

    // Loft elliptical cross sections along the keel. Rolling the profile
    // inward at the exhaust forms the lip and the recessed combustion chamber.
    function loft(x, sections, count = 16) {
      let last;
      for (const [z, y, rx, ry, finish] of sections) {
        const ring = rx === 0 ? Array(count).fill([x, y, z]) : Array.from({ length: count }, (_, i) => {
          const angle = (2 * Math.PI * i) / count;
          return [x + rx * Math.cos(angle), y + ry * Math.sin(angle), z];
        });
        if (last) join(last, ring, finish);
        last = ring;
      }
    }
    // Inlaid light strips follow the curvature of the nose and nacelles.
    const stripe = Array(16).fill(hull);
    stripe[3] = stripe[4] = trim;
    const casing = Array(16).fill(hull);
    casing[1] = casing[6] = silver;
    casing[3] = casing[4] = trim;
    loft(0, [
      [nose, 1, 0, 0], [nose + 4, 1, 1.3, 1, silver],
      [-9, 1, beam * 0.81, 2.6, stripe], [1, 1, beam, 3.6, hull],
      [9, 1.5, beam, 3.5, hull], [16, 2.7, 2.4, 2.4, silver],
    ]);
    const [r, l] = canopy;
    loft(0, [
      [-l - 4, 2.5, 0, 0], [-l, 3.4, r * 0.59, 1.35, silver],
      [-3, 4, r, 3.2, glass], [1, 4, r, 3.35, glass],
      [1.55, 4, r, 3.32, silver], [l * 0.62, 4, r * 0.8, 2.7, glass],
      [l + 3, 3.6, 0, 0, hull],
    ]);
    function engine(x, end, size) {
      const tube = [
        [end - 12, 1.15], [end - 5, 1.05, dark], [end - 4.3, 1.07, trim],
        [end - 2, 1.04, hull], [end - 0.4, 0.94, dark], [end, 0.9, silver],
        [end, 0.77, silver], [end - 0.4, 0.72, trim], [end - 1, 0.62, dark],
        [end - 1, 0.3, trim], [end - 1, 0, core],
      ];
      loft(x, tube.map(([z, scale, m]) => [z, 2.7, size * scale, size * scale, m]));
    }
    engine(0, 19.1, 2.2);

    // The same airfoil can be swept across a wing or up a canted tail.
    // Each pair is chord fraction and relative height above the chord.
    const foil = [[0, 0], [0.07, 0.48], [0.13, 0.68], [0.36, 1],
      [0.72, 0.52], [0.78, 0.41], [0.91, 0.2], [1, 0], [0.38, -0.65]];
    function wing(stations, dir, vertical = false) {
      const finish = [silver, trim, hull, hull, dark, silver, trim, dark, hull];
      let last;
      for (const [span, front, back, lift, thickness] of stations) {
        const ring = foil.map(([u, v]) => {
          const z = front + (back - front) * u;
          const h = thickness * v;
          return vertical ? [dir * (span + h), lift, z] : [dir * span, lift + h, z];
        });
        const reverse = vertical ? dir > 0 : dir < 0;
        if (last) join(last, ring, finish, reverse);
        last = ring;
      }
      const center = last.map(() => last[3]);
      join(last, center, silver, vertical ? dir > 0 : dir < 0);
    }
    for (const dir of [-1, 1]) {
      for (const stations of spec.wings) wing(stations, dir);
      const [root, front, back, tip, height, chord] = spec.fin;
      wing([[root, front, back, 1.5, 0.85], [tip, back - chord, back + 1, height, 0.2]], dir, true);
      const x = dir * width * 100;
      const size = beam > 5 ? 3.35 : 2.48;
      loft(x, [
        [-8, 1, 0, 0], [-3, 1.5, size * 0.75, size * 0.8, silver],
        [4, 2, size * 1.16, size * 1.18, casing], [10, 2.7, size * 1.2, size * 1.2, casing],
        [11, 2.7, size * 1.15, size * 1.15, silver],
      ]);
      engine(x, 22.9, size);
    }
    for (const [material, positions] of batches) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.scale(0.01, 0.01, 0.01);
      geometry.computeVertexNormals();
      group.add(new THREE.Mesh(geometry, material));
    }
    return group;
  }
  return { ships, build };
})();
