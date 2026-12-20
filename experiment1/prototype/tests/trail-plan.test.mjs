import assert from 'node:assert/strict';
import test from 'node:test';
import { course } from './riverlands-fixture.mjs';
import { MAX_ENERGY, FULL, newRun, preview, play, equip, wager } from '../lib/chase.js';
import { actionFor, pinLeg, project, retainPins, sixMiles, inspectStep, hillCosts } from '../lib/trail-plan.js';
import { pack, restore } from '../lib/trail-save.js';

test('pins move by card identity and retain future choices as the hand changes', () => {
  const run = newRun(1, 'trial');
  const [first, second, third, fourth] = run.hand;
  const pins = { 0: { p: 0, id: first }, 1: { p: 1, id: second, kick: true } };
  const before = structuredClone(pins);
  const moved = pinLeg(pins, 2, { p: 2, id: second });
  assert.deepEqual(pins, before);
  assert.deepEqual(moved[1], { p: 1, kick: true });
  assert.deepEqual(moved[2], { p: 2, id: second });

  const next = play(course, run, actionFor(run, moved[0]));
  const retained = retainPins(next, {
    ...moved,
    3: { p: 8, id: first, kick: false, use: ['gel', 'bad', 'gel', 'electrolytes'] },
    4: { p: 0, id: third },
    5: { p: 0, id: fourth }
  });
  assert.deepEqual(retained, {
    1: { p: 1, kick: true },
    2: { p: 2, id: second },
    3: { use: ['electrolytes', 'gel'] },
    4: { p: 0, id: third }
  });
  assert.equal(actionFor(next, retained[2]).slot, next.hand.indexOf(second));
  const saved = { ...next, pins: retained };
  assert.deepEqual(restore(course, JSON.parse(JSON.stringify(pack(saved)))), saved);
});

test('releasing or moving the last choice leaves no empty reservation on arrival', () => {
  const run = sixMiles(course);
  const pin = { id: 'attack', from: 22 };
  assert.deepEqual(pinLeg({23: pin}, 23, {}), {});
  assert.deepEqual(pinLeg({23: pin}, 22, {id: 'attack'}), {22: {id: 'attack'}});
  assert.deepEqual(retainPins(run, {23: {from: 22, use: [], kick: false}}), {});
});

test('four-leg forecast uses engine outcomes without mutation or random draws', () => {
  const run = newRun(1, 'trial');
  const pins = {
    0: { p: 0, id: 'summit' },
    1: { p: 0, id: 'switch' },
    2: { p: 0, id: 'steps' },
    3: { p: 0, id: 'stalk' },
    4: { p: 0, id: 'drift' }
  };
  const before = structuredClone(run);
  const pinsBefore = structuredClone(pins);
  const steps = project(course, run, pins);
  assert.equal(steps.length, 4);
  assert.equal(steps[0].turn.match, true);
  assert.equal(steps[0].miss, undefined);
  assert.equal(steps[1].turn.match, false);
  assert.match(steps[1].miss, /Switch gears.*Change pace/);
  assert.equal(steps[1].turn.cardMin, 1);

  let actual = run;
  for (const step of steps) {
    assert.equal(step.state.random, run.random);
    assert.deepEqual(step.state.deck, run.deck);
    assert.deepEqual(step.state.discard, run.discard);
    const action = actionFor(actual, step.pin);
    assert.deepEqual(step.turn, preview(course, actual, action));
    actual = play(course, actual, action);
    assert.equal(step.gap, step.leg.after - actual.seconds);
  }
  assert.equal(steps[1].state.hand[0], null);
  assert.deepEqual(run, before);
  assert.deepEqual(pins, pinsBefore);
});

