# Riverlands Tribute

**Beat the Ghost** is a turn-based trail race against one real GPS recording from Androscoggin Riverlands State Park in Maine. The runner completed three loops of the Riverlands 100 on May 2–3, 2026 and missed the cutoff. The game ends at the last recorded point, 74.64 miles and 25:18:24 after the start.

![Beat the Ghost start screen](media/trailhead.png)

## Play a run

Choose **Six Miles to Go** at the trailhead for a short practice race over the final two legs. Choose **Full race** for a fresh deal or **Daily deal** to play the same challenge as everyone else that day. The daily changes at midnight in Maine.

1. Look at the hills ahead to see the energy cost of Surge and the time you could save with Kick. A hike on a climb rebuilds energy at a smaller time cost than a hike on a descent.
2. Choose a pace and one card. Each card shows its payoff for the selected pace, its match condition and match reward. A match earns one spark. A miss still saves one minute. The other three cards stay in your hand.
3. Spend three sparks on a kick. Save it for a descent or rolling terrain to get four more minutes. Check the controls for energy or spark shortages, then tap **Leg forecast** for the step-by-step split and resource calculations. The runner previews your selected pace and Kick as you choose them. The game respects reduced-motion settings.
4. Stop at camp after every four legs, up to five times, and review your last split before choosing gear. An optional wager puts six minutes on the line over the next four legs. Choose the **Pack trial** for equipment with limited active slots and supplies that run out.
5. After leg 24, see your result, elapsed time, gap and lead chart, watch the race unfold on the GPS trace, or try the same deal again. Short practice finishes show a leg-by-leg comparison and let you expand the full 24-leg chart. The browser saves progress and best times locally.

Tap the trail sign to scout the next hill. Choose **Plan** beside the elevation profile to see up to four legs, including the current one. Drag a card’s illustration to a hill or tap the hill and then the card. Watch what happens to your projected gap, energy and sparks. Press **P** to toggle the plan or **Escape** to close it and keep your pins. Tap Coach to mute tips or **Ask** for advice.

![Planning the night descent after the steeps on loop three](media/beat-the-ghost.png)

The ghost uses every recorded second, including stops. The player's time, cards, equipment, wagers, medals and illustrated landscape are game elements. The [prototype notes](experiment1/prototype/README.md) explain the split calculations and interpolation.

## Explore the recording

Choose **Race data** for the map, elevation and pace timeline, and confidence-labeled metrics. **Re-Run** opens the original counterfactual sliders. The **FAQ** explores how much time went to stops, steep grades and darkness.

![Dashboard](media/dashboard.png)

The prototype is fully client-side — no API keys, no database, no cloud services. The map is offline by default (~730 KB of pre-cached tiles in the repo); a toggle switches to live OpenStreetMap if you want richer detail.

![FAQ](media/faq.png)

## How to run it

The app lives in `experiment1/prototype/`. It works in three ways: a one-click launcher, a manual Python invocation, or any static HTTP server you already have.

### Windows — one click

Double-click `experiment1/prototype/serve.bat`. It checks that Python is installed, installs `fastapi` + `uvicorn` on first run, frees port 8765 if a stale server is holding it, and opens your browser at `http://localhost:8765/`. Diagnostic log in `experiment1/prototype/serve.log` if anything goes wrong.

### macOS / Linux — one command

```bash
cd experiment1/prototype
./serve.sh
```

Same flow as Windows. (If you get *"Permission denied,"* run `chmod +x serve.sh` once.)

### Any platform — manually

```bash
cd experiment1/prototype
pip install -r requirements.txt
python server.py
```

The browser opens automatically after ~1.5 seconds. Pass `--no-browser` to suppress.

### No Python? Any static HTTP server works

The prototype is fully client-side; the FastAPI launcher is just convenient. Anything that serves the `experiment1/prototype/` directory over HTTP will run the app:

```bash
cd experiment1/prototype
python3 -m http.server 8765      # built-in Python
# or
npx http-server -p 8765          # if you have Node
```

Then open `http://localhost:8765/`.

> ⚠ **Don't double-click `index.html`.** Browsers block ES module imports over `file://`. The page renders but no JavaScript runs. The launcher / static server path is required.

