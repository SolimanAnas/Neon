// Every English text in the game needs an Arabic one.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const lang = require("../lang.js");
const read = (name) => readFileSync(join(__dirname, "..", name), "utf8").replace(/\r\n/g, "\n");
const page = read("index.html");
const body = page.slice(page.indexOf("<body"), page.indexOf('<script src="lang.js"'));
const plain = body.replace(/<!--[\s\S]*?-->|<svg[\s\S]*?<\/svg>/g, "").replace(/<(\w+)[^>]*translate="no"[\s\S]*?<\/div>/g, "");
const found = new Set();
for (const [, text] of plain.matchAll(/>([^<>]+)</g)) found.add(text.replace(/&#?\w+;/g, " "));
for (const [, text] of plain.matchAll(/(?:aria-label|title|placeholder)="([^"]+)"/g)) found.add(text);
// Sentences and labels written by the scripts.
for (const name of ["share.js", "replay.js", "updates.js", "app-update.js", "progress-view.js", "progress.js", "vault.js", "levels.js", "hangar.js", "badges.js"])
  for (const [, text] of read(name).replace(/^\s*\/\/.*$/gm, "").matchAll(/"([A-Z][^"\n]*[a-z][.!?…])"/g)) found.add(text);
for (const [, text] of page.matchAll(/(?:hint|setTiltStatus|showStartupError|disableTilt)\(\s*"([A-Z][^"]*)"/g)) found.add(text);
for (const [, text] of page.matchAll(/\blabel: "([^"]+)"/g)) found.add(text);
const pilot = require("../pilot.js"), vault = require("../vault.js"), badges = require("../badges.js"), levels = require("../levels.js");
for (const group of [pilot.trails, pilot.paints, pilot.wrecks, pilot.worlds, badges.catalog])
  for (const item of Object.values(group)) found.add(item[0]);
for (const badge of badges.list({})) found.add(badge.hint);
for (const id of levels.order) found.add(levels.get(id).label).add(levels.get(id).hint);
for (const item of Object.values(vault.items || {})) for (const part of ["name", "hint", "reward"]) if (item[part]) found.add(item[part]);
for (const [, text] of read("fleet.js").matchAll(/label: "([^"]+)"/g)) found.add(text);
for (const [, text] of read("pilot.js").matchAll(/^\s+\[\w+, "([A-Z][^"]+)"/gm)) found.add(text);
for (const [, text] of read("pilot.js").matchAll(/^\s+\["\w+", "([A-Z][^"]+)", \d/gm)) found.add(text);
for (const [, text] of read("music.js").matchAll(/^\s+\w+: "([A-Z][^"]+)"/gm)) found.add(text);
for (const { name } of Object.values(vault.drives)) {
  found.add(name).add("Preview " + name).add("Equip " + name);
}
found.add("Discoveries · 0 / 8").add("Turn on sound effects to preview.").add("Sound unavailable.");
for (const text of found) lang.arabic(text);
const ignore = new Set(["Write failed.", "Empty share file"]);
assert.deepEqual([...lang.missing].filter((text) => !ignore.has(text)), [], "no Arabic for these");
lang.missing.clear();
// Texts the game puts together from parts.
const same = (english, arabic) => assert.equal(lang.arabic(english), arabic);
same("Total XP", "إجمالي الخبرة");
same("Gems earned", "الجواهر المكتسبة");
// The results count up, so every step needs the Arabic unit too.
same("6.01s", "6.01 ث");
same("best ×3", "الأفضل ×3");
same("Update now · 3.2 MB", "حدّث الآن · 3.2 م.ب");
same("Downloading update… 45%", "جارٍ تنزيل التحديث… 45%");
same("Reach rank 35 to unlock Saturn Orbit.", "صل إلى الرتبة 35 لتفتح مدار زحل.");
same("Next world: Saturn Orbit · Rank 35", "العالم التالي: مدار زحل · الرتبة 35");
same("Reach rank 30 to unlock Atlantis.", "صل إلى الرتبة 30 لتفتح أتلانتس.");
same("Next world: Atlantis · Rank 30", "العالم التالي: أتلانتس · الرتبة 30");
same("Next world: Tokyo · Rank 10", "العالم التالي: طوكيو · الرتبة 10");
assert(read("home.css").includes('[lang="ar"] #lifeHud, [lang="ar"] .side'));
same("Reach rank 15 to unlock Vice Coast.", "صل إلى الرتبة 15 لتفتح فايس كوست.");
same("Next world: Vice Coast · Rank 15", "العالم التالي: فايس كوست · الرتبة 15");
same("2 XP to Hologram + Vice Coast + 15 gems", "باقٍ \u20662 XP\u2069 للحصول على هولوغرام + فايس كوست + 15 جوهرة");
same("Rank up! · Hologram paint, Vice Coast world unlocked", "رتبة جديدة! · فتحت طلاء هولوغرام، عالم فايس كوست");
same("Rank 9 · Navigator", "الرتبة 9 · ملّاح");
same("2 XP to Tokyo + 15 gems", "باقٍ \u20662 XP\u2069 للحصول على طوكيو + 15 جوهرة");
same("Rank up! · Tokyo world, Hologram paint unlocked", "رتبة جديدة! · فتحت عالم طوكيو، طلاء هولوغرام");
same("🔥 2-day streak", "🔥 سلسلة يومين");
same("Daily Rail 6, best 9.53 seconds, 3-day streak", "التحدي اليومي 6، الأفضل 9.53 ثانية، سلسلة 3 أيام");
same("🔒 Titan · 3/50 gates shattered", "🔒 تايتان · 3/50 بوابة محطّمة");
same("0/6", "0/6");
same("0 / 8", "\u200e0 / 8\u200e");
same("+58 XP \u00a0 +3 ", "\u2066\u200e+58 XP \u200e+3\u2069 ");
// A nickname is never translated, even when it is a word from the game.
same("Rush lasted", "صمد Rush");
same("You beat Play by 1.20s!", "تغلبت على Play بفارق 1.20 ث!");
assert.equal(lang.missing.size, 0);
assert(read("sw.js").includes('"lang.js"') && read("sw.js").includes("changa-arabic.woff2"));
// The Arabic help pages keep every section, step and outside link.
const shape = (text) => ({
  ids: [...text.matchAll(/<section id="(\w+)"/g)].map((m) => m[1]),
  tags: ["section", "h2", "p", "li", "strong"].map((tag) => tag + text.match(new RegExp("<" + tag + "[\\s>]", "g"))?.length),
  links: [...text.matchAll(/href="((?:https:|mailto:|#)[^"]+)"/g)].map((m) => m[1]).sort(),
});
for (const name of ["privacy", "support", "testers"]) {
  const english = read(name + ".html"), arabic = read(name + "-ar.html");
  const a = shape(english), b = shape(arabic);
  // The policy links its address once more in Arabic, to keep it readable.
  if (name === "privacy") a.links = [...new Set(a.links)], b.links = [...new Set(b.links)];
  assert.deepEqual(b, a, name + "-ar.html differs from the English page");
  assert(english.includes(name + '-ar.html"') && arabic.includes(name + '.html"'));
  assert(arabic.includes('lang="ar" dir="rtl"') && read("sw.js").includes('"' + name + '-ar.html"'));
}
const date = (name) => read(name).match(/datetime="([\d-]+)"/)[1];
assert.equal(date("privacy-ar.html"), date("privacy.html"), "policy dates differ");
console.log(`Arabic: ${found.size} texts covered; numbers, unlocks and nicknames passed.`);
