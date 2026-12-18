# Neon Rail

The 12 binary glTF models use metres, Y up and travel along −Z. Each mesh has one material with four embedded PNG maps. The copies in textures/ allow editing. Base colour and emission use sRGB. Normals and metallic-roughness (G roughness, B metallic) use linear data. Use bloom sparingly. Keep scenery emission below 25% of obstacle intensity.

Place rail entry at the origin. The straight exit is (0, 0, −10). The 10 m arc turns right 15°. Its exit is (R × (1 − cos 15°), 0, −R × sin 15°), R = 120/π. Rotate the next segment −15° around Y. The two short collar halves meet at the seam.

For obstacles, place the mesh at manifest mount within a rail-centred parent. Turn the parent around Z to change lanes. Spin cross blades locally around Z at the hub. Gap angles are measured counterclockwise from +X toward +Y looking down −Z. White dashes mark a clear 60° sector at rest. Recheck timing and player clearance for moving combinations. The red striped wall is lethal. Translucent walls use colour matching. Spin the gem slowly around Y. Behaviour and collision logic belong to the game.

Read the 256 px animation cells left to right, top to bottom. Loop shield at 12 fps and play crash once at 30 fps. Scroll speed lines vertically. Repeat the skyline horizontally and clouds on both axes. Use the sky as an equirectangular background. The SVG contains eight named paths in 24-unit cells. Previews use dark backing and illustrative lighting. The manifest covers all assets and previews, excluding itself and this guide.

## Rights

Original artwork created for Neon Rail. No reference pixels, third-party game assets or font files were used. The logo uses custom linework. The feature graphic was generated with OpenAI image generation under OpenAI's applicable terms. Other artwork was constructed procedurally. No additional attribution or royalty is requested for commercial use. Tool licences apply to the tools themselves. This statement does not guarantee exclusivity, copyright protection or trademark clearance.
