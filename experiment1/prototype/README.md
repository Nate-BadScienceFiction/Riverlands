# Riverlands Tribute — prototype

Play **Beat the Ghost** or explore a recorded trail race. See the
[project README](../../README.md) for the quick start and screenshots.

## Run it

### Windows
Double-click **`serve.bat`**. First run installs `fastapi` and `uvicorn`; subsequent runs are instant. Browser opens at `http://localhost:8765/`.

### macOS / Linux
```bash
./serve.sh
```
(`chmod +x serve.sh` first if needed.)

### Any platform, manually
```bash
pip install -r requirements.txt
python server.py
```

### Without Python
The app is fully client-side; any static HTTP server works:
```bash
python3 -m http.server 8765
# or
npx http-server -p 8765
```

> ⚠ Don't double-click `index.html`. ES module imports are blocked over `file://`. The page renders but no JavaScript runs. A red banner explains this when it happens.

## Game controls

**Coach** gives text tips as you choose moves. On later runs, the coach compares your time at loop boundaries with your best saved run. Tap the portrait to turn tips on or off. The preference stays in this browser, independent of game saves and sound.

Use the buttons or choose a pace with **A / S / D**, a card with **1–4**, and a kick with **K**. **Space** commits the leg. The map button opens all 24 splits. Tap a forecast to check its arithmetic or the pack to see gear and cards still to draw. The game follows the browser's reduced-motion setting and starts with sound off.

The last game, personal best and daily best are stored as seeds and decisions under `riverlands:ghost:v1` in local storage. The browser reconstructs the game on reload. Existing Re-Run saves use a different key. If storage is unavailable the current game remains playable in memory.

## The track and the game clock

The game reads the same points and metrics as the dashboard. Eight legs per detected loop end at the first trackpoint at or beyond each distance target, with the last leg ending on the exact loop boundary. The three loop clocks are 6:28:01, 7:39:47 and 11:10:36. The watch ran until 7:17:24 a.m. on Sunday. The 6:30 a.m. cutoff comes from the runner's account in About.

* **Ghost** uses the timestamp difference for each leg. It includes every low-speed interval. The stops shown on a leg count all intervals below 0.4 m/s, including ones shorter than the dashboard's 30-second stop event threshold.
* **Terrain** uses the dashboard's five-sample smoothed elevations. A net gain or loss of at least 100 ft gives Climb or Descent. Otherwise the leg is Steeps if at least a quarter of its distance exceeds 6% absolute grade, and Rolling elsewhere. Total ascent uses the same 1 m threshold as the dashboard. Night uses SunCalc at the recorded time midpoint of a leg.
* **Game handicap** adds 18%, 21% or 24% of moving seconds on loops one, two or three, subtracts 25% of low-speed seconds, rounds to seconds and adds 120 seconds on night legs. The forecast then applies pace, card, kick, gear and wager effects. Energy is capped at nine. A matching card or kick can fund a surge on the same leg.
* **Replay** interpolates the ghost between recorded timestamps. Each game leg maps its elapsed fraction back to the corresponding recorded time fraction. The two markers share the same GPS geometry and move independently. The side-view runner spacing is illustrative.
* **Medals** apply to the three recorded loops only. Beat the ghost for Bronze, beat the 24:31:00 interval from the recorded start to the stated cutoff for Silver, or break 24 hours for Gold.

## URL parameters (testing / sharing)

| Param | Effect |
|---|---|
| `?race=riverlands` | Auto-load the bundled race |
| `?tab=stop-classification` | Open a specific drill-down tab (`loop-comparison`, `pace-by-grade`, `stop-classification`, `daylight-overlay`, `elevation-profile`) |
| `?trace=l3` | Show only Loop 3's polyline. Also `l1`, `l2`, `all`, `stops`. |
| `?game=1` | Open the Re-Run modal |
| `?sliders=L2stop:12,L2effort:1.05,L3stop:47,L3effort:1.10` | Preset Re-Run sliders |
| `?faq=fade-decomposition` | Open a specific FAQ question |
| `?postcard=focus` | Open the Postcard in focus mode (currently disabled) |

## Tests

```bash
npm test                         # all Node suites, no install required
npm run balance                  # 2,000 deals per automated strategy
node tests/inflections-inspect.mjs  # human-readable dump of detected inflections
# Browser suite: open http://localhost:8765/tests/test-runner.html (25 assertions, incl. SunCalc)
```

The balance report compares the same 2,000 deals under four simple play styles. Each picks the first offered gear, spends full sparks immediately and declines wagers. It measures game rules and leaves human difficulty and enjoyment to playtesting.

For the optional end-to-end smoke test, start the local server. With Playwright and its Chromium browser installed, run `npm run test:browser -- http://127.0.0.1:8765/`. The script also accepts `PLAYWRIGHT_PATH` pointing at a local Playwright package and `PLAYWRIGHT_CHANNEL` for an installed channel.

## Re-cache map tiles

If you want to expand the cached bbox or change the basemap style, edit the constants at the top of `scripts/cache_tiles.py` and run:
```bash
python scripts/cache_tiles.py
```
The script is idempotent (skips tiles already on disk) and detects rate-limit responses from tile providers.

## File layout

```
.
├── index.html, app.js, styles.css   # page, navigation and dashboard
├── trail.css                         # Beat the Ghost
├── server.py + requirements.txt     # FastAPI/uvicorn launcher
├── serve.bat, serve.sh              # one-click launchers
├── package.json                     # Node and optional browser test commands
├── lib/
│   ├── course.js, chase.js           # recorded course and turn engine
│   ├── trail-*.js, scene.js          # game UI, saves, audio, scenery and replay
│   ├── gpx.js                       # DOMParser → trackpoints + per-segment deltas
│   ├── metrics.js                   # totals, loops, stops, grades, daylight, elevation
│   ├── inflections.js               # 5 detection rules, variety-aware capping
│   ├── rerun.js                     # counterfactual arithmetic + banded pool model
│   ├── postcard.js                  # token taxonomy + per-type prompts (UI on hold)
│   └── faq.js                       # 8 rollup questions with assumption + confound
├── scripts/cache_tiles.py           # tile pre-fetcher
├── vendor/
│   ├── leaflet/                     # Leaflet 1.9.4 (js + css + marker images)
│   ├── chartjs/                     # Chart.js 4.4 + annotation plugin
│   ├── suncalc.js                   # sunrise/sunset/twilight
│   └── tiles/                       # ~174 PNG basemap tiles, ~730 KB
├── data/Riverlands.gpx              # test fixture
└── tests/
    ├── chase*.mjs                    # game rules, replay, browser tests
    ├── riverlands-fixture.mjs        # real track and SunCalc fixture for Node
    ├── derivations.test.js          # browser test runner (25 assertions)
    ├── synthetic.test.mjs           # 11 synthetic fixtures, 22 assertions (Node)
    ├── node-runner.mjs              # Node version of derivation tests
    ├── inflections-inspect.mjs      # ad-hoc inspector
    └── test-runner.html             # browser host
```
