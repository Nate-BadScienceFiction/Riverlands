import assert from 'node:assert/strict';
import test from 'node:test';
import { points, metrics, course } from './riverlands-fixture.mjs';
import { M_TO_MI, M_TO_FT } from '../lib/gpx.js';
import { buildCourse, LEGS_PER_LOOP } from '../lib/course.js';
import {
  cards, gear, newRun, preview, play, equip, MAX_ENERGY, FULL, PACES
} from '../lib/chase.js';

const sum = (items, field) => items.reduce((total, item) => total + item[field], 0);
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6,
  `Expected ${actual} near ${expected}`);

function legalMoves(state) {
  const moves = [];
  for (let slot = 0; slot < state.hand.length; slot++) {
    for (let p = 0; p < PACES.length; p++) {
      for (const kick of [false, true]) {
        const action = { slot, p, kick };
        const outcome = preview(course, state, action);
        if (outcome && outcome.energy >= 0) {
          assert.ok(outcome.split >= 0);
          assert.ok(outcome.energy <= MAX_ENERGY);
          assert.ok(outcome.sparks >= 0 && outcome.sparks <= FULL);
          moves.push({ action, outcome });
        }
      }
    }
  }
  return moves;
}

test('course preserves all GPX legs, clocks, ascent and low-speed intervals', () => {
  assert.equal(points.length, 13126);
  assert.equal(course.legs.length, metrics.loops.length * LEGS_PER_LOOP);
  assert.equal(course.legs.length, 24);
  assert.equal(course.legs[0].a, 0);
  assert.equal(course.legs.at(-1).b, points.length - 1);
  const originalPoints = JSON.stringify(points);
  const originalMetrics = JSON.stringify(metrics);
  assert.deepEqual(buildCourse(points, metrics), course);
  assert.equal(JSON.stringify(points), originalPoints);
  assert.equal(JSON.stringify(metrics), originalMetrics);

  let ref = metrics.smoothEle[0];
  for (const [i, leg] of course.legs.entries()) {
    const loop = metrics.loops[Math.floor(i / LEGS_PER_LOOP)];
    assert.equal(leg.loop, loop.idx + 1);
    assert.equal(leg.number, i % LEGS_PER_LOOP + 1);
    if (leg.number === 1) assert.equal(leg.a, loop.startIdx);
    if (leg.number === LEGS_PER_LOOP) assert.equal(leg.b, loop.endIdx);
    if (i > 0) {
      assert.equal(leg.a, course.legs[i - 1].b);
      assert.equal(leg.before, course.legs[i - 1].after);
    }
    assert.ok(leg.b > leg.a);
    close(leg.from, metrics.cumDist[leg.a] * M_TO_MI);
    close(leg.to, metrics.cumDist[leg.b] * M_TO_MI);
    const segments = points.slice(leg.a + 1, leg.b + 1);
    assert.equal(leg.split, sum(segments, 'segDt'));
    assert.equal(leg.stopped, sum(segments.filter(p => p.speed < 0.4), 'segDt'));
    assert.equal(leg.before, (points[leg.a].time - points[0].time) / 1000);
    assert.equal(leg.after, (points[leg.b].time - points[0].time) / 1000);

    let gain = 0;
    for (let j = leg.a + 1; j <= leg.b; j++) {
      const elevation = metrics.smoothEle[j];
      if (elevation - ref >= 1) {
        gain += elevation - ref;
        ref = elevation;
      } else if (elevation < ref) ref = elevation;
    }
    close(leg.climb, gain * M_TO_FT);
    const midpoint = (+points[leg.a].time + +points[leg.b].time) / 2;
    assert.equal(leg.night, midpoint >= course.sunset && midpoint < course.sunrise);
    assert.ok(leg.steepShare >= 0 && leg.steepShare <= 1);
  }
  close(course.miles, metrics.totals.distMi);
  close(sum(course.legs, 'climb'), metrics.elevation.gainSmoothFt);
  assert.equal(sum(course.legs, 'split'), course.elapsed);
  assert.equal(course.elapsed, metrics.totals.elapsedSec);
  assert.equal(sum(course.legs, 'stopped'), metrics.totals.stoppedSec);
  assert.ok(course.legs.some(leg => leg.night));
  assert.ok(course.legs.some(leg => !leg.night));
});