test('trial consumables respect caps and pre-leg, in-leg and post-leg timing', () => {
  const run = {
    ...newRun(42, 'trial'),
    gear: ['gel', 'electrolytes', 'lamp'],
    owned: ['gel', 'electrolytes', 'lamp'],
    charges: { gel: 2, electrolytes: 3, lamp: 3 },
    energy: 0
  };
  const packet = { p: 1, slot: 0, use: ['electrolytes'] };
  assert.equal(preview(course, run, packet).energy, -1);
  assert.throws(() => play(course, run, packet));
  assert.equal(preview(course, run, { p: 0, slot: 0, use: ['electrolytes'] }), null);
  assert.equal(preview(course, run, { p: 0, slot: 0, use: ['lamp'] }), null);

  const rested = { ...run, energy: 2 };
  const withGel = { p: 2, slot: 0, use: ['gel'] };
  assert.equal(preview(course, rested, { p: 2, slot: 0 }).energy, -3);
  const turn = preview(course, rested, withGel);
  assert.equal(turn.start, 5);
  assert.equal(turn.energy, 0);
  const next = play(course, rested, withGel);
  assert.equal(next.charges.gel, 1);
  assert.equal(rested.charges.gel, 2);
  const bounce = preview(course, rested, { p: 0, slot: 2, use: ['gel'] });
  assert.equal(bounce.id, 'bounce');
  assert.equal(bounce.match, false);
  const capped = preview(course, { ...run, energy: 8 }, { p: 0, slot: 0, use: ['gel'] });
  assert.equal(capped.start, MAX_ENERGY);
  assert.equal(capped.energy, MAX_ENERGY);
  assert.equal(preview(course, { ...run, energy: MAX_ENERGY }, packet).energy, MAX_ENERGY);

  const night = { ...run, history: Array(16).fill({}), energy: 0 };
  const lamp = { p: 1, slot: 0, use: ['lamp'] };
  const lit = preview(course, night, lamp);
  assert.equal(lit.energy, 0);
  assert.equal(lit.bonus.lamp, 3);
  assert.equal(preview(course, { ...night, charges: { ...night.charges, lamp: 0 } }, lamp), null);
});

test('trial poles prepare only the next leg and shoes trade energy for speed on fast terrain', () => {
  const run = {
    ...newRun(1, 'trial'),
    gear: ['poles', 'shoes'],
    owned: ['poles', 'shoes']
  };
  const hike = { p: 0, slot: 0 };
  const prepared = play(course, run, hike);
  assert.equal(prepared.prepared, true);
  // The next leg is steep: poles help the surge, while shoes do nothing.
  const surge = { p: 2, slot: 0 };
  const steep = preview(course, prepared, surge);
  assert.deepEqual(steep.bonus, { poles: 3 });
  assert.equal(steep.energy, prepared.energy - 4);
  const ran = play(course, prepared, { p: 1, slot: 0 });
  assert.equal(ran.prepared, false);
  const descent = preview(course, ran, surge);
  assert.deepEqual(descent.bonus, { shoes: 3 });
  assert.equal(descent.energy, ran.energy - 4);
  const camp = { ...prepared, offers: ['battery'] };
  const stowed = equip(camp, 'battery', false, ['battery', 'shoes']);
  assert.equal(stowed.prepared, false);
});

