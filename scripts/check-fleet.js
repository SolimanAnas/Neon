"use strict";
const assert = require("node:assert/strict");
const THREE = require("../vendor/three.min.js");
global.window = {};
require("../fleet.js");
const { ships, build } = window.NeonFleet;
assert.equal(Object.keys(ships).length, 6);
for (const spec of Object.values(ships)) {
  const craft = build(THREE, spec);
  assert(craft.userData.hull && craft.userData.trim);
  assert(craft.children.length <= 6);
  const engines = new Set();
  for (const mesh of craft.children) {
    const { position, normal } = mesh.geometry.attributes;
    assert(position.array.every(Number.isFinite));
    for (let i = 0; i < position.count; i++) {
      const n = new THREE.Vector3().fromBufferAttribute(normal, i);
      assert(Math.abs(n.length() - 1) < 0.001, spec.label);
      // The rear-facing white cores must align with the plume shader.
      if (mesh.material.color.getHex() === 0xf1ffff) {
        assert(n.z > 0.99);
        engines.add(Math.round(position.getX(i) * 100));
      }
    }
  }
  for (const x of [-spec.width, 0, spec.width])
    assert(engines.has(Math.round(x * 100)), spec.label);
  console.log(spec.label, "passed");
}
