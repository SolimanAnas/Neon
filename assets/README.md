# Neon Rail · Midnight art pack v2

[Full scene](previews/full-scene.png) · [Gameplay with the original ship](previews/gameplay.png) · [Three rail segments](previews/rail-segment.png) · [File manifest](manifest.json)

The six GLBs use metres, Y up and travel toward −Z. Each contains one mesh, one material and embedded PNGs. No node transforms, lights, animation, cameras or compression extensions are required. The manifest covers every asset and preview. For GLBs, dimensions refer to the embedded maps. This guide and the manifest itself are excluded.

## Checks

- **Runtime budget.** Counting the entire playable pack including all three ships, optional normals, SVG and app icon once gives 1,604,698 bytes with the phone WebP, 1,755,818 with the large WebP and 2,369,590 with both PNG fallbacks. These are file transfers, excluding alternative encodings, store banner, documentation and review images. Decoded GPU memory is separate.
- **Models.** The rail has 1,408 triangles, radius 0.987–1.019 m and length 10 m. The two end rings match in XY, normals and UV modulo one repeat after reversing face traversal. The 3-segment render shows the designed collar at the joints. The 32-triangle gem is 0.42 × 0.68 m. Its two emissive copies match. Each glider fits 0.28 × 0.10 × 0.46 m in XYZ, with the underside at y = 0. Pylons span x = 0.28–54.72, y = −29.99–30, z = ±2.6 m.
- **Wrapping.** Reviewed 3 × 3 mosaics of the rail channels, walls, speed lines, cloud sea and horizontal panorama wraps. No hard boundary stood out. The 5 × 5 overhead cloud test shows recurring formations when viewed as a whole, without straight tile edges. A physical phone viewing test remains open.
- **Walls.** At 64 × 64 in greyscale the diagonal warning blocks stand apart from the hex lattice and crossing waves. This is a visual review. No independent player recognition test was run. Retain generated arc geometry and 0.45 repeats per metre for both maps.
- **Effects.** Checked 4 × 2 and 4 × 3 grids at 256 px per frame. All cell borders are empty. Shield has at least 6 px clearance and a periodic 12 fps pulse. The 8→1 mean pixel difference is 4.10/255, within the other transitions (4.03–6.49). Crash starts with two flash frames and ends fully transparent at frame 12, at 30 fps. Speed uses 34 vertical streaks.
- **Scenery.** The sky is centred on row 1,024 (512 at half resolution), with its blue focus at 75% width and clear polar caps. Lossy WebP introduces up to five intensity steps of pole variation. The skyline starts at row 140 with clear sky above, a continuous opaque base from 350 onward and a horizontal wrap.
- **UI.** The stencil occupies x = 41–1,007 and 1,145–1,988 at y = 155–355. Alpha contains solid paths with antialiased edges only. The eight SVG symbols use currentColor at 2 px per 24-unit cell. App icon preview includes 48 px. The non-power-of-two sizes for the crash sheet and store banner follow the specified dimensions.
- **Camera and contrast.** Captured 412 × 860 WebGL frames from the game's Three.js r128 renderer at ba95a60, with the loop paused, staged obstacle placements, Midnight lights, camera (0, 1.62, 2.3) looking at (0, 1.15, −6), 92° vertical FOV and 12–76 m fog. All eight original loader groups reported ok. Isolated views hide unrelated elements against #05070F. The full scene previews the Interceptor, and gameplay uses the original procedural Arrow. A temporary harness loaded the new gliders and separate normal-map demos with standard materials and composited UI in screen space. No studio lights or bloom were added. In the full scene the white/cyan ship and outlined wall edges take priority over the blue rail guides and the dim city. Individual gems and stars can also have bright highlights.

## Brightness measurements

The loader divides each pixel's maximum RGB channel by the image peak. Targets are 10–25% mean and less than 8% above 80%. Effects and UI are exempt.

| Map | Mean | Above 80% |
| --- | ---: | ---: |
| background-structures emissive | 16.91% | 5.51% |
| pickup-gem emissive | 20.95% | 6.49% |
| rail-segment emissive | 14.63% | 2.98% |
| rail-segment albedo | 18.16% | 0.59% |
| ship-arrow emissive | 23.01% | 6.98% |
| ship-interceptor emissive | 23.01% | 6.98% |
| ship-twin emissive | 23.01% | 6.98% |
| danger-emissive | 23.63% | 6.45% |
| gem-emissive | 20.95% | 6.49% |
| phase-cyan-emissive | 20.01% | 2.83% |
| phase-magenta-emissive | 17.84% | 4.12% |

## Authorship and tools

All artwork in this pack is original to Neon Rail and free for commercial use without royalties or attribution. No third-party art, fonts or game assets were incorporated. The wordmark and icons use custom outlines. This statement does not guarantee exclusivity or trademark clearance.

Created with Python (PSF), NumPy and SciPy (BSD-3-Clause), Pillow (HPND), and custom C++ code compiled with GCC (GPL with the GCC Runtime Library Exception). Review used Three.js (MIT), Chromium (BSD and component licences), Playwright (Apache-2.0), ImageMagick (ImageMagick License) and Node.js (MIT). These licences apply to the tools. No tool binaries are distributed here.
