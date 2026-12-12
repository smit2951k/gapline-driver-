# Verification

## Results

- PASS | Production. `pnpm build` ran the TypeScript check and Vite build. Vite flags the dynamically imported 3D chunk at 1.06 MB before compression, 285 kB gzip. The menu loads separately.
- PASS | Regression suite. All 15 Playwright tests passed in 1.9 minutes on the final run.
- PASS | Track coverage. The catalog test found a line through all 72 routes using the starter car and steering alone, with the normal collision and traffic code. It checked for 72 unique traffic seeds. The scenery test opened a race in every region, checking the canvas, track length and browser errors.
- PASS | Online game. A live WebSocket test with two drivers and a passenger against the local production server ended with a 57.10 s finish, 36,700 points and 20 near misses for the steering client. The other driver hit traffic after 259 m.
- PASS | Full room. Twelve WebSocket drivers started together on Midnight Bay. A thirteenth seat was rejected. The room transferred host control after a disconnect and the server resolved the remaining drivers' crashes.
- PASS | Passenger controls. Three full Chromium sessions joined one room, switched the spectator's target and camera, checked a crash, watched the remaining driver, saw results and started a rematch. The headless shell had previously missed the live spectator view, so this test uses the full Chromium channel.
- PASS | Recovery. Chrome blocked context creation in a long-running browser session. A fresh session rendered successfully. After adding a recovery screen, a test forced WebGL context loss, returned to the menu and began a new countdown.
- PASS | First hit. Steering into either rail ends the race. Holding any single lane divider now hits traffic. Driving straight from the start scores 389 at the first impact and repeats on retry.
- PASS | Highway Valley real-time finish. Playwright CLI dispatched synthetic A and D keyboard events from a feedback controller following the 17 target positions in tests/race.spec.ts. The game ran in real time without changing the simulation clock. The run included both cameras. Two runs completed in 57.10 seconds with 50 overtakes, 20 near misses and 36,700 points.
- PASS | Midnight Bay real-time finish. Playwright CLI sent synthetic A and D key events throughout the 3.60 km Time Trial. Chrome completed all six splits in 1:07.74 with 62 overtakes, 25 near misses, an 8× combo and 37,005 points. Retrying with the brake held showed the saved ghost pulling ahead. The run averaged 70.26 animation callbacks per second over 4,921 callbacks.
- PASS | Highway Valley performance sample. During the 1280 × 720 run, Chrome on an NVIDIA GeForce RTX 4050 Laptop GPU delivered 9,840 requestAnimationFrame callbacks at an average of 164.46 per second. This measures animation scheduling. It does not count GPU presentations.
- PASS | Timing and scores. The suite checked six Time Trial splits, exact replay, record persistence, independent Quick Race scoring and single awards on repeat passes. The fast browser tests advance the simulation in batches for the finish checks.
- PASS | Save migration. On reload, an older profile retained its 12,345 points and 1:01.00 Time Trial result on Highway Valley. On a new profile, the Midnight Bay ghost and splits survived reload and remained separate from Highway Valley records.
- PASS | Garage. An older seven-colour save with enough XP restored the original paint and allowed selection of all nine vehicles. The test reloaded immediately after changing the ninth car's paint and checked the new selection.
- PASS | Inputs. Chromium exercised keyboard, mouse, emulated touchscreen and simulated standard gamepad including pause on disconnect. The simulation test also verified braking and driving beyond 3 km in Endless Highway.

## Interface

- PASS | Hierarchy. The violet accent connects the coupe and the primary Play button. The dark overlay keeps white text readable. The triangle, car, flag and gear distinguish the four choices.
- PASS | Motion. The photographic menu uses high energy, a regular selection rhythm and low motion outside gameplay. Reduced motion skips parallax and stagger.
- PASS | Layout. Desktop 1366 × 768, portrait 390 × 844 and landscape 844 × 390 screenshots show all menu actions. The HUD uses a six-part progress strip. The cockpit mirror sits below the statistics on phones in portrait mode.
- PASS | Midnight Bay. Checked the [portrait course picker](screenshots/phone-picker.jpg), [cockpit and mirror](screenshots/bay-cockpit.jpg), [chase view](screenshots/bay-race.jpg), [results](screenshots/bay-results.jpg) and [personal ghost](screenshots/ghost.jpg).
- PASS | Data. Time Trial compares cumulative times against one previous best run. Garage XP and paint choices use IndexedDB.

## Limits

Physical controllers and phones, Firefox and Safari have not been tested. The browser reports a Three.Clock deprecation warning from the renderer. It did not prevent gameplay. The cockpit combines a dashboard illustration with a [3D steering wheel and live instruments](screenshots/wheel.jpg). The earlier performance samples predate this cockpit and the expanded catalog. The multiplayer checks used localhost. WAN latency, public hosting and twelve simultaneous GPU-rendered clients have not been tested.
