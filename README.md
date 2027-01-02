# Neon Rail

A 3D endless runner for phones. You glide along the outside of a rail through a midnight neon world and steer around it to dodge walls. Your score is how long you survive.

## How to play

- **Steer:** hold the left or right side of the screen (or use ← →).
- **Boost:** Hold both sides of the screen, B or Space for double speed. Release to stop and hold again immediately. All coloured walls must be dodged.
- **Gems:** collect 5 to charge a shield that saves you from one crash.
- **Hearts:** carry up to five at a time. Spend one to continue after crashing.

## Features

- [x] Ten worlds including Frost (default), Midnight, Aurora, Acid, Sunset, rainy Tokyo (rank 10), Mars (rank 25), Vice Coast (rank 15), Atlantis (rank 30) and Saturn Orbit (rank 35), available directly on the home screen. Each is a picture card in a row that swipes sideways; the arrow keys work too. The ring marks the world on show. Tapping a locked one shows it live with the rank it needs; Play still uses your own world, and the preview is never saved.
- [x] Nine ships with the same handling and collision size, eight earnable exhaust effects, nine ship paints, seven badges, and a saved Hangar loadout
- [x] Coloured walls, gates, blades and spinners
- [x] Every obstacle leaves an open arc of at least 60° that you can reach in time
- [x] Gem shield
- [x] Speed and spawn rate rise over time
- [x] Best time saved on the device
- [x] Touch, keyboard and [controller](#controllers) controls, landscape and portrait
- [x] Art pack from `assets/`: textured rail, wall surfaces, gems, shield and crash effects and the logo in every theme, plus a sky, city skyline, cloud sea and 3D city towers coloured for each theme

- [x] Daily Rail, challenge links and share pictures, with no server

## Near misses

Pass within about 8° of a wall without touching it for a near miss. Chain them with no more than 5 seconds between each: the first pays 1 bonus point, the second 2, up to 5. From the third in a chain, time slows briefly. Everything slows together, so the course and survival time stay fair. Reduced-motion settings turn the slow motion off. Phantom Mode passes don't count. Run `node scripts/check-combo.js` to check the rules.

## Challenges and the Daily Rail

Every run is planned from a seed by `course.js`. The same seed, level and rules version give the same gates, gems, hearts and power-ups at any frame rate, with or without Boost. Version 1/2 and 3 links retain their original layouts; version 4 has the same gates but different power-ups, with a few hearts and gems moved around them. New runs use version 6, the same course as version 4 with [Boost Rush](#boost-rush). Version 5 links keep their original lane rewards. Daily Rail moves to version 3 on December 28, 2026 and to version 4 on December 30, so the current daily remains comparable. Because of this, any run can be sent to a friend:

- **Challenge a friend** on the results screen makes a link such as `/Neon/#c=…`. It holds the seed, level, time and an optional nickname. The part after `#` stays in the browser and is never sent to the host.
- **Daily** gives everyone one course per local day. Levels run from Starter on Monday to Rush on Sunday, and are playable even while locked.
- The link also carries the line you flew, so your friend races a see-through ghost of your ship, drawn just ahead of theirs. `ghost.js` samples the angle every 4 units of rail as one letter, up to 360 letters (about 75 seconds on Starter). The ghost never affects collisions. Sharing a saved Daily best from the home screen sends no ghost.
- Bunnies do not appear in shared courses. These runs earn XP and gems but do not count towards level records or unlock goals.
- Accepting a friend's challenge unlocks that level for normal play. Levels before it stay locked, the next one is earned from it as usual, and a Redline challenge does not unlock the Eclipse ship. Daily links unlock nothing.
- Times in links are not verified, so use them between friends, not for prizes.

`node scripts/check-challenge.js` checks that courses repeat exactly and that links survive a round trip. If you change layouts on purpose, raise `VERSION` and `OLDEST` in `challenge.js` so old links are refused instead of opening a different course.

## Run locally

Serve the folder and open it in a browser:

```bash
npx serve .
```

Opening `index.html` straight from disk also works, but browsers block the art files there, so the game uses its built-in shapes.

## Art

`art.js` loads the models and textures in `assets/` after the first frame, so the game starts without waiting for them. Each piece replaces its built-in shape only once it has loaded; if a file fails, that piece keeps the built-in look. Obstacles keep their generated shapes and only take the art's surfaces, so collisions and the 60° opening rule are unchanged. To check the models the game reads, run:

```bash
node scripts/check-art.js
```

## Obstacle check

Walls that wrap around most of the rail have a second, narrower opening opposite the main gap. Both openings are real cutouts; hitting either edge still counts as a collision.

Obstacle layouts come from `obstacles.js`. To confirm that no obstacle closes the rail, run:

```bash
node scripts/check-gaps.js [runs] [seconds]
```

It checks every generated obstacle for a 60° opening, then has a bot play the game's real movement and collision rules without using a shield. It exits with an error if any obstacle is too narrow or the bot crashes.

Built with [Three.js](https://threejs.org/) r128, self-hosted in `vendor/`. No build step.

## Roadmap

- [x] Optional tilt steering on browsers that provide motion readings
- [x] Original electronic soundtrack for each level and layered crash effects
- [ ] Curved rail sections
- [x] Installable PWA with offline play and update prompts
- [ ] Google Play build with ads between runs

### Scene presentation

A loading screen covers the page until the scene is complete, for up to 8 seconds after loading starts. Frost opens on a moonlit ice palace with a frozen lake, snow-covered firs and luminous crystal banks. The standard profile reuses the shoreline geometry for reflections. Lower-memory devices skip the reflection pass and use fewer trees and crystals. Reduced motion stops snowfall and sky drift while the banks follow the course.

Aurora and Acid recolour the painted sky and the city lights in the shader, and Aurora adds moving curtains of light. The ship reflects a small generated picture of the active theme. The skyline banks gently while the rail and obstacles still rotate with steering. Sunset’s sky and sun follow the skyline. The foreground city uses 26 buildings (20 on lower-memory devices) in four designs: chamfered spires, stepped towers with signs, twin blades with a sky bridge, and round towers with a crown deck. They stream past with the rail, clear out of the haze far ahead at full height, and fade into the cloud at their feet. Shader-driven windows, neon edges and haze adapt to all five themes. The city uses one batched, scenery-only geometry with a lightweight depth pass that ignores fully invisible fragments; the original pylons remain a fallback on older WebGL devices. Paired rail lights and face trims are visual only; obstacle generation, and obstacle geometry are unchanged. If the art is unavailable, the game keeps its built-in visuals.

### Hold to Boost

Flight and steering run at 2× speed for as long as you hold opposite sides of the screen or hold B or Space. Lift either finger to steer with the other. Boost is available again immediately. From rules v5, a clean gate gives one extra point when one hold has lasted at least half the way to it, so tapping at the gate earns nothing. Earlier shared courses keep their original Boost gate scoring. Velocity unlock progress counts gates cleared. Results show total boosted time and bonus points. Boost missions earn one credit for every three seconds of actual boosted flight in a run (15 seconds for the daily goal and 105 seconds across runs for the weekly goal), including continuous holds. Rapid taps without flight earn nothing. Existing mission credits remain valid.

The single right-side 2× rocket meter lights up during Boost. The camera widens, theme-coloured streaks move outward, rail lights brighten and the engine trails extend. The boost sound layers a descending plasma snap and a bass impact over a pulsing drive that speeds up while held and winds down on release. Reduced motion disables the new speed streaks and camera change. The jet effect follows the Sound switch and stays audible when only music is muted. Pause, a crash or losing focus cancels the hold. The Rabbit Hole suspends Boost along with the run clock.

### Boost Rush

A single right-side segmented meter shows the rocket climbing toward a gold star, from cyan through lime to gold. Every six seconds of actual boosted flight earns 10 points and one shield gem (not spendable currency). Release Boost to steer and keep accumulated progress until a collision; a shield impact also empties the unfinished meter. The meter doesn't fill during pause, revives, the Rabbit Hole, invulnerability, or Phantom/Shockwave/Time Warp. There is no steering restriction, new physics, modified gate layout or change to the 60-second unlock. It fills anywhere on the rail: the marked stretches below are only a guide. Daily Rail and previous challenges retain their earlier reward mechanics and time rules.

### Boost lanes

Cyan arrows mark a stretch where it is safe to hold Boost. They mark a narrower corridor inside the clear opening, leaving extra room for steering drift. One cyan arrow stands over the start. The blue arrows fade before the end, leaving clear space to brake and turn. Following a lane is optional and skipping one costs nothing.

In v6 courses lanes are guidance only, with no pay and no prompt, and need at least 0.3 radians (17°) clear on each side of the hull. They are found during flight near the opening the ship is heading for. Guidance is at most 0.14 radians (8°) either side of the center and reserves at least 0.13 radians beyond the drawn edge. Entry and exit timing include the drawn width, with extra release and turning time. Older courses keep their lanes where they were, at 0.18 radians or more.

- With both sides of the screen held the ship cannot steer, so a lane is one straight line that stays open through one to five gates. It never crosses a spinner, and it leads through any heart or power-up on the way.
- It ends early enough to let go, slow down and turn for the next gate at normal speed: at least 0.5 seconds, more when that gate needs a turn.
- `lanes.js` reads the lanes from the planned course and changes nothing in it. Survival time, records and the 60-second unlocks work as before. Expect about six to eight marked stretches in two minutes on the first three levels, and very few late in the hard ones.

Only v5 links pay for lanes:

- Hold Boost once while aligned on 55% of the marked lane and clear the gates safely without phasing or shattering: 3 points, then 4, then 5 for lanes in a row. A skipped or failed lane only resets the row. Several short holds do not add up.
- Every third lane flown in a run adds one gem towards the shield. It is not a gem to spend.
- **BOOST NOW** shows only when ship alignment and residual steering drift are within the safe line. Until the first Boost of a run it also says how, for touch, keyboard or controller.
- Links from versions 1 to 4 and the Daily Rail show the arrows and the arch only, preserving both their time and Boost gate scoring rules.

Run `node scripts/check-lanes.js` to check that every lane is safe for a pilot who cannot steer while boosting, and the pay rules.

Run `node scripts/check-boost.js` to check long holds, immediate restarts, mission credit timing, jet playback, touch combinations and collision sweeps.

### Level soundtracks

On first launch, choose sound effects and music separately. Sound effects start on and music starts off. Continue, Escape or Back saves the displayed choices. Players with saved audio settings skip setup. Change either channel in Settings or Pause.

Each level has an original 32-bar stereo loop. Enable Music to hear it during a run. Pause to see the track name and adjust music volume. The bottom-left speaker button reopens Game audio with your current choices.

| Level             | Track                                    | BPM |
| ----------------- | ---------------------------------------- | --: |
| Starter           | [First Light](assets/music/starter.mp3)  | 120 |
| Cruise            | [Coastline](assets/music/cruise.mp3)     | 126 |
| Velocity          | [Slipstream](assets/music/velocity.mp3)  | 134 |
| Rush              | [Afterburn](assets/music/rush.mp3)       | 144 |
| Overdrive         | [Ion Storm](assets/music/overdrive.mp3)  | 156 |
| Redline           | [Escape Speed](assets/music/redline.mp3) | 174 |
| Rabbit Hole bonus | [Moon Jump](assets/music/burrow.mp3)     | 128 |

Music pauses on a crash or when the game is hidden. Continue and Run again pick up the beat where it stopped. Returning to the menu resets playback. The service worker caches the six level tracks and the bonus track (about 4.7 MiB) for offline play. A missing track leaves the game playable. Run `node scripts/check-music.js` to check track coverage and playback transitions.

### Pilot progress

Open **Hangar → Sounds** and tap **Preview** to hear cruise and boost, even for locked drives. Tap **Stop** to end the sample early. Preview does not change your game sound settings. Equip one drive for flight and replays. Plasma Pulse is the starter. Classic Jet, Ion Drive, Reactor, Solar Flare and Void Hammer unlock after 1, 2, 3, 5 and 8 distinct Vault discoveries respectively. Existing discoveries count, and no gems are spent.

Each gem you pick up adds one gem to your wallet and still counts toward the five-gem shield. Spending wallet gems in **Hangar → Effects** permanently unlocks and equips the selected effect for this browser. You can switch between purchased effects and Vault rewards for free. All unlocks come from playing.

Earn 2 XP per full second of unassisted flight in a life, 3 XP per clean gate (5 during Boost), 4 XP per gem and 5 XP per power-up. The Rabbit Hole pauses flight progress. Broken gates, wall passes and shield hits earn no gate XP. Each rank up through 50 pays 4 gems, or 15 at multiples of five. The results screen shows cumulative rewards for the current run, including earlier lives. Choosing Continue keeps those totals.

Open **Missions** for three daily and three weekly objectives. Each daily goal pays 35 XP and 4 gems, with 10 extra gems for finishing all three. Each weekly goal pays 150 XP and 20 gems. Rewards are automatic. Daily goals reset at local midnight and weekly goals reset on Monday. Missions have no streak requirement.

Use the arrows beside the ship to browse all nine models. Unlocked ships equip immediately. Locked ships appear in full color with a padlock and their unlock requirement. Play shows the equipped ship and level during a locked preview and always launches the saved selection. Open **Hangar → Ships** to see the full fleet and progress.
The six unlockable ships use tapered fuselages, curved canopies, swept airfoils and recessed exhausts. The compact Hangar shows all nine flight models as pre-rendered thumbnails, including locked ships. Tap outside the panel, use the close button or press Escape to dismiss it from any tab. Handling and collision rules are identical across ships. Run `node scripts/check-fleet.js` to check the meshes and engine alignment.

| Ship      | Unlock                                    |
| --------- | ----------------------------------------- |
| Viper     | Reach rank 2 at 26 XP                     |
| Falcon    | Clear 100 gates without a hit across runs |
| Spectre   | Fly 45 unassisted seconds in one life     |
| Titan     | Shatter 50 gates with Shockwave           |
| Eclipse   | Unlock Redline                            |
| Phantom X | Discover all three bunnies                |

Finish one run on today's **Daily** to add a day to your streak. Day 3 pays 15 gems, day 7 gives the Daybreak paint and day 14 gives the Daily Devotee badge. One missed day is forgiven, and two in a row restart the count. Rewards you have earned stay yours. A run counts for the local day it started on.

**Hangar → Paint** holds nine paints that fit every ship. A paint replaces the Moon ice hull, and equipping either one takes the other off. They are drawn by a small shader in `paint.js`, so they add no downloads and change nothing about handling.

| Paint       | Unlock   |
| ----------- | -------- |
| Carbon      | 20 gems  |
| Crimson     | 40 gems  |
| Chrome      | 90 gems  |
| Solid Gold  | 160 gems |
| Ember Tiger | Rank 5   |
| Hologram    | Rank 15  |
| Galaxy      | Rank 30  |
| Prism       | Rank 50  |
| Daybreak    | 7-day Daily streak |

**Hangar → Effects** also chooses what happens when you crash. Every ship can break up for free, in its own paint colours.

| Crash       | Unlock    |
| ----------- | --------- |
| Break-up    | Free      |
| Pixel Burst | 60 gems   |
| Fireworks   | 120 gems  |
| Black Hole  | 200 gems  |

Pick a crash effect to preview it on the ship directly above the compact Hangar. `wreck.js` simulates each crash from a seed, so the replay clip shows the same crash you saw. With reduced motion on, the ship just stops at the wall. Run `node scripts/check-wreck.js` to check the simulation.

**Tokyo** opens at rank 10. A midnight storm sky frames a veiled moon, snow-capped Mount Fuji, Tokyo Tower, Skytree and a rain-pocked Sumida canal. `tokyo.js` builds the scenery on first selection, batching curved shrine eaves, yakatabune lantern boats, wet promenades and neon skyscrapers into one indexed mesh (reused for puddle reflections on standard devices) alongside procedural Japanese shop signs, rail splashes and speed-angled rain. Devices reporting 4 GB or less halve the geometry and skip mirrored reflections. Reduced motion turns off the rain and freezes clouds and shimmer while the city moves with the rail. A device without a Japanese font draws geometric neon emblems on the signs.

**Mars** opens at rank 25. Stickney-grooved Phobos, Deimos and pale blue Earth hang above a Mie-scattered blue sunset with crepuscular rays, four Valles Marineris canyon tiers, analytic-normal wind-rippled barchan dunes, stratified sandstone arches and grounded hydroponic research outposts with solar arrays and deep-space comms dishes. `mars.js` renders the sky, dunes and single-batch canyon with filmic tone mapping in five draw calls. The low-memory profile uses less than half the land triangles. Reduced motion stops the dust devils and blowing sand while the terrain moves with the rail.

**Vice Coast** opens at rank 15 (1,274 XP) alongside Hologram paint and costs no gems. The rail runs over a turquoise bay between palms, neon Art Deco hotels and yachts. `vice.js` builds the scenery on first selection. The sky and water share one shader, and the waterfront uses a single indexed mesh. The standard profile reuses that mesh to draw reflections. Devices reporting 4 GB or less skip the extra pass and use fewer buildings, palm fronds and ripple layers. Reduced motion freezes the clouds and water shimmer while the shoreline follows the rail.

**Atlantis** opens at rank 30 (4,814 XP). Fly toward a sunken citadel through shafts of light, glowing stone arches and coral reefs. Jellyfish drift over the ruins. The scene is built on first selection. Reduced motion freezes the underwater lighting and wildlife while the reef follows the rail.

**Saturn Orbit** opens at rank 35 (6,494 XP). Fly beneath Saturn’s rings past rotating orbital stations and tumbling asteroids. The first visit builds the scene locally. Reduced motion keeps the course moving and freezes the ambient rotation. Low-memory devices use fewer rocks and simpler station geometry.

**Arabic** starts by itself on a device set to Arabic, and **Settings** switches between English and العربية. The game's code writes English; `lang.js` translates it on the page, in challenge messages and on share pictures and clips. Add an Arabic line there for every new text: `scripts/check-lang.js` fails when one is missing. The run display, arrows and steering keep their sides. Arabic letters use Changa, stored in `vendor/fonts`.

**Hangar → Badges** holds seven badges, and the one you choose appears on your share picture. Progress already saved counts toward them.

| Badge            | Goal                                         |
| ---------------- | -------------------------------------------- |
| Redline Survivor | Last 45 seconds on Redline                   |
| Untouchable      | Fly 90 unassisted seconds in one life        |
| Gate Crasher     | Clear 500 gates across all runs              |
| Rabbit Hunter    | Find all three bunnies in the Vault          |
| Rival Slayer     | Beat a friend's challenge                    |
| Daily Devotee    | Reach a 14-day Daily Rail streak             |
| Fleet Commander  | Unlock all nine ships                        |

The pilot profile uses the local storage key `neonrail-pilot-v1`. Existing level and Vault saves count toward Eclipse and Phantom X. New cumulative counters start at zero. Run `node scripts/check-pilot.js` to verify rank thresholds, rewards, mission resets and spending.

Pilot rewards, paint and exhaust purchases update the latest local save. Modern browsers serialize these writes across open game tabs and installed windows. Run summaries show only rewards earned in that run. The Hangar header shows total pilot XP, spendable gem balance and lifetime gems earned; old saves with paid items use an approximate starting total, and subsequent gem rewards are counted exactly. A short coin chime plays only when a purchase succeeds, respecting Sound Off.

### Crash replay

**Share clip** on the results screen makes a vertical video of the last six seconds: slow motion into the crash, then an end card with the time, badge and game address. It is made on the device, stays there until the player shares it, and uses the game's sound when that is on.

During a run, `replay.js` only logs where things were. The game redraws those seconds with its own drawing code when a clip is asked for. `clip-file.js` encodes the pictures one by one with WebCodecs and writes a standard MP4, so a slow phone takes longer but the clip stays smooth. Browsers without WebCodecs film it live with `MediaRecorder` instead, and the button is hidden where neither exists. Run `node scripts/check-replay.js` to check the log, the clip timing and the MP4 file.

### Ships and run controls

Arrow, Interceptor and Twin-fin load independently and retain their built-in silhouettes if art is unavailable. Changing hulls does not change steering or collision. Use Pause in the top left or press Escape. The menu and pause sound controls share one saved setting.

The steel rail maps once per 10 m segment. Moving guide lights follow its panel channels and brighten during Boost. Each ship has its own nozzle positions. The exhaust stays aligned with the nozzles and lengthens during Boost. The gate lights follow the edges of each generated arc. All wall colours still require dodging.

[Portrait flight](assets/previews/midnight-flight.webp) · [Landscape Boost](assets/previews/boost-flight.webp)

These WebGL captures use fixed obstacle and pickup placements for review. The game generates its own layouts during play. The ringed planet uses the theme colours, small on the menu and larger in flight, while Sunset retains its sun. Devices reporting 4 GB of memory or less use smaller normal and sky maps. The adaptive render scale remains active.

Swipe the level name or use the arrows to browse. Tap the name for the full list and unlock details. The six levels are Starter, Cruise, Velocity, Rush, Overdrive, and Redline. Velocity is the original pace and keeps existing best times. Each other level has its own record.

Starter and Cruise start unlocked. Clear 10 gates in one Cruise run to unlock Velocity. Survive 60 seconds in one run on Velocity, Rush, or Overdrive to unlock Rush, Overdrive, or Redline respectively. Records are saved on the device. Existing best times count; old gate totals don’t substitute for the new time milestones. Obstacles start closer together and tighten as the run progresses.

### Tilt steering

Touch is the default every time the game loads. Turn on **Tilt Steering** on the home screen before pressing Play, or toggle it during a run from Pause. Adjust sensitivity in Settings or Pause. Recentering is available in Pause. Hold the phone as you normally play, then use **Recenter** to reset neutral and **Sensitivity** to change how much tilt is needed. One touch overrides tilt for steering; holding opposite sides still boosts while tilt steers. If motion access is denied or readings stop, touch and arrow keys still work. Only slider sensitivity is saved on the device.

### Controllers

DualShock 4, DualSense and Xbox pads work through the browser's standard Gamepad API, on the website and in the Android app. Press any button and the game picks the pad up. `gamepad.js` is a separate input adapter: it calls the same actions as touch and keys.

| Action | PlayStation | Xbox |
|---|---|---|
| Steer | Left stick or D-pad | Left stick or D-pad |
| Boost (hold) | R2 | RT |
| Choose | ✕ | A |
| Back, cancel | ○ | B |
| Pause, resume | Options | Menu |
| Level on the home screen, Hangar tabs | L1, R1 | LB, RB |
| Scroll long panels | Right stick | Right stick |

On Android, Chromium and the app map common pad buttons to standard indices even when the pad is unlabelled. Neon Rail accepts full-size unlabelled pads on those confirmed Android platforms; ✕ / A can also Boost if the trigger is unavailable. Some driver combinations for the first Xbox One S firmware lose triggers and Menu: A also boosts and RB can pause. On other platforms only standard pads are supported. If Chrome's desktop-site mode hides Android as Linux, switch to the mobile site for an unlabelled pad; standard pads work in either mode.

The stick has a dead zone and turns no faster than the arrow keys. Prompts show the right button names and hide as soon as you touch, click or type. If the pad in use disconnects during a run, the run pauses.

A browser may not count a pad button as a gesture. When it keeps sound blocked, the prompt bar asks for one tap or key press. Full screen, sharing, copying and choosing a file can need a tap or a key for the same reason. Typing a nickname or pasting a backup needs a keyboard.

Run `node scripts/check-gamepad.js` for the dead zone, presses, repeats, prompts and menu movement.

### Difficulty

Each level sets how far the opening has to move between gates (`drift`) and how much of the full steering speed the gap timing assumes (`steer`). The opening zig-zags away from your line, blades are aimed at the line you are flying, gates narrow and spinners speed up as a run goes on, and speed keeps climbing after 100 seconds at 40 % of the early rate. Every gate still leaves a 60° opening you can reach in time; `node scripts/check-gaps.js` checks this on every level.

Simulated runs without hearts or shields (40 runs per level, median survival):

| Level     | Skilled player | Casual player |
| --------- | -------------- | ------------- |
| Starter   | about 4 min    | about 1 min   |
| Cruise    | about 1 min 45 | about 40 s    |
| Velocity  | about 70 s     | about 35 s    |
| Rush      | about 50 s     | about 25 s    |
| Overdrive | about 37 s     | about 20 s    |
| Redline   | about 23 s     | about 17 s    |

### Pickups

The first two heart opportunities arrive early and require different steering positions. Later opportunities are spaced throughout the run, with a five-heart carrying limit. A heart waits for a reachable opening at the actual gate rotation. Legacy challenge links keep their original five-heart schedule. Each heart lets you continue after a crash, keeping time, points and remaining hearts. Steer into the next opening during a brief hold before the track moves again. The hold does not count toward the run or unlock timers. Run again starts fresh. Crashes freeze the rail while the ship recoils, with a layered impact sound and a short vibration on supported devices. The sound toggle also mutes crash vibration, and reduced motion disables the flash, recoil, and camera shake.

The five diamonds show progress toward a shield. The opening gem has a 70% chance of appearing. Later gem chances are 35% per spawn; a gem is placed only if a feasible route exists from one gate to the next. Five gems saved while shielded automatically recharge the shield after it breaks. Run `node scripts/check-lives.js` for legacy timing and `node scripts/check-pickups.js` for the new version.

### Power-ups and the Vault

Steer through a glowing badge to activate it. Only one power-up can be active at a time. In the first 15 seconds only a Gem Magnet can appear. Time Warp becomes eligible at a planned pace of 20 units/second; it takes priority once 55 seconds have elapsed since the last Warp, at the next reachable opening. Between Warps, Magnet, Phantom and Shockwave take turns in a shuffled order: each comes up once before any repeats, and never twice running. Offers are at least 16 planned seconds apart and cannot replace an active power. Older challenge links retain their original rules.

| Badge        | Effect                                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Gem Magnet   | Pulls nearby gems toward the ship for 8 seconds; reach scales with flight speed.                                                                                                                         |
| Time Warp    | Slows the rail by 40% for 5 seconds while keeping full steering speed.                                                                                                   |
| Phantom Mode | Lets the ship fly through walls for 4 seconds without spending a shield. Passing through a wall gives no gate, score, or Boost credit; taking the open gap still counts. |
| Shockwave    | Shatters the next three gates. Destroyed gates award no points or unlock progress.                                                                                       |

Phantom, Shockwave and Time Warp pause the 60-second unlock clock while active. The displayed survival clock and personal bests are unchanged. Existing unlocks carry over.

Open **Vault** on the menu for clues. Discoveries and equipped cosmetics stay in this browser. Choose one hull and one exhaust at a time.

- **White Rabbit** can appear after 12 seconds. Catch it to unlock the Moon ice hull, then fly through the violet ring to enter the **Rabbit Hole**. Collect crystals for 5 points each during the 15-second detour. The level clock, gates and Boost pause. You return to your entry angle with a short period of protection. Crystal points do not unlock levels.
- **Golden Bunny** has a 1% chance on each run that reaches one minute, and is guaranteed an offer on the 20th qualifying run and later until caught, as soon as a safe opening is available. The count stays in this browser, and catching it unlocks golden exhaust.
- **Comet Bunny** appears after starting a run in Midnight, Frost, Aurora, Acid and Sunset without reloading the page. Catch it to unlock ice-blue exhaust.

Run `node scripts/check-vault.js` to check placement across all levels, power-up timing, rare encounters and saved rewards.

### Menu and landscape

Play moves the selected ship from above the button to its flight position. Reduced motion skips that transition. Use the fullscreen button beside Play to enter or leave landscape. Browsers that block orientation locking use a rotated game surface with matching touch controls. Pause and select Exit run or use browser Back to confirm leaving a live run.

### PWA updates

Serve over HTTPS or localhost. Once the game has loaded online, the service worker can serve it offline. It caches core models, effects and scenery during installation. The game checks for updates automatically and offers a manual check in Settings. A ready update appears only at the menu. Choose Update to switch versions and reload, or Later to keep playing.

Increment the cache version in `sw.js` with each release and deploy it alongside the changed files. Include new startup dependencies in the worker's file list. Then run `node scripts/app-files.js`: it rewrites `app-files.json`, the list the Android app's "Check for updates" button uses. CI fails when that list is out of date. Raise `minApp` in that script when a change needs a newer Android app. A browser still running a version without the update prompt may need all game tabs and installed windows closed once to activate this release.

**Android updater release gate:** The update manifest uses HTTPS and SHA-256 integrity checks, not a pinned release signature. Before distributing an Android build with this updater, verify signed updates and rollback on the actual wrapper and a physical device. Menu frame checks cannot detect every in-run fault.

### Google Play

Settings includes steering instructions and the [privacy policy](privacy.html) and [player support](support.html#delete) is available from that page. Serve both pages with the game. The [Play release guide](play/README.md) includes store listing copy, the Data safety worksheet and PWABuilder checks.

The share preview lives at `assets/ui/neon-rail-social.jpg`. Browser, Apple home-screen and maskable Android icons use the same ship artwork as the regular PWA icons.

## Android app

The Play app is a Capacitor wrapper that carries its own copy of the game, so players get web changes only through a new Play release. `native.js` connects Back, challenge links, the share sheet and the landscape lock to the Android plugins and does nothing in a browser. The service worker stays off in the app. The app opens links to `/Neon/` only; the tester and policy pages stay in the browser.

The wrapper project lives outside this repository, in `neon-capacitor` beside it. Run its `build.ps1` to copy this checkout and build.

### Preserve progress when upgrading from the browser-based Android app

The old app stored progress in Chrome; the bundled app has separate local storage. Before installing the upgrade, open the game in the original app or in the same browser profile at [the website](https://solimananas.github.io/Neon/). Update the website if prompted, then choose **Settings → Back up or restore progress** and copy or download a backup. After upgrading, open the same section in the new app and paste the backup or choose the file. Tap Restore progress, then confirm the replacement. If you already played in the new app, export that progress first; backups replace rather than combine saves. Close other game windows before restoring.

Backups include existing scores, levels, pilot XP, gems, Vault, unlocked/equipped cosmetics, daily record and preferences. They do not contain sibling apps' data or a live run. No server, account, signing change or automatic browser-data access is required. A cold-start challenge is read from Android's launch URL, as well as from live link events.

Release gate: publish the web backup feature before the Android upgrade and test export in the old signed app/browser, file or clipboard restore in the new signed app, and a verified challenge link with the app fully closed. Run `node scripts/check-progress.js` and `node scripts/check-native.js` for regression coverage.
