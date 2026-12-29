// Checks that every art file the game loads exists and that the models
// parse with the game's own reader and have the shape the game expects.
const fs = require("fs");
const path = require("path");
const { readGLB } = require("../art.js");

const root = path.join(__dirname, "..");
const files = [
  "visuals.js",
  "city.js",
  "frost.js",
  "midnight.js",
  "aurora.js",
  "acid.js",
  "sunset.js",
  "vice.js",
  "atlantis.js",
  "saturn.js",
  "assets/models/ship-arrow.glb",
  "assets/models/ship-interceptor.glb",
  "assets/models/ship-twin.glb",
  "assets/ui/ui-icons.svg",
  "assets/textures/cloud-deck.webp",
  "assets/models/rail-segment.glb",
  "assets/models/pickup-gem.glb",
  "assets/models/background-structures.glb",
  "assets/textures/danger-emissive.png",
  "assets/textures/phase-cyan-emissive.png",
  "assets/textures/phase-magenta-emissive.png",
  "assets/textures/gem-emissive.png",
  "assets/textures/sky-night.webp",
  "assets/textures/sky-night-low.webp",
  "assets/textures/sky-night.png",
  "assets/textures/skyline-ring.png",
  "assets/textures/cloud-sea.webp",
  "assets/textures/cloud-sea.png",
  "assets/fx/fx-shield.png",
  "assets/fx/fx-crash.png",
  "assets/fx/fx-speed-lines.png",
  "assets/ui/wordmark.svg",
];

let failed = false;
function fail(message) {
  failed = true;
  console.error("FAIL " + message);
}

for (const file of files)
  if (!fs.existsSync(path.join(root, file))) fail(file + " is missing");

// The installable app and Google Play listing use different image sizes.
for (const [file, width, height] of [
  ["icons/icon-192.png", 192, 192],
  ["icons/icon-512.png", 512, 512],
  ["assets/ui/app-icon.png", 512, 512],
  ["assets/ui/feature-graphic.png", 1024, 500],
]) {
  const image = fs.readFileSync(path.join(root, file));
  if (
    image.length < 24 ||
    image.toString("ascii", 1, 4) !== "PNG" ||
    image.readUInt32BE(16) !== width ||
    image.readUInt32BE(20) !== height
  )
    fail(file + " must be a " + width + " × " + height + " PNG");
}

// The Hangar reads a transparent 3 × 3 sheet of 192 px square cells.
const hangar = fs.readFileSync(path.join(root, "assets/ui/hangar.webp"));
if (
  hangar.length < 30 ||
  hangar.toString("ascii", 8, 16) !== "WEBPVP8X" ||
  !(hangar[20] & 0x10) ||
  hangar.readUIntLE(24, 3) + 1 !== 576 ||
  hangar.readUIntLE(27, 3) + 1 !== 576
)
  fail("Hangar thumbnails must be a transparent 576 × 576 WebP");
// The home screen reads ten world pictures, five to a row.
const worlds = fs.readFileSync(path.join(root, "assets/ui/worlds.webp"));
if (
  worlds.toString("ascii", 8, 16) !== "WEBPVP8 " ||
  worlds.readUInt16LE(26) !== 1080 ||
  worlds.readUInt16LE(28) !== 272
)
  fail("World cards must be a 1080 × 272 WebP");

function range(array, axis) {
  let min = Infinity,
    max = -Infinity;
  for (let i = axis; i < array.length; i += 3) {
    min = Math.min(min, array[i]);
    max = Math.max(max, array[i]);
  }
  return [min, max];
}

function checkShip(glb) {
  if (glb.material.maps.emissive < 0) fail("ship has no emissive map");
  const p = glb.attributes.POSITION.array;
  for (const [axis, low, high] of [
    [0, -0.14, 0.14],
    [1, 0, 0.1],
    [2, -0.23, 0.23],
  ]) {
    const [min, max] = range(p, axis);
    if (min < low - 1e-6 || max > high + 1e-6)
      fail("ship outside player envelope on axis " + axis);
    if (axis === 1 && Math.abs(min) > 1e-6) fail("ship underside off origin");
  }
  const count = glb.index ? glb.index.array.length : p.length / 3;
  if (count / 3 >= 600) fail("ship too detailed");
}

const expect = {
  "ship-arrow.glb": checkShip,
  "ship-interceptor.glb": checkShip,
  "ship-twin.glb": checkShip,
  "rail-segment.glb": (glb) => {
    const p = glb.attributes.POSITION.array;
    const [z0, z1] = range(p, 2);
    if (Math.abs(z1) > 0.01 || Math.abs(z0 + 10) > 0.01)
      fail("rail segment should run from z 0 to -10, got " + z1 + " to " + z0);
    let rMin = Infinity,
      rMax = 0;
    for (let i = 0; i < p.length; i += 3) {
      const r = Math.hypot(p[i], p[i + 1]);
      rMin = Math.min(rMin, r);
      rMax = Math.max(rMax, r);
    }
    if (rMin < 0.95 || rMax > 1.05)
      fail("rail radius should be about 1, got " + rMin + " to " + rMax);
    for (const key of ["base", "emissive", "normal", "mr"])
      if (glb.material.maps[key] < 0) fail("rail has no " + key + " map");
  },
  "pickup-gem.glb": (glb) => {
    const embedded = glb.images[glb.material.maps.emissive];
    if (!embedded) return fail("gem has no emissive map");
    const map = path.join(root, "assets/textures/gem-emissive.png");
    if (fs.existsSync(map) && !fs.readFileSync(map).equals(embedded.bytes))
      fail("external gem map differs from the embedded map");
  },
  "background-structures.glb": (glb) => {
    if (glb.material.maps.emissive < 0) fail("pylons have no emissive map");
  },
};

for (const [name, check] of Object.entries(expect)) {
  const file = path.join(root, "assets/models", name);
  if (!fs.existsSync(file)) continue;
  try {
    const glb = readGLB(fs.readFileSync(file));
    const count = glb.attributes.POSITION.array.length / 3;
    for (const [key, a] of Object.entries(glb.attributes))
      if (a.array.length / a.size !== count)
        fail(name + " " + key + " has a different vertex count");
    for (const key of ["POSITION", "NORMAL", "TEXCOORD_0"])
      if (!glb.attributes[key]) fail(name + " has no " + key);
    check(glb);
    const tris = (glb.index ? glb.index.array.length : count) / 3;
    console.log(`ok   ${name}: ${tris} triangles, ${glb.images.length} images`);
  } catch (error) {
    fail(name + ": " + error.message);
  }
}

