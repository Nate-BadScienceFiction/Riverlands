// Node counterpart to parseGpx, whose DOMParser is browser-only.
import { readFileSync } from 'node:fs';
import { haversine } from '../lib/gpx.js';
import { computeMetrics } from '../lib/metrics.js';
import { buildCourse } from '../lib/course.js';

const text = readFileSync(new URL('../data/Riverlands.gpx', import.meta.url), 'utf8');
const pattern = /<trkpt\s+lat="([^"]+)"\s+lon="([^"]+)">\s*<ele>([^<]+)<\/ele>\s*<time>([^<]+)<\/time>/g;

export const points = Array.from(text.matchAll(pattern), ([, lat, lon, ele, time]) => ({
  lat: Number(lat), lon: Number(lon), ele: Number(ele), time: new Date(time),
  segDist: 0, segDt: 0, speed: 0
}));
for (let i = 1; i < points.length; i++) {
  const previous = points[i - 1];
  const current = points[i];
  current.segDist = haversine(previous.lat, previous.lon, current.lat, current.lon);
  current.segDt = (current.time - previous.time) / 1000;
  current.speed = current.segDt > 0 ? current.segDist / current.segDt : 0;
}

// The vendored browser build assigns SunCalc to window.
const previousWindow = globalThis.window;
globalThis.window = globalThis;
try {
  await import('../vendor/suncalc.js');
} finally {
  if (previousWindow === undefined) delete globalThis.window;
  else globalThis.window = previousWindow;
}

export const metrics = computeMetrics(points);
export const course = buildCourse(points, metrics);
