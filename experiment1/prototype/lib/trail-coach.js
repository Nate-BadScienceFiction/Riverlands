import { cards, FULL, kickValue, pace, wager } from './chase.js';

const key = 'riverlands:coach';

export function coachEnabled() {
  try { return localStorage.getItem(key) !== 'off'; }
  catch { return true; }
}

export function setCoach(enabled) {
  try { localStorage.setItem(key, enabled ? 'on' : 'off'); }
  catch { /* Keep the switch working for this visit. */ }
}

function duration(seconds) {
  const s = Math.abs(seconds);
  return Math.floor(s / 60) + 'm ' + String(s % 60).padStart(2, '0') + 's';
}

// Read the same preview the player sees. No knowledge of future draws or
// guesswork about why the recorded runner slowed down.
export function coachLine(course, run, best, action = null) {
  const i = run.history.length;
  const leg = course.legs[i];
  const next = course.legs[i+1];
  const last = run.history.at(-1);
  if (!leg) {
    const gap = course.elapsed - run.seconds;
    if (!gap) return 'A dead heat. We ran all that way to tie a watch.';
    if (gap > 0) return 'Beat the watch by '+duration(gap)+'. I owe you a stack of blueberry pancakes.';
    return '';
  }
  const lead = leg.before - run.seconds;
  const pursuit = run.hand.indexOf('stalk');
  if (!action && last && lead > 0 && lead-last.saved < 0 && pursuit>=0 && pursuit!==last.slot)
    return 'You caught him. There goes Pursuit.';
  if (run.offers.length) {
    if (run.rules === 'trial' && i===16) {
      const arrival = run.history[9].energy;
      return 'You reached the drop on leg 11 with '+arrival+' energy. Same hills on 18–19. What are you carrying into the dark?';
    }
    if (last.betMin > 0) return 'Six minutes in the bank. You can sit the next wager out and keep ’em.';
    if (last.betMin < 0) return 'That wager cost six minutes. Take the gear either way. It’s yours.';
    if (i===4) return run.rules==='trial'?'Remember the steeps into that downhill? Same deal on legs 10 and 11. Different gear.':'Gear stays with you. That little checkbox puts six minutes on the next four legs.';
    if (leg.night) return 'Here comes the night shift. Check the moon marks before you pick your gear.';
    return 'Take a peek in your pack. Which bit of gear works with the cards you kept?';
  }

  if (!action && leg.terrain === 'Descent' && i >= 8) {
    const then = run.history[i-9]?.energy;
    if (then === 0) return 'Last lap you hit this downhill on empty. '+(run.energy ? 'This time you’ve got '+run.energy+' energy.' : 'Sound familiar?');
  }
  if (!action && i === 1) return 'See the drop after these steeps? How much fuel do you want at the top?';
  if (!action && i === 9 && run.gear.includes('poles') && run.rules === 'trial')
    return 'Same steeps. This time you brought Poles. Check what they set up for leg 11.';
  const bet = wager(run);
  const full = run.sparks === FULL;
  if (action) {
    const turn = action.turn;
    if (turn?.energy < 0) return 'Short by '+(-turn.energy)+' energy. Try Hike or a card that pays you back this leg.';
    if (turn?.betMin < 0) return 'That costs you the wager. The forecast already includes the six minutes.';
    if (turn?.betMin > 0) return 'That locks in the wager. Six minutes saved, already in the forecast.';
    if (full && bet?.hold) return 'You promised three sparks. A kick spends all three before the card pays out.';
    if (action.kick) {
      const saved = kickValue(leg,run);
      return 'Kick saves '+saved+' min here.'+(turn?.match ? ' Your match starts the next charge.' : ' It spends all three sparks.');
    }
    if (turn && !turn.match) {
      const item = cards[turn.id];
      return item.name+' needs “'+item.hit+'”. A miss saves just a minute and earns no spark.';
    }
    if (full && turn?.match) return 'Three sparks is the limit. A match can’t squeeze in a fourth.';
    if (turn?.sparks === FULL) return next ? 'That fills your sparks. You can kick on the next leg.' : 'Those sparks arrive after the last kick window.';
    if (action.p === 0 && run.hand.includes('attack') && next && turn?.id !== 'attack')
      return 'Hike now and Breakaway matches a Surge next leg. Check you’ll have the energy.';
    if (!next && turn) return 'Last one. Check your projected gap. You need to be ahead when the watch stops.';
    if (i < 8 && (!best || !i)) {
      if (action.p === 0) return 'Hike restores three energy, up to nine. Cheap on climbs, pricey downhill.';
      if (action.p === 2) {
        const surge = pace(leg,2,run);
        return 'Surge buys '+surge.minutes+' min for '+(-surge.energy)+' energy here. Check what’s left.';
      }
      if (turn?.match) return cards[turn.id].name+' saves '+turn.cardMin+' min and earns a spark. Three sparks buy a kick.';
      return 'Run uses the base time. Your card and gear can still shave minutes off it.';
    }
  }

  if (i === 0) return 'You got this! There’s my one cliché. Hike banks energy. Surge spends it.';
  if (leg.stopped >= 1800) return 'The watch logged '+duration(leg.stopped)+' below moving speed here. That’s an opening.';
  if (bet?.hold && full) return 'Hang on to those sparks if you want all three when the wager ends.';
  if (!next) return 'Last leg. Any energy you carry past the line is just extra luggage.';
  if (best && leg.number === 1 && !action) {
    const diff = best.history.slice(0,i).reduce((sum,t)=>sum+t.split,0) - run.seconds;
    return diff ? 'You’re '+duration(diff)+(diff>0?' ahead of':' behind')+' your best run at this point.' :
      'Right on your best run’s split. Same patch of trail, same second.';
  }
  if (full && !action?.kick) {
    if (i===13 || i===14) return 'Full sparks. Take a look at the ground between here and camp.';
    const now = kickValue(leg,run), later = kickValue(next,run);
    if (later > now) return 'Kick now for '+now+' min, or hold out for '+later+' on the next leg. Your call.';
    return 'Three sparks! Kick saves '+now+' min here. Spend them before a match to start charging again.';
  }
  if (leg.night && !course.legs[i-1].night) return 'Welcome to the night shift. See that moon? Two extra minutes in the game clock.';
  if (lead > 0 && lead-last.saved <= 0) return 'There goes the ghost in the rearview. How much energy did that pass leave you?';
  if (lead < 0 && lead-last.saved > 0) return 'There goes the lead. Easy now. One split doesn’t decide the race.';
  if (run.energy <= 1 && i < 8) return 'Running on fumes already? Hike puts three energy back in the tank.';
  if (i < 8 && next.terrain === 'Descent' && run.hand.includes('gravity'))
    return 'Downhill coming. I’d keep Gravity in my pocket for that one.';
  if (i < 8 && run.last === 0 && run.hand.includes('attack'))
    return 'That hike set up Breakaway. Try Surge to see what it’s worth.';
  return '';
}