test('trial packs carry at most three items, retain charges and replay all five wagers', () => {
  let run = newRun(1, 'trial');
  const goals = new Set();
  for (let i = 0; i < course.legs.length; i++) {
    if (run.offers.length) {
      const n = run.owned.length;
      const id = n === 0 ? 'electrolytes' : run.offers[0];
      if (!n) assert.deepEqual(run.offers.slice(0, 2), ['poles', 'electrolytes']);
      const active = n === 3 ? [...run.gear.slice(1), id] :
        n === 4 ? ['electrolytes', id] : [...run.gear, id];
      const before = structuredClone(run);
      assert.throws(() => equip(run, id, true, [id, id]));
      assert.throws(() => equip(run, id, true, ['unknown']));
      if (n >= 3) assert.throws(() => equip(run, id, true, [...run.owned, id]));
      const offer = wager(run);
      assert.equal(offer.left, 4);
      goals.add(offer.goal);
      const camp = run;
      run = equip(run, id, true, active);
      assert.deepEqual(camp, before);
      assert.deepEqual(run.gear, active);
      assert.deepEqual(run.owned, [...before.owned, id]);
      assert.equal(wager(run).goal, offer.goal);
      if (n === 3) {
        assert.ok(!run.gear.includes('electrolytes'));
        assert.equal(preview(course, run, { p: 1, slot: 0, use: ['electrolytes'] }), null);
      }
      if (n >= 3) assert.equal(run.charges.electrolytes, 2);
      assert.equal(run.gear.length <= 3, true);
      assert.deepEqual(run.loads.at(-1), active);
    }
    const action = i === 4 || i === 20 ?
      { p: 1, slot: 0, use: ['electrolytes'] } : { p: 0, slot: 0 };
    const turn = preview(course, run, action);
    const bet = wager(run, turn);
    if (i >= 4 && i % 4 === 3) {
      assert.equal(bet.left, 0);
      assert.equal(turn.betMin, bet.progress >= bet.target ? 6 : -6);
    } else {
      assert.equal(turn.betMin, 0);
    }
    run = play(course, run, action);
    assert.deepEqual(restore(course, JSON.parse(JSON.stringify(pack(run)))), run);
  }
  assert.equal(goals.size, 5);
  assert.equal(run.charges.electrolytes, 1);
  assert.equal(run.bets.length, 5);
});

test('a forecast crosses the loop boundary only once the new pack has been chosen', () => {
  let run = newRun(1, 'trial');
  while (run.history.length < 6) {
    if (run.offers.length) run = equip(run, 'poles');
    run = play(course, run, { p: 0, slot: 0 });
  }
  const [first, second, third, fourth] = run.hand;
  const pins = {
    6: { p: 0, id: first },
    7: { p: 2, id: second },
    8: { p: 2, id: third, use: ['gel'] },
    9: { p: 0, id: fourth }
  };
  const steps = project(course, run, pins);
  assert.deepEqual(steps.map(step => step.leg.loop), [1, 1, 2, 2]);
  assert.equal(steps[0].turn.prepared, true);
  assert.equal(steps[1].turn.bonus.poles, 3);
  assert.equal(steps[2].wait, 'Choose gear after leg 8');
  assert.equal(steps[2].state, null);
  assert.equal(steps[3].turn, undefined);

  run = play(course, run, actionFor(run, pins[6]));
  run = play(course, run, actionFor(run, pins[7]));
  assert.ok(run.offers.includes('gel'));
  const without = equip(run, run.offers.find(id => id !== 'gel'));
  const withGel = equip(run, 'gel');
  assert.match(project(course, without, pins)[0].problems.join(' '), /Outside active pack/);
  const next = project(course, withGel, pins);
  assert.ok(next[0].turn);
  assert.equal(next[0].turn.use[0], 'gel');
  assert.equal(next[1].state.charges.gel, 1);
  assert.equal(withGel.deck.length, 0);
  const played = play(course, withGel, actionFor(withGel, pins[8]));
  assert.ok(played.deck.length > 0);
  assert.equal(played.hand.includes(fourth), true);
  const retained = retainPins(played, pins);
  assert.deepEqual(retained, { 9: pins[9] });
  assert.deepEqual(preview(course, played, actionFor(played, retained[9])), next[1].turn);
});

test('a future camp pauses the forecast only once a choice matters', () => {
  let s = newRun(114,'trial');
  for (let j=0;j<3;j++) s = play(course,s,{p:0,slot:0});
  const steps = project(course,s,{
    3:{p:0,id:s.hand[0]}, 4:{p:0,id:s.hand[1]}, 5:{p:0,id:s.hand[2]}, 6:{p:2,id:s.hand[3]}
  });
  assert.ok(steps[1].independent && steps[2].independent);
  assert.equal(steps[3].wait,'Choose gear after leg 4');
  const camp = play(course,s,{p:0,slot:0});
  for (const id of camp.offers) {
    const fifth = play(course,equip(camp,id,true),{p:0,slot:1});
    assert.equal(steps[1].gap,course.legs[4].after-fifth.seconds);
    assert.equal(steps[2].turn.split,preview(course,fifth,{p:0,slot:2}).split);
  }
});

