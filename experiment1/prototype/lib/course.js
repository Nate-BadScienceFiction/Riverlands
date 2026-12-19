// Shared GPX, independent clocks. No random numbers or simulated splits here.
import { M_TO_FT, M_TO_MI } from './gpx.js';

export const LEGS_PER_LOOP = 8;
const elapsed = (a, b) => (b.time - a.time) / 1000;

// Mirror the dashboard's 1 m hysteresis without resetting at leg boundaries.
// Attribute each increment to the segment where it crosses the threshold.
function cumulativeGain(smooth) {
  let ref = smooth[0], gain = 0;
  return smooth.map(h => {
    if (h - ref >= 1) {
      gain += h - ref;
      ref = h;
    } else if (h < ref) ref = h;
    return gain * M_TO_FT;
  });
}

export function buildCourse(points, metrics) {
  const { cumDist, grades, smoothEle, daylight } = metrics;
  const gain = cumulativeGain(smoothEle);
  const legs = [];
  const start = points[0].time.getTime();
  const sunset = daylight?.sunset1.getTime();
  const sunrise = daylight?.sunrise2.getTime();

  for (const { startIdx, endIdx, idx } of metrics.loops) {
    const length = cumDist[endIdx] - cumDist[startIdx];
    let a = startIdx;
    for (let n = 1; n <= LEGS_PER_LOOP; n++) {
      const target = cumDist[startIdx] + length * n / LEGS_PER_LOOP;
      let b = a + 1;
      while (b < endIdx && (n === LEGS_PER_LOOP || cumDist[b] < target)) b++;
      let stopped = 0, steep = 0;
      for (let i = a + 1; i <= b; i++) {
        if (points[i].speed < 0.4) stopped += points[i].segDt;
        if (Math.abs(grades[i]) > 6) steep += points[i].segDist;
      }
      const steepShare = steep / (cumDist[b] - cumDist[a]);
      const net = (smoothEle[b] - smoothEle[a]) * M_TO_FT;
      const terrain = net >= 100 ? 'Climb' : net <= -100 ? 'Descent' :
        steepShare >= 0.25 ? 'Steeps' : 'Rolling';
      const midpoint = (+points[a].time + +points[b].time) / 2;
      legs.push({
        loop: idx + 1, number: n, a, b, terrain, steepShare, net,
        from: cumDist[a] * M_TO_MI, to: cumDist[b] * M_TO_MI,
        climb: gain[b] - gain[a], night: midpoint >= sunset && midpoint < sunrise,
        stopped, split: elapsed(points[a], points[b]),
        before: elapsed(points[0], points[a]), after: elapsed(points[0], points[b])
      });
      a = b;
    }
  }
  return {
    legs, start, sunset, sunrise, dawn: daylight?.sunrise1.getTime(),
    miles: metrics.totals.distMi, elapsed: metrics.totals.elapsedSec
  };
}
