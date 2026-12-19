// Compare simple strategies on the same deals. No lookahead into the deck,
// gear offers or future legs. All policies decline wagers, allowing direct
// comparison of the underlying pace and card economy.
import { course } from './riverlands-fixture.mjs';
import { newRun, play, preview, equip, FULL } from '../lib/chase.js';

const policies = {
  'Prefer Run': t => t.saved - Math.abs(1 - t.p) * 3600,
  'Prefer Surge': t => t.saved + t.p * 3600,
  'Fastest split': t => t.saved,
  'Value reserves': (t,last) => t.saved + (last ? 0 :
    192 * t.sparks + 87 * Math.min(t.energy,6) + 12 * t.energy)
};

function race(seed, score) {
  let run = newRun(seed);
  for (const leg of course.legs) {
    if (run.offers.length) run = equip(run,run.offers[0]);
    const last = leg === course.legs.at(-1);
    let best = null;
    for (let p = 0; p < 3; p++) {
      for (let slot = 0; slot < 4; slot++) {
        const t = preview(course,run,{ p,slot,kick:run.sparks===FULL });
        if (t.energy < 0) continue;
        if (!best || score(t,last) > score(best,last)) best = t;
      }
    }
    run = play(course,run,best);
  }
  return run.seconds;
}

const n = 2000;
const results = {};
for (const [name,policy] of Object.entries(policies)) {
  const times = Array.from({length:n},(_,i) => race(Math.imul(i+1,2654435761),policy));
  times.sort((a,b)=>a-b);
  const under = seconds => times.filter(t=>t<seconds).length;
  results[name] = {
    runs:n,
    'beat GPX':under(course.elapsed),
    'under 24 h':under(86400),
    'median minutes ahead':Math.round((course.elapsed-times[n/2])/60)
  };
}
console.table(results);
