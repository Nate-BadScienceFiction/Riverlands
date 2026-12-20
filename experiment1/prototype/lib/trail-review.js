import { FULL, play, preview, useProblem } from './chase.js';
import { pack, restore } from './trail-save.js';

// Consumables resolve in engine order regardless of click order.
export function sameDecision(a,b) {
  return a.p===b.p && a.id===b.id && a.kick===b.kick &&
    a.use.length===b.use.length && a.use.every(id=>b.use.includes(id));
}

// All four finishing legs follow the final equipment decision. Replaying the
// prefix therefore restores the exact hand, shuffle stream, bet and loadout.
export function rewind(course, result, index) {
  const data = pack(result);
  return restore(course,{...data,pins:null,moves:data.moves.slice(0,index)});
}

function options(s, leg, p) {
  let sets = [[]];
  for (const id of s.gear) {
    if (!useProblem(s,leg,p,id)) sets = sets.concat(sets.map(use => [...use,id]));
  }
  return sets;
}

// Prefer the shortest repair. Bound each layer *before* dealing the next hand.
// Rank only on visible consequences and keep different resources and discards
// in contention. An unmatched card can be part of a winning line.
export function comeback(course, result, limit = 4) {
  const end = course.legs.length;
  if (result.history.length !== end || result.seconds <= course.elapsed) return null;
  for (let depth=1; depth<=Math.min(4,limit); depth++) {
    const index = end-depth;
    const start = rewind(course,result,index);
    if (!start || start.offers.length) continue;
    let states = [start];
    for (let i=index; i<end; i++) {
      const moves = [];
      for (const s of states) {
        for (let p=0; p<3; p++) {
          for (const use of options(s,course.legs[i],p)) {
            for (const slot of s.hand.keys()) {
              for (const kick of s.sparks === FULL ? [false,true] : [false]) {
                const t = preview(course,s,{ p,use,slot,kick });
                if (!t || t.energy < 0) continue;
                const seconds = s.seconds+t.split;
                if (i === end-1 && seconds >= course.elapsed) continue;
                const reserve = i === end-1 ? 0 : 110*Math.min(5,t.energy) +
                  195*t.sparks + 180*Number(t.prepared) - 100*use.length;
                moves.push({s,t,score:seconds-reserve});
              }
            }
          }
        }
      }
      moves.sort((a,b) => a.score-b.score);
      states = moves.slice(0,i === end-1 ? 1 : 128).map(({s,t}) => play(course,s,t));
    }
    if (!states.length) continue;
    const check = restore(course,pack(states[0]));
    if (!check || check.seconds >= course.elapsed || check.seconds !== states[0].seconds) continue;
    const changed = check.history.findIndex((turn,i) => !sameDecision(turn,result.history[i]));
    if (changed >= index) return { index:changed, alternative:check };
  }
  return null;
}
