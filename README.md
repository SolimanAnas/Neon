# Neon Rail

A 3D endless runner for phones. You glide along the outside of a rail through a midnight neon world and steer around it to dodge walls. Your score is how long you survive.

## How to play

- **Steer:** hold the left or right side of the screen (or use ← →).
- **Shift colour:** tap SHIFT or swipe up (or press Space). Walls in your colour turn to glass and you pass through.
- **Gems:** collect 5 to charge a shield that saves you from one crash.

## Features

- [x] Midnight neon theme (default) and an optional sunset theme
- [x] Cyan and magenta colour-shift walls, gates, blades and spinners
- [x] Gem shield
- [x] Speed and spawn rate rise over time
- [x] Best time saved on the device
- [x] Touch and keyboard controls, landscape and portrait

## Run locally

Open `index.html` in a browser, or serve the folder:

```bash
npx serve .
```

Built with [Three.js](https://threejs.org/) r128, loaded from cdnjs. No build step.

## Roadmap

- [ ] Tilt steering (needs a native wrapper such as Capacitor)
- [ ] Music and better sound effects
- [ ] Curved rail sections
- [ ] PWA manifest and icons
- [ ] Google Play build with ads between runs
