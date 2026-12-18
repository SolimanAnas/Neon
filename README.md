# Neon Rail

A 3D endless runner for phones. You glide along the outside of a rail through a midnight neon world and steer around it to dodge walls. Your score is how long you survive.

## How to play

- **Steer:** hold the left or right side of the screen (or use ← →).
- **Shift colour:** tap SHIFT or swipe up (or press Space). Walls in your colour turn to glass and you pass through.
- **Gems:** collect 5 to charge a shield that saves you from one crash.

## Features

- [x] Five themes: Midnight (default), Aurora, Frost, Acid and Sunset, picked with an animated toggle on the start screen
- [x] Arrow, Interceptor and Twin-fin ships, with the same handling and collision size; your selection stays on the device
- [x] Cyan and magenta colour-shift walls, gates, blades and spinners
- [x] Every obstacle leaves an open arc of at least 60° that you can reach in time without switching colour
- [x] Gem shield
- [x] Speed and spawn rate rise over time
- [x] Best time saved on the device
- [x] Touch and keyboard controls, landscape and portrait
- [x] Art pack from `assets/`: textured rail, wall surfaces, gems, shield and crash effects and the logo in every theme, plus a night sky, city skyline, cloud sea and pylons on Midnight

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

Obstacle layouts come from `obstacles.js`. To confirm that no obstacle closes the rail, run:

```bash
node scripts/check-gaps.js [runs] [seconds]
```

It checks every generated obstacle for a 60° opening, then has a bot play the game's real movement and collision rules without switching colour or using a shield. It exits with an error if any obstacle is too narrow or the bot crashes.

Built with [Three.js](https://threejs.org/) r128, loaded from cdnjs. No build step.

## Roadmap

- [ ] Tilt steering (needs a native wrapper such as Capacitor)
- [ ] Music and better sound effects
- [ ] Curved rail sections
- [ ] PWA manifest and icons
- [ ] Google Play build with ads between runs

### Scene presentation

The five themes tint the same cloud deck and skyline independently. The skyline banks gently while the rail and obstacles still rotate with steering. Paired rail lights and face trims are visual only; obstacle generation, collision, and phase rules are unchanged. If the art is unavailable, the game keeps its built-in visuals.

Boost gives a short burst of speed, then recharges automatically. The two-tone button swaps colour independently. Keyboard players can press B to boost and Space to swap colour.

### Ships and run controls

Arrow, Interceptor and Twin-fin load independently and retain their built-in silhouettes if art is unavailable. Changing hulls does not change steering or collision. Use Pause in the top left or press Escape. Sound on the menu is remembered after reloading.

The steel rail, night sky and skyline use the v2 artwork. The existing cloud deck, camera, armored wall cues and Boost remain in place.

Choose from six numbered levels on the home screen: Starter, Cruise, Velocity, Rush, Overdrive, and Redline. Velocity is the original pace and keeps existing best times. Each other level has its own record.

Starter and Cruise start unlocked. Clear obstacles to earn one point each in a run. Score 10 in Cruise, 14 in Velocity, 18 in Rush, and 22 in Overdrive to unlock the next level. Point records and unlocks are saved on the device.
