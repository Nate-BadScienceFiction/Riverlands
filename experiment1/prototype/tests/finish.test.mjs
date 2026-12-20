import assert from 'node:assert/strict';
import test from 'node:test';
import { course } from './riverlands-fixture.mjs';
import { cards, newRun, preview, play, equip, pace, FULL, PACES } from '../lib/chase.js';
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

test('equal leg 23 split costs can leave very different winning opportunities', () => {
  const start = sixMiles(course);
  const climb = course.legs[PENULTIMATE];
  const descent = course.legs[PENULTIMATE + 1];
  assert.deepEqual(start.hand, ['switch', 'attack', 'stalk', 'drift']);
  assert.deepEqual(pace(climb, 0, start), { minutes: -3, energy: 3 });
  assert.deepEqual(pace(climb, 1, start), { minutes: 0, energy: 0 });
  assert.deepEqual(pace(climb, 2, start), { minutes: 5, energy: -5 });

  // Pace, card, card minutes, remaining energy and sparks, split gain, best finish lead.
  const openings = [
    ['Hike', 'switch', 4, 4, 3, -161, 691],
    ['Hike', 'attack', 1, 4, 2, -341, -509],
    ['Hike', 'stalk', 6, 4, 3, -41, 811],
    ['Hike', 'drift', 1, 4, 2, -341, -389],
    ['Run', 'switch', 1, 1, 2, -161, -929],
    ['Run', 'attack', 1, 1, 2, -161, -929],
    ['Run', 'stalk', 6, 1, 3, 139, -29],
    ['Run', 'drift', 1, 1, 2, -161, -929]
  ];
  for (const [name, id, cardMin, energy, sparks, saved, finishLead] of openings) {
    const action = move(start, name, id);
    const turn = preview(course, start, action);
    assert.equal(turn.handicap, 7 * 60 + 41);
    assert.deepEqual(turn.bonus, { lamp: 4 });
    assert.deepEqual(
      [turn.cardMin, turn.energy, turn.sparks, turn.saved],
      [cardMin, energy, sparks, saved],
      `${name} + ${id}`
    );
    assert.equal(turn.match, cardMin > 1);
    const next = play(course, start, action);
    const best = fastestMove(next);
    assert.equal(course.elapsed - play(course, next, best.action).seconds, finishLead);
  }

  for (const id of start.hand) {
    const action = move(start, 'Surge', id);
    assert.equal(preview(course, start, action).energy, -4);
    assert.throws(() => play(course, start, action));
    for (const name of PACES) assert.equal(preview(course, start, move(start, name, id, true)), null);
  }

  const ran = take(start, 'Run', 'attack');
  const hiked = take(start, 'Hike', 'switch');
  assert.equal(ran.seconds, hiked.seconds);
  assert.equal(ran.seconds - climb.after, 8 * 60 + 44);
  const bestRun = fastestMove(ran).turn;
  assert.deepEqual([PACES[bestRun.p], bestRun.id, bestRun.kick], ['Run', 'stalk', false]);
  const bestHike = fastestMove(hiked).turn;
  assert.deepEqual([PACES[bestHike.p], bestHike.id, bestHike.kick], ['Surge', 'attack', true]);
  assert.deepEqual(pace(descent, 2, hiked), { minutes: 7, energy: -3 });
  assert.equal(bestHike.kickMin, 15);
  assert.equal(bestHike.energy, 2);
  assert.equal(preview(course, hiked, move(hiked, 'Surge', 'attack')).energy, 1);
  assert.deepEqual(bestHike.bonus, { shoes: 3 });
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
