// Compare trial race styles over identical seeds, with visible gear offers and
// the current leg's preview as the only deal information. Decline all wagers.
// Usage: node tests/trial-balance.mjs [number of seeds, default 400]
import { course } from './riverlands-fixture.mjs';
import { newRun, play, preview, equip, MAX_ENERGY, FULL, PACES } from '../lib/chase.js';

const styles = {
  A: { name: 'Adaptive', energy: 102, sparks: 182, setup: 150,
    pace: () => 0 },
  R: { name: 'Steady Run', energy: 82, sparks: 182, setup: 105,
    pace: t => t.p === 1 ? 240 : 0 },
  S: { name: 'Surge often', energy: 88, sparks: 182, setup: 150,
    pace: t => t.p === 2 ? 240 : 0 },
  P: { name: 'Hike into Surge', energy: 90, sparks: 182, setup: 240,
    pace: (t, s, uphill) => (t.p === 0 && uphill ? 120 : 0) +
      (t.p === 2 && s.last === 0 ? 180 : 0) }
};

// The chosen item and three active slots follow the same stated priority.
// Retired/depleted gear can remain owned, but never takes a useful slot.
const priorities = [
  { name: 'Poles & shoes', ids: ['poles', 'shoes', 'gel', 'battery', 'electrolytes', 'lamp'] },
  { name: 'Run fuel', ids: ['electrolytes', 'gel', 'battery', 'lamp', 'poles', 'shoes'] },
  { name: 'Poles & fuel', ids: ['poles', 'electrolytes', 'lamp', 'gel', 'shoes', 'battery'] },
  { name: 'Kick & night', ids: ['battery', 'lamp', 'gel', 'electrolytes', 'shoes', 'poles'] }
];

// Opportunity cost in seconds. Keep charges for a better use when the current
// turn would otherwise improve the preview only trivially. Spend them freely
// toward the end, when fewer opportunities remain.
const chargeCost = { gel: 145, electrolytes: 95, lamp: 150 };

function chooseGear(s, priority) {
  const choice = priority.find(id => s.offers.includes(id)) ?? s.offers[0];
  const owned = [...s.owned, choice];
  const active = priority.filter(id => owned.includes(id) &&
    (id === choice || !(id in chargeCost) || s.charges[id] > 0)).slice(0, 3);
  return equip(s, choice, false, active);
}

function possibleUses(s, leg, p) {
  const available = s.gear.filter(id => s.charges[id] > 0 && (
    (id === 'gel' && s.energy < MAX_ENERGY) ||
    (id === 'electrolytes' && p === 1) || (id === 'lamp' && leg.night)));
  let sets = [[]];
  for (const id of available) sets = [...sets, ...sets.map(use => [...use, id])];
  return sets;
}

function chooseAction(s, leg, style) {
  const remaining = course.legs.length - s.history.length - 1;
  const uphill = leg.terrain === 'Climb' || leg.terrain === 'Steeps';
  const chargeScale = Math.min(1, remaining / 6);
  let best = null;
  let bestScore = -Infinity;
  for (let p = 0; p < PACES.length; p++) {
    const uses = possibleUses(s, leg, p);
    for (let slot = 0; slot < s.hand.length; slot++) {
      for (const kick of s.sparks === FULL ? [false, true] : [false]) {
        for (const use of uses) {
          const action = { p, slot, kick, use };
          const t = preview(course, s, action);
          if (!t || t.energy < 0) continue;
          const reserves = style.energy * Math.min(t.energy, 6) + 15 * t.energy +
            style.sparks * t.sparks + (t.prepared ? style.setup : 0);
          const chargePenalty = use.reduce((sum, id) => sum + chargeCost[id], 0);
          const score = t.saved + (remaining ? reserves + style.pace(t, s, uphill) : 0) -
            chargeScale * chargePenalty;
          if (score > bestScore) {
            bestScore = score;
            best = action;
          }
        }
      }
    }
  }
  if (!best) throw new Error(`No legal action on leg ${s.history.length + 1}`);
  return best;
}

function race(seed, style, priority) {
  let s = newRun(seed, 'trial');
  for (const leg of course.legs) {
    if (s.offers.length) s = chooseGear(s, priority);
    s = play(course, s, chooseAction(s, leg, style));
  }
  const paces = [0, 0, 0];
  const uses = { gel: 0, electrolytes: 0, lamp: 0 };
  let preparedSurges = 0;
  for (const turn of s.history) {
    paces[turn.p]++;
    for (const id of turn.use) uses[id]++;
    if (turn.bonus.poles) preparedSurges++;
  }
  return { seconds: s.seconds, paces, uses, preparedSurges };
}

const n = Number(process.argv[2] ?? 400);
if (!Number.isSafeInteger(n) || n <= 0) throw new Error('Seed count must be a positive integer');
const seeds = Array.from({ length: n }, (_, i) => Math.imul(i + 1, 2654435761) >>> 0);
const combinations = [];
for (const [id, style] of Object.entries(styles)) {
  for (const [i, priority] of priorities.entries()) {
    const runs = seeds.map(seed => race(seed, style, priority.ids));
    combinations.push({ id: `${id}${i + 1}`, style: style.name, priority: priority.name, runs });
  }
}

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
const average = (runs, pick) => (runs.reduce((sum, run) => sum + pick(run), 0) / n).toFixed(1);
const percent = count => `${(100 * count / n).toFixed(1)}%`;
const summary = {};
const fastest = seeds.map((_, i) => Math.min(...combinations.map(c => c.runs[i].seconds)));
for (const c of combinations) {
  const times = c.runs.map(r => r.seconds);
  summary[c.id] = {
    style: c.style,
    priority: c.priority,
    'beat GPX': percent(times.filter(t => t < course.elapsed).length),
    'median min ahead': ((course.elapsed - median(times)) / 60).toFixed(1),
    'median hours': (median(times) / 3600).toFixed(2),
    'fastest or tied': percent(times.filter((t, i) => t === fastest[i]).length),
    'H/R/S avg': [0, 1, 2].map(p => average(c.runs, r => r.paces[p])).join('/'),
    'prepared surges': average(c.runs, r => r.preparedSurges),
    'gel/elec/lamp avg': ['gel', 'electrolytes', 'lamp'].map(id => average(c.runs, r => r.uses[id])).join('/')
  };
}

console.log(`Trial on ${n} identical starting seeds per policy, no wagers. Gear uses and paces are per race.`);
console.table(summary);

// Paired comparisons preserve the original seed order. A tie counts for half
// a win on both sides, so every comparison against another policy sums to 100%.
const headToHead = {};
for (const a of combinations) {
  headToHead[a.id] = {};
  for (const b of combinations) {
    headToHead[a.id][b.id] = a === b ? '-' : percent(a.runs.reduce((wins, r, i) => {
      const difference = r.seconds - b.runs[i].seconds;
      return wins + (difference < 0 ? 1 : difference === 0 ? 0.5 : 0);
    }, 0));
  }
}
console.log('Paired wins by row over column (ties worth half a win).');
console.table(headToHead);
