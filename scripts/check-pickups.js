"use strict";
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const C = require("../course.js");
const O = require("../obstacles.js");
const L = require("../levels.js");
const V = require("../vault.js");

// A versioned course retains gate geometry and its seeded input stream.
// All pickup changes use a distinct rules version, including shared races.
function audit(rules, fingerprint) {
const varied = rules >= 4;
const warpInterval = varied ? C.VARIED_WARP_INTERVAL : C.WARP_INTERVAL;
const digest = crypto.createHash("sha256");
const kinds = { magnet: 0, warp: 0, phantom: 0, shock: 0 };
let count = 0, gems = 0, hearts = 0, warps = 0;
for (const [level, profile] of Object.entries(L.profiles)) {
  const first = [], lateGap = [], lateHeart = [], gemRates = [];
  for (let seed = 1; seed <= 25; seed++) {
    const modern = C.create(profile, seed * 7919, rules);
    const legacy = C.create(profile, seed * 7919, 2);
    const identical = C.create(profile, seed * 7919, rules);
    let previous = null, lastPower = -Infinity, lastWarp = -Infinity, firstWarp, lastHeart = -Infinity, n = 0, nGem = 0;
    let lastKey, firstSpecial, seen = new Set();
    const routeDistance = (angle, choices) => Math.min(...choices.map(a => Math.abs(O.wrap(angle-a))));
    for (;;) {
      const g = modern.next(), old = legacy.next();
      assert.deepEqual(g, identical.next());
      const base = ({ heart, gem, power, ...gate }) => gate;
      assert.deepEqual(base(g),base(old),"new pickups never move gates");
      if (g.at > 150) break;
      count++; n++;
      digest.update(JSON.stringify(g, (_,v) => typeof v === "number" ? Number(v.toFixed(6)) : v));
      const gap = g.distance - (previous?.distance ?? 0);
      if (g.heart != null || g.power) {
        const angle = g.heart ?? g.power.angle;
        assert(!(g.heart != null && g.power));
        assert(routeDistance(angle, C.openAngles(previous)) <= C.turnBudget(gap-1.6,g.pace)+1e-8);
        const spinMargin = Math.abs(g.spin)*.8/g.pace;
        const margin = g.power ? V.tolerance + .08 : .24 + .08;
        assert(g.parts.every(p => Math.abs(O.wrap(angle - p.c - C.rotation(g,0))) >= p.w+O.HIT+margin+spinMargin-1e-8));
      }
      if (g.heart != null) {
        hearts++;
        assert(g.at - lastHeart >= (lastHeart < 10 ? 2.5 : 20)-1e-8);
        if (g.at > 60) lateHeart.push(g.at);
        lastHeart = g.at;
      }
      if (g.power) {
        assert(g.at-lastPower >= C.MIN_POWER_GAP-1e-8);
        const { key } = g.power;
        kinds[key]++;
        if (key === "warp" || !varied && key !== "magnet") assert(C.warpEligible(g),"no early wall or time assist");
        if (varied) {
          assert(key === "magnet" || g.at >= C.EARLY);
          assert(key !== lastKey,"never the same power-up twice running");
          if (key === "phantom" || key === "shock") firstSpecial ??= g.at;
          if (g.at < 125) seen.add(key);
        }
        lastKey = key;
        if (g.power.key === "warp") {
          assert(g.at-lastWarp >= warpInterval-1e-8);
          if (firstWarp === undefined) firstWarp = g.at;
          else lateGap.push(g.at-lastWarp);
          lastWarp = g.at; warps++;
        }
        lastPower = g.at;
      }
      if (g.gem) {
        gems++; nGem++;
        assert(g.gem.distance > (previous?.distance ?? 0) && g.gem.distance < g.distance);
        assert(routeDistance(g.gem.angle, C.openAngles(previous)) <= C.turnBudget(gap/2-.65,g.pace)+1e-8);
        assert(routeDistance(g.gem.angle, C.openAngles(g)) <= C.turnBudget(gap/2-(g.heart != null || g.power ? 1.45 : .65),g.pace)+1e-8);
      }
      previous = g;
    }
    assert(firstWarp !== undefined && firstWarp < 60,level+" seed "+seed+" has a timely first Warp");
    assert(lastHeart > 60,level+" seed "+seed+" has later lives");
    if (varied) {
      assert(firstSpecial < 75,level+" seed "+seed+" meets Phantom or Shockwave early");
      assert.equal(seen.size,4,level+" seed "+seed+" offers every power-up in two minutes");
    }
    first.push(firstWarp);
    gemRates.push(nGem/n);
  }
  const rate = gemRates.reduce((a,b)=>a+b,0)/gemRates.length;
  const latest = Math.max(...first), maxGap = Math.max(...lateGap);
  console.log(level, "first Warp", Math.min(...first).toFixed(1)+"–"+latest.toFixed(1)+"s;",
    "max later Warp gap",maxGap.toFixed(1)+"s; gems", (100*rate).toFixed(1)+"%");
  assert(maxGap < (varied ? 75 : 48),level+" excessive Warp drought");
  assert(rate > .25 && rate < .45,level+" gem cadence");
}
assert(count > 12000 && gems > 3000 && hearts > 600 && warps > 300);
const signature = digest.digest("hex").slice(0,16);
const offers = Object.values(kinds).reduce((a,b)=>a+b);
if (varied) for (const [key,n] of Object.entries(kinds))
  assert(n/offers > .15 && n/offers < .4,key+" has a fair share");
console.log("Pickup rules v"+rules+" digest", signature, {count,gems,hearts,warps}, kinds);
assert.equal(signature,fingerprint,"v"+rules+" course fingerprint");
}
// Versions 3 and 4 are kept for links already sent. New runs use version 5,
// which has the course of version 4 and paying Boost lanes.
audit(3,"68ea5aebb9935197");
audit(4,"af33f647b3550ac9");
audit(5,"af33f647b3550ac9");
audit(6,"af33f647b3550ac9");
assert.equal(C.RULES,6);
assert.deepEqual(V.shieldAfterHit(5),{shield:true,gems:0});
assert.deepEqual(V.shieldAfterHit(4),{shield:false,gems:4});
assert.equal(V.magnetRange(10),12);
assert(V.magnetRange(30)>V.magnetRange(15));
assert(V.magnetRange(60)>=54);
const active = new V.Run(() => .5);
active.reset(false,2,3);
active.offer = {key:"magnet"};
assert.equal(active.resolve(10,true),"magnet");
active.offer = {key:"warp"};
assert.equal(active.resolve(11,true),undefined);
assert.equal(active.power,"magnet");
assert.equal(active.end,18);
active.tick(18);
active.offer = {key:"warp"};
assert.equal(active.resolve(19,true),"warp");
// Runtime must retain old behaviour for v1/v2, and stop an active power
// being replaced by a new encounter in modern runs.
const shell = require("node:fs").readFileSync(require("node:path").join(__dirname,"../index.html"),"utf8");
assert(shell.includes("if (course.rules >= 3 && finds.power) return;"));
assert(shell.includes("duel?.rules ?? window.NeonCourse.RULES"));
assert(shell.includes("rules: course.rules"));
assert(shell.includes("vaultRules.shieldAfterHit(gems)"));
console.log("Pickup timing, deterministic routes, progression compatibility and carry guards passed.");
