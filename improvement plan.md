# Neon graphics audit and improvement roadmap

Balance a distinctive visual identity, readable gates and sustained mobile performance. Redesign the weakest scenes first. Preserve world IDs, unlocks, saves, ship and obstacle geometry, and collision rules.

## Gameplay audit

Baseline at 3e5b72e. Ten matched gate approaches in Chromium using software WebGL. Standard is 300×600 portrait, low memory is 600×360 landscape with 4 GB reported. Figures cover the entire rendered frame, including the rail and ship. The two viewports differ, so these are workload samples, not isolated savings or device FPS. Scores are subjective starting points for reviewing composition, materials, depth and identity. Aim for 9/10 across worlds.

|Phase|World|Score|Triangles standard / low|Standard calls|Finding|
|---|---|---:|---:|---:|---|
|1|Midnight|6.8|41,464 / 35,482|47|Moon and spire read well. Repeated window grids and symmetric towers flatten the skyline.|
|2|Frost|7.7|78,116 / 44,866|43|Strong palace silhouette. Flat snow shelves and brilliant white highlights compete with the gate.|
|3|Acid|7.0|39,354 / 34,202|40|Excellent eclipse. Sparse machinery and smooth spills make the plant feel idle.|
|4|Vice Coast|7.3|46,404 / 32,924|40|Palms frame the sunset. Similar hotels rise from bare quays with little street life.|
|5|Sunset|7.5|42,436 / 34,180|41|Strong sun and reflections. Repeated balloons and simple islands lack scale cues.|
|6|Aurora|8.0|41,524 / 34,240|41|Distinct curtains and lighthouse. Faceted ranges and sparse forests leave the shores exposed.|
|7|Mars|8.3|45,312 / 35,267|42|Strong arches and moons. Banded ground and isolated domes weaken the colony.|
|8|Atlantis|8.8|65,368 / 42,824|41|Excellent trident and surface light. Angular reefs and repeated arches reduce depth.|
|9|Saturn Orbit|9.0|50,928 / 38,896|39|Spectacular planet. Stations and uniformly lit rocks need more orbital scale cues.|
|10|Tokyo|9.2|48,800 / 32,992|47|Koi, Fuji and tower set the benchmark. Busy storefronts and simplified low-tier reflections need control.|

## Art direction by phase

Each scene needs a recognizable landmark, layered horizon, middle-distance structures, passing foreground details and ambient motion. Preserve negative space around the gate in both orientations. Palettes run from shadow to accent.

### 1. Midnight · Cyber Metropolis
Rebuild districts with curved glass towers, setbacks, rooftop terraces and bridges. Vary office occupancy, moonlit reflections and haze. Run an elevated train under the skyline with moving traffic and rooftop lights. Keep the city cooler than Tokyo.
`#05091E #15265A #465CFF #00D9FF #B56BFF`

### 2. Frost · Frozen Kingdom
Frame the palace with glacial cliffs, bridges, layered snow, ice shelves and icicles. Sculpt drifts, shade crystal fractures with view-dependent glints, detail palace windows and roofs. Temper the moon and rail. Carry moonlight over cracked ice with drifting snow and mist. Simplify reflected geometry first.
`#071B38 #185584 #64DDF5 #DDF8FF #FFD596`

### 3. Acid · Toxic Reactor
Connect towers with pipes, pressure tanks and service gantries. Add corroded metal, hazard bands, moving machinery and warning lamps. Give spills foam, bubbles and ripples. Localize vapor and electrical activity under the eclipse.
`#100820 #321253 #A8FF00 #DBFF42 #FF914D`

### 4. Vice Coast · Luxury Riviera
Break the hotel wall into terraced Art Deco silhouettes. Add waterfront promenades, beach clubs, docks, pools and passing traffic. Bend palm trunks, vary fronds and detail yacht cabins, wakes and deck lighting. Reflect pastel architecture in turquoise water.
`#14395B #00D8CE #FF6FAE #FFAA83 #FFF0CD`

### 5. Sunset · Golden Paradise
Layer terraces, waterfalls, pines and lakeside villages along organic shorelines. Detail balloon seams, baskets and ropes with intermittent burner light. Backlight birds and clouds against a peach sky and soften ripples away from the golden reflection.
`#381845 #A53F69 #FF795B #FFB354 #FFF1B1`

### 6. Aurora · Northern Wilderness
Layer snowy ridges, varied pines, smoking cabins and docks. Sweep a soft lighthouse beam beneath overlapping aurora ribbons. Blend mist and reflected curtains into a dark lake.
`#041529 #064D62 #00E6A8 #72FBCB #946CFF`

### 7. Mars · Red Frontier
Erode sediment layers and scatter boulders along arches. Connect domes with habitats, panels and antennas. Move rovers through dust, shade moons and keep cool cyan accents confined to the settlement.
`#281529 #803729 #C75C37 #FBA364 #8FE6EE`

### 8. Atlantis · Lost Kingdom
Break up arches with fallen pillars, stairs and engravings. Mix fans, branching and rounded corals. Animate jellyfish bells, tentacles, fish schools and a passing manta. Tint distant ruins through water absorption and project caustics through surface shafts.
`#02172B #005577 #00DDD6 #739EFF #FF71CF`

### 9. Saturn Orbit · Celestial Frontier
Model banding, cast ring shadows and rim light. Layer particulate rings and restrained stars. Detail rotating habitats, docking bays and solar arrays. Tumble shaded rocks beside intermittent spacecraft while keeping the flight path dark.
`#050818 #241950 #7055A8 #F4B977 #FFE6BB`

### 10. Tokyo · Neon Sakura
Keep the moon, Fuji, koi and tower composition. Break wet reflections with rain, layer sakura canopies and restrained petal drift. Detail lanterns and rooftops, soften Fuji with cloud and coordinate train lights, koi motion and trails.
`#080D2A #213DA1 #FF378C #FFA5CE #FFD495`

