import { newRun, play, equip } from './chase.js';
import { retainPins } from './trail-plan.js';

const key = 'riverlands:ghost:v1';
export function dailySeed() {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', month: '2-digit', day: '2-digit', year: 'numeric'
  });
  const [month, day, year] = fmt.format(new Date()).split('/');
  return Number(year + month + day);
}

// Persist only the deal and decisions. Re-run them against the course on
// restore so we never accept stored HTML, resource balances or split times.
export function pack(s) {
  return { seed:s.seed, rules:s.rules, gear:s.owned ?? s.gear, loads:s.loads, bets:s.bets,
    pins:s.pins, moves:s.history.map(t => [t.p, t.slot, t.kick, t.use]) };
}

export function restore(course, data) {
  if (!data || !Number.isInteger(data.seed) || !Array.isArray(data.gear) ||
      !Array.isArray(data.moves) || data.moves.length > course.legs.length) return null;
  try {
    if (data.rules != null && !['classic','trial'].includes(data.rules)) return null;
    let s = newRun(data.seed,data.rules);
    for (const [p, slot, kick, use] of data.moves) {
      s = play(course, s, { p, slot, kick, use });
      const n = s.bets.length;
      if (s.offers.length && n < data.gear.length) s = equip(s,data.gear[n],data.bets?.[n] === true,data.loads?.[n]);
    }
    if (data.pins) s.pins = retainPins(s,data.pins);
    return s;
  } catch { return null; }
}

export function loadGame(course) {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  const complete = data => {
    const s = restore(course, data);
    return s?.history.length === course.legs.length ? s : null;
  };
  const last = restore(course, saved?.last);
  const daily = complete(saved?.daily);
  return { last, best: complete(saved?.best), daily: daily?.seed === dailySeed() ? daily : null };
}

export function saveGame({ last, best, daily }) {
  try {
    localStorage.setItem(key, JSON.stringify({
      last: pack(last), best: best && pack(best), daily: daily && pack(daily)
    }));
    return true;
  } catch { return false; }
}
