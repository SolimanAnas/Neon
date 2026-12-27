// The list of game files for the Android app: `node scripts/app-files.js` writes
// app-files.json, `--check` only compares. Run it after changing any game file.
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const root = path.join(__dirname, "..");
// Raise this to the Android versionCode that first has what the game needs natively.
const minApp = 3;
const text = /\.(html|css|js|json|svg|webmanifest|txt)$/;
const skip = /^(sw\.js|testers(-ar)?\.html|app-files\.json)$|^assets\/previews\/|(^|\/)(README\.md|desktop\.ini|neon-rail-social\.jpg|feature-graphic\.png)$/;

// GitHub serves LF. A Windows checkout may hold CRLF, so compare the served form.
function served(file) {
  const data = fs.readFileSync(path.join(root, file));
  return text.test(file) ? Buffer.from(data.toString("utf8").replace(/\r\n/g, "\n")) : data;
}
function names() {
  const found = fs.readdirSync(root).filter((name) => /\.(html|css|js|webmanifest)$/.test(name));
  const walk = (folder) => {
    for (const item of fs.readdirSync(path.join(root, folder), { withFileTypes: true }))
      if (item.isDirectory()) walk(folder + "/" + item.name);
      else found.push(folder + "/" + item.name);
  };
  ["assets", "icons", "vendor"].forEach(walk);
  return found.filter((name) => !skip.test(name)).sort();
}
function build() {
  const version = Number(/cacheName = `\$\{prefix\}v(\d+)`/.exec(fs.readFileSync(path.join(root, "sw.js"), "utf8"))[1]);
  const files = Object.fromEntries(names().map((name) => {
    const data = served(name);
    return [name, [crypto.createHash("sha256").update(data).digest("hex"), data.length]];
  }));
  const id = crypto.createHash("sha256").update(JSON.stringify(files)).digest("hex").slice(0, 8);
  const rows = Object.entries(files).map(([name, file]) => `    ${JSON.stringify(name)}: ${JSON.stringify(file)}`);
  return `{\n  "version": ${version},\n  "minApp": ${minApp},\n  "id": "${id}",\n  "files": {\n${rows.join(",\n")}\n  }\n}\n`;
}
module.exports = { build, served };
if (require.main === module) {
  const target = path.join(root, "app-files.json"), wanted = build();
  const now = fs.existsSync(target) ? fs.readFileSync(target, "utf8").replace(/\r\n/g, "\n") : "";
  if (process.argv.includes("--check")) {
    if (now !== wanted) {
      console.error("app-files.json is out of date. Run: node scripts/app-files.js");
      process.exit(1);
    }
    console.log("App files: the update list matches the game.");
  } else {
    fs.writeFileSync(target, wanted);
    console.log("app-files.json written: " + Object.keys(JSON.parse(wanted).files).length + " files.");
  }
}
