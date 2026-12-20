import { cards, gear, newRun, preview, play, equip, settle, FULL, PACES, trialGear, useProblem, funding, pace, kickValue } from './chase.js';

// Run the opening policy against the recording. Deliberately do not special
// case the hand, finish, or even the number of available plays.
export function sixMiles(course) {
  let s = newRun(2590880579);
  while (s.history.length < course.legs.length - 2) {
    let best;
    for (const p of PACES.keys()) {
      for (const slot of s.hand.keys()) {
        const t = preview(course,s,{ p, slot, kick:s.sparks === FULL });
        if (t.energy >= 0 && (!best || t.split < best.split)) best = t;
      }
    }
    s = play(course,s,best);
    if (s.offers.length) s = equip(s,s.offers[0]);
  }
  return s;
}

// Zero-based course indices and card identities survive both drawing into a
// vacated slot and shifting the four-leg window. Also sanitize stored pins.
export function pinLeg(pins, i, pin) {
  const next = {...pins,[i]:pin};
  for (const [key,held] of Object.entries(next)) {
    if (+key !== i && pin.id && held.id === pin.id) {
      const {id,...rest} = held;
      next[key] = rest;
    }
    // A released reservation must not suppress the default pace on arrival.
    const {p,id,kick,use} = next[key];
    if (p==null && !id && !kick && !use?.length) delete next[key];
  }
  return next;
}

export function retainPins(s, pins) {
  let next = {};
  for (let i=s.history.length; i<s.history.length+4; i++) {
    const v = pins?.[i];
    if (!v) continue;
    const pin = {};
    if (Number.isInteger(v.p) && PACES[v.p]) pin.p = v.p;
    if (s.hand.includes(v.id)) pin.id = v.id;
    if (Number.isInteger(v.from) && v.from>=0 && v.from<i && i-v.from<=3) pin.from = v.from;
    if (v.kick === true) pin.kick = true;
    if (s.rules === 'trial' && Array.isArray(v.use)) {
      pin.use = Object.keys(trialGear).filter(id => trialGear[id].uses && v.use.includes(id));
    }
    next = pinLeg(next,i,pin);
  }
  return next;
}

export function actionFor(s, pin) {
  return { p:pin.p, slot:s.hand.indexOf(pin.id), kick:!!pin.kick, use:pin.use || [] };
}

// An unfinished step can hide the next energy balance without changing
// the pack. Only fall back to bare terrain across an undecided camp.
export function hillCosts({leg,state,pack}) {
  const kit = state || pack || {gear:[]};
  return { surge:-pace(leg,2,kit).energy, kick:kickValue(leg,kit), base:!state && !pack };
}

// Compare each alternative using only what the player has already pinned.
// An early Kick and an unavailable supply cannot fund a hypothetical pace.
export function inspectStep({leg,state,pin,turn,pack}) {
  const paces = PACES.map((_,p) => {
    if (!state) return pace(leg,p,pack || {gear:[]});
    const action = actionFor(state,pin);
    const use = action.use.filter(id=>!useProblem(state,leg,p,id));
    const kick = action.kick && state.sparks===FULL;
    const {stride,funded} = funding(leg,state,{...action,p,kick,use});
    return {...stride, short:Math.max(0,-funded)};
  });
  const rewards = {};
  if (state && pin.p!=null) {
    const use = (pin.use || []).filter(id=>!useProblem(state,leg,pin.p,id));
    const kick = !!pin.kick && state.sparks===FULL;
    const action = {p:pin.p,kick,use};
    const without = funding(leg,state,action);
    state.hand.forEach((id,slot)=>{
      if (!id) return; // Reserved earlier. Moving it would change this arrival.
      const v = funding(leg,state,{...action,slot});
      rewards[id] = {match:v.match, minutes:v.cardMin, energy:v.funded-without.funded, spark:v.sparks>without.sparks};
    });
  } else if (turn) {
    // Across an unresolved camp only the agreed outcome is known.
    rewards[turn.id] = {match:turn.match,minutes:turn.cardMin};
  }
  return {paces,rewards};
}

