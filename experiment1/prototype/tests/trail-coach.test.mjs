import assert from 'node:assert/strict';
import test from 'node:test';
import { course } from './riverlands-fixture.mjs';
import { newRun, play, equip, preview, wager } from '../lib/chase.js';
import { coachLine } from '../lib/trail-coach.js';

function raceTo(n, seed = 23) {
  let run = newRun(seed);
  while (run.history.length < n) {
    run = play(course,run,{p:0,slot:0});
    if (run.offers.length) run = equip(run,run.offers[0],true);
  }
  return run;
}

function advice(run, p, kick = false) {
  const action = {slot:0,p,kick};
  return coachLine(course,run,null,{...action,turn:preview(course,run,action)});
}

test('opening, pace explanations and forecast use the actual move', () => {
  const s = newRun(23);
  const before = structuredClone(s);
  assert.match(coachLine(course,s), /You got this!/);
  assert.match(advice(s,0), /Hike restores/);
  assert.match(advice(s,1), /Summit bid saves 8 min/);
  assert.match(advice(s,2), /5 min for 5 energy/);
  assert.match(advice({...s,energy:1},2), /Short by 4 energy/);
  assert.deepEqual(s,before);
});

test('wager warning takes priority over suggesting a kick', () => {
  const s = raceTo(4);
  s.sparks = 3;
  for (let i=1; i<=100 && !wager(s).hold; i++) s.seed = i * 7919;
  assert.equal(wager(s).hold,true);
  assert.match(advice(s,0,true), /promised three sparks/);
  s.bets[0] = false;
  assert.match(advice(s,0,true), /Kick saves/);
});

test('coach compares the same boundary, and calls out measured low-speed time', () => {
  const best = raceTo(24);
  const s = raceTo(8);
  assert.match(coachLine(course,s,best), /Right on/);
  assert.match(coachLine(course,{...s,seconds:s.seconds+75},best), /1m 15s behind/);
  assert.match(coachLine(course,{...s,seconds:s.seconds-75},best), /1m 15s ahead/);
  const i = course.legs.findIndex(l=>l.stopped>=1800);
  const stopped = course.legs[i].stopped;
  assert.ok(coachLine(course,raceTo(i)).includes(Math.floor(stopped/60)+'m '+String(stopped%60).padStart(2,'0')+'s'));
  for (let n=1;n<=24;n++) assert.doesNotMatch(coachLine(course,raceTo(n)),/You got this!/);
});
