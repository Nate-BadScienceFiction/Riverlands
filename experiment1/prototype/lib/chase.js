// Pure turn engine. Only the deal and gear offers use the seed. All action
// effects are fictional and evaluated in the SAME preview shown before play.
export const MAX_ENERGY = 9;
export const FULL = 3;
export const PACES = ['Hike', 'Run', 'Surge'];
const paceTable = {
  // Minutes saved vs game baseline, energy change, for each pace.
  Climb:   [[-3, 3], [0, -1], [5, -5]],
  Steeps:  [[-4, 3], [0, -1], [6, -5]],
  Rolling: [[-7, 3], [0,  0], [6, -3]],
  Descent: [[-8, 3], [0,  0], [7, -3]]
};

// Time and energy benefits listed here apply on a hit. A miss saves 1 min.
export const cards = {
  summit: { name: 'Summit bid', hit: 'Climb', icon: 'peak', minutes: 8,
    matches: l => l.terrain === 'Climb' },
  gravity: { name: 'Gravity', hit: 'Descent', icon: 'wing', minutes: 7, energy: 1,
    matches: l => l.terrain === 'Descent' },
  steps: { name: 'Short steps', hit: 'Steeps', icon: 'steps', minutes: 6, energy: 2,
    matches: l => l.terrain === 'Steeps' },
  drift: { name: 'Glide', hit: 'Rolling', icon: 'wind', minutes: 8,
    matches: l => l.terrain === 'Rolling' },
  snack: { name: 'Trail mix', hit: 'Hike', icon: 'apple', minutes: 3, energy: 2,
    matches: (l, p) => p === 0 },
  cadence: { name: 'Cadence', hit: 'Run twice in a row', icon: 'pulse', minutes: 6,
    matches: (l, p, s) => p === 1 && s.last === 1 },
  attack: { name: 'Breakaway', hit: 'Surge after a hike', icon: 'bolt', minutes: 8,
    matches: (l, p, s) => p === 2 && s.last === 0 },
  switch: { name: 'Switch gears', hit: 'Change pace', icon: 'switch', minutes: 4,
    matches: (l, p, s) => s.last !== null && p !== s.last },
  bounce: { name: 'Second wind', hit: 'Start at ≤3 energy', icon: 'heart', minutes: 2, energy: 3,
    matches: (l, p, s) => s.energy <= 3 },
  stalk: { name: 'Pursuit', hit: 'Start behind', icon: 'eye', minutes: 6,
    matches: (l, p, s) => s.seconds > l.before },
  focus: { name: 'In the zone', hit: 'Start with 2+ sparks', icon: 'spark', minutes: 6,
    matches: (l, p, s) => s.sparks >= 2 },
  watch: { name: 'Quick exit', hit: 'Ghost stops ≥3 min', icon: 'watch', minutes: 8,
    matches: l => l.stopped >= 180 }
};

export const gear = {
  poles: { name: 'Poles', icon: 'steps', text: 'Hike 3 min faster.' },
  flask: { name: 'Soft flask', icon: 'drop', text: 'Surge for 1 less energy.' },
  shoes: { name: 'Race shoes', icon: 'wing', text: 'Surge 3 min faster.' },
  compass: { name: 'Compass', icon: 'spark', text: 'Each matching card saves 2 extra min.' },
  socks: { name: 'Dry socks', icon: 'wind', text: 'Save 2 min when you change pace.' },
  headphones: { name: 'Metronome', icon: 'pulse', text: 'Save 3 min when you repeat a pace.' },
  band: { name: 'Sweatband', icon: 'heart', text: 'Save 2 min if you start with 6+ energy.' },
  lamp: { name: 'Headlamp', icon: 'eye', text: 'Save 4 min on each night leg.' },
  battery: { name: 'Spare cell', icon: 'bolt', text: 'Each kick restores 1 energy and saves 4 extra min.' },
  laces: { name: 'Elastic laces', icon: 'switch', text: 'Save 3 min on climbs and steeps.' },
  gel: { name: 'Gel belt', icon: 'apple', text: 'Start the next leg fully charged. Gain 1 energy on each Run.' },
  timer: { name: 'Split watch', icon: 'watch', text: 'Save 3 min when the ghost stops for 3+ min.' }
};

