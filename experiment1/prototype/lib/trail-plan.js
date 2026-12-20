import { cards, gear, newRun, preview, play, equip, settle, FULL, PACES, trialGear, useProblem } from './chase.js';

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
