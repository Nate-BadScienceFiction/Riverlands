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
    const missed = run.history.find(t => !t.match);
    if (missed) return 'Want another crack? Look at leg '+(run.history.indexOf(missed)+1)+'. That card only saved a minute.';
    return 'Every card matched. Try changing where you spend those kicks on the rematch.';
  }
  if (run.offers.length) {
    if (last.betMin > 0) return 'Six minutes in the bank. You can sit the next wager out and keep ’em.';
    if (last.betMin < 0) return 'That wager cost six minutes. Take the gear either way. It’s yours.';
    if (run.gear.length === 0) return 'Gear stays with you. That little checkbox puts six minutes on the next four legs.';
    if (leg.night) return 'Here comes the night shift. Check the moon marks before you pick your gear.';
    return 'Take a peek in your pack. Which bit of gear works with the cards you kept?';
  }

  const lead = leg.before - run.seconds;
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
    const now = kickValue(leg,run), later = kickValue(next,run);
    if (later > now) return 'Kick now for '+now+' min, or hold out for '+later+' on the next leg. Your call.';
    return 'Three sparks! Kick saves '+now+' min here. Spend them before a match to start charging again.';
  }
  if (leg.night && !course.legs[i-1].night) return 'Welcome to the night shift. See that moon? Two extra minutes in the game clock.';
  if (lead > 0 && lead-last.saved <= 0) return 'There goes the ghost in the rearview. How much energy did that pass leave you?';
  if (lead < 0 && lead-last.saved > 0) return 'There goes the lead. Easy now. One split doesn’t decide the race.';
  if (i === 1) return 'Match a card for a spark. Keep the other three cards for the hills ahead.';
  if (run.energy <= 1 && i < 8) return 'Running on fumes already? Hike puts three energy back in the tank.';
  if (i < 8 && next.terrain === 'Descent' && run.hand.includes('gravity'))
    return 'Downhill coming. I’d keep Gravity in my pocket for that one.';
  if (i < 8 && run.last === 0 && run.hand.includes('attack'))
    return 'That hike set up Breakaway. Try Surge to see what it’s worth.';
  return '';
}