export const trialGear = {
  poles: { ...gear.poles, text: 'Hike a climb or steeps. Surge next leg for 3 extra min and 1 less energy.' },
  electrolytes: { name:'Electrolytes', icon:'drop', uses:3, timing:'+2 after Run', text:'3 packets. Recover 2 energy after an affordable Run.' },
  shoes: { ...gear.shoes, text:'Surge on rolling ground or a descent for 3 extra min. Costs 1 more energy.' },
  gel: { ...gear.gel, uses:2, timing:'+3 before', text:'2 gels. Gain 3 energy before the leg, up to 9.' },
  lamp: { ...gear.lamp, uses:3, timing:'+1 now · 3m', text:'3 night uses. Save 3 min and gain 1 energy on this leg.' },
  battery: gear.battery
};

export const kit = s => s.rules === 'trial' ? trialGear : gear;
const fast = leg => ['Rolling','Descent'].includes(leg.terrain);

function shuffle(list, state) {
  for (let i = list.length - 1; i > 0; i--) {
    state.random = (Math.imul(state.random, 1664525) + 1013904223) >>> 0;
    const j = Math.floor(state.random / 4294967296 * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// A separate stream keeps optional wagers independent of card draws.
const challenges = [
  { goal: 'Surge three times', target: 3, count: turns => turns.filter(t => t.p === 2).length },
  { goal: 'Hike twice', target: 2, count: turns => turns.filter(t => t.p === 0).length },
  { goal: 'Match all four cards', target: 4, count: turns => turns.filter(t => t.match).length },
  { goal: 'Use all three paces', target: 3, count: turns => new Set(turns.map(t => t.p)).size },
  { goal: 'End with 7+ energy', target: 7, count: (turns,s) => turns.at(-1)?.energy ?? s.energy },
  { goal: 'Run three times', target: 3, count: turns => turns.filter(t => t.p === 1).length },
  { goal: 'Change pace on each of the last three legs', target: 3,
    count: turns => turns.filter((t,i) => i && t.p !== turns[i-1].p).length },
  { goal: 'End with 3 sparks', target: 3, hold: true, count: (turns,s) => turns.at(-1)?.sparks ?? s.sparks }
];

export function wager(s, forecast) {
  const n = s.bets.length - (s.offers.length ? 0 : 1);
  if (n < 0 || (!s.offers.length && !s.bets[n])) return null;
  const deck = shuffle(challenges.slice(), { random: s.seed ^ 0x49ad2f37 });
  const { goal, target, count, hold } = deck[n];
  const turns = s.history.slice(4 * (n + 1));
  if (forecast) turns.push(forecast);
  const progress = count(turns,s);
  const minutes = turns.length === 4 ? (progress >= target ? 6 : -6) : 0;
  return { goal, progress, target, minutes, hold, left: 4 - turns.length };
}

export function newRun(seed, rules = 'classic') {
  const state = {
    rules,
    seed: seed >>> 0, random: seed >>> 0, seconds: 0, energy: 6, sparks: 0,
    hand: ['summit'], discard: [], gear: [], bets: [], offers: [], last: null, history: []
  };
  if (rules === 'trial') Object.assign(state, { owned:[], loads:[], prepared:false, charges:{} });
  state.deck = shuffle(Object.keys(cards).filter(id => id !== 'summit'), state);
  state.hand.push(...state.deck.splice(0, 3));
  return state;
}

function paceEnergy(leg, p, state) {
  const changes = {base:paceTable[leg.terrain][p][1]};
  if (state.rules === 'trial') {
    if (p===2 && state.prepared && state.gear.includes('poles')) changes.poles = 1;
    if (p===2 && fast(leg) && state.gear.includes('shoes')) changes.shoes = -1;
  } else {
    if (p===2 && state.gear.includes('flask')) changes.flask = 1;
    if (p===1 && state.gear.includes('gel')) changes.gel = 1;
  }
  return changes;
}

function strideFor(leg, p, changes) {
  return { minutes:paceTable[leg.terrain][p][0], energy:Object.values(changes).reduce((a,b)=>a+b,0) };
}

export function pace(leg, p, state) {
  return strideFor(leg,p,paceEnergy(leg,p,state));
}

export function kickValue(leg, state) {
  return (fast(leg) ? 11 : 7) + (state.gear.includes('battery') ? 4 : 0);
}

export function useProblem(s, leg, p, id) {
  if (s.rules !== 'trial' || !trialGear[id]?.uses || !s.gear.includes(id)) return 'Outside active pack';
  if (!s.charges[id]) return 'None left';
  if (id === 'lamp' && !leg.night) return 'Night only';
  if (id === 'electrolytes' && p !== 1) return 'Run only';
  return '';
}

export function handicap(leg, s) {
  // The ghost always takes the full recorded split, including all stops.
  return Math.round((leg.split - leg.stopped) * (0.15 + leg.loop * 0.03) - leg.stopped * 0.25) + (leg.night ? 120 : 0);
}

// Also used for the pace buttons before a card has been chosen. This is
// resource accounting only. A legal split still requires a full preview.
export function funding(l, s, { p, slot, kick, use = [] }) {
  const card = cards[s.hand[slot]];
  const start = Math.min(MAX_ENERGY, s.energy + (use.includes('gel') ? 3 : 0));
  const match = card?.matches(l, p, start === s.energy ? s : {...s,energy:start}) ?? false;
  const changes = paceEnergy(l,p,s);
  const stride = strideFor(l,p,changes);
  const lamp = Number(use.includes('lamp'));
  const battery = Number(!!kick && s.gear.includes('battery'));
  const reward = match ? card.energy || 0 : 0;
  const funded = Math.min(MAX_ENERGY, start + stride.energy + lamp + reward + battery);
  const energy = funded < 0 ? funded : Math.min(MAX_ENERGY, funded + (use.includes('electrolytes') ? 2 : 0));
  const sparks = Math.min(FULL, (kick ? 0 : s.sparks) + Number(match));
  if (lamp) changes.lamp = lamp;
  if (battery) changes.battery = battery;
  if (reward) changes.card = reward;
  return {start, stride, match, funded, energy, sparks, changes, cardMin:match ? card.minutes : 1};
}

export function preview(course, s, action) {
  const l = course.legs[s.history.length];
  const { slot, p, kick, use = [] } = action;
  if (!l || s.offers.length || !Number.isInteger(slot) || !s.hand[slot] ||
      !Number.isInteger(p) || !PACES[p] || (kick && s.sparks !== FULL)) return null;
  if (!Array.isArray(use) || new Set(use).size !== use.length || use.some(id => useProblem(s,l,p,id))) return null;
  const trial = s.rules === 'trial';
  const {start, stride, match, funded, energy, sparks, cardMin} = funding(l,s,action);
  const bonus = {};
  for (const id of s.gear) {
    if (trial) {
      if (id === 'poles' && s.prepared && p === 2) bonus[id] = 3;
      if (id === 'shoes' && fast(l) && p === 2) bonus[id] = 3;
      if (id === 'lamp' && use.includes(id)) bonus[id] = 3;
      continue;
    }
    const change = s.last !== null && s.last !== p;
    if (id === 'poles' && p === 0) bonus[id] = 3;
    if (id === 'shoes' && p === 2) bonus[id] = 3;
    if (id === 'compass' && match) bonus[id] = 2;
    if (id === 'socks' && change) bonus[id] = 2;
    if (id === 'headphones' && p === s.last) bonus[id] = 3;
    if (id === 'band' && s.energy >= 6) bonus[id] = 2;
    if (id === 'lamp' && l.night) bonus[id] = 4;
    if (id === 'laces' && ['Climb', 'Steeps'].includes(l.terrain)) bonus[id] = 3;
    if (id === 'timer' && l.stopped >= 180) bonus[id] = 3;
  }
  const gearMin = Object.values(bonus).reduce((a, v) => a + v, 0);
  const kickMin = kick ? kickValue(l, s) : 0;
  const tax = handicap(l,s);
  const betMin = s.history.length % 4 === 3 ?
    wager(s, { p, energy, sparks, match })?.minutes ?? 0 : 0;
  const saved = (stride.minutes + cardMin + gearMin + kickMin + betMin) * 60 - tax;
  return {
    use: [...use], start, funded,
    prepared: trial && s.gear.includes('poles') && p === 0 && !fast(l),
    p, slot, kick: !!kick, id: s.hand[slot], match, energy, sparks, gearMin, bonus,
    paceMin: stride.minutes, kickMin, betMin, cardMin, handicap:tax, saved, split: l.split - saved
  };
}

// The planner shares settlement, leaving an empty slot instead of drawing.
export function settle(s, turn) {
  if (!turn || turn.energy < 0) throw new Error('Unavailable play');
  const next = {
    ...s, seconds: s.seconds + turn.split, last: turn.p,
    energy: turn.energy, sparks: turn.sparks, history: [...s.history, turn],
    hand: s.hand.slice()
  };
  next.hand[turn.slot] = null;
  if (s.rules === 'trial') {
    next.prepared = turn.prepared;
    next.charges = {...s.charges};
    for (const id of turn.use) next.charges[id]--;
  }
  return next;
}

export function play(course, s, action) {
  const turn = preview(course, s, action);
  const next = settle(s,turn);
  next.deck = s.deck.slice();
  next.discard = [...s.discard, turn.id];
  if (!next.deck.length) {
    next.deck = shuffle(next.discard, next);
    next.discard = [];
  }
  next.hand[turn.slot] = next.deck.pop();
  const n = next.history.length;
  if (n % 4 === 0 && n < course.legs.length) {
    if (s.rules === 'trial') {
      const fixed = n === 4 ? ['poles','electrolytes'] : [];
      const choices = Object.keys(trialGear).filter(id => !s.owned.includes(id) && !fixed.includes(id));
      next.offers = [...fixed, ...shuffle(choices,next)].slice(0,3);
      return next;
    }
    const rest = course.legs.slice(n);
    const eligible = Object.keys(gear).filter(id => !s.gear.includes(id) &&
      (id !== 'lamp' || rest.some(l => l.night)) &&
      (id !== 'timer' || rest.some(l => l.stopped >= 180)));
    next.offers = shuffle(eligible, next).slice(0, 3);
  }
  return next;
}

export function equip(s, id, accept = false, active) {
  if (!s.offers.includes(id)) throw new Error('Gear not offered');
  if (s.rules === 'trial') {
    const owned = [...s.owned,id];
    const gear = active ?? [...s.gear,id].slice(0,3);
    if (!Array.isArray(gear) || gear.length > 3 || new Set(gear).size !== gear.length ||
        gear.some(piece => !owned.includes(piece))) throw new Error('Invalid pack');
    const charges = {...s.charges};
    if (trialGear[id].uses) charges[id] = trialGear[id].uses;
    return {...s, owned, charges, gear:[...gear], loads:[...s.loads,[...gear]],
      prepared:s.prepared && gear.includes('poles'), bets:[...s.bets,accept], offers:[]};
  }
  return {
    ...s, gear: [...s.gear, id], bets: [...s.bets, accept], offers: [],
    energy: id === 'gel' ? MAX_ENERGY : s.energy
  };
}
