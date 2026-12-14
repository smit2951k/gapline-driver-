# GAPLINE: Highway Rush

Find the gap. Own the road.

## Run locally

Use Node.js 22.13+ and pnpm 10. From this directory, run `pnpm install --frozen-lockfile` and `pnpm dev`. Open the URL Vite prints in a WebGL 2 browser. Use `pnpm build` followed by `pnpm start` to run the production game and room server together at `http://localhost:4173`. On Windows, use `pnpm.cmd` if PowerShell blocks the pnpm script. Both servers support multiplayer. Rooms and browser records are separate for different ports.

## How to drive

Select **Quick Race** to start on the saved course (initially Highway Valley), or open **Game Modes** to choose your course and event. The game remembers the selected course. Open **All 72 tracks**, move through the ten regions with the arrows and select a route. The white line previews the bends. Each course has four lanes and six sections with increasing traffic density. The two original courses are listed below.

| Course | Distance | Checkpoints | Gold | Silver |
| --- | --- | --- | --- | --- |
| Highway Valley • Sunset | 3.00 km | Every 500 m | Under 55 s | Under 63 s |
| Midnight Bay • Night | 3.60 km | Every 600 m | Under 65 s | Under 75 s |

The car starts accelerating after the countdown. Aim for an open lane, then edge toward traffic as you pass. One collision with a vehicle or barrier ends a solo race. Keep clear of the work-zone barrier on the right.

| Action | Keyboard |
| --- | --- |
| Steer | A / D or left / right |
| Brake | S, down or space |
| Extra throttle | W or up |
| Camera | C |
| Pause or resume | Esc or P |
| Restart | R |

**Mouse** • Drag horizontally with the left button to steer. Hold right to brake or middle for extra throttle.

**Standard gamepad** • Use the left stick or D-pad to steer. LT brakes and RT adds throttle. X switches views, Y retries and Start pauses or resumes. Use the D-pad to move through menu controls, A to select, B to go back and LB / RB to browse cars. The game pauses in solo mode if your controller disconnects.

Touch devices show steering, brake and throttle buttons. Hold two buttons together to steer and change speed. Rotate to landscape for a wider view.

Each metre earns a point. An overtake earns 65 points. A clean pass with under 1.12 m of clearance earns 250 points times the combo multiplier instead. Chain close passes within four seconds to reach 8×. You can score each vehicle once. Finishing adds 2,000 points.

- **Quick Race** tracks your best score and fastest finish. **Next race** advances to the next course. **Race again** keeps the same course. **Replay** plays back your winning inputs without awarding additional XP. The replay is available until you leave the results or start another race.
- **Time Trial** saves six cumulative checkpoint times and a personal ghost from your fastest successful run. Negative split differences mean you are ahead. The translucent car replays your line and speed without affecting collisions or points. Hide it with **Personal ghost** in Game Modes. If you have a time from an older version, beat that time to record your first ghost.
- **Endless Highway** repeats the route and keeps traffic at the highest difficulty after the sixth section starts.

Each course has separate records in IndexedDB. Older scores and times carry over to Highway Valley. Garage XP is shared across tracks and increases by your final score. The Vektor GT, V12 Goblin and eight XP unlocks have individual paint selections. To drive the Goblin, open **Garage**, choose **10 · V12 Goblin**, then **Select car** and **Continue**. Saves stay in this browser on this origin.

## Multiplayer and passenger mode

1. Open **Game Modes**, choose a course, then open **Multiplayer**. Enter a nickname and select **Create room**.
2. Have friends open the same server address on their devices. Share the six-digit code from the lobby. Each person can enter it in **Multiplayer** and select **Join room**. There are 12 seats total.
3. To ride along, turn on **Join as passenger** before joining. Passengers can join mid-race, use the arrows to switch active drivers and press C to switch between chase and cockpit views.
4. The host selects **Start race**. The server waits for drivers to load before starting the countdown. Drivers who crash respawn near the impact. Finishers can watch the remaining drivers. Esc opens a menu while the race continues. The host can start a rematch from the standings.

The fastest finisher wins. Drivers who fail to finish are ranked by distance. Each driver's simulation starts with the same traffic seed and reacts to that driver's progress. Rival cars appear as non-colliding ghosts. Each passenger sees the traffic of the driver they follow. Garage XP comes from the driver's score when the round ends. Solo records stay separate.

**Hosting** • The production server listens on `PORT` (default 4173). For LAN play, open the host computer's LAN address and port on the other devices. Use a single long-running Node process for Internet play, serving HTTPS through a proxy that preserves the Host header and forwards WebSocket upgrades at `/race-room`. The production server reads `server`, the shared simulation modules in `src`, and optionally `dist` (when serving the frontend from the same Node process). Rooms live in memory until the server restarts or players leave. Room codes are for casual sessions with friends. There are no accounts, reconnect slots or persistent public leaderboards.

### Deploying Vercel frontend + persistent Node WebSocket server

Because Vercel serves the Vite app as static files and does not host long-running stateful WebSocket rooms, deploy the room server (`server/start.ts` + `server/rooms.ts` + shared `src/` files) to a persistent Node host and point the Vercel frontend at it using `VITE_ROOM_SERVER_URL`:

