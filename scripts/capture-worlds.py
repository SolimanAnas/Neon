"""Optional visual check. Run with Python Playwright and Chromium installed.

python scripts/capture-worlds.py /tmp/neon-review
Only the test page receives the bridge. No debug hooks ship with the game.
"""
import json
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = "http://neon.test/"
WORLDS = "mid frost acid vice sun aurora mars atlantis saturn tokyo".split()
BRIDGE = """
window.audit = {
  ready: () => !booting,
  begin() {
    window.hold = true;
    start();
    addObstacle(-6.5, {spin:0, pace:1, parts:[
      {k:'a', c:-.93, w:1.04}, {k:'b', c:.93, w:1.04}
    ]});
  },
  render(key) {
    themeKey = key;
    applyTheme();
    paintFrame(performance.now(), .016, 0);
    const {render, memory} = renderer.info;
    return [render.calls, render.triangles, memory.textures, memory.geometries];
  },
  boost() {
    boostPower = 1;
    boost('audit');
  }
};
"""


def serve(route):
    url = route.request.url
    if url == URL:
        html = (ROOT / "index.html").read_text()
        # Hold the distant gate and pickup layouts constant across profiles.
        seed = "duel ? duel.seed : Math.floor(Math.random() * 2 ** 32)"
        assert seed in html
        html = html.replace(seed, "1000", 1)
        assert "share.readLink();" in html and "function frame(now) {" in html
        html = html.replace("share.readLink();", "share.readLink();" + BRIDGE, 1)
        html = html.replace("function frame(now) {", "function frame(now) {if(window.hold)return;", 1)
        route.fulfill(body=html, content_type="text/html")
        return
    path = (ROOT / url.removeprefix(URL).split("?")[0]).resolve()
    if url.startswith(URL) and path.is_relative_to(ROOT) and path.is_file():
        route.fulfill(path=path)
    else:
        route.fulfill(status=404)


def capture(browser, out, mode, width, height, memory):
    page = browser.new_page(viewport={"width": width, "height": height}, service_workers="block")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.route("**/*", serve)
    page.add_init_script("""
      localStorage.setItem('neonrail-sound','off');
      localStorage.setItem('neonrail-pilot-v1',JSON.stringify({xp:6494}));
      Object.defineProperty(navigator,'deviceMemory',{value:%d});
    """ % memory)
    page.goto(URL)
    page.wait_for_function("window.audit && audit.ready()", timeout=90000)
    page.screenshot(path=out / f"{mode}-menu.png")
    page.evaluate("audit.begin()")
    counts = {}
    for key in WORLDS:
        counts[key] = page.evaluate("key => audit.render(key)", key)
        page.screenshot(path=out / f"{mode}-{key}.png")
    # The first pass creates lazy geometry. Compare two warmed cycles.
    cycle = "keys => keys.map(key => audit.render(key)).at(-1).slice(2)"
    first = page.evaluate(cycle, WORLDS)
    second = page.evaluate(cycle, WORLDS)
    assert second == first, (mode, first, second)
    page.evaluate("audit.boost()")
    page.evaluate(cycle, WORLDS)
    page.emulate_media(reduced_motion="reduce")
    page.evaluate(cycle, WORLDS)
    page.close()
    assert not errors, errors
    return counts


if __name__ == "__main__":
    output = Path(sys.argv[1])
    output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
                                     args=["--enable-unsafe-swiftshader"])
        results = {}
        for profile in [("phone", 300, 600, 8), ("wide", 600, 360, 4)]:
            results[profile[0]] = capture(browser, output, *profile)
            print(profile[0], results[profile[0]], flush=True)
        browser.close()
        (output / "counts.json").write_text(json.dumps(results, indent=2) + "\n")