// Keep the atlas windows in sync with the 256 px animation cells. A wrong
// grid can still decode successfully and bleed adjacent frames into play.
for (const [name, rows] of [
  ["shield", 2],
  ["crash", 3],
]) {
  const file = path.join(root, "assets/fx/fx-" + name + ".png");
  if (!fs.existsSync(file)) continue;
  const data = fs.readFileSync(file);
  if (
    data.length < 24 ||
    data.readUInt32BE(16) !== 1024 ||
    data.readUInt32BE(20) !== rows * 256
  )
    fail(name + " must use a 4 by " + rows + " sheet of 256 px frames");
}

if (failed) process.exit(1);
console.log("All art files are in place.");

// The new city stays outside the playable rail, is deterministic, and uses one
// mesh even on low-memory devices. Its shader uniforms change without remaking
// geometry, and the offline app shell must always include the city code.
const assert = require("node:assert/strict");
const THREE = require("../vendor/three.min.js");
const city = require("../city.js");
const standard = city.make(THREE, false);
const compact = city.make(THREE, true);
const geometry = standard.geometry;
const pointCount = geometry.attributes.position.count;
assert(standard.isMesh && compact.isMesh);
assert(geometry.index.count / 3 < 4 * 984, "city must be lighter than four old pylons");
assert(compact.geometry.index.count < geometry.index.count, "low memory must reduce geometry");
for (const key of ["position", "normal", "uv", "facade"]) {
  assert.equal(geometry.attributes[key].count, pointCount);
  assert(geometry.attributes[key].array.every(Number.isFinite), key + " contains invalid values");
}
for (let i = 0; i < pointCount; i++) {
  const x = geometry.attributes.position.getX(i);
  assert(Math.abs(x) > 9, "city geometry enters the rail corridor");
}
assert.deepEqual(city.make(THREE, false).geometry.attributes.position.array, geometry.attributes.position.array);
// The towers stream past with the rail and repeat without a jump.
const travel = standard.material.uniforms.travel;
standard.userData.travel(12);
assert.equal(travel.value, 12);
standard.userData.travel(160);
assert.equal(travel.value, 12);
// Buildings stand still: they may fade in with distance, never rise or sink.
assert(!/\bat\.y\b/.test(standard.material.vertexShader), "towers must not move vertically");
assert(/cityCoverage\(up, near\)/.test(standard.material.fragmentShader), "towers must fade in");
assert(/return fade \* smoothstep\(1.9, 6.2, height\)/.test(standard.material.fragmentShader));
assert(/if \(alpha <= 0\.\) discard/.test(standard.material.fragmentShader));
assert.equal(standard.material.depthWrite, false, "only the dedicated pass writes depth");
const [depth] = standard.children;
assert.equal(depth.material.colorWrite, false);
assert.equal(depth.material.depthWrite, true);
assert.equal(depth.material.transparent, true, "keep the pass in the transparent render order");
assert.equal(depth.material.vertexShader, standard.material.vertexShader);
assert(/if \(cityCoverage\(cells.y, near\) <= 0\.\) discard/.test(depth.material.fragmentShader));
assert(/return fade \* smoothstep\(1.9, 6.2, height\)/.test(depth.material.fragmentShader));
assert(!/rand\(|fwidth\(|reflection/.test(depth.material.fragmentShader), "depth pass must not shade the facade");
assert.equal(depth.geometry, geometry, "reuse the same geometry, without copying buffers");
assert.equal(compact.children[0].material.depthWrite, true);
assert.equal(compact.material.depthWrite, false);
assert.equal(depth.material.uniforms.travel, travel, "both passes must move together");
assert(depth.renderOrder < standard.renderOrder);
const palettes = new Set();
for (const theme of ["mid", "aurora", "frost", "acid", "sun", "tokyo", "mars", "vice", "atlantis", "saturn"]) {
  standard.userData.setTheme(theme);
  const finishes = ["frost", "mid", "aurora", "acid", "sun"];
  assert.equal(standard.material.uniforms.finish.value, finishes.indexOf(theme) + 1);
  palettes.add(standard.material.uniforms.wall.value.getHexString());
  assert.equal(standard.geometry, geometry);
}
assert.equal(palettes.size, 10);
// Tokyo's signs hang clear of the rail and never cover one another.
const tokyo = require("../tokyo.js");
const signs = tokyo.hangSigns(standard.userData.rows);
assert(signs.length > 16);
for (const s of signs) {
  assert(Math.abs(s.x) - s.wide / 2 > 6, "sign too close to the rail");
  assert(tokyo.SIGNS[s.face]);
  for (const o of signs)
    if (o !== s && o.home === s.home)
      assert(Math.abs(o.y - s.y) >= (o.tall + s.tall) / 2, "signs overlap");
}
// Windows checkouts may use CRLF line endings.
const shell = fs.readFileSync(path.join(root, "index.html"), "utf8").replace(/\r\n/g, "\n");
const worker = fs.readFileSync(path.join(root, "sw.js"), "utf8");
assert(shell.includes('src="city.js"'));
assert(shell.includes('src="tokyo.js"') && worker.includes('"tokyo.js"'));
assert(shell.includes('!parts.city'));
assert(shell.includes("parts.city.userData.travel(dz)"), "the city must move with the rail");
assert(shell.includes('models/background-structures.glb'));
assert(worker.includes('"city.js"'));
assert(worker.includes('"models/background-structures.glb"'));
console.log("City: " + geometry.index.count / 3 + " triangles; ten themes, low-memory detail, clear corridor, fallback and offline shell passed.");

// Tokyo allocates lazily on first visit, batches its street canyon and wet
// reflections, stays clear of the rail corridor, and halves geometry on
// low-memory devices while hiding rain under reduced motion.
const gradient = { addColorStop() {} };
const canvasContext = new Proxy({}, {
  get(target, key) {
    if (key === "createRadialGradient" || key === "createLinearGradient") return () => gradient;
    if (key === "getImageData") return () => ({ data: [0, 0, 0, 0] });
    return target[key] ?? (() => {});
  },
});
const fakeDocument = { createElement: () => ({ getContext: () => canvasContext }) };
let tokyoFullTriangles;
for (const lowMemory of [false, true]) {
  const effect = tokyo.make(THREE, { lowMemory, document: fakeDocument });
  assert(!effect.group.visible && !effect.weather.visible, "Tokyo must start hidden");
  assert.equal(effect.group.children.length, lowMemory ? 5 : 7);
  assert.equal(effect.weather.children.length, lowMemory ? 2 : 3);
  const koi = effect.group.getObjectByName("Sky koi");
  assert(koi && koi.material.uniforms.clock === effect.uniforms.clock);
  assert(koi.geometry.index.count / 3 <= (lowMemory ? 650 : 1750));
  // Bounded fragment workload and weather, not merely fewer city triangles.
  const weatherQuads = effect.weather.children.reduce((n, mesh) => n + mesh.geometry.index.count / 6, 0);
  assert.equal(weatherQuads, lowMemory ? 144 : 1496);
  const skyShader = effect.group.children[0].material.fragmentShader;
  const cityShader = effect.group.children[1].material.fragmentShader;
  if (lowMemory) {
    assert(skyShader.includes("vec3 skyline(") && !skyShader.includes("rainRippleGrad(vec2(uv"));
    assert(cityShader.length < 8500 && skyShader.length < 10500);
  } else {
    assert(skyShader.includes("vec3 wetGround("));
    assert(cityShader.includes("vec3 towerFacade("));
  }
  const city = effect.group.children[1];
  assert(city.material.uniforms.petals.value.isCanvasTexture);
  assert(city.geometry.attributes.tag.array.some((v, i) => i % 2 === 1 && v === 10),
    "flower sprays share the existing city batch");
  assert.equal(effect.weather.children[0].material.uniforms.clock, effect.uniforms.clock);
  const meshes = [...effect.group.children, ...effect.weather.children];
  assert(meshes.every((m) => m.isMesh && !m.children.length && !Array.isArray(m.material)));
  assert(effect.triangles <= (lowMemory ? 3200 : 8500), "Tokyo geometry budget");
  if (lowMemory) assert(effect.triangles < tokyoFullTriangles / 2, "halve Tokyo geometry on low-memory devices");
  else tokyoFullTriangles = effect.triangles;
  if (!lowMemory) {
    assert.equal(effect.group.children[2].geometry, effect.group.children[1].geometry, "reuse city geometry for reflections");
    assert.equal(effect.group.children[5].geometry, effect.group.children[4].geometry, "reuse sign geometry for reflections");
  }
  for (const mesh of effect.group.children.slice(1)) {
    const pos = mesh.geometry.attributes.position;
    if (mesh === koi) {
      // The koi passes above the rail. Allow for the full downward bend
      // of its swimming spine, bob, and the trailing fin tips.
      for (let i = 0; i < pos.count; i++)
        assert(koi.position.y + (pos.getY(i) - .53) * koi.scale.y > 6, "koi enters the flight corridor");
    } else {
      for (let i = 0; i < pos.count; i++)
        assert(Math.abs(pos.getX(i)) > 6, "Tokyo scenery enters the flight corridor");
    }
  }
  for (const { material, geometry: shape } of meshes) {
    assert(!/pow\(\s*\(/.test(material.fragmentShader), "avoid unsafe pow() in Tokyo fragment shader");
    for (const name of Object.keys(shape.attributes))
      assert(shape.attributes[name].array.every(Number.isFinite), "Tokyo attribute " + name);
  }
  effect.show(true, false);
  assert(effect.group.visible && effect.weather.visible);
  effect.update(0.25, tokyo.LOOP + 2, false);
  assert.equal(effect.travel.value, 2);
  const rainClock = effect.uniforms.clock.value;
  assert(rainClock > 0);
  effect.show(true, true);
  effect.update(0.25, 3, true);
  assert(effect.group.visible && !effect.weather.visible, "reduced motion must hide rain");
  assert.equal(effect.uniforms.clock.value, rainClock, "reduced motion freezes animated weather and clouds");
  assert.equal(effect.travel.value, 5, "street canyon still moves with the rail");
  effect.show(false, false);
  assert(!effect.group.visible && !effect.weather.visible);
  effect.show(true, false);
  assert(effect.weather.visible);
}
// Every scene can shed pixel cost after sustained pressure.
{
  const match = shell.match(/function adaptiveRenderScale\(current, averageMs\) \{[\s\S]*?\n        \}/);
  assert(match);
  const adaptive = new Function(match[0] + ";return adaptiveRenderScale;")();
  assert.equal(adaptive(1.8, 16), 1.8);
  assert.equal(adaptive(1, 28), 1);
  assert.equal(adaptive(1, 40), .82);
  assert.equal(adaptive(.82, 40), .72);
  assert.equal(adaptive(.72, 40), .72);
  assert.equal(adaptive(1.8, 30), 1.8 * .82);
  assert(shell.includes("renderScale = initialScale"));
}
assert(shell.includes("parts.tokyo.show(on, calm)"), "apply current motion preference every frame");
assert(shell.includes("if (on) parts.tokyo.update(dt, dz, calm)"), "keep street canyon scrolling while freezing calm weather");
console.log("Tokyo: " + tokyoFullTriangles + " city triangles, clear corridor, reflections, reduced motion and both detail tiers passed.");

// Mars: rocks and bases stay clear of the rail and of one another.
const mars = require("../mars.js");
const marsParts = [
  ...mars.rocks.map(([x, z, w, d]) => ({ x, z, w: w * 1.3, d: d * 1.3 })),
  ...mars.bases.map(([x, z, s]) => ({ x: x + Math.sign(x) * s * 0.85, z: z - s * 0.4, w: s * 4, d: s * 3.4 })),
];
marsParts.forEach((a, i) => {
  assert(Math.abs(a.x) - a.w / 2 > 6, "Mars scenery too close to the rail");
  for (const b of marsParts.slice(i + 1)) {
    const gap = Math.abs(a.z - b.z) % 160, along = Math.min(gap, 160 - gap);
    assert(Math.abs(a.x - b.x) > (a.w + b.w) / 2 || along > (a.d + b.d) / 2, "Mars scenery overlaps: " + JSON.stringify([a, b]));
  }
});
let marsTriangles = Infinity;
for (const lowMemory of [false, true]) {
  const world = mars.make(THREE, { lowMemory });
  assert(world.triangles <= 15000, "Mars land geometry budget");
  if (lowMemory) assert(world.triangles <= marsTriangles / 2, "halve the land geometry on small devices");
  marsTriangles = world.triangles;
  assert(!world.group.visible && !world.weather.visible, "Mars must start hidden");
  const meshes = [...world.group.children, ...world.weather.children];
  assert(meshes.length <= 5, "keep the canyon and stations batched");
  assert(meshes.every(m => m.isMesh && !m.children.length && !Array.isArray(m.material)));
  // Check the generated edges, including the arch feet, masts and shadows.
  const land = meshes.find(m => m.geometry.attributes.kind);
  const positions = land.geometry.attributes.position;
  assert.equal(positions.count, world.triangles * 3);
  for (let i = 0; i < positions.count; i++)
    assert(Math.abs(positions.getX(i)) > 6, "Mars vertex inside the flight corridor");
  for (const { material, geometry: shape } of meshes) {
    // pow() of a negative number is undefined and once blanked the desert.
    assert(!/pow\(\s*\(/.test(material.fragmentShader));
    for (const name of Object.keys(shape.attributes))
      assert(shape.attributes[name].array.every(Number.isFinite), name);
  }
  world.show(true, false);
  world.update(0.02, 1, false);
  assert(world.group.visible && world.weather.visible && world.devils.visible);
  assert.equal(world.travel.value, 1);
  const dustTime = world.devils.material.uniforms.clock.value;
  assert(dustTime > 0);
  world.show(true, true);
  world.update(0.02, 1, true);
  assert(world.group.visible && !world.weather.visible && !world.devils.visible, "reduced motion hides the dust");
  assert.equal(world.devils.material.uniforms.clock.value, dustTime, "reduced motion freezes the dust");
  assert.equal(world.travel.value, 2, "the land still moves with the rail");
  world.update(0.02, 159, false);
  assert.equal(world.travel.value, 1, "the land repeats");
  world.show(false, false);
  assert(!world.group.visible && !world.weather.visible);
}
assert(shell.includes('src="mars.js"') && worker.includes('"mars.js"'));
assert(shell.includes("if (on) parts.mars.update(dt, dz, calm)"));
console.log("Mars: clear corridor, no overlaps, hidden startup, reduced motion and both detail tiers passed.");


// Vice Coast has a fixed draw budget independent of the number of hotels,
// windows and palm fronds. Reflections share geometry on the larger tier.
const vice = require("../vice.js");
assert(shell.includes('src="vice.js"') && worker.includes('"vice.js"'));
let fullTriangles;
for (const lowMemory of [false, true]) {
  const coast = vice.make(THREE, { lowMemory });
  const [bay, marina, mirror] = coast.group.children;
  assert(!coast.group.visible);
  assert.equal(coast.group.children.length, lowMemory ? 2 : 3);
  assert(coast.group.children.every(mesh => mesh.isMesh && !mesh.children.length && !Array.isArray(mesh.material)));
  if (mirror) assert.equal(mirror.geometry, marina.geometry);
  const shape = marina.geometry;
  const { position, tag } = shape.attributes;
  const triangles = shape.index.count / 3;
  assert(triangles < (lowMemory ? 4200 : 9500));
  if (lowMemory) assert(triangles < fullTriangles / 2);
  else fullTriangles = triangles;
  for (const attr of Object.values(shape.attributes)) {
    assert.equal(attr.count, position.count);
    assert(attr.array.every(Number.isFinite));
  }
  for (let i = 0; i < shape.index.count; i += 3) {
    const [a, b, c] = shape.index.array.subarray(i, i + 3);
    const side = Math.sign(position.getX(a));
    for (const v of [a, b, c]) {
      assert(side * position.getX(v) > 6, "geometry cuts across the flight corridor");
      assert.equal(tag.getX(v), tag.getX(a), "a triangle cannot wrap separately from its lot");
    }
  }
  const { travel, clock } = bay.material.uniforms;
  assert.equal(marina.material.uniforms.travel, travel);
  assert.deepEqual(vice.make(THREE, { lowMemory }).group.children[1].geometry.attributes.position.array, position.array);
  coast.show(true);
  coast.update(.25, vice.LOOP + 1, false);
  assert(coast.group.visible);
  assert.equal(travel.value, 1);
  assert.equal(clock.value, .25);
  coast.update(.25, 2, true);
  assert.equal(travel.value, 3);
  assert.equal(clock.value, .25, "reduced motion freezes the clouds and waves");
  for (let i = 0; i < 800; i++) {
    coast.update(.02, 1, false);
    assert(travel.value >= 0 && travel.value < vice.LOOP);
  }
  coast.show(false);
  assert(!coast.group.visible);
  console.log("Vice Coast: " + triangles + " marina triangles, " + coast.group.children.length + " draws, clear corridor and motion settings passed.");
}

// Frost reuses one valley mesh for its mirrored lake.
const frost = require("../frost.js");
assert(shell.includes('src="frost.js"') && worker.includes('"frost.js"'));
for (const lowMemory of [false, true]) {
  const alpine = frost.make(THREE, { lowMemory });
  const [peaks, flakes] = alpine.group.children;
  assert.equal(alpine.group.children.length, lowMemory ? 5 : 6);
  const [, , sky, banks, reflection] = alpine.group.children;
  const { distanceZ, field } = sky.material.uniforms;
  assert(field.value.isDataTexture);
  assert.equal(banks.material.uniforms.distanceZ, distanceZ);
  if (!lowMemory) assert.equal(reflection.geometry, banks.geometry);
  assert(alpine.group.children.at(-1).isPoints);
  const bank = banks.geometry.attributes;
  for (const attr of Object.values(bank)) {
    assert(attr.array.every(Number.isFinite));
    assert.equal(attr.count, bank.position.count);
  }
  assert(banks.geometry.index.count / 3 < (lowMemory ? 17000 : 33000));
  const anchors = new Set();
  for (let i=0;i<bank.position.count;i++) {
    const z = bank.tag.getX(i);
    if (z === 0) assert(bank.position.getZ(i) < -65);
    else {
      anchors.add(z);
      assert(Math.abs(bank.position.getX(i)) > 6);
    }
  }
  assert.equal(anchors.size, 16);
  assert(peaks.isMesh && flakes.isPoints);
  const { position, color } = peaks.geometry.attributes;
  assert(position.count / 3 < (lowMemory ? 2000 : 7000));
  assert.equal(position.count, color.count);
  assert.equal(color.itemSize, 4);
  assert(position.array.every(Number.isFinite) && color.array.every(Number.isFinite));
  assert.deepEqual(position.array,
    frost.make(THREE, { lowMemory }).group.children[0].geometry.attributes.position.array);
  for (let i = 0; i < position.count; i++)
    assert(position.getZ(i) < -65, "the ridge stays behind all nearby towers");
  assert(flakes.geometry.attributes.position.count <= (lowMemory ? 600 : 1200));
  const { time, travel } = flakes.material.uniforms;
  alpine.update(.25, 43, false);
  assert.equal(travel.value, 1);
  alpine.update(.25, 1, true);
  assert(!flakes.visible && peaks.visible);
  assert.equal(distanceZ.value, 44);
  assert.equal(sky.material.uniforms.time, time);
  assert.equal(time.value, .25);
  assert.equal(travel.value, 1);
  alpine.update(.25, 1, false);
  assert(flakes.visible);
  console.log("Frost: " + position.count / 3 + " mountain triangles, snowfall and reduced motion passed.");
}

// Midnight shares the city and adds distant masts, a moon and traffic.
const midnight = require("../midnight.js");
assert(shell.includes('src="midnight.js"') && worker.includes('"midnight.js"'));
for (const lowMemory of [false, true]) {
  const night = midnight.make(THREE, { lowMemory });
  const [moon, towers, rail, lamps, lanes] = night.group.children;
  const { clock, trains, flow } = lanes.material.uniforms;
  assert.equal(night.group.children.length, lowMemory ? 5 : 6);
  for (const mesh of [rail, lamps]) assert.equal(mesh.material.uniforms.trains, trains);
  const texture = moon.material.uniforms.surface.value.image;
  assert.equal(texture.width, lowMemory ? 128 : 256);
  assert.equal(texture.data.length, texture.width ** 2 * 4);
  assert.deepEqual(texture.data,
    midnight.make(THREE, { lowMemory }).group.children[0].material.uniforms.surface.value.image.data);
  let triangles = 0;
  for (const mesh of night.group.children) {
    const geometry = mesh.geometry;
    for (const attribute of Object.values(geometry.attributes))
      assert(attribute.array.every(Number.isFinite));
    triangles += (geometry.index?.count ?? geometry.attributes.position.count) / 3;
  }
  assert(triangles < (lowMemory ? 2300 : 6800));
  const reach = (mesh) => {
    const { array } = mesh.geometry.attributes.position;
    return Math.max(...array.filter((_, i) => i % 3 === 0).map(Math.abs));
  };
  const spots = towers.geometry.attributes.position;
  for (let i = 0; i < spots.count; i++)
    assert(Math.abs(spots.getX(i)) > 6, "Midnight scenery enters the flight corridor");
  // The shader places these around their own lines, at least this far out.
  assert(9.15 - 1.16 - reach(lanes) > 6, "the expressway enters the flight corridor");
  assert(8.3 - .036 * 8 - reach(rail) > 6, "the monorail enters the flight corridor");
  const menuHeight = moon.position.y;
  night.update(.25, 0, 1, true);
  assert(moon.position.y > menuHeight && moon.position.z < -90);
  assert.equal(clock.value, 0, "reduced motion stops traffic");
  const [meeting, leaving] = trains.value.toArray();
  night.update(0, 3, 1, true);
  assert.equal(flow.value.x, 3, "the viaduct travels with the city");
  assert(Math.abs(trains.value.x - meeting - 3) < 1e-9);
  night.update(.25, 0, 1, false);
  assert.equal(clock.value, .25);
  assert(trains.value.x > meeting + 3 && trains.value.y < leaving + 3, "trains run in opposite directions");
  console.log("Midnight: " + triangles + " triangles, clear corridor, lunar map and motion settings passed.");
}

// Streamed scenery may only fade in at full size. Growing it out of the
// ground, or bringing it through a fixed landmark, reads as a pop-up.
function emerges(mesh, name, origin, fixed, travelTo, streamed = () => true) {
  const { position } = mesh.geometry.attributes;
  const [solid, depth, hazy] = mesh.material;
  assert(!solid.transparent && hazy.transparent && depth.transparent && !depth.colorWrite);
  const source = solid.vertexShader;
  assert(!/point\.[xyz]+ (\*=|= point\.[xyz]+ \*)[^;]*smoothstep/.test(source), name + " scenery changes size");
  const start = Number(source.match(/haze = smoothstep\((-[\d.]+),/)[1]);
  let back = 0, front = -Infinity;
  for (let i = 0; i < position.count; i++) {
    if (fixed(i)) front = Math.max(front, position.getZ(i));
    else back = Math.min(back, position.getZ(i) - origin(i));
  }
  // At every point of the loop each piece in view is drawn exactly once, and
  // only pieces in the haze take the extra passes.
  const full = Number(source.match(/haze = smoothstep\(-[\d.]+,(-[\d.]+),/)[1]);
  for (let travel = 0; travel < 160; travel += 5) {
    travelTo(travel);
    const drawn = [0, 1, 2].map(() => new Uint8Array(position.count));
    for (const { start: from, count, materialIndex } of mesh.geometry.groups)
      if (materialIndex < 3)
        for (let i = from; i < from + count; i++) drawn[materialIndex][i]++;
    for (let i = 0; i < position.count; i++) {
      const z = fixed(i) ? 0 : (((origin(i) + travel + 122) % 160) + 160) % 160 - 122;
      if (z > 12 || !streamed(i)) continue;
      const hazy = z > start && z < full ? 1 : 0;
      assert.deepEqual([drawn[0][i], drawn[1][i], drawn[2][i]], [z >= full ? 1 : 0, hazy, hazy]);
    }
  }
  assert(front < start + back, name + " scenery emerges inside a landmark");
}

// Aurora reflects the shore with shared buffers and one travel uniform.
const aurora = require("../aurora.js");
assert(shell.includes('src="aurora.js"') && worker.includes('"aurora.js"'));
for (const lowMemory of [false, true]) {
  const fjord = aurora.make(THREE, { lowMemory });
  const [sky, land, mirror, lamps] = fjord.group.children;
  assert.equal(fjord.group.children.length, 4);
  assert.equal(land.geometry, mirror.geometry);
  for (const material of mirror.material) assert.equal(material.defines.MIRROR, 1);
  const { clock, travel } = sky.material.uniforms;
  for (const mesh of [sky, land, mirror, lamps]) {
    for (const material of [mesh.material].flat()) {
      assert.equal(material.uniforms.clock, clock);
      assert.equal(material.uniforms.travel, travel);
    }
    for (const attr of Object.values(mesh.geometry.attributes))
      assert(attr.array.every(Number.isFinite));
  }
  const { position, home } = land.geometry.attributes;
  assert.equal(home.count, position.count);
  const triangles = position.count / 3;
  assert(triangles < (lowMemory ? 2700 : 6100));
  assert.deepEqual(position.array,
    aurora.make(THREE, { lowMemory }).group.children[1].geometry.attributes.position.array);
  for (let i = 0; i < position.count; i++) {
    if (home.getX(i) === 0) assert(position.getZ(i) < -75, "distant ridge in the course");
    else assert(Math.abs(position.getX(i)) > 7, "island inside the flight corridor");
  }
  emerges(land, "Aurora", (i) => home.getX(i), (i) => home.getX(i) === 0,
    (at) => fjord.update(0, at - travel.value, true));
  fjord.update(0, -travel.value, true);
  fjord.update(.25, aurora.LOOP + 2, false);
  assert.equal(travel.value, 2);
  fjord.update(.4, 3, true);
  assert.equal(travel.value, 5, "the shore still follows the course with reduced motion");
  assert.equal(clock.value, .25, "reduced motion freezes the water and curtains");
  console.log("Aurora: " + triangles + " shore triangles, shared reflections and motion settings passed.");
}

// Acid batches the refinery and its vapour, with one shared motion clock.
const acid = require("../acid.js");
assert(shell.includes('src="acid.js"') && worker.includes('"acid.js"'));
for (const lowMemory of [false, true]) {
  const world = acid.make(THREE, { lowMemory });
  const [sky, plant] = world.group.children;
  assert.equal(world.group.children.length, 2);
  const { position, plant: tag } = plant.geometry.attributes;
  const { clock, travel } = sky.material.uniforms;
  const vapour = plant.geometry.groups.find((group) => group.materialIndex === 3);
  assert.equal(vapour.start + vapour.count, position.count);
  emerges(plant, "Acid", (i) => tag.getX(i), (i) => tag.getY(i) > 9.5,
    (at) => world.update(0, at - travel.value, true), (i) => i < vapour.start);
  world.update(0, -travel.value, true);
  assert.equal(plant.material[vapour.materialIndex].depthWrite, false);
  assert.equal(plant.material[0].depthWrite, true);
  assert(position.count / 3 < (lowMemory ? 5100 : 9600));
  for (const attr of Object.values(plant.geometry.attributes)) {
    assert(attr.array.every(Number.isFinite));
    assert.equal(attr.count, position.count);
  }
  const assemblies = new Set();
  for (let i = 0; i < position.count; i++) {
    assert(Math.abs(position.getX(i)) > 7, "Acid scenery enters the flight corridor");
    assert(Math.abs(position.getZ(i) - tag.getX(i)) < 8, "detached refinery part");
    assemblies.add(tag.getX(i));
  }
  assert.equal(assemblies.size, 9, "eight moving plants and the fixed dome");
  for (let i = 0; i < position.count; i++)
    if (tag.getY(i) >= 10) assert(position.getZ(i) < -90, "the fixed dome stays far behind the gate");
  for (const material of plant.material) {
    assert.equal(material.uniforms.clock, clock);
    assert.equal(material.uniforms.travel, travel);
  }
  world.update(.25, acid.LOOP + 2, false);
  assert.equal(travel.value, 2);
  world.update(.4, 3, true);
  assert.equal(travel.value, 5, "the refinery still follows course travel");
  assert.equal(clock.value, .25, "reduced motion freezes steam and liquid");
  console.log("Acid: " + position.count / 3 + " refinery triangles, clear corridor and motion settings passed.");
}

// Sunset shares the bank geometry with the reflection pass on larger devices.
const sunset = require("../sunset.js");
assert(shell.includes('src="sunset.js"') && worker.includes('"sunset.js"'));
for (const lowMemory of [false, true]) {
  const world = sunset.make(THREE, { lowMemory });
  const layers = world.group.children;
  const [sky, banks] = layers;
  const fleet = layers[layers.length - 1];
  assert.equal(layers.length, lowMemory ? 3 : 4);
  if (!lowMemory) {
    assert.equal(layers[2].geometry, banks.geometry);
    assert(layers[2].material.defines.REFLECTION);
  }
  const { clock, travel, noiseMap } = sky.material.uniforms;
  const drift = fleet.material.uniforms.travel;
  let triangles = 0;
  for (const layer of layers.slice(1)) {
    assert.equal(layer.material.uniforms.clock, clock);
    assert.equal(layer.material.uniforms.noiseMap, noiseMap);
    const attrs = layer.geometry.attributes;
    const { position, anchor } = attrs;
    triangles += position.count / 3;
    for (const attr of Object.values(attrs)) {
      assert(attr.array.every(Number.isFinite));
      assert.equal(attr.count, position.count);
    }
    for (let i = 0; i < position.count; i++) {
      assert(Math.abs(position.getX(i)) > 6, "Sunset scenery enters the flight corridor");
      assert.equal(anchor.getY(i), anchor.getY(i - i % 3), "triangle crosses a wrap point");
    }
  }
  assert(triangles < (lowMemory ? 5100 : 13000));
  world.update(.4, sunset.LOOP + 8, false);
  assert.equal(travel.value, 8);
  assert.equal(drift.value, 63);
  world.update(.5, 8, true);
  assert.equal(clock.value, .4, "reduced motion freezes the lake, clouds and balloon sway");
  assert.equal(travel.value, 16);
  assert.equal(drift.value, 66);
  world.update(.5, 256, true);
  assert.equal(drift.value, 2, "balloon parallax wraps independently");
  console.log("Sunset: " + triangles + " scenery triangles, clear corridor and motion settings passed.");
}

// Atlantis keeps the distant citadel stationary and moves the reef as
// twelve assemblies. All ambient effects stop when motion is reduced.
const atlantis = require("../atlantis.js");
assert(shell.includes('src="atlantis.js"') && worker.includes('"atlantis.js"'));
let oceanTriangles;
for (const lowMemory of [false, true]) {
  const world = atlantis.make(THREE, { lowMemory });
  const [ocean, ruins, jellyfish, fish] = world.group.children;
  assert.equal(world.group.children.length, 4);
  const { clock, travel, field } = ocean.material.uniforms;
  assert(field.value.isDataTexture);
  let count = 0;
  for (const { geometry, material } of world.group.children) {
    assert.equal(material.uniforms.clock, clock);
    assert.equal(material.uniforms.travel, travel);
    assert.equal(material.uniforms.field, field);
    for (const attr of Object.values(geometry.attributes)) {
      assert.equal(attr.count, geometry.attributes.position.count);
      assert(attr.array.every(Number.isFinite));
    }
    assert(geometry.index.array.every(i => i < geometry.attributes.position.count));
    count += geometry.index.count / 3;
  }
  assert(count < (lowMemory ? 15000 : 37000));
  if (lowMemory) assert(count < oceanTriangles / 2);
  else oceanTriangles = count;
  const { position, tag } = ruins.geometry.attributes;
  const segments = new Set();
  for (let i = 0; i < position.count; i++) {
    const anchor = tag.getX(i);
    if (!anchor) {
      assert(position.getZ(i) < -90, "the citadel stays on the horizon");
    } else {
      assert(Math.abs(position.getX(i)) > 6.1, "reef clearance including coral sway");
      assert(Math.abs(position.getZ(i)-anchor) < 9, "detached ruins");
      segments.add(anchor);
    }
  }
  assert.equal(segments.size, 12);
  for (const layer of [jellyfish, fish]) {
    assert(layer.material.transparent && !layer.material.depthWrite);
  }
  world.update(.3, atlantis.LOOP + 4, false);
  assert.equal(travel.value, 4);
  world.update(.2, 5, true);
  assert.equal(clock.value, .3);
  assert.equal(travel.value, 9);
  console.log("Atlantis: " + count + " triangles, four draws, reef clearance and motion settings passed.");
}

// Bound every tumbling body's entire rotation by its radius around the
// hub. The lower belt can cross x=0 as long as it stays below the rail.
const saturn = require("../saturn.js");
assert(shell.includes('src="saturn.js"') && worker.includes('"saturn.js"'));
let orbitTriangles;
for (const lowMemory of [false, true]) {
  const world = saturn.make(THREE, { lowMemory });
  const [sky, belt] = world.group.children;
  assert.equal(world.group.children.length, 2);
  assert.equal(sky.material.uniforms, belt.material.uniforms);
  const { clock, travel, field, belts } = sky.material.uniforms;
  assert(field.value.isDataTexture && belts.value.isDataTexture);
  const { position, hub, mount } = belt.geometry.attributes;
  for (const attr of Object.values(belt.geometry.attributes)) {
    assert.equal(attr.count, position.count);
    assert(attr.array.every(Number.isFinite));
  }
  assert(belt.geometry.index.array.every(i => i < position.count));
  const triangles = (sky.geometry.index.count + belt.geometry.index.count) / 3;
  assert(triangles < (lowMemory ? 11000 : 23000));
  if (lowMemory) assert(triangles < orbitTriangles / 2);
  else orbitTriangles = triangles;
  const wheels = new Set(), rocks = new Set();
  for (let i = 0; i < position.count; i++) {
    const radius = Math.hypot(position.getX(i), position.getY(i), position.getZ(i));
    assert(Math.hypot(hub.getX(i), hub.getY(i)) - radius > 6, "orbital clearance");
    if (mount.getW(i) === 4) rocks.add(hub.getZ(i));
    else if (mount.getX(i)) wheels.add(hub.getZ(i));
  }
  assert.equal(wheels.size, 4);
  assert(rocks.size > 100);
  world.update(.3, saturn.LOOP + 4, false);
  assert.equal(travel.value, 4);
  world.update(.2, 5, true);
  assert.equal(clock.value, .3);
  assert.equal(travel.value, 9);
  console.log("Saturn Orbit: " + triangles + " triangles, clear corridor and motion settings passed.");
}

// Deliberately fail the legacy sky texture; the actual visibility logic must
// keep the procedural worlds visible, disable the legacy grid, and restore Frost.
{
  const vm = require("node:vm");
  const start = shell.indexOf('if (themeKey === "frost" && parts.scenery');
  const end = shell.indexOf("\n          }\n\n          function crash", start);
  assert(start >= 0 && end > start);
  const code = "{\n" + shell.slice(start, end) + "\n}";
  for (const skyStatus of ["loading", "failed", "ok"]) {
    const scene = new THREE.Scene();
    const parts = { scenery: new THREE.Group(), sky: { visible: true }, city: { visible: true } };
    const gridGroup = { visible: true };
    const classes = new Set(["art-wait"]);
    const context = vm.createContext({
      parts, scene, THREE, lowMemory: true, frozen: {}, iceMap: {},
      window: { NeonTokyo: tokyo, NeonMars: mars, NeonVice: vice, NeonFrost: frost, NeonMidnight: midnight, NeonAurora: aurora, NeonAcid: acid, NeonSunset: sunset, NeonAtlantis: atlantis, NeonSaturn: saturn },
      gridGroup, T: { grid: true }, themeKey: "frost", status: { sky: skyStatus },
      reduceMotion: { matches: false },
      document: {
        createElement: fakeDocument.createElement,
        body: { classList: {
          toggle: (key, on) => on ? classes.add(key) : classes.delete(key),
          remove: key => classes.delete(key),
        } },
      },
    });
    vm.runInContext(code, context);
    assert.equal(parts.tokyo, undefined, "Frost leaves Tokyo unallocated");
    const alpine = parts.frost;
    assert(context.frozen.value && alpine.group.visible);
    assert.equal(parts.mars, undefined, "Frost leaves the canyon unallocated");
    assert.equal(parts.midnight, undefined, "Frost leaves Midnight unallocated");
    context.themeKey = "mid";
    vm.runInContext(code, context);
    const night = parts.midnight;
    assert(night.group.visible && night.group.parent === parts.scenery);
    assert(!context.frozen.value && !alpine.group.visible);
    assert.equal(parts.scenery.visible, skyStatus === "ok");
    assert.equal(parts.aurora, undefined, "Aurora loads only when selected");
    context.themeKey = "aurora";
    vm.runInContext(code, context);
    const fjord = parts.aurora;
    assert(fjord.group.visible && fjord.group.parent === parts.scenery);
    assert(parts.scenery.visible && !parts.sky.visible && !parts.city.visible);
    assert(!gridGroup.visible && !night.group.visible && !classes.has("art-wait"));
    assert.equal(parts.acid, undefined, "Acid loads only when selected");
    context.themeKey = "acid";
    vm.runInContext(code, context);
    const refinery = parts.acid;
    assert(refinery.group.visible && refinery.group.parent === parts.scenery);
    assert(parts.scenery.visible && !parts.sky.visible && !parts.city.visible);
    assert(!gridGroup.visible && !fjord.group.visible && !classes.has("art-wait"));
    assert.equal(parts.sunset, undefined, "Sunset loads only when selected");
    context.themeKey = "sun";
    vm.runInContext(code, context);
    const valley = parts.sunset;
    assert(valley.group.visible && valley.group.parent === parts.scenery);
    assert(parts.scenery.visible && !parts.sky.visible && !parts.city.visible);
    assert(!gridGroup.visible && !refinery.group.visible && !classes.has("art-wait"));
    context.themeKey = "tokyo";
    vm.runInContext(code, context);
    assert(!night.group.visible && !fjord.group.visible && !refinery.group.visible && !valley.group.visible);
    const tokyoWorld = parts.tokyo;
    assert.equal(tokyoWorld.group.parent, parts.scenery);
    assert.equal(tokyoWorld.weather.parent, scene);
    assert(parts.scenery.visible && tokyoWorld.group.visible && tokyoWorld.weather.visible);
    assert(!parts.sky.visible && !parts.city.visible && !gridGroup.visible);
    assert(classes.has("art-scenery") && !classes.has("art-wait"));
    context.themeKey = "mars";
    vm.runInContext(code, context);
    assert(!context.frozen.value && !alpine.group.visible);
    const marsWorld = parts.mars;
    assert.equal(marsWorld.group.parent, parts.scenery);
    assert.equal(marsWorld.weather.parent, scene);
    assert(!tokyoWorld.group.visible && !tokyoWorld.weather.visible);
    assert(parts.scenery.visible && marsWorld.group.visible && marsWorld.weather.visible);
    assert(!parts.sky.visible && !parts.city.visible && !gridGroup.visible);
    assert(classes.has("art-scenery") && !classes.has("art-wait"));
    assert.equal(parts.vice, undefined, "no allocation before selection");
    context.themeKey = "vice";
    vm.runInContext(code, context);
    assert(!marsWorld.group.visible && !marsWorld.weather.visible);
    assert(parts.vice.group.visible && parts.scenery.visible);
    assert(!parts.sky.visible && !parts.city.visible && !gridGroup.visible);
    vm.runInContext(code, context);
    assert.equal(parts.atlantis, undefined);
    context.themeKey = "atlantis";
    vm.runInContext(code, context);
    const reef = parts.atlantis;
    assert(reef.group.visible && reef.group.parent === parts.scenery);
    assert(parts.scenery.visible && !parts.sky.visible && !parts.city.visible);
    assert(!parts.vice.group.visible && !gridGroup.visible && !classes.has("art-wait"));
    vm.runInContext(code, context);
    assert.equal(parts.atlantis, reef);
    assert.equal(parts.saturn, undefined);
    context.themeKey = "saturn";
    vm.runInContext(code, context);
    const orbit = parts.saturn;
    assert(orbit.group.visible && orbit.group.parent === parts.scenery);
    assert(parts.scenery.visible && !parts.sky.visible && !parts.city.visible);
    assert(!reef.group.visible && !gridGroup.visible && !classes.has("art-wait"));
    vm.runInContext(code, context);
    assert.equal(parts.saturn, orbit);
    assert.equal(parts.scenery.children.length, 10, "reuse one group per world");
    context.themeKey = "mars";
    vm.runInContext(code, context);
    assert(!orbit.group.visible);
    assert.equal(parts.mars, marsWorld);
    assert.equal(scene.children.length, 2, "reuse Tokyo and Mars weather systems");
    assert(marsWorld.group.visible && !parts.vice.group.visible && !reef.group.visible);
    context.themeKey = "frost";
    vm.runInContext(code, context);
    assert(!tokyoWorld.group.visible && !tokyoWorld.weather.visible);
    assert(!marsWorld.group.visible && !marsWorld.weather.visible);
    assert(!parts.vice.group.visible);
    assert(parts.scenery.visible && !gridGroup.visible);
    assert(!parts.city.visible && !parts.sky.visible && !classes.has("art-wait"));
    assert(context.frozen.value && alpine.group.visible && parts.frost === alpine);
    context.themeKey = "mid";
    vm.runInContext(code, context);
    assert(parts.midnight === night && night.group.visible && !alpine.group.visible);
    context.themeKey = "aurora";
    vm.runInContext(code, context);
    assert(parts.aurora === fjord && fjord.group.visible && !night.group.visible);
    context.themeKey = "acid";
    vm.runInContext(code, context);
    assert(parts.acid === refinery && refinery.group.visible && !fjord.group.visible);
    context.themeKey = "sun";
    vm.runInContext(code, context);
    assert(parts.sunset === valley && valley.group.visible && !refinery.group.visible);
    context.window = {};
    parts.frost = undefined;
    context.themeKey = "frost";
    vm.runInContext(code, context);
    assert(!context.frozen.value && parts.city.visible);
    assert.equal(parts.scenery.visible, skyStatus === "ok");
    assert.equal(gridGroup.visible, skyStatus === "failed");
    parts.saturn = undefined;
    context.themeKey = "saturn";
    vm.runInContext(code, context);
    assert.equal(parts.scenery.visible, skyStatus === "ok");
    assert(parts.city.visible && !valley.group.visible);
    parts.atlantis = undefined;
    context.themeKey = "atlantis";
    vm.runInContext(code, context);
    assert.equal(parts.scenery.visible, skyStatus === "ok");
    assert(parts.city.visible && !valley.group.visible);
    parts.vice = undefined;
    context.themeKey = "vice";
    vm.runInContext(code, context);
    assert.equal(parts.scenery.visible, skyStatus === "ok");
    assert.equal(gridGroup.visible, skyStatus === "failed");
  }
  // If procedural construction itself fails, retain the original fallback.
  const parts = {scenery:{visible:false}};
  const gridGroup = {visible:false};
  vm.runInNewContext(code,{parts,gridGroup,frozen:{},window:{},T:{grid:true},themeKey:"mars",status:{sky:"failed"},reduceMotion:{matches:false},document:{body:{classList:{toggle(){},remove(){}}}}});
  assert(!parts.scenery.visible && gridGroup.visible);
  console.log("Saturn Orbit, Atlantis, Sunset, Acid, Aurora, Tokyo, Mars and Vice Coast survive missing legacy sky; ordinary fallback preserved.");
}
