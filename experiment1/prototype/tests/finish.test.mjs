import assert from 'node:assert/strict';
import test from 'node:test';
import { course } from './riverlands-fixture.mjs';
import { cards, newRun, preview, play, equip, FULL, PACES } from '../lib/chase.js';
import { sixMiles } from '../lib/trail-plan.js';

const SEED = 2590880579;
const PENULTIMATE = course.legs.length - 2;

function fastestMove(run, kicks = [false, true]) {
  const moves = [];
  // Enumerate in tie-breaking order: Hike, Run, Surge, then leftmost card.
  for (let p = 0; p < PACES.length; p++) {
    for (let slot = 0; slot < run.hand.length; slot++) {
      for (const kick of kicks) {
        const action = { p, slot, kick };
        const turn = preview(course, run, action);
        if (turn && turn.energy >= 0) moves.push({ action, turn });
      }
    }
  }
  moves.sort((a, b) => a.turn.split - b.turn.split);
  assert.ok(moves.length);
  return moves[0];
}

function originalFinish() {
  let run = newRun(SEED);
  while (run.history.length < PENULTIMATE) {
    if (run.offers.length) run = equip(run, run.offers[0], false);
    const { action } = fastestMove(run, [run.sparks === FULL]);
    run = play(course, run, action);
  }
  return run;
}

function move(run, pace, id, kick = false, use = []) {
  const slot = run.hand.indexOf(id);
  assert.ok(slot >= 0, `Expected ${id} in hand`);
  return { p: PACES.indexOf(pace), slot, kick, use };
}

function take(run, pace, id, kick = false, use = []) {
  return play(course, run, move(run, pace, id, kick, use));
}

test('six-mile reference deal rewards saving energy for the last descent', () => {
  const start = originalFinish();
  assert.deepEqual(sixMiles(course), start);
  assert.equal(course.legs[PENULTIMATE].from.toFixed(1), '68.3');
  assert.equal(start.seconds - course.legs[PENULTIMATE].before, 6 * 60 + 3);
  assert.equal(start.energy, 1);
  assert.equal(start.sparks, 2);

  const ran = take(start, 'Run', 'stalk');
  assert.equal(ran.history.at(-1).saved, 2 * 60 + 19);
  const best = fastestMove(ran);
  const lost = play(course, ran, best.action);
  assert.equal(lost.seconds - course.elapsed, 29);

  const hiked = take(start, 'Hike', 'stalk');
  assert.equal(hiked.history.at(-1).saved, -41);
  const won = take(hiked, 'Surge', 'attack', true);
  assert.equal(won.history.at(-1).saved, 20 * 60 + 15);
  assert.equal(course.elapsed - won.seconds, 13 * 60 + 31);
});

function trialFinish(item) {
  const hand = ['stalk', 'attack', 'cadence', 'drift'];
  const deck = Object.keys(cards).filter(id => !hand.includes(id) && id !== 'snack');
  deck.push('snack');
  // Set a controlled late-run state on the last two recorded legs.
  return {
    ...newRun(SEED, 'trial'),
    seconds: course.legs[PENULTIMATE].before + 13 * 60 + 3,
    history: Array.from({ length: PENULTIMATE }, () => ({ p: 1 })),
    last: 1, energy: 1, sparks: 2,
    hand, deck,
    gear: ['battery', item],
    owned: ['battery', item],
    charges: item === 'electrolytes' ? { electrolytes: 3 } : {},
    bets: Array(5).fill(false)
  };
}

test('poles and electrolytes require different winning finishes in the trial', () => {
  const poles = trialFinish('poles');
  const polesHike = take(poles, 'Hike', 'stalk');
  const polesFinish = take(polesHike, 'Surge', 'attack', true);
  assert.equal(course.elapsed - polesFinish.seconds, 2 * 60 + 31);

  const electrolytes = trialFinish('electrolytes');
  const packetHike = take(electrolytes, 'Hike', 'stalk');
  const packetFinish = take(packetHike, 'Surge', 'attack', true);
  assert.equal(packetFinish.seconds - course.elapsed, 29);

  const noPacket = take(electrolytes, 'Run', 'cadence');
  const unaffordable = move(noPacket, 'Surge', 'stalk', true);
  assert.ok(preview(course, noPacket, unaffordable).energy < 0);
  assert.throws(() => play(course, noPacket, unaffordable));

  const refueled = take(electrolytes, 'Run', 'cadence', false, ['electrolytes']);
  assert.equal(refueled.energy, 2);
  const won = take(refueled, 'Surge', 'stalk', true);
  assert.equal(course.elapsed - won.seconds, 31);
});