test('the finish forecast identifies shortfalls and kicks before spending resources', () => {
  const run = sixMiles(course);
  assert.equal(run.history.length, 22);
  const impossible = project(course, run, {
    22: { p: 2, id: 'attack' }, 23: { p: 2, id: 'stalk', kick: true }
  });
  assert.deepEqual(impossible[0].problems, ['Need 4 energy']);
  assert.equal(impossible[1].wait, 'Fix leg 23');
  const earlyKick = project(course, run, { 22: { p: 1, id: 'stalk', kick: true } });
  assert.equal(run.sparks, FULL - 1);
  assert.deepEqual(earlyKick[0].problems, ['Kick needs 3 sparks before play']);

  const runFirst = project(course, run, {
    22: { p: 1, id: 'stalk' }, 23: { p: 2, id: 'attack', kick: true }
  });
  assert.equal(runFirst[0].turn.sparks, FULL);
  assert.deepEqual(runFirst[1].problems, ['Need 1 energy even with Spare cell +1']);
});

test('card and pace readouts follow legal funding without promising a future draw', () => {
  const s = sixMiles(course);
  const before = structuredClone(s);
  const [climb,descent] = project(course,s,{
    22:{p:1,id:'stalk'},23:{p:2,id:'attack',kick:true}
  });
  const now = inspectStep(climb);
  assert.equal(now.paces[2].short,4);
  assert.deepEqual(now.rewards.attack,{match:false,minutes:1,energy:0,spark:false});
  assert.deepEqual(now.rewards.stalk,{match:true,minutes:6,energy:0,spark:true});
  assert.deepEqual(hillCosts(descent),{surge:3,kick:15,base:false});
  assert.equal(inspectStep(descent).paces[2].short,1);
  assert.equal(inspectStep(descent).rewards.stalk,undefined);
  const [early,held] = project(course,s,{22:{p:2,kick:true},23:{id:'attack'}});
  assert.equal(inspectStep(early).paces[2].short,4);
  assert.deepEqual(inspectStep(held).rewards,{});
  assert.equal(hillCosts(held).kick,15);
  assert.deepEqual(s,before);
});

test('readouts account for energy cards, caps, Poles, shoes, pre-leg gel and late packets', () => {
  const s = {...newRun(1,'trial'),energy:0,sparks:3,hand:['snack','bounce','stalk','attack'],
    gear:['gel','poles','electrolytes'],charges:{gel:1,electrolytes:1}};
  const inspect = pin=>inspectStep(project(course,s,{0:pin})[0]);
  assert.equal(inspect({p:1,id:'stalk',use:['electrolytes']}).paces[1].short,1);
  assert.equal(inspect({p:2,id:'bounce'}).paces[2].short,2);
  const funded = inspect({p:2,id:'bounce',use:['gel']});
  assert.equal(funded.paces[2].short,0);
  assert.equal(funded.rewards.bounce.energy,3);
  assert.equal(funded.rewards.bounce.spark,false);
  assert.equal(inspect({p:2,id:'bounce',kick:true}).rewards.bounce.spark,true);
  s.energy = 5;
  assert.equal(inspect({p:0,id:'snack'}).rewards.snack.energy,1);
  assert.equal(inspect({p:0,id:'snack',use:['gel']}).rewards.snack.energy,0);
  s.gear = ['poles','shoes'];
  const [,steep,drop] = project(course,s,{0:{p:0,id:'snack'},1:{p:0,id:'bounce'}});
  assert.equal(hillCosts(steep).surge,4);
  assert.equal(hillCosts(drop).surge,3);
});
