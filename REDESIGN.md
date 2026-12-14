# GAPLINE · screen map and verification

## Starting point

The existing project already built with pnpm. It included the fixed-step driver simulation, a shared GLB fleet, nine garage cars, 72 courses, two cameras, local IndexedDB profiles, time-trial ghosts, and WebSocket rooms with passengers and crash respawns. The baseline build reported a large lazy-loaded Three.js chunk.

The original ZIP was absent from Downloads. The extracted project folder contained the design system and nine HTML references. No reference screenshots were present. The images below are captures of the running game.

## Screen map

| Reference and capture | Implementation | State and actions |
| --- | --- | --- |
| [Main menu](screenshots/design-home.jpg) | Home in src/Menu.tsx | Saved course, distance, score and selected car. Quick Race launches the saved course. The existing cover stays fixed across car choices. |
| [Garage](screenshots/design-garage.jpg) | Garage in src/Menu.tsx and Showcase in src/World.tsx | Preview any car. XP gates selection. Paint persists per vehicle. Continue opens event selection. |
| [Game modes](screenshots/design-modes.jpg) | Modes, CoursePicker and src/Online.tsx | Track, mode, ghost toggle, records and live WebSocket room state. Offline means no active room connection. |
| [Settings](screenshots/design-settings.jpg) | Preferences and Controls | Graphics, camera, effects, sound, master volume and steering sensitivity. Reset leaves car choices, XP and records intact. |
| [Countdown](screenshots/design-count.jpg) | Hud in src/main.tsx | Shows loading and room readiness before the simulation countdown. |
| [Race HUD](screenshots/design-hud.jpg) | Hud, RaceTools, Touch and LiveBoard | Live speed, timer, remaining or endless distance, score, combo, camera, pause and event-specific information. |
| [Pause](screenshots/design-pause.jpg) | End and Panel | Solo simulation stops. Settings returns to the same menu. A room race continues on the server. |
| [Crash results](screenshots/design-crash.jpg) | End, result and start | Impact, distance, time, score, passes, near misses, combo and XP. Retry creates a fresh race with the same traffic seed. |
| [Victory results](screenshots/design-finish.jpg) | End, replay and nextRace | Finish time, medal, reward, record, replay, same-course retry, next course and menu. |

Other captures include [tablet](screenshots/design-tablet.jpg), [phone](screenshots/design-phone.jpg), [mobile garage](screenshots/design-mobile-garage.jpg), [rotated preview](screenshots/design-rotation.jpg) and [mobile cockpit](screenshots/design-mobile-race.jpg).

## Verification

`pnpm build` succeeded. All 20 tests passed in 2.2 minutes with `pnpm test`. An additional Chromium run against a fresh production server verified the bundled font and icon notices, WebSocket room creation, countdown, driving HUD, pause, settings, return to the race, crash and retry. Vite still warns about the dynamically loaded World chunk (about 286 kB gzipped). The browser also logs a Three.js Clock deprecation warning.

## Reproduction

See [README](README.md) for installation and commands. The browser suite uses the Vite server. The steering helpers step the game's simulation in batches and never set the car's position or score. A Highway Valley Quick Race with the starter car finished 3,000 m in 57.10 seconds with 50 overtakes, 20 near misses and 36,700 points. Replaying the recorded input changes reproduces the run without another XP payment. The replay stays in memory while results remain available. Time Trial ghosts continue to use IndexedDB.

The catalog solver checks a steering path on every course. Browser checks render a course from each of ten environments. The layout test measures menu widths and control targets at 1440×900, 1024×768, 768×1024 and 390×844 with reduced motion. Phone touch and gamepad inputs are emulated. Real phones, controllers, hardware frame rates and public Internet hosting require separate verification.

The local multiplayer tests use real WebSocket connections for the driver and passenger sessions, room codes, capacity, host succession and recovery after crashes. A separate intercepted socket test holds the handshake and forces a disconnect to check the connecting and lost states.

## V12 Goblin update

The [garage](screenshots/goblin-garage.jpg) and [highway](screenshots/goblin-highway.jpg) now load the V12 Goblin by ollitei as car 10. It is immediately available alongside the Vektor GT. Existing selections, the eight XP unlocks and all original model indices are unchanged. The Goblin defaults to green and uses its own steering response and speed settings. The first-person view uses the existing GAPLINE cockpit.

A production [phone-sized preview](screenshots/goblin-mobile.jpg) verified orange paint after reload. Tests cover the Goblin completing Highway Valley, replaying the finish, loading its ghost while driving a different car, and joining a live local room with a passenger. Rebuilding the optimized GLB from the original download produced the same SHA-256 hash.

The [asset report](ASSET_CREDITS.md) lists all six downloads, their embedded licenses and the conversion steps. Only the Goblin is bundled. Its optimized GLB is 1.33 MB and loads when the garage, player, ghost or a room member needs it.