// A four-leg sketch can cross one camp, but never reach the settlement
// of its new wager. Consider every publicly possible pick without rolling
// offers. In the trial a player can also bench any subset of the old kit.
function afterCamp(course,s) {
  const rest = course.legs.slice(s.history.length);
  if (s.rules !== 'trial') {
    return Object.keys(gear).filter(id=>!s.gear.includes(id) &&
      (id!=='lamp' || rest.some(l=>l.night)) &&
      (id!=='timer' || rest.some(l=>l.stopped>=180))
    ).map(id=>equip({...s,offers:[id]},id));
  }
  const states = new Map();
  for (const id of Object.keys(trialGear).filter(id=>!s.owned.includes(id))) {
    let sets = [[]];
    for (const piece of [...s.owned,id]) {
      sets = sets.concat(sets.filter(set=>set.length<3).map(set=>[...set,piece]));
    }
    for (const active of sets) {
      states.set(active.join(),equip({...s,offers:[id]},id,false,active));
    }
  }
  return [...states.values()];
}

export function project(course, run, pins) {
  const start = run.history.length;
  let state = run, wait = '', camp = null, possibilities = null;
  return course.legs.slice(start,start+4).map((leg,offset) => {
    const i = start + offset, pin = pins[i] || {};
    const step = { i, leg, pin, state, wait, problems:[] };
    if (!state && Math.floor(i/4)===Math.floor(start/4)) {
      const previous = course.legs[i-1];
      step.pack = {gear:run.gear, rules:run.rules,
        prepared:pins[i-1]?.p===0 && ['Climb','Steeps'].includes(previous.terrain)};
    }
    if (!state) return step;
    const action = actionFor(state,pin);
    if (camp) {
      if (pin.p != null && action.slot>=0) {
        possibilities ??= afterCamp(course,state);
        const outcomes = possibilities.map(s=>preview(course,s,action));
        const first = outcomes[0];
        if (first && first.energy>=0 && outcomes.every(t=>t && t.split===first.split &&
            t.match===first.match && t.energy===first.energy && t.sparks===first.sparks)) {
          possibilities = possibilities.map((s,j)=>settle(s,outcomes[j]));
          step.turn = first;
          step.gap = leg.after-possibilities[0].seconds;
          if (!first.match) step.miss = cards[pin.id].name+' misses · '+cards[pin.id].hit;
          // No invented gear, wager, charges or ownership in the UI.
          step.state = null;
          step.independent = true;
          state = possibilities[0];
          return step;
        }
      }
      step.state = state = null;
      step.wait = wait = 'Choose gear after leg '+camp;
      return step;
    }
    if (pin.kick && state.sparks < FULL) step.problems.push('Kick needs 3 sparks before play');
    for (const id of action.use) {
      const why = useProblem(state,leg,pin.p,id);
      if (why && !(pin.p == null && id === 'electrolytes' && why === 'Run only')) {
        step.problems.push(trialGear[id].name+' · '+why);
      }
    }
    const turn = preview(course,state,action);
    if (turn && !turn.match) step.miss = cards[pin.id].name+' misses · '+cards[pin.id].hit;
    if (turn?.energy < 0) {
      const cell = turn.kick && state.gear.includes('battery');
      step.shortfall = {energy:-turn.energy, cell};
      step.problems.push('Need '+(-turn.energy)+' energy'+(cell?' even with Spare cell +1':''));
    }
    if (turn && !step.problems.length) {
      step.turn = turn;
      state = settle(state,turn);
      step.gap = leg.after - state.seconds;
      if ((i+1)%4 === 0) camp = i+1;
    } else {
      wait = (step.problems.length ? 'Fix' : 'Complete')+' leg '+(i+1);
      state = null;
    }
    return step;
  });
}