export function planRemark(steps, previous = []) {
  const now = steps[0];
  if (now?.pin.id==='attack' && now.miss && steps.length>1 && now.state?.last!==0)
    return 'Breakaway’s a second move. What are you saving it for?';
  for (const step of steps) {
    if (step.pin.id !== 'attack' || step.pin.p !== 2) continue;
    const before = previous.find(v => v.i === step.i && v.pin.id === 'attack');
    if (step.turn?.match && before && (before.miss || before.problems.length))
      return 'There it is. You’ve got the legs for that '+(step.leg.terrain === 'Descent' ? 'downhill' : 'Surge')+' now.';
    if (step.miss) return 'What pace were you planning to come off that hill at?';
  }
  return '';
}

export function askCoach(course, run, steps, level) {
  const i = run.history.length;
  if (i >= 13 && i <= 15 && !steps.find(v => v.i === 15)?.pin.kick) {
    const extra = kickValue(course.legs[15],run)-kickValue(course.legs[13],run);
    if (!level) return { text:'Look down the trail to leg 16. Where’s the fastest ground?' };
    if (level === 1) return { text:'Kick buys '+extra+' more minutes on the descent than on the steeps. Can you arrive with three sparks?' };
    return { text:'Want to mark the downhill? You’ll still need three sparks when you get there.', kick:15 };
  }
  const attack = planRemark(steps);
  if (attack && !level) return { text:attack };
  const issue = steps.find(v => v.problems.length || v.miss);
  if (issue?.pin.id === 'attack' && issue.miss)
    return { text:'Breakaway wants a Hike immediately before a Surge. A miss is legal. Coming up short on energy isn’t.' };
  if (issue?.problems.length) return { text:'Leg '+(issue.i+1)+' · '+issue.problems.join('. ')+'. Check what pays out before the pace cost.' };
  const turn = steps[0]?.turn;
  const tip = turn && coachLine(course,run,null,{...turn,turn});
  return { text:tip || (run.offers.length ? 'Try your pack against the next four hills before you leave camp.' :
    'Tap a hill ahead. Pin what you’d like to do there, then work back to this one.') };
}
