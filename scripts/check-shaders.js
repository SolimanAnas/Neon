// GLSL leaves smoothstep undefined when the first edge is not below the
// second, and some Android GPUs then draw nothing or noise.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const reversed = (source) =>
  [...source.matchAll(/(?<![.\w])smoothstep\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,/g)]
    .filter(([, from, to]) => Number(from) >= Number(to))
    .map(([call]) => call);
assert.deepEqual(reversed("smoothstep(2.4, .6, x) + smoothstep(-.1,.2,x)"), [
  "smoothstep(2.4, .6,",
]);
let calls = 0;
for (const file of fs.readdirSync(root)) {
  if (!/\.(js|html)$/.test(file)) continue;
  const source = fs.readFileSync(path.join(root, file), "utf8");
  calls += source.split("smoothstep(").length - 1;
  assert.deepEqual(reversed(source), [], file + " has reversed thresholds");
}
assert(calls > 30, "shader sources not found");
console.log("Shaders: " + calls + " smoothstep calls, none reversed.");
