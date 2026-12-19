import test from 'node:test';
import assert from 'node:assert/strict';
import { course, points, metrics } from './riverlands-fixture.mjs';
import { replayAt } from '../lib/trail-replay.js';
import { newRun, play, preview, equip, wager } from '../lib/chase.js';
import { pack, restore } from '../lib/trail-save.js';

test('optional wagers settle once per block, on the previewed leg, and survive reload', () => {
  const goals = new Set();
  let wins = 0, losses = 0;
  for (let i = 1; i <= 16; i++) {
    const seed = Math.imul(i, 2654435761) >>> 0;
    let risk = newRun(seed);
    let safe = newRun(seed);
    for (let i = 0; i < course.legs.length; i++) {
      if (risk.offers.length) {
        assert.deepEqual(risk.offers, safe.offers);
        assert.deepEqual(wager(risk), wager(safe));
        goals.add(wager(risk).goal);
        risk = equip(risk, risk.offers[0], true);
        safe = equip(safe, safe.offers[0]);
      }
      const action = { p: i % 2 ? 0 : 1, slot: i % 4, kick: false };
      const turn = preview(course, risk, action);
      const baseline = preview(course, safe, action);
      const last = i >= 4 && i % 4 === 3;
      const bet = wager(risk, turn);
      assert.equal(wager(safe, baseline), null);
      assert.equal(turn.betMin, last ? (bet.progress >= bet.target ? 6 : -6) : 0);
      assert.equal(baseline.betMin, 0);
      if (last && turn.betMin > 0) wins++;
      if (last && turn.betMin < 0) losses++;
      risk = play(course, risk, action);
      safe = play(course, safe, action);
      assert.equal(risk.history.at(-1).split, turn.split);
      assert.deepEqual(risk.hand, safe.hand);
      const loaded = restore(course, JSON.parse(JSON.stringify(pack(risk))));
      assert.deepEqual(loaded, risk);
      risk = loaded;
    }
  }
  assert.equal(goals.size, 8);
  assert.ok(wins && losses);
  assert.equal(wins + losses, 80);
});

test('saves replay choices and ignore injected times or invalid actions', () => {
  const s = play(course, newRun(24), { p: 2, slot: 0 });
  const data = pack(s);
  assert.deepEqual(restore(course, { ...data, seconds: -1, energy: 999 }), s);
  for (const bad of [null, {}, { ...data, moves: [null] },
    { ...data, moves: [[1,-1,false]] }, { ...data, moves: [[0,0,true]] },
    { ...data, moves: Array(25).fill([1,0,false]) }]) {
    assert.equal(restore(course, bad), null);
  }
});

test('a seed fixes the deal and gear choices without changing the GPX timeline', () => {
  let fast = newRun(804), slow = newRun(804);
  for (const leg of course.legs) {
    if (fast.offers.length) {
      assert.deepEqual(fast.offers, slow.offers);
      fast = equip(fast, fast.offers[1]);
      slow = equip(slow, slow.offers[1]);
    }
    fast = play(course, fast, { p: fast.energy >= 5 ? 2 : 0, slot: 1 });
    slow = play(course, slow, { p: 0, slot: 2 });
    for (const s of [fast, slow]) {
      assert.equal(s.seconds + s.history.reduce((a, v) => a + v.saved, 0), leg.after);
    }
  }
  assert.notEqual(fast.seconds, slow.seconds);
  assert.equal(course.elapsed, 91104);
});

test('replay locates every watch sample and every simulated leg boundary', () => {
  let run = newRun(52);
  for (const leg of course.legs) {
    if (run.offers.length) run = equip(run,run.offers[0]);
    run = play(course,run,{ p:0, slot:0 });
  }
  const locate = seconds => replayAt(points,metrics,course,run,seconds);
  for (const point of points) {
    const { ghost } = locate((point.time - course.start) / 1000);
    assert.equal(ghost.lat,point.lat);
    assert.equal(ghost.lon,point.lon);
  }
  let t = 0;
  for (const [i,leg] of course.legs.entries()) {
    const { player } = locate(t);
    assert.equal(player.index,i);
    assert.equal(player.lat,points[leg.a].lat);
    assert.equal(player.lon,points[leg.a].lon);
    t += run.history[i].split;
  }
  const end = locate(Math.max(course.elapsed,run.seconds)+1);
  for (const marker of [end.ghost,end.player]) {
    assert.equal(marker.done,true);
    assert.equal(marker.miles,course.miles);
  }
});