1. **Deploy the Node WebSocket server to a persistent Node host** (for example Render, Railway, Fly.io, or a VPS with TLS):
   - Connect the GitHub repository (`smit2951k/gapline-driver-`).
   - Use **Node.js 22.13+** (declared in `package.json` `engines`).
   - **Build / Install command**: `pnpm install --frozen-lockfile` (no Vite frontend build is required on the room server unless you also want it to serve `dist/`).
   - **Start command**: `pnpm start` (runs `node --experimental-strip-types server/start.ts`).
   - Ensure the host injects `PORT` (the server binds to `process.env.PORT || 4173`) and supports WebSocket upgrades on `/race-room`. Use `/health` (or `/`) for health checks.
   - *(Optional)* Set `ALLOWED_ORIGINS=https://gapline-driver.vercel.app` on the Node host if you want to restrict WebSocket upgrades to your Vercel origin (leave unset to allow any origin; never put secrets in `VITE_*` variables).
2. **Get the server's public domain**:
   - After the Node service is running with HTTPS/TLS enabled, copy its public hostname (for example `gapline-rooms.onrender.com`).
   - Your WebSocket URL is `wss://YOUR-PERSISTENT-SERVER-DOMAIN/race-room`.
3. **Configure `VITE_ROOM_SERVER_URL` in Vercel**:
   - In the Vercel Dashboard for `gapline-driver`, open **Settings → Environment Variables** (or run `vercel env add VITE_ROOM_SERVER_URL production`).
   - Set **Name**: `VITE_ROOM_SERVER_URL`
   - Set **Value**: `wss://YOUR-PERSISTENT-SERVER-DOMAIN/race-room`
   - Apply it to **Production** (and **Preview** if desired). Do **not** store secrets in `VITE_*` variables, as Vite embeds them into client JavaScript.
   - Leave `VITE_ROOM_SERVER_URL` unset locally so `pnpm dev` and `pnpm start` continue using the same-origin `/race-room` endpoint.
4. **Redeploy the Vercel frontend**:
   - Trigger a new production deployment in Vercel (**Deployments → Redeploy** or `git push` / `vercel --prod`) so Vite bakes the `VITE_ROOM_SERVER_URL` value into the production bundle.

## Implementation

- React 19, Vite and TypeScript render the menus and HUD. Zustand tracks screen changes and preferences. GSAP adds a brief stagger to the main menu inspired by [Made With GSAP](https://madewithgsap.com/effects/). Reduced motion disables the menu effects and defaults the camera effects to off.
- Three.js, React Three Fiber and Drei load the race separately. The world combines instanced roadside objects, GLB meshes, cutout trees, a panoramic backdrop, procedural asphalt, PBR paint and projected contact shadows. The cockpit uses an illustrated dashboard layer with a rotating 3D wheel, rev bar and live speed and gear readouts over a lower 3D camera. A second camera renders the rearview mirror at up to 30 Hz.
- `src/tracks.ts` defines course geometry, traffic seeds, landmarks and medal thresholds. `src/sim.ts` owns the 120 Hz simulation, seeded traffic pool, lane reservations, collision bounds, combos and finish state. Retries with the same inputs reproduce traffic. Rapier is unnecessary for these road-aligned collisions.
- The original fleet, scenery and sounds are generated locally. Rebuild them with `node scripts/cars.mjs`, `node scripts/scenery.mjs` and `node scripts/sound.mjs`. Howler plays the synthesized sounds. The cover, skylines, roadside cutouts and dashboard artwork are generated art. All runtime assets are local.
- The original nine cars share a chassis with different profiles, bodywork, paint and performance. The animated steering wheel sits over dashboard artwork. Wheel animation also runs on the external player model. The road follows a fixed course and steers through bends automatically.
- The original two layouts are hand-authored. The 70 new named routes use deterministic generation for bends, sector length, landmarks, construction and traffic density. They share scenery within each of ten environments. The catalog covers 255.444 km, with distances from 2.52 to 4.752 km.
- `server/rooms.ts` runs authoritative driver simulations at 120 Hz, sends snapshots at approximately 30 Hz and limits races to 210 seconds including countdown. The client interpolates snapshots. Network latency affects steering response.

## Tests

Install the Playwright browser with `pnpm exec playwright install chromium` and run `pnpm test`. Playwright starts Vite if needed. The suite runs the no-input crash live, then feeds steering inputs into the fixed-step loop in batches to check both finishes. It also covers personal ghosts, per-course records, save migration, a simulated gamepad, mouse input, emulated phone touch input, a single award per vehicle and continued driving past 3 km. The catalog test searches for a collision-free line using steering alone on every route. Browser tests load all ten environments and exercise room creation, spectator switching, crash recovery, disconnection and WebGL recovery. The 12-driver capacity test uses WebSocket clients. Layout tests check the menu controls at 1440, 1024, 768 and 390 px.

[Updated screens and verification](REDESIGN.md) · [Asset credits and Goblin conversion](ASSET_CREDITS.md) · [Earlier verification](QA.md)
