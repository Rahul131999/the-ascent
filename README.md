# The Ascent — a trekking-themed portfolio

A lightweight, single-page portfolio built around a **journey up a mountain**.
As you scroll, a low-poly 3D camera climbs a winding trail from the base to the
summit; the sky shifts from golden dawn → clear midday → dusk with stars, an
altitude gauge fills, and your story is revealed as **waypoints** along the way.

- **3D** with [Three.js](https://threejs.org) (vendored locally — no CDN, works offline)
- **No build step** — plain HTML/CSS/JS ES modules
- **Lightweight & resilient** — content renders instantly and never waits on the
  3D layer; graceful fallbacks for no-WebGL and reduced-motion

## Run it locally

ES modules need to be served over HTTP (opening `index.html` directly with
`file://` won't work). From this folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Any static server works too (`npx serve`, VS Code Live Server, etc.).

## Edit your content

**Everything you'd change lives in [`data.js`](data.js)** — name, title, tagline,
socials, and each waypoint (about, experience, projects, skills, contact).
No other file needs touching to make it yours.

- `profile` — your name, title, tagline, email, social links
- `waypoints[]` — the trail stations, in climbing order. Each has a `kind`:
  `intro · text · timeline · projects · skills · contact`.

Add or remove waypoints freely — the trail flags, the right-edge trail-map nav,
and the camera pacing all adapt to however many you define.

## Deploy

It's a static site — drop the whole folder on any host:

- **Netlify / Vercel** — drag-and-drop the folder, done
- **GitHub Pages** — push and enable Pages on the branch
- **Cloudflare Pages / S3 / anything static**

## Project structure

The site is plain ES modules — no bundler. The **page shell** and **content**
sit at the root; the **3D world** is split into small, single-responsibility
modules under `src/`.

| File | Role |
|------|------|
| `index.html` | Markup shell, import map, HUD + nav containers |
| `data.js` | **Your content** (the only file you normally edit) |
| `app.js` | Renders content, wires scroll → scene, HUD, nav, fallbacks |
| `styles.css` | Typography, palette, glass cards, responsive layout |
| `scene.js` | 3D **orchestrator** — renderer, camera, follow-rig, render loop |
| `vendor/three.module.js` | Three.js, vendored for offline reliability |
| `vendor/jsm/**` | Three.js post-processing (bloom) modules, vendored |

### `src/` — the 3D world, module by module

| Module | Responsibility |
|--------|----------------|
| `math.js` | tiny math helpers (clamp, smoothstep, easing) |
| `heightfield.js` | the mountain's shape — the shared ground-height function |
| `ribbon.js` | builds ribbons draped onto the terrain (the trail & rivers) |
| `textures.js` | procedurally-drawn canvas textures (clouds, water, glow…) |
| `palette.js` | the sunrise → dusk colour keyframes + sampler |
| `sky.js` | sky dome, fog, sun + shadows, the day/weather update |
| `terrain.js` | the low-poly mountain mesh (slope-based grass/rock/snow) |
| `trail.js` | the path, edge stones, branches, rest stops, markers, footbridge + trail-clearance helper |
| `water.js` | rivers (source tarns + a crossing) and the cascade waterfall (animated) |
| `scenery.js` | ranges, forest, rocks, meadows, clouds, birds, stars (all kept off the path) |
| `characters.js` | the leader, crew and dog rigs, steaming mugs + reusable smoke/steam |
| `camp.js` | the summit camp (cooking pot, smoke, lantern, seated team with mugs, tents, dog) |
| `passage.js` | the narrow cliff-side rope passage (rocky bluff, handline) the team steady on |
| `postfx.js` | optional bloom post-processing |

Everything that must sit on the ground samples `heightfield.terrainHeight()`, so
the terrain, trail, rivers, bridge, camp and characters always line up. Rocks,
trees and flowers use the trail-clearance helper so the route threads *between*
obstacles and the team never clips through anything.

## Notes

- **Look & feel** — a **cinematic summit-reveal intro** (an expedition title
  card over drifting dawn mist while the 3D camera cranes down from the distant
  peak to the trailhead, then the mist clears and the card lifts away), filmic
  (ACES) tone mapping, crisp sun shadows, bloom, a three-band sky with a sun
  halo, slope-based terrain (grass / rock / snow), a pine tree-line, meadow
  flowers, scattered boulders, rivers with source tarns and a plank footbridge,
  a cascade waterfall, gliding birds, a drifting sea of clouds, a team of four
  climbers with a dog, a **cliff-side rope passage** near the top, a
  **starry-night summit camp** (cooking pot, campfire smoke, steaming mugs, the
  leader drawing on a pipe by the fire, a rising moon), and a sunrise → day →
  golden hour → dusk → night arc.
- **Performance** — low-poly geometry, `InstancedMesh` for the forest/rocks,
  capped pixel ratio, render pauses when the tab is hidden. Under
  `prefers-reduced-motion` the walk cycle and bloom are disabled to stay light.
- **Deep links** — `#summit` (or any waypoint id) jumps to that station; `?p=0.5`
  jumps to a raw progress along the climb.
- **Weight** — the one heavy asset is Three.js (~258 KB gzipped over the wire,
  cached after first load). Everything else is a few KB.
