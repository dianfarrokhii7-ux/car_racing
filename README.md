# APEX RACING — REDLINE OPEN WORLD (v1.3)

A browser-based 3D arcade racing prototype with a long desert highway, five vehicle profiles, offline AI races, and Socket.IO multiplayer rooms.

## Requirements
- Node.js 20+
- A modern desktop browser with WebGL enabled

## Run locally
```bash
npm install
npm run build
npm start
```
Open `http://localhost:3000`.

For front-end development:
```bash
npm run dev
```
The multiplayer server is available when running the Express server with `npm start`.

## Render deployment
Create a **Web Service** from this repository:
- Runtime: Node
- Build command: `npm install && npm run build`
- Start command: `npm start`
- Health check path: `/health`
- Node version: 20

The app bundles Three.js and its post-processing add-ons at build time. It does not depend on browser-side bare-module imports from a CDN. Socket.IO is served by the same Render Web Service.

## GitHub
Push the project folder to a GitHub repository. GitHub is the source repository; use Render Web Service for the live multiplayer game. GitHub Pages alone cannot host the Node.js/Socket.IO game server.

## Controls
- W / Up: accelerate
- S / Down: brake / reverse
- A / Left and D / Right: steer
- Space: drift
- R: reset vehicle

## Included
- Five custom procedural sports-car models with PBR paint, glass, aero, wheels, brake discs, and emissive lighting
- Garage, car selection, paint and upgrade menus
- Five selectable environments
- REDLINE DESERT: open terrain, winding highway, asphalt markings, steel guardrails, reflective roadside posts, rock formations, dunes, dust and atmospheric haze
- Offline AI count and difficulty settings
- Multiplayer rooms, host settings, player lineup and live position updates via Socket.IO
- ACES filmic tone mapping, soft shadows, bloom, normal/roughness maps, Fresnel-style rim lighting, fog and emissive accents

## Notes
This is an ambitious browser-game prototype, not a finished AAA production. Rendering quality depends on the player's GPU, browser, display resolution, and WebGL support. Subsurface scattering and some atmospheric effects are approximated; the desert map prioritizes a long open highway rather than a fully streamed open-world.


## v1.4.0 hotfix — 2026-12-27

- Fixed a fatal startup-order bug in the desert scene: the road centerline (`desertCurve`) is now created before shoulder geometry, roadside rails, markings and other objects read it.
- Reused the same generated road geometry for the visible asphalt mesh.
- This prevents the initial scene setup from throwing before the game can finish booting.
- Run `npm run check` to validate JavaScript syntax.
- Render build command: `npm install && npm run build`; start command: `npm start`.
- Deploy the contents of this folder at the repository root (not the enclosing ZIP folder).
