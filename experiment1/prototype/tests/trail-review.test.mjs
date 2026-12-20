import assert from 'node:assert/strict';
import test from 'node:test';
import { course } from './riverlands-fixture.mjs';
import { newRun, preview, play, equip, FULL } from '../lib/chase.js';
import { sixMiles, project } from '../lib/trail-plan.js';
import { comeback, rewind, sameDecision } from '../lib/trail-review.js';
import { planRemark, askCoach, coachLine } from '../lib/trail-coach.js';
import { pack, restore } from '../lib/trail-save.js';

function bestVisibleTurn(recording, run, reserves = false) {
  let best, scoreBest = -Infinity;
  for (let p = 0; p < 3; p++) {
    for (let slot = 0; slot < 4; slot++) {
      const turn = preview(recording, run, { p, slot, kick: run.sparks === FULL });
      if (!turn || turn.energy < 0) continue;
      const score = turn.saved + (reserves ? 90 * Math.min(5, turn.energy) + 180 * turn.sparks : 0);
      if (score > scoreBest) {
        best = turn;
        scoreBest = score;
      }
    }
  }
  assert.ok(best);
  return best;
}

function race(recording, seed, rules, n = recording.legs.length, style = 'fastest') {
  let run = newRun(seed, rules);
  const states = [run];
  while (run.history.length < n) {
    const turn = style === 'hike' ? { p: 0, slot: 0 } :
      bestVisibleTurn(recording, run, style === 'reserves');
    run = play(recording, run, turn);
    if (run.offers.length) {
      const id = run.offers[0];
      const active = rules === 'trial' ? [...run.owned, id].slice(-3) : undefined;
      run = equip(run, id, false, active);
    }
    states.push(run);
  }
  return { run, states };
}

function verifyAlternative(recording, result, review) {
  assert.ok(review);
  const { index, alternative } = review;
  assert.ok(alternative.seconds < recording.elapsed);
  assert.ok(index >= recording.legs.length - 4);
  assert.equal(alternative.rules, result.rules);
  assert.deepEqual(alternative.history.slice(0, index), result.history.slice(0, index));
  let run = rewind(recording, result, index);
  assert.deepEqual(run, rewind(recording, alternative, index));
  for (const turn of alternative.history.slice(index)) {
    const { p, slot, kick, use } = turn;
    const action = { p, slot, kick, use };
    assert.deepEqual(preview(recording, run, action), turn);
    run = play(recording, run, action);
  }
  assert.deepEqual(run, alternative);
  assert.deepEqual(restore(recording, pack(alternative)), alternative);
}

test('classic review finds the shortest winning repair to the reference loss', () => {
  const start = sixMiles(course);
  const ran = play(course, start, { p: 1, slot: start.hand.indexOf('stalk') });
  const lost = play(course, ran, bestVisibleTurn(course, ran));
  const before = structuredClone(lost);
  const saved = structuredClone(pack(lost));
  assert.equal(lost.seconds - course.elapsed, 29);
  assert.deepEqual(rewind(course, lost, 22), start);
  assert.deepEqual(rewind(course, lost, 23), ran);
  assert.equal(comeback(course, lost, 1), null);
  const review = comeback(course, lost);
  assert.equal(review.index, 22);
  verifyAlternative(course, lost, review);
  assert.equal(course.elapsed - review.alternative.seconds, 13 * 60 + 31);
  assert.equal(comeback(course, review.alternative), null);
  assert.deepEqual(lost, before);
  assert.deepEqual(pack(lost), saved);
});

test('a save made before the trial still produces the exact original position', () => {
  const s = sixMiles(course);
  const legacy = { seed:s.seed, gear:s.gear, bets:s.bets,
    moves:s.history.map(t=>[t.p,t.slot,t.kick]) };
  assert.deepEqual(restore(course,legacy),s);
  const a = {...s.history[0],use:['lamp','gel']};
  assert.ok(sameDecision(a,{...a,use:['gel','lamp']}));
  assert.ok(!sameDecision(a,{...a,use:['gel']}));
});

test('trial review verifies an intentional missed card and consumable use in a winning line', () => {
  const { run: lost, states } = race(course, 5, 'trial', 24, 'reserves');
  const before = structuredClone(lost);
  assert.ok(lost.seconds > course.elapsed);
  const review = comeback(course, lost);
  assert.equal(review.index, 22);
  verifyAlternative(course, lost, review);
  assert.deepEqual(rewind(course, lost, review.index), states[review.index]);
  const first = review.alternative.history[review.index];
  assert.equal(first.id, 'snack');
  assert.equal(first.match, false);
  assert.ok(first.use.includes('gel'));
  assert.ok(first.use.includes('lamp'));
  assert.equal(first.cardMin, 1);
  assert.deepEqual(lost, before);
});