test('seeded deals and invalid actions', () => {
  const state = newRun(529);
  assert.deepEqual(state, newRun(529));
  const differentDeals = new Set(Array.from({ length: 20 }, (_, seed) =>
    JSON.stringify(newRun(seed).hand)));
  assert.ok(differentDeals.size > 1);
  for (const action of [
    { slot: -1, p: 0 }, { slot: state.hand.length, p: 0 }, { slot: 0.5, p: 0 },
    { slot: 0, p: -1 }, { slot: 0, p: PACES.length }, { slot: 0, p: 0.5 },
    { slot: 0, p: 0, kick: true }
  ]) {
    assert.equal(preview(course, state, action), null);
    assert.throws(() => play(course, state, action));
  }
  assert.throws(() => equip(state, 'poles'));

  const depleted = { ...state, energy: 0 };
  const unavailable = { slot: 0, p: 2, kick: false };
  assert.ok(preview(course, depleted, unavailable).energy < 0);
  assert.throws(() => play(course, depleted, unavailable));
});

test('matching, missing and spending a full kick', () => {
  const state = { ...newRun(42), hand: ['snack'], energy: 5 };
  const hit = preview(course, state, { slot: 0, p: 0, kick: false });
  const miss = preview(course, state, { slot: 0, p: 1, kick: false });
  assert.equal(hit.match, true);
  assert.equal(miss.match, false);
  assert.ok(hit.cardMin > miss.cardMin);
  assert.ok(hit.sparks > miss.sparks);

  const charged = { ...state, sparks: FULL };
  const normal = preview(course, charged, { slot: 0, p: 0, kick: false });
  const kick = preview(course, charged, { slot: 0, p: 0, kick: true });
  assert.equal(normal.sparks, FULL);
  assert.ok(kick.sparks < normal.sparks);
  assert.ok(kick.kickMin > 0);
  assert.ok(kick.split < normal.split);
});

test('gear changes previewed outcomes and unavailable offers block moves', () => {
  const state = newRun(58);
  const camp = { ...state, offers: ['poles', 'flask'] };
  const before = structuredClone(camp);
  const action = { slot: 0, p: 0, kick: false };
  assert.equal(preview(course, camp, action), null);
  assert.throws(() => play(course, camp, action));
  assert.throws(() => equip(camp, 'shoes'));
  const equipped = equip(camp, 'poles');
  assert.deepEqual(camp, before);
  assert.ok(equipped.gear.includes('poles'));
  assert.equal(equipped.offers.length, 0);
  assert.ok(preview(course, equipped, action).split < preview(course, state, action).split);
});

test('complete seeded runs always permit a legal move and replay exactly', () => {
  for (const seed of [0, 1, 42, 2026, 4294967295]) {
    let state = newRun(seed);
    const operations = [];
    const snapshots = [structuredClone(state)];
    while (state.history.length < course.legs.length) {
      const before = structuredClone(state);
      if (state.offers.length) {
        assert.equal(preview(course, state, { slot: 0, p: 0 }), null);
        assert.equal(new Set(state.offers).size, state.offers.length);
        assert.ok(state.offers.every(id => id in gear && !state.gear.includes(id)));
        const id = state.offers[(seed + state.history.length) % state.offers.length];
        operations.push({ id });
        const next = equip(state, id);
        assert.deepEqual(state, before);
        state = next;
      } else {
        const moves = legalMoves(state);
        assert.ok(moves.length > 0, `No legal move: seed ${seed}, leg ${state.history.length + 1}`);
        assert.deepEqual(state, before);
        const { action, outcome } = moves[(seed + state.history.length * 7) % moves.length];
        operations.push({ action });
        const next = play(course, state, action);
        assert.deepEqual(state, before);
        assert.deepEqual(next.history.at(-1), outcome);
        assert.equal(next.seconds, state.seconds + outcome.split);
        assert.equal(next.energy, outcome.energy);
        assert.equal(next.sparks, outcome.sparks);
        assert.equal(next.last, action.p);
        assert.ok(outcome.split >= 0);
        assert.ok(next.energy >= 0 && next.energy <= MAX_ENERGY);
        assert.ok(next.sparks >= 0 && next.sparks <= FULL);
        const deck = [...next.hand, ...next.deck, ...next.discard];
        assert.deepEqual(deck.sort(), Object.keys(cards).sort());
        state = next;
      }
      snapshots.push(structuredClone(state));
    }
    assert.equal(state.history.length, course.legs.length);
    assert.equal(state.seconds, sum(state.history, 'split'));
    assert.equal(state.offers.length, 0);
    assert.ok(state.gear.length > 0);
    assert.equal(preview(course, state, { slot: 0, p: 0 }), null);
    assert.throws(() => play(course, state, { slot: 0, p: 0 }));

    let replay = newRun(seed);
    for (const [i, operation] of operations.entries()) {
      replay = operation.action ? play(course, replay, operation.action) : equip(replay, operation.id);
      assert.deepEqual(replay, snapshots[i + 1]);
    }
    assert.deepEqual(replay, state);
  }
});
