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

![The closing climb in Six Miles to Go, with the next downhill sign and the four-card hand](../../media/six-miles.png)

**Coach** remembers your decisions and gives text tips as you choose moves. On later runs, the coach compares your time at loop boundaries with your best saved run. Tap the portrait to mute tips. You can also ask the coach directly when you want advice. The preference stays in this browser, independent of game saves and sound.

Use the buttons or choose a pace with **A / S / D**, a card with **1–4**, and a kick with **K**. **Space** commits the current leg. The map button opens all 24 splits. Tap **Leg forecast** to check the calculation step by step or the pack to see gear and cards still to draw. The runner previews the stride for the current pace and Kick in real time. The game follows the browser's reduced-motion setting and starts with sound off.

Each card shows its payoff at the selected pace. A match earns one spark if there’s room and a miss saves one minute. On future legs, rewards that depend on unknown choices or resources are shown as conditional. Choose **Save** above your hand to reserve the selected card for the next hill and start planning there.

Look at upcoming hills to compare Surge energy costs and Kick time savings. The controls flag energy and spark shortages. Tap the leg forecast to see the recorded ghost split, game handicap and adjustments from your pace, card, gear, Kick and wager, along with your projected split and resources.

### Planning and practice

Tap the trail sign to scout the next hill, or choose **Plan** beside the elevation profile. The gold hill marks your current leg. Scouting changes the terrain and controls while keeping the race clocks in place. Plan up to four consecutive legs, including this one, across loop boundaries. Press **P** to toggle the plan or **Escape** to close it and keep your pins.

Pin a pace, held card, Kick or gear use in any order. Drag a card’s illustration to an editable hill, or tap the hill and then the card. To move a reservation, choose the same card on another hill. **Release** frees the card. **Clear** empties that leg. Only committing the current leg changes the race.

The planner settles turns without drawing. It shows cumulative gap, energy and sparks until a step needs a missing choice or a move is blocked. A miss is playable. Across camp, the forecast continues only if all possible packs agree on the result. The next wager cannot settle within the remaining planning window.

On a loss, a worker searches the last one to four legs, trying the shortest stretch first. It keeps up to 128 candidates per step using only current split and resource effects before dealing. Each branch plays its own discards and draws. The worker verifies a winning line by replaying the saved decisions, then returns only the first changed leg. The search can miss a comeback. **Try that stretch** opens a separate practice run with a comparison to the original. **Original result** returns to the saved race.

**Six Miles to Go** at the trailhead (or `?six=1`) opens a separate practice run over legs 23 and 24. The starting state is regenerated from deal `2590880579` by playing the fastest legal move on each preceding leg, using Kick whenever the spark meter is full, taking the first offered piece of gear and declining wagers. Ties between equally fast moves favor Hike, then Run, then Surge, then the leftmost card.

At camp, the trail view shows the aid station or completed loop, the last split and wager result. You can open the plan to test the upcoming legs. At the finish, review elapsed time, gap, splits and the GPS replay. Full races show medals and the cumulative lead chart. Short practices show the attempted stretch alongside the available comparison and let you expand the full 24-leg chart.

### Pack trial

The full race offers the original gear rules and the optional Pack trial. Original saved runs, daily deals and rematches remain available. The trial has five camps with a choice of one piece from up to three unowned pieces of gear. Poles and Electrolytes are always in the first offer. You can have three pieces active at a time and swap active and benched gear only at camp. Swapping preserves each item's remaining charges.

| Gear | Effect when active |
|---|---|
| Poles | Hiking on Climb or Steeps primes Poles for the next leg. Surging on that leg saves three minutes and costs one less energy. Benching clears the prime. |
| Electrolytes | Three packets. Each restores two energy after an affordable Run. |
| Race shoes | Surging on Rolling or Descent saves three minutes and costs one extra energy. |
| Gel belt | Two uses, each restoring three energy before a leg, capped at nine. |
| Headlamp | Three uses on night legs. Each saves three minutes and adds one energy on that leg. |
| Spare cell | Using Kick saves four additional minutes and adds one energy. |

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
| `?six=1` | Open Six Miles to Go practice |
| `?tab=stop-classification` | Open a specific drill-down tab (`loop-comparison`, `pace-by-grade`, `stop-classification`, `daylight-overlay`, `elevation-profile`) |
| `?trace=l3` | Show only Loop 3's polyline. Also `l1`, `l2`, `all`, `stops`. |
| `?game=1` | Open the Re-Run modal |
| `?sliders=L2stop:12,L2effort:1.05,L3stop:47,L3effort:1.10` | Preset Re-Run sliders |
| `?faq=fade-decomposition` | Open a specific FAQ question |
| `?postcard=focus` | Open the Postcard in focus mode (currently disabled) |

## Tests

```bash
npm test                         # all Node suites, no install required
npm run test:browser -- http://127.0.0.1:8765/
npm run test:trial -- http://127.0.0.1:8765/
npm run balance                  # 2,000 deals per automated strategy
node tests/trial-balance.mjs      # Pack trial balance
node tests/inflections-inspect.mjs  # human-readable dump of detected inflections
# Browser suite: open http://localhost:8765/tests/test-runner.html (25 assertions, incl. SunCalc)
```

The balance report compares the same 2,000 deals under four simple play styles. Each picks the first offered gear, spends full sparks immediately and declines wagers. It measures game rules and leaves human difficulty and enjoyment to playtesting.

`node tests/trial-balance.mjs 1000` compares four styles and four equipment priorities on 1,000 shared deals without wagers. For sustained browser play, set `PLAY_MINUTES` and optionally `PLAY_START` (zero-based deal index) before running `test:trial`. The pilot checks the split, game clock and restored pack on each leg, with different phone, tablet and desktop viewports.

For the optional end-to-end smoke test, start the local server. With Playwright and its Chromium browser installed, run `npm run test:browser -- http://127.0.0.1:8765/`. This covers mouse and touch card reservations, keyboard planning at camp, the muted climb and retry, the full race and the original dashboard. The script also accepts `PLAYWRIGHT_PATH` pointing at a local Playwright package and `PLAYWRIGHT_CHANNEL` for an installed channel.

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