## Phase 0 · Shared foundation

Use theme-specific fill, key and rim colors. Bake occlusion into vertex colors, batch static parts, reuse materials and animate in shaders. Limit glow to intentional emitters. Prefer reflected color and simplified silhouettes over another full render. Scale resolution under sustained pressure across every world. Keep landmarks at every tier.

|Proposed targets|Low mobile|Standard mobile|High end|
|---|---:|---:|---:|
|FPS|30+|60|60+|
|Full-frame triangles|45,000|75,000|110,000|
|Draw calls|45|60|80|
|Particles / reflections / atmosphere|Low / simplified / light|Medium / selective / standard|High / enhanced / enhanced|

These are review thresholds. The game currently has two memory profiles. Measure GPU frame time before adding a third tier. Prioritize Frost and Atlantis geometry and track texture growth when cycling scenes.

## Phase 11 · Review and release

Keep one review branch per phase. Compare the same camera, gate, resolution and motion settings before and after each change.

- [ ] Inspect portrait and landscape gameplay and menu previews. Check silhouette, color separation, repetition, contact shadows, floating geometry and legibility during boost.
- [ ] Record motion, verify reduced motion, inspect near and far gates, repeat world switching and look for shader errors and retained resources.
- [ ] Profile sustained play on physical low and standard phones. Record frame times, draw calls, triangles, memory and thermal degradation.
- [ ] Run all CI checks including scripts/check-art.js and scripts/check-shaders.js. Bump the service worker cache and regenerate app-files.json for each shipping change.
- [ ] Review world-by-world before merging. Document any budget exceptions and remaining device checks.

## Implementation review

The first graphics pass ships procedural geometry and shader changes in the existing scene batches. There are no new texture downloads or changes to game rules. The renderer now applies the same sustained-pressure scaling to each world, with a 0.72 minimum and a fresh pixel budget on theme changes. Low-memory Frost uses simpler tree and ice shelf cross sections.

|World|Implemented in this pass|Remaining art review|
|---|---|---|
|Midnight|Oval terraces, varied office grids, moon reflections and two elevated express lines|Roof gardens, airborne traffic and supports for elevated tracks|
|Frost|Ice shelves, icicles, palace galleries, window mullions, moon balance and crystal glints|Deep cliff silhouettes, bridges and snow contact shading|
|Acid|Drums, conduits, oxidation, pulsing reactor cells, bubbles and luminous outfall foam|Service gantries, escaping steam and controlled arcs|
|Vice Coast|Projecting suites, tiled promenades, pool clubs, varied palms and turquoise reflections|Passing coastal traffic, wakes and richer yacht decks|
|Sunset|Bird silhouettes, irregular shores, stepped falls, balloon fabric and burner glow|Denser villages and shore detail under the falls|
|Aurora|Shifting mist, snowline, landing steps, tree variation and sweeping lighthouse|Chimney smoke and forest density in the middle distance|
|Mars|Mineral seams and moving survey rovers with fewer scattered rocks|Wheel detail, rover dust trails and terrain transitions|
|Atlantis|Rounded coral lobes and an animated manta in the existing shoal pass|Ruined stairs, fallen columns and richer tentacle motion|
|Saturn Orbit|Orbital convoy, ring particles, lit docking berths, solar glints and asteroid veins|Check ring shimmer under fast steering and distant traffic visibility|
|Tokyo|Fuji haze and gullies, rain breakup, lantern detailing, petal shapes and koi flex|Review rooftop density and train timing during extended runs|

### Repeatable visual checks

With Python 3.10+, Playwright and Chromium installed, run `python scripts/capture-worlds.py /tmp/neon-review`. The local test route injects a fixed course seed of 1000 and an identical foreground gate. It captures the initial menu and all ten worlds for each profile. It checks two additional cycles for stable geometry and texture counts, then renders boosted and reduced-motion passes. Each counts.json row contains draw calls, triangles, active texture count and geometry count in that order. Stable object counts do not establish a bound on GPU memory in bytes.

The external review video samples the scenery clock and rail travel in a controlled gate view. It is a silent motion study. Evaluate frame pacing, input and thermal behavior separately on real hardware.

### Matched measurements

The comparison below uses 64a83f2 as the reference and the same seed, gate, viewport and memory setting on both revisions. It supersedes the initial exploratory samples for evaluating changes. No world added a draw call in this comparison.

|World|Standard triangles before → after|Low triangles before → after|Calls standard / low|
|---|---:|---:|---:|
|Midnight|40,706 → 41,458|35,380 → 35,936|46 / 45|
|Frost|77,358 → 68,510|44,764 → 43,092|42 / 41|
|Acid|38,596 → 38,692|34,100 → 34,196|39 / 39|
|Vice Coast|45,646 → 47,142|32,822 → 33,114|39 / 38|
|Sunset|41,678 → 41,838|34,078 → 34,158|40 / 39|
|Aurora|40,766 → 40,910|34,138 → 34,282|40 / 40|
|Mars|44,554 → 44,598|35,165 → 35,265|41 / 41|
|Atlantis|64,610 → 63,772|42,722 → 42,940|40 / 40|
|Saturn Orbit|50,170 → 50,938|38,794 → 39,178|38 / 38|
|Tokyo|48,042 → 48,042|32,890 → 32,890|46 / 43|

Both profiles passed two warmed switching cycles, boosted rendering and reduced-motion rendering without reported browser errors. All 24 local CI commands passed, including 400 simulated Starter runs. These frames fit the proposed budgets. Other course layouts can exceed them, particularly the low-memory draw-call target. Physical device profiling and visual sign-off remain open.
