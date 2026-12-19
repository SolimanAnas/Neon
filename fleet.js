// Mirrored wing profiles in hundredths of a metre. The same outlines drive
// the Hangar silhouettes and the flight meshes, including the outer fins.
window.NeonFleet = (() => {
  const profiles = {
    viper: [
      "Viper",
      5.2,
      [
        [0, -25],
        [4, -9],
        [14, 15],
        [13, 22],
        [6, 16],
        [3, 19],
      ],
    ],
    falcon: [
      "Falcon",
      6.3,
      [
        [0, -22],
        [5, -7],
        [17, -3],
        [13, 9],
        [16, 18],
        [8, 15],
        [6, 22],
        [3, 18],
      ],
    ],
    spectre: [
      "Spectre",
      5,
      [
        [0, -24],
        [17, 6],
        [17, 14],
        [11, 10],
        [8, 18],
        [4, 15],
        [3, 21],
      ],
    ],
    titan: [
      "Titan",
      7,
      [
        [0, -19],
        [5, -15],
        [6, -5],
        [10, -15],
        [15, -10],
        [16, 16],
        [11, 21],
        [5, 20],
        [3, 16],
      ],
    ],
    eclipse: [
      "Eclipse",
      5.7,
      [
        [0, -19],
        [4, -8],
        [10, -3],
        [14, -19],
        [17, -1],
        [15, 9],
        [8, 20],
        [4, 17],
        [3, 20],
      ],
    ],
    phantomX: [
      "Phantom X",
      7.5,
      [
        [0, -24],
        [5, -5],
        [16, -16],
        [14, -4],
        [9, 4],
        [17, 22],
        [13, 21],
        [7, 15],
        [4, 21],
      ],
    ],
  };
  const ships = {};
  for (const [id, [label, width, side]] of Object.entries(profiles)) {
    const mirror = side
      .slice(1)
      .reverse()
      .map(([x, z]) => [-x, z]);
    ships[id] = {
      label,
      width: width / 100,
      hulls: [[...side, ...mirror]],
      side,
    };
  }

  function build(THREE, spec, hullGeometry) {
    const group = new THREE.Group();
    const hull = new THREE.MeshStandardMaterial({
      color: 0x5374b0,
      roughness: 0.74,
      metalness: 0.34,
      emissive: 0x00ffff,
      emissiveIntensity: 0.09,
    });
    group.userData.hull = hull;
    const glass = new THREE.MeshStandardMaterial({
      color: 0x062446,
      metalness: 0.6,
      roughness: 0.18,
      emissive: 0x071932,
    });
    const trim = new THREE.MeshBasicMaterial({ color: 0x66ffff });
    group.userData.trim = trim;
    function panel(points, depth, height, material) {
      const geometry = hullGeometry(points, depth, height);
      group.add(new THREE.Mesh(geometry, material));
      return geometry;
    }
    const base = panel(spec.hulls[0], 0.044, 0.022, hull);
    const edges = new THREE.LineBasicMaterial();
    group.userData.edges = edges;
    group.add(new THREE.LineSegments(new THREE.EdgesGeometry(base), edges));

    // Raised spine and faceted glass cockpit above the wing deck.
    panel(
      [
        [0, -18],
        [4, 2],
        [3, 18],
        [-3, 18],
        [-4, 2],
      ],
      0.018,
      0.039,
      hull,
    );
    const cabin = new THREE.Mesh(new THREE.OctahedronGeometry(1), glass);
    cabin.scale.set(0.034, 0.038, 0.105);
    cabin.position.set(0, 0.041, 0.01);
    group.add(cabin);
    panel(
      [
        [0, -6],
        [0.35, 2],
        [0, 7],
        [-0.35, 2],
      ],
      0.003,
      0.079,
      trim,
    );
    for (let z = 12; z < 17; z += 2)
      panel(
        [
          [-2, z],
          [2, z],
          [1.7, z + 1],
          [-1.7, z + 1],
        ],
        0.002,
        0.042,
        glass,
      );
    const width = spec.width * 100;
    for (const dir of [-1, 1]) {
      const wing = (pts) => pts.map(([x, z]) => [dir * x, z]);
      const strip = spec.side.slice(1);
      panel(
        wing([
          ...strip,
          ...strip
            .slice()
            .reverse()
            .map(([x, z]) => [x * 0.84, z * 0.86 + 1]),
        ]),
        0.003,
        0.025,
        trim,
      );
      panel(
        wing([
          [width, 0],
          [width + 2, 13],
          [width + 1.5, 21],
          [width - 1.5, 21],
          [width - 2, 13],
        ]),
        0.031,
        0.052,
        hull,
      );
      panel(
        wing([
          [width, 3],
          [width + 1.3, 14],
          [width + 1, 20],
          [width - 1, 20],
          [width - 1.3, 14],
        ]),
        0.003,
        0.054,
        glass,
      );
      panel(
        wing([
          [width, -1],
          [width + 0.6, 15],
          [width - 0.6, 15],
        ]),
        0.003,
        0.055,
        trim,
      );
    }
    for (const dir of [-1, 0, 1]) {
      const nozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.021, 0.043, 10),
        glass,
      );
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(dir * spec.width, 0.024, dir ? 0.206 : 0.173);
      group.add(nozzle);
      const core = new THREE.Mesh(new THREE.CircleGeometry(0.012, 12), trim);
      core.position.copy(nozzle.position);
      core.position.z += 0.022;
      group.add(core);
    }
    return group;
  }
  return { ships, build };
})();
