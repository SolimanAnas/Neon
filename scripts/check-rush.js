const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { Boost, Rush, RUSH_SECONDS } = require("../boost.js");
const C = require("../course.js"), L = require("../lanes.js"), levels = require("../levels.js");
const challenge = require("../challenge.js"), lang = require("../lang.js");
const rush = new Rush(), boost = new Boost();
assert.equal(rush.advance(100, true),0);
rush.reset(true);
assert.equal(rush.progress,0);
assert.equal(rush.advance(2,true),0);
assert.equal(rush.advance(0,true),0);
assert.equal(rush.advance(20,false),0);
assert.equal(rush.progress,1/3);
assert.equal(rush.advance(NaN,true),0);
assert.equal(rush.advance(-5,true),0);
assert.equal(rush.advance(4,true),1);
assert.equal(rush.progress,0);
assert.equal(rush.advance(12.6,true),2);
assert(Math.abs(rush.progress-.1)<1e-9);
rush.hit();assert.equal(rush.progress,0);
// Each arbitrary frame rate earns the same two rewards. Pauses and released
// inputs do not earn; a continue starts a new meter, not a new mission clock.
for(const hz of [20,30,60,120,144]) {
  rush.reset(true);boost.reset();
  let count=0,t=0;
  for (let phase=0;phase<3;phase++) {
    assert(boost.trigger(t,"touch"));
    for (let frame=0;frame<4*hz;frame++) {
      const last=boost.total, next=t+1/hz;
      boost.advance(t,next);
      count+=rush.advance(boost.total-last,true);
      t=next;
    }
    boost.release(t,"touch");
    for(let frame=0;frame<hz;frame++){
      const last=boost.total,next=t+1/hz;boost.advance(t,next);
      count+=rush.advance(boost.total-last,true);t=next;
    }
  }
  assert.equal(count,2, hz + " Hz");
  assert(rush.progress<1e-8);
  rush.advance(5.9,true);rush.hit();
  assert.equal(rush.advance(.1,true),0);
  assert.equal(boost.takeMissionCredits(),4);
}
assert.equal(C.RUSH,6);assert.equal(C.RULES,challenge.VERSION);
// All six levels: the plan is identical to v5. The marked stretches are only
// guidance (check-lanes.js), so they neither pay nor prompt.
let marked=0;
for(const level of levels.order) {
 for(let seed=1;seed<=20;seed++){
   const v5=L.follow(C.create(levels.get(level),seed*7919,5));
   const v6=L.follow(C.create(levels.get(level),seed*7919,6));
   for(let i=0;i<100;i++)assert.deepEqual(v6.next(),v5.next());
   marked+=v6.lanes.length;
 }
}
assert(marked>200);
const page=fs.readFileSync(path.join(__dirname,"../index.html"),"utf8");
assert.equal((page.match(/id="flightActions"/g)||[]).length,1);
assert.equal((page.match(/class="boost-track"/g)||[]).length,1);
assert(page.includes('laneRun.reset(course.rules === window.NeonCourse.LANES)'));
assert(page.includes('rushRun.reset(course.rules >= window.NeonCourse.RUSH)'));
assert(page.includes('state === "play" && !rushHit'));
assert(page.indexOf("rushRun.advance(boostRun.total - beforeBoost, rushEligible)")>page.indexOf("rushHit = true"));
assert(page.includes('for (let i = 0; i < rewards; i++) addShieldGem()'));
assert(page.includes('rushRun.hit();'));
assert(page.includes('right: calc(10px + var(--safe-right))'));
assert(page.includes('prefers-reduced-motion: reduce'));
lang.arabic("Boost Rush · +10 points · +1 shield gem");
assert.equal(lang.missing.size,0);
assert.equal(RUSH_SECONDS,6);
console.log("Boost Rush: cumulative real-time flight, 5 frame rates, zero tap/pause/protected credit, collision reset, six levels/120 seeds, legacy course equivalence, single HUD and Arabic passed.");
