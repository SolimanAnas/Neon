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
        [9, 6],
        [12, 3],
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
        [19, -5],
        [15, 4],
        [10, 7],
        [15, 7],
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
        [6, -7],
        [19, 6],
        [19, 14],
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
        [15, -3],
        [18, 0],
        [18, 13],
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
        [18, -9],
        [18, -1],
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
        [18, -18],
        [14, -4],
        [9, 4],
        [19, 22],
        [13, 21],
        [7, 15],
        [4, 21],
      ],
    ],
  };
  // Each pair describes a raised wing plate and its running light.
  // Mirror these in both renderers so the card matches the flying model.
  const wings = {
    viper: [
      [[4, -7], [9, 8], [12, 5], [13, 20], [8, 14]],
      [[5, -3], [10, 10], [12, 18], [9, 13]],
    ],
    falcon: [
      [[5, -5], [18, -4], [14, 3], [8, 7], [15, 9], [15, 16], [7, 12]],
      [[6, -3], [17, -3], [13, 0], [9, 0], [7, 5]],
    ],
    spectre: [
      [[4, -10], [18, 6], [18, 12], [10, 8], [7, 12]],
      [[5, -6], [17, 7], [17, 10], [10, 5]],
    ],
    titan: [
      [[7, -5], [10, -13], [14, -9], [14, -2], [17, 1], [17, 12], [11, 19], [10, 5]],
      [[11, -10], [13, -8], [13, 0], [15, 2], [15, 10], [12, 14]],
    ],
    eclipse: [
      [[14, -16], [17, -8], [17, 0], [14, 8], [8, 16], [6, 6], [11, -2]],
      [[14, -13], [15, -5], [13, 3], [8, 10], [11, 1]],
    ],
    phantomX: [
      [[6, -4], [17, -16], [13, -4], [8, 4], [17, 20], [12, 18], [4, 5]],
      [[6, -2], [15, -12], [7, 3], [16, 19], [5, 5]],
    ],
  };
  // Half-width and half-length of each canopy, in centimetres.
  const canopies = {
    viper: [2.5, 13],
    falcon: [3.4, 9],
    spectre: [3, 12],
    titan: [4.5, 8],
    eclipse: [3.3, 11],
    phantomX: [4, 12],
  };
  const ships = {};
  for (const [id, [label, width, side]] of Object.entries(profiles)) {
    const mirror = side
      .slice(1)
      .reverse()
      .map(([x, z]) => [-x, z]);
    const [plate, light] = wings[id];
    const panels = [];
    for (const dir of [-1, 1]) {
      const add = (finish, points) =>
        panels.push({ finish, points: points.map(([x, z]) => [dir * x, z]) });
      add("armor", plate);
      add("trim", light);
      add("hull", [[width, -3], [width + 2, 11], [width + 2, 21],
        [width - 2, 21], [width - 2, 11]]);
      add("glass", [[width, 2], [width + 1.5, 13], [width + 1.5, 20],
        [width - 1.5, 20], [width - 1.5, 13]]);
      add("burner", [[width, 9], [width + 1, 19], [width - 1, 19]]);
    }
    ships[id] = {
      panels,
      canopy: canopies[id],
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
    const [radius, length] = spec.canopy;
    panel(
      [
        [0, -18],
        [Math.max(4, radius + 0.5), 2],
        [3, 18],
        [-3, 18],
        [-Math.max(4, radius + 0.5), 2],
      ],
      0.018,
      0.039,
      hull,
    );
    const cabin = new THREE.Mesh(new THREE.OctahedronGeometry(1), glass);
    cabin.scale.set(radius / 100, 0.038, length / 100);
    cabin.position.set(0, 0.041, 0.01);
    group.add(cabin);
    panel(
      [
        [0, 1 - length * 0.6],
        [0.35, 2],
        [0, 1 + length * 0.6],
        [-0.35, 2],
      ],
      0.003,
      0.079,
      trim,
    );
    const armor = new THREE.MeshStandardMaterial({
      color: 0x91abd2,
      metalness: 0.45,
      roughness: 0.38,
    });
    // Depth and top surface in metres, ordered from wing to engine ridge.
    const layers = {
      armor: [0.009, 0.031, armor],
      trim: [0.002, 0.033, trim],
      hull: [0.031, 0.052, hull],
      glass: [0.003, 0.054, glass],
      burner: [0.003, 0.056, trim],
    };
    for (const { finish, points } of spec.panels)
      panel(points, ...layers[finish]);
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