test('review recomputes the draw pile and new card at a reshuffle', () => {
  // Finish at leg 20 to put the second deck reshuffle inside the four-leg review.
  const legs = course.legs.slice(0, 20);
  const recording = { ...course, legs, elapsed: legs.at(-1).after, miles: legs.at(-1).to };
  const { run: lost, states } = race(recording, 53, 'trial', 20, 'reserves');
  const before = structuredClone(lost);
  const review = comeback(recording, lost);
  assert.equal(review.index, 16);
  verifyAlternative(recording, lost, review);
  assert.deepEqual(rewind(recording, lost, review.index), states[review.index]);
  const oldBefore = rewind(recording, lost, 17);
  const repairedBefore = rewind(recording, review.alternative, 17);
  assert.equal(oldBefore.deck.length, 0);
  assert.equal(repairedBefore.deck.length, 0);
  assert.notDeepEqual(oldBefore.discard, repairedBefore.discard);
  const oldAfter = rewind(recording, lost, 18);
  const repairedAfter = rewind(recording, review.alternative, 18);
  assert.notEqual(repairedAfter.random, repairedBefore.random);
  assert.notDeepEqual(oldAfter.deck, repairedAfter.deck);
  assert.notDeepEqual(oldAfter.hand, repairedAfter.hand);
  assert.deepEqual(lost, before);

  const { run: otherLoss } = race(recording, 1, 'trial', 20, 'reserves');
  const otherReview = comeback(recording, otherLoss);
  assert.equal(otherReview.index, 17);
  verifyAlternative(recording, otherLoss, otherReview);
  const afterOriginalDraw = rewind(recording, otherLoss, 18);
  const afterRepairedDraw = rewind(recording, otherReview.alternative, 18);
  const drawn = run => run.hand[run.history.at(-1).slot];
  assert.equal(drawn(afterOriginalDraw), 'gravity');
  assert.equal(drawn(afterRepairedDraw), 'attack');
});

test('review leaves hopeless finishes and incomplete runs without an alternative', () => {
  for (const rules of ['classic', 'trial']) {
    const { run, states } = race(course, 1, rules, 24, 'hike');
    const before = structuredClone(run);
    assert.ok(run.seconds > course.elapsed);
    assert.equal(comeback(course, run), null);
    assert.equal(comeback(course, states[23]), null);
    assert.deepEqual(run, before);
  }
});

test('coach notices a repaired Breakaway sequence and escalates only when asked', () => {
  const run = play(course, newRun(12), { p: 0, slot: 0 });
  const pins = { 1: { p: 1, id: 'steps' }, 2: { p: 2, id: 'attack' } };
  const missed = project(course, run, pins);
  assert.equal(missed[1].turn.match, false);
  assert.match(planRemark(missed), /What pace/);
  assert.match(askCoach(course, run, missed, 0).text, /What pace/);
  assert.match(askCoach(course, run, missed, 1).text, /Hike immediately before a Surge/);
  const fixed = project(course, run, { ...pins, 1: { ...pins[1], p: 0 } });
  assert.equal(fixed[1].turn.match, true);
  assert.match(planRemark(fixed, missed), /downhill now/);
  assert.equal(planRemark(fixed), '');
});

test('coach offers progressively explicit help banking a downhill Kick', () => {
  const { run } = race(course, 1, 'classic', 13, 'hike');
  const steps = project(course, run, {});
  const before = structuredClone(run);
  const ask = level => askCoach(course, run, steps, level);
  assert.match(ask(0).text, /leg 16/);
  assert.equal(ask(0).kick, undefined);
  assert.match(ask(1).text, /4 more minutes on the descent/);
  assert.equal(ask(1).kick, undefined);
  assert.equal(ask(2).kick, 15);
  const marked = project(course, run, { 15: { kick: true } });
  assert.equal(askCoach(course, run, marked, 2).kick, undefined);
  assert.deepEqual(run, before);
});

test('coach remembers a passing opportunity and the corresponding hill on the previous lap', () => {
  const { run: pass } = race(course, 1, 'classic', 16);
  const lead = course.legs[16].before - pass.seconds;
  assert.ok(lead > 0);
  assert.ok(lead - pass.history.at(-1).saved < 0);
  assert.ok(pass.hand.includes('stalk'));
  assert.match(coachLine(course, pass), /You caught him.*Pursuit/);
  const { run: drawn } = race(course,9,'classic',3);
  assert.equal(drawn.hand.indexOf('stalk'),drawn.history.at(-1).slot);
  assert.doesNotMatch(coachLine(course, drawn), /There goes Pursuit/);

  const { run: repeated } = race(course, 2, 'classic', 10);
  assert.equal(course.legs[10].terrain, 'Descent');
  assert.equal(repeated.history[1].energy, 0);
  assert.equal(repeated.energy, 5);
  assert.match(coachLine(course, repeated), /Last lap.*on empty.*5 energy/);

  const { run: poles } = race(course, 1, 'trial', 9, 'hike');
  assert.ok(poles.gear.includes('poles'));
  assert.match(coachLine(course, poles), /Same steeps.*Poles.*leg 11/);
});