## Live demo

The prototype is also deployed to GitHub Pages — the workflow at `.github/workflows/pages.yml` publishes `experiment1/prototype/` (auto-enabling the Pages site on first run) to:

```
https://nate-badsciencefiction.github.io/Riverlands/
```

Same code, no install needed. (The live OSM tile toggle is more useful in the deployed version since you're not constrained to the cached bbox.)

## What's where

```
.
├── README.md                   # this file
├── LICENSE                     # MIT
├── media/                      # screenshots used by READMEs
├── .github/workflows/pages.yml # GitHub Pages deployment
└── experiment1/
    └── prototype/              # the running app
        ├── README.md           # focused on running and testing
        ├── index.html
        ├── app.js              # state, view routing, rendering
        ├── styles.css, trail.css
        ├── server.py + serve.bat + serve.sh
        ├── requirements.txt
        ├── lib/                # course, chase, replay, scenery and GPX analysis
        ├── vendor/             # Leaflet, Chart.js, suncalc, pre-cached map tiles
        ├── data/Riverlands.gpx # test fixture
        ├── scripts/cache_tiles.py  # tile pre-fetcher (re-runnable)
        └── tests/              # game, GPS fidelity and browser regression checks
```

## How it was built

The prototype is vanilla HTML / CSS / JavaScript — no framework, no build step. ES modules in the source (`lib/*.js`); classic `<script>` tags for vendored libraries. Map via [Leaflet](https://leafletjs.com); charts via [Chart.js](https://chartjs.org); sun/twilight calculations via [suncalc](https://github.com/mourner/suncalc). Map tiles are pre-cached from [CARTO Voyager](https://carto.com/basemaps/) for offline operation; live OpenStreetMap is available as a layer toggle.

Tests run in three places:

| Suite | Where | What it checks |
|---|---|---|
| `tests/chase*.test.mjs`, `tests/trail-*.test.mjs`, `tests/finish.test.mjs` | Node | Race rules, track coverage, saves, wagers, planning, reference finishes, coaching and replay positions |
| `tests/chase-browser.mjs` | Playwright | Race and practice flows, rematch, mobile controls and legacy analysis links |
| `tests/trial-browser.mjs` | Playwright | Full Pack trial, gear swaps, wagers, forecasts and reloads |
| `tests/trial-balance.mjs` | Node | Pack trial balance |
| `tests/synthetic.test.mjs` | Node | 22 assertions on synthetic fixtures (no-elevation, no-time, point-to-point, two-loop, etc.) |
| `tests/node-runner.mjs`    | Node | 24 assertions on the Riverlands GPX (verified-numbers acceptance gate) |
| `tests/test-runner.html`   | Browser | 25 assertions including a SunCalc-dependent astronomical check |

Run them:

```bash
cd experiment1/prototype
npm test
npm run test:browser -- http://127.0.0.1:8765/
npm run test:trial -- http://127.0.0.1:8765/
node tests/trial-balance.mjs
# Browser suite: open http://localhost:8765/tests/test-runner.html
```

## License

[MIT](LICENSE).

The bundled libraries (Leaflet, Chart.js, chartjs-plugin-annotation, suncalc) are MIT-licensed and redistributable. The pre-cached map tiles in `experiment1/prototype/vendor/tiles/` are © OpenStreetMap contributors and © CARTO; redistributable for non-commercial use with attribution (which is wired into the map's attribution control).

The bundled `Riverlands.gpx` records the route of a public trail in a Maine state park; no private data.

## Acknowledgements

- Built collaboratively by **Nate Combs** and [**Claude Code**](https://claude.com/claude-code) (Anthropic's CLI for Claude). Most of the code and the prose in this README were authored together.
- Trail and analysis substrate: [Androscoggin Riverlands State Park](https://www.maine.gov/dacf/parks/find_parks_and_lands/index.shtml) and the [Riverlands trail running events](https://www.mainetrailseries.com/) that take place there
- Map data: [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
- Map style: [CARTO Voyager basemap](https://carto.com/basemaps/)
- Sun/twilight math: [Vladimir Agafonkin's SunCalc](https://github.com/mourner/suncalc)
