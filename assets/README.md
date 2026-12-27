# Neon Rail

The binary glTF models use metres, Y up and travel along −Z. Models use one material where practical, with embedded detail maps and separate emission maps. Flat channels may instead use material factors. Editable texture copies live in textures/. Base colour and emission use sRGB. Normals and metallic-roughness (G roughness, B metallic) use linear data. Use bloom sparingly. Keep scenery emission below 25% of obstacle intensity.

Place rail entry at the origin. The straight exit is (0, 0, −10). The 10 m arc turns right 15°. Its exit is (R × (1 − cos 15°), 0, −R × sin 15°), R = 120/π. Rotate the next segment −15° around Y. The two short collar halves meet at the seam.

For obstacles, place the mesh at manifest mount within a rail-centred parent. Turn the parent around Z to change lanes. Spin cross blades locally around Z at the hub. The manifest reports measured rest-pose gap arcs in the stated player band, both counterclockwise from +X toward +Y looking down −Z and clockwise from +Y (the game convention). Spin pivots are specified separately from rail-centred mounts. Recheck timing and player clearance for moving combinations. The red striped wall is lethal. Translucent walls use colour matching. Spin the gem slowly around Y. Behaviour and collision logic belong to the game.

Read the 256 px animation cells left to right, top to bottom. Loop shield at 12 fps and play crash once at 30 fps. Scroll speed lines vertically. Repeat the skyline horizontally and clouds on both axes. Use the sky as an equirectangular background. The SVG contains eight named paths in 24-unit cells. Previews use dark backing and illustrative lighting. The manifest covers all assets and previews, excluding itself and this guide.

## Hangar thumbnails

`ui/hangar.webp` contains nine 192 × 192 transparent cells. The first row comes from the loaded Arrow, Interceptor and Twin-fin GLBs. The remaining rows use the Viper, Falcon, Spectre, Titan, Eclipse and Phantom X meshes from `NeonFleet.build`. To refresh a cell, render the corresponding ship without its plume using the Midnight palette, an orthographic camera at (0, 1.35, 1) facing the origin and a Y rotation of −0.53 radians. Center the projected bounds and fit the longer side to 93% of the cell. The cell positions are keyed by ship ID in `hangar.js`.

## World cards

`ui/worlds.webp` holds ten 216 × 136 pictures for the home screen, five to a row, in the order of `keys` in `index.html`. Each is the menu scene of that world at 480 × 320 with the interface hidden, cropped at the bottom. Capture a world again when its scenery changes.

## Sounds

`audio/sounds.mp3` holds every sound effect in one mono file. `scripts/sounds/build.mjs` renders it and writes the place of each sound into `sounds.js`; the designs are in `scripts/sounds/`. `flight.json` (Boost, engine, crashes, shield, gates) is rendered with [SFX Skill](https://github.com/owoevan-dev/sfx-skill) from synthesis only. `interface.json` (pickups, purchases, menus) is rendered with [PlinkFX](https://github.com/maximilianfeix/plinkfx), whose sounds are CC0. No recordings are used and neither tool ships with the game.

## Rights

Original artwork created for Neon Rail. No reference pixels, third-party game assets or font files were used. The logo uses custom linework. The first feature graphic was generated with OpenAI image generation under OpenAI's applicable terms. Its replacement renders the supplied models and uses the existing custom linework wordmark. Other artwork was constructed procedurally. No additional attribution or royalty is requested for commercial use. Tool licences apply to the tools themselves. This statement does not guarantee exclusivity, copyright protection or trademark clearance.

## Asset review follow-up

1. Danger wall: distinct serrated silhouette, retaining the red accent and the clear opening.
2. Manifest: geometry-derived opening widths and centers in both conventions, with the player band and local spin pivots.
3. Double gate: a separate model with clear openings on opposite sides.
4. Materials: detailed perforated rail and improved obstacle surfaces; flat duplicate material maps replaced where practical.
5. Mobile textures: WebP sky and cloud variants and a 2048 × 1024 low-resolution sky. Original PNGs are retained as source/fallback files.
6. Previews: obstacles rendered from the player-view angle, plus colour and grayscale small-size comparison sheets.
7. Feature graphic: rendered from the actual rail, gate and phase wall, with the existing wordmark.
8. Preview cleanup: removed the 24 single-map previews; kept the editable texture maps and visual previews for models, effects, environments and interface assets.

The revised asset work uses Blender, Python and Pillow; these tool licenses do not add third-party artwork or fonts to the game assets. The changes do not alter gameplay or collision code. Validate the camera and collision behavior again when integrating these meshes into the game.
