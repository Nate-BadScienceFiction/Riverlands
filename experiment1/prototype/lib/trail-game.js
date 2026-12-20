import { replayPanel, trailProjection } from './trail-replay.js';
import { leadChart } from './trail-recap.js';
import { buildCourse, LEGS_PER_LOOP } from './course.js';
import { cards, kit, trialGear, newRun, wager, preview, play, equip, funding, handicap, FULL, MAX_ENERGY, PACES } from './chase.js';
import { createScene } from './scene.js';
import { createTrailAudio } from './trail-audio.js';
import { badge, icon } from './trail-icons.js';
import { postcard } from './trail-cards.js';
import { cardDrag } from './trail-drag.js';
import { dailySeed, loadGame, saveGame } from './trail-save.js';
import { sixMiles, project, pinLeg, retainPins, actionFor, hillCosts, inspectStep } from './trail-plan.js';
import { rewind, sameDecision } from './trail-review.js';
import { askCoach, planRemark, coachEnabled, coachLine, setCoach } from './trail-coach.js';

const pad = n => String(n).padStart(2, '0');
const clock = s => [Math.floor(s/3600), Math.floor(s/60)%60, s%60].map(pad).join(':');
const short = s => clock(Math.abs(s)).replace(/^00:/, '');
const gap = s => s === 0 ? 'Even' : short(s) + (s > 0 ? ' ahead' : ' behind');
const delta = s => s === 0 ? 'Even split' : (s > 0 ? 'Gain ' : 'Lose ') + short(s);
const tone = s => s === 0 ? '' : s > 0 ? 't-plus' : 't-minus';
const signed = x => x > 0 ? '+' + x : String(x).replace('-', '−');
const timeOfDay = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit'
});
const cut = Date.parse('2026-05-03T06:30:00-04:00');
const medal = (course, s) => s.seconds < 24*3600 ? 'Gold' :
  course.start + s.seconds*1000 < cut ? 'Silver' : s.seconds < course.elapsed ? 'Bronze' : '';
const field = (label, value, css = '') =>
  `<div class="t-field ${css}"><small>${label}</small><b>${value}</b></div>`;
const control = (action, label, mark, css = '') =>
  `<button type="button" data-do="${action}" class="${css}" title="${label}" aria-label="${label}">${icon(mark)}</button>`;
const strip = (label, value) => `<div class="t-pair"><span>${label}</span><b>${value}</b></div>`;
const prize = (c, s) => medal(c, s) || (s.seconds===c.elapsed ? 'Draw' : 'Ghost wins');

function art(item) {
  return `<span class="t-stamp t-${item.icon}">
    <svg viewBox="0 0 160 56" preserveAspectRatio="none" aria-hidden="true">
      <path fill="currentColor" opacity=".23" d="M0 24 15 16 29 20 47 9 78 29 97 24 111 15 127 20 145 11 160 18V56H0Z"/>
      <path fill="currentColor" opacity=".4" d="M0 21 41 38 76 44 104 38 132 26 145 31 160 22V56H0Z"/>
      <path fill="currentColor" opacity=".8" d="M0 38 5 41 10 30 8 30 13 22 18 30H16L21 42 27 34 33 45 40 42 53 49 85 52 112 48 124 43 129 32 134 41 142 28 139 28 146 17 153 28H150L155 39 160 32V56H0Z"/>
    </svg><i>${icon(item.icon)}</i></span>`;
}

export function createChase({ points, metrics, onDashboard, onAbout }) {
  const course = buildCourse(points, metrics);
  const total = course.legs.length;
  const saves = loadGame(course);
  const main = document.getElementById('race-game');
  const content = document.getElementById('race-content');
  const nav = document.getElementById('race-nav');
  const dialog = document.getElementById('race-dialog');
  const announce = text => { document.getElementById('race-announcer').textContent = text; };
  const canvas = document.getElementById('race-art');
  // The game is offline. Fit the local headline typeface to the same
  // space as Impact, including on phones with only a wide system font.
  const lettering = canvas.getContext('2d');
  lettering.font = '900 100px '+getComputedStyle(main).getPropertyValue('--display');
  const width = lettering.measureText('BEAT THE').width;
  main.style.setProperty('--condense',Math.min(1,350/width));
  const titleArt = createScene(canvas, true);
  const stageArt = createScene(canvas);
  const audio = createTrailAudio();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let sound = false, mode = 'home', busy = false, visible = false, stored = true;
  let run = saves.last, record = false;
  let practice = null, editing = 0, planning = false, pins = {}, steps = [];
  let remark = '', hintLevel = 0, requested = null, lastPosition = -1;
  let spoken = false, questioned = null;
  let campPick, active, accept, review, retryIndex, payoff = '';
  const trial = () => run.rules === 'trial';
  const selected = () => pins[editing] || {};
  const name = id => kit(run)[id].name;
  let coaching = coachEnabled();
  const position = () => run?.history.length ?? 0;
  const pending = () => run && position() < total;
  const current = () => course.legs[position()];
  const lead = () => (current()?.before ?? course.elapsed) - run.seconds;
  const fresh = () => crypto.getRandomValues(new Uint32Array(1))[0];
  const sfx = () => control('sound', sound ? 'Mute sound' : 'Enable sound', sound ? 'audio' : 'mute','t-square');

  function header() {
    const home = mode === 'home';
    nav.innerHTML = `<button class="t-logo" data-do="${home ? 'about' : 'home'}" aria-label="${home ? 'About Riverlands' : 'Return home'}">
        ${badge}<span>Riverlands <em>Tribute</em></span></button>
      ${home ? '' : `<div class="t-clocks">
        ${field('You',clock(run.seconds),'t-you')}${field('GPX ghost',clock(current()?.before ?? course.elapsed))}
        ${field('Gap',gap(lead()),tone(lead()))}</div>`}
      <div class="t-tools">
        ${home ? `<button class="t-nav-link" data-do="dashboard">${icon('map')} Race data</button>` :
          control('book','Splits and route','map','t-square') + control('help','How to play','guide','t-square')}
        ${sfx()}
        ${home ? '<button data-do="about" class="t-square" aria-label="About this tribute">?</button>' :
          control('home','Return home','home','t-square')}
      </div>`;
  }

  function home() {
    if (practice?.six) {
      const url = new URL(location.href);
      url.searchParams.delete('six');
      history.replaceState(null,'',url);
    }
    review?.terminate();
    practice = null;
    run = saves.last;
    pins = run?.pins || {};
    payoff = '';
    questioned = null;
    mode = 'home';
    main.className = 't-home';
    header();
    stageArt.hide();
    titleArt.show();

    content.innerHTML = `<section class="t-invite">
        <div class="t-kicker"><i></i> Turner, Maine &nbsp; / &nbsp; May 2–3, 2026</div>
        <h1>Beat the<br><span>Ghost</span></h1>
        <p>Three loops. One real GPS track.<br>Play your cards to outrun the recording.</p>
        <div class="t-row">
          <button data-do="six" class="t-primary">${icon('play')}Six Miles to Go</button>
          <button data-do="play" class="t-outline">${pending() ? 'Resume · leg '+(position()+1) : 'Full race'}</button>
        </div>
        <div class="t-row t-deals">
          ${pending() ? '<button data-do="fresh">Full race</button>' : ''}
          <button data-do="trial">${icon('pack')}Pack trial</button>
          <button data-do="daily">${icon('flag')}Daily deal${saves.daily ? ' · '+clock(saves.daily.seconds) : ''}</button>
          <button data-do="help">${icon('guide')}How to play</button>
          ${run && !pending() ? '<button data-do="results">Last results</button>' : ''}
        </div>
      </section>
      <footer class="t-footer">
        ${field('Recorded distance',course.miles.toFixed(2)+' mi')}
        ${field('Smoothed ascent',Math.round(metrics.elevation.gainSmoothFt).toLocaleString('en-US')+' ft')}
        ${field('GPX ghost',clock(course.elapsed))}
        ${field('Your best',saves.best ? clock(saves.best.seconds) : '––:––:––','t-you')}
        <a href="data/Riverlands.gpx" download>GPX ↓</a>
      </footer>`;
  }

  function save() {
    if (practice) return;
    saves.last = run;
    if (!pending()) {
      record = !saves.best || run.seconds < saves.best.seconds;
      if (record) saves.best = run;
      if (!trial() && run.seed === dailySeed() && (!saves.daily || run.seconds < saves.daily.seconds)) saves.daily = run;
    }
    stored = saveGame(saves);
  }

  function start(seed, rules) {
    practice = null;
    lastPosition = -1;
    run = newRun(seed,rules);
    record = false;
    save();
    audio.play('start');
    board();
  }
  function practiceFrom(start, original = null, six = false) {
    practice = { start, original, six, best:original };
    run = start;
    retry();
  }

  function retry() {
    if (!pending() && (!practice.best || run.seconds < practice.best.seconds)) practice.best = run;
    run = practice.start;
    lastPosition = -1;
    record = false;
    payoff = '';
    questioned = null;
    audio.play('start');
    board();
  }

  function resume() {
    if (pending()) board();
    else start(fresh());
  }

  function backdrop() {
    const scout = main.classList.contains('is-scouting');
    const l = scout ? course.legs[editing] : current();
    const t = course.start + 500 * (l ? l.before + l.after : 2 * course.elapsed);
    const edge = 80*60000;
    const mood = Math.abs(t - course.sunrise) < edge || t < course.dawn + edge ?
      'sunrise' : Math.abs(t-course.sunset) < edge ? 'dusk' : l?.night ? 'night' : 'day';
    titleArt.hide();
    if (!scout && mode!=='race') stageArt.preview(1,false,false);
    stageArt.show({ mood, gap:lead(), variant:l?.number ?? 8, mode:scout?'scout':mode,
      terrain:scout || mode==='race' ? l.terrain : null, last:position()===total-1 });
  }

  // Use the same smoothed elevations and cumulative distances as the dashboard.
  function profile(l) {
    let d = '';
    const { minM, maxM } = metrics.elevation;
    for (let i=l.a; i<=l.b; i++) {
      const x = (metrics.cumDist[i]-metrics.cumDist[l.a])/(metrics.cumDist[l.b]-metrics.cumDist[l.a]);
      const y = (metrics.smoothEle[i]-minM)/(maxM-minM);
      d += 'L'+(x*200).toFixed(1)+' '+(33-y*31).toFixed(1);
    }
    return `<svg viewBox="0 0 200 34" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 34${d}L200 34Z" fill="currentColor" opacity=".28"/>
      <path d="M${d.slice(1)}" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
  }

  const profiles = course.legs.map(profile);
  const describe = pin => [PACES[pin.p],cards[pin.id]?.name,pin.kick && 'Kick',...(pin.use || []).map(name)].filter(Boolean).join(' · ');
  const resources = t => t.energy+' energy · '+t.sparks+(t.sparks===1?' spark':' sparks');
  function terrainOffer(step) {
    const {surge,kick,base} = hillCosts(step);
    return `<span class="t-offer">${base?'Base · ':''}Surge costs ${surge} energy<br>Kick saves ${kick} min</span>
      <span class="t-brief">${base?'Base · ':''}Surge ${surge}${icon('bolt')}<em class="trail-sr"> energy</em> · Kick ${kick}m</span>`;
  }

  function route() {
    const first = Math.min(Math.max(0,position()-1),total-LEGS_PER_LOOP);
    return `<nav class="t-route t-wrap" aria-label="Elevation · plan up to four legs">
      ${course.legs.slice(first,first+LEGS_PER_LOOP).map((l,j) => {
        const i = first+j, step = steps.find(v => v.i===i);
        const flag = step?.problems.length ? '!' : step?.miss ? 'Miss' : '';
        const label = step ? describe(step.pin) : '';
        const here = i===position();
        return `<button data-do="${step?'hill-'+i:'split-'+i}" class="${i<position()?'past':here?'here':''} ${step?'editable':''} ${flag?'problem':''}"
          aria-label="Leg ${i+1} · ${l.terrain}${l.night?' · night':''} · ${step?'Plan '+label+' '+flag:'Splits'}" ${step?'aria-pressed="'+(i===editing)+'"':''} ${here?'aria-current="step"':''}>
          ${profiles[i]}<span><b>${i+1}</b><small>${l.terrain}</small>${l.night && step?icon('moon'):''}${flag?'<i>'+flag+'</i>':label && !here?'<i>◆</i>':''}</span>
        </button>`;
      }).join('')}
      <button class="t-plan-toggle" data-do="plan" aria-expanded="${planning}" aria-label="${planning?'Close plan':'Plan up to four legs'}">
        ${icon(planning?'close':'flag')}${planning?'Close':'Plan'}
      </button>
    </nav>`;
  }

  function ribbon() {
    if (!planning) return '';
    return `<div class="t-plan t-wrap" aria-label="Pinned legs">
      ${steps.map(step => {
        const {i,leg,pin,turn,gap:diff,wait,miss,problems,shortfall} = step;
        const play = describe(pin);
        return `<button data-do="hill-${i}" aria-pressed="${editing===i}">
          <b>${i+1} · ${leg.terrain} ${leg.night?'☾':''}</b>
          ${play ? `<span>${play}</span>` : `<strong class="t-sketch">${editing===i?'Pick pace':'Plan →'}</strong>${terrainOffer(step)}`}
          ${turn ? `<span class="t-resources">${resources(turn)}</span><strong class="${tone(diff)}">${gap(diff)}</strong>` :
            shortfall?`<small>${shortfall.energy} energy short${shortfall.cell?' · Cell +1':''}</small>`:
            problems.length?`<small>${problems.join(' · ')}</small>`:
            play?`<span>${wait || (pin.p==null?'Pick pace':'Pick card')}</span>`:''}
          ${miss?'<small>Miss · '+cards[pin.id].hit+'</small>':''}
          ${!turn && !miss && pin.id?'<span class="t-requirement">'+cards[pin.id].hit+'</span>':''}
          ${!turn && pin.kick && wait?'<span>3 sparks at start</span>':''}
        </button>`;
      }).join('')}
    </div>`;
  }

  // The sign on the trail is a shortcut into the same plan as the profile.
  function trailSign() {
    const next = steps[1];
    if (!next || planning) return '';
    const {leg,i,turn,pin,shortfall,miss} = next;
    const {surge,kick,base} = hillCosts(next);
    const status = shortfall ? shortfall.energy+' energy short' : miss ? 'Miss · '+cards[pin.id].hit :
      next.problems[0] || (turn ? gap(next.gap) : describe(pin));
    const offer = (base?'Base · ':'')+'Surge '+surge+' energy · Kick '+kick+' minutes';
    return `<button data-do="scout" class="t-sign${miss || next.problems.length ?' warned':''}"
      aria-label="Scout leg ${i+1} · ${leg.terrain} · ${status || offer}">
      <span>${status?'Plan':'Next'} · ${i+1}</span>
      <b>${leg.terrain} ${icon('right')}</b>
      <small>${status || (base?'Base · ':'')+'Surge '+surge+icon('bolt')+' · Kick '+kick+'m'}</small>
    </button>`;
  }

  function hero() {
    const scout = editing!==position() || mode==='camp';
    const l = course.legs[editing];
    const last = run.history.at(-1);
    const splits = scout || (practice && position()===practice.start.history.length) ? '' : last ? `<button class="t-last${payoff?' t-payoff':''}" data-do="split-${position()-1}" title="Review leg ${position()}">
      ${payoff || PACES[last.p]+' · '+cards[last.id].name}<b class="${tone(last.saved)}">${delta(last.saved)}</b></button>` : '';
    const label = scout ? 'Scouting' : practice ? practice.six?'Six Miles to Go':'Practice' :
      (trial()?'Pack · ':'')+'Loop '+l.loop+' / 3';
    return `<section class="t-sky" data-view="${editing}" data-terrain="${l.terrain}"><div class="t-wrap">
      <div class="t-leg">
        <div class="t-kicker">${label} · Leg ${pad(editing+1)} / ${total}</div>
        <h1>${l.terrain}${l.night ? icon('moon') : ''}</h1>
        <p>${l.from.toFixed(2)} → ${l.to.toFixed(2)} mi &nbsp; ↑ ${Math.round(l.climb)} ft</p>
        <p class="t-ghost-split">Ghost ${short(l.split)} · Stops ${short(l.stopped)}</p>
        ${splits}
      </div>
      <div class="t-ahead"></div>
      <div class="t-resolve" role="status"></div>
    </div></section>`;
  }
  function board() {
    review?.terminate();
    mode = !pending() ? 'finish' : run.offers.length ? 'camp' : 'race';
    main.className = 't-stage t-' + mode;
    header();
    if (lastPosition !== position()) {
      lastPosition = position();
      spoken = false;
      remark = '';
      requested = null;
      hintLevel = 0;
      steps = [];
    }
    editing = position();
    pins = run.pins || {};
    planning = Object.keys(pins).some(i => +i > position());
    if (mode === 'race') {
      if (!pins[editing]) {
        const opening = practice?.six && position()===22;
        const id = opening ? 'stalk' : position()===0 ? run.hand[0] : null;
        pins = {...pins,[editing]:{ p:run.energy ? 1 : 0, ...(id && {id}) }};
      }
      content.innerHTML = hero() + '<div class="t-map"></div><section class="t-wrap t-board"></section>';
      choices();
      const dealt = position() > (practice?.start.history.length || 0) ? run.history.at(-1)?.slot : null;
      if (!reduced.matches) content.querySelectorAll('.t-hand .t-card').forEach((card,index)=>{
        if (dealt!=null && index!==dealt) return;
        card.animate([
          {transform:'translateY(12px) rotate(2deg)',opacity:.25},
          {transform:'none',opacity:1}
        ],{duration:210,delay:dealt==null ? index*32 : 0,fill:'backwards',easing:'ease-out'});
      });
    } else if (mode === 'camp') {
      planning = false;
      campPick = run.offers[0];
      active = [...run.gear,campPick].slice(0,3);
      accept = false;
      camp();
    }
    else finish();
    backdrop();
    window.scrollTo(0,0);
  }

  function sideline(hint = '', fresh = false) {
    const plan = steps[0];
    if (!spoken && coaching && mode==='race' && plan?.pin.from!=null && plan.turn && !remark) {
      const origin = plan.pin.from+1;
      if (plan.turn.kick && plan.turn.match)
        remark = 'You marked this one back on leg '+origin+'. Three sparks, right on cue.';
      else if (plan.turn.match)
        remark = 'You marked this hill on leg '+origin+'. '+cards[plan.turn.id].name+' fits quite nicely.';
    }
    if (!spoken && coaching && !practice && !remark) remark = coachLine(course,run,saves.best);
    if (remark) spoken = true;
    const advice = requested?.text || remark;
    return `<div class="t-sideline">
      <button type="button" data-do="coach" aria-label="Coach tips" aria-pressed="${coaching}">
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="23" fill="#ffc557"/>
          <path fill="#173739" d="M8 41q16-13 32 0a23 23 0 0 1-32 0"/>
          <path fill="#f4ac75" d="M11 16h25v13l-7 10H19l-6-10Z"/>
          <path fill="#fff4d9" d="M10 15h5v10l4 5 5-2 6 2 4-6v-8h4l-2 15-8 9h-8l-8-9Z"/>
          <path fill="#173739" d="M11 19h26l-2 6-7 1-4-4-3 4-7-1Zm9 13h9l-3 2h-4Z"/>
          <path fill="#cd4828" d="M10 17Q9 4 23 4q12 0 13 10l7 3Z"/>
          <path fill="#fff4d9" d="m18 13 5-7 5 7Z"/>
          <path fill="#173739" d="M10 15h29l5 3H10Z"/>
        </svg>
        <span>Coach <small>${coaching?'On':'Off'}</small></span>
      </button>
      <div>
        <p class="t-coach" ${(advice && (coaching || requested))?'':'hidden'}>${advice}
          ${requested?.kick!=null?'<button data-do="hint-kick">Pin Kick · 16</button>':''}</p>
        ${hint ? `<p class="t-hint${fresh?' t-draw':''}">${icon('flag')}${hint}</p>` : ''}
      </div>
      ${pending()?'<button class="t-ask" data-do="ask">'+(requested?'More':'Ask')+'</button>':''}
    </div>`;
  }

  function candidate() {
    return mode === 'camp' ? equip(run,campPick,accept,active) : run;
  }

  function controls(state,pin,leg) {
    if (!trial()) return '';
    const available = [...new Set([...state.gear,...pin.use || []])].filter(id => trialGear[id].uses);
    return `<div class="t-supplies">${state.prepared?'<b>Poles ready · Surge saves 3m<br>Costs 1 less energy</b>':''}
      ${available.map(id => `<button data-do="use-${id}" aria-pressed="${!!pin.use?.includes(id)}">
        ${icon(trialGear[id].icon)}${name(id)} ×${state.charges[id] ?? 0}
        <small>${!state.gear.includes(id)?'Benched':id==='lamp' && !leg.night?'Night only':trialGear[id].timing}</small>
      </button>`).join('')}</div>`;
  }

  function cardPayoff(item,reward) {
    const bonus = (energy,spark) =>
      (energy?' <span>+'+energy+icon('bolt')+'<em class="trail-sr"> energy</em></span>':'')+
      (spark?' <span>+1'+icon('spark')+'<em class="trail-sr"> spark</em></span>':'');
    const printed = item.minutes+'m'+bonus(item.energy,true);
    if (!reward) return `<b>If matched <span>${printed}</span><small>Miss · Save 1 min</small></b>`;
    if (!reward.match) return `<b class="t-miss">Miss · Save 1 min<small>Match · ${printed}</small></b>`;
    const capped = reward.energy!=null && item.energy && reward.energy<item.energy;
    const detail = [capped && 'Energy capped',reward.spark===false && 'Sparks full'].filter(Boolean).join(' · ');
    return `<b>Save ${reward.minutes} min${bonus(reward.energy,reward.spark)}<small>${detail}</small></b>`;
  }

  function splitMath(v) {
    const parts = [[v.match?cards[v.id].name:'Miss',v.cardMin],[PACES[v.p],v.paceMin],
      ...Object.entries(v.bonus).map(([id,value])=>[name(id),value]),['Kick',v.kickMin],['Wager',v.betMin]];
    const sum = parts.filter(([,n])=>n).map(([label,n])=>label+' '+signed(n)+'m').join(' · ');
    const tax = v.handicap>0?'−':'+';
    return `<span class="t-mods">${sum}</span><span>Handicap ${tax}${short(v.handicap)}</span>`;
  }

  function choices() {
    const row = content.querySelector('.t-board');
    const focus = document.activeElement?.dataset.do;
    const baseRun = candidate();
    const previous = steps;
    steps = project(course,baseRun,pins);
    const repaired = steps.find(v=>v.i===questioned && v.turn?.id==='attack' && v.turn.match);
    if (questioned!=null && !steps.some(v=>v.i===questioned && v.miss && v.pin.id==='attack')) {
      remark = '';
      if (!repaired) questioned = null;
    }
    if (!spoken && coaching) {
      if (repaired && questioned===position()) {
        remark = 'There it is. You’ve got the legs for that '+(repaired.leg.terrain==='Descent'?'downhill':'Surge')+' now.';
        questioned = null;
      } else {
        remark = planRemark(steps,previous);
        if (remark) questioned = steps.find(v=>v.miss && v.pin.id==='attack')?.i ?? null;
      }
    }
    content.querySelector('.t-map').innerHTML = route() + ribbon();
    const step = steps[editing-position()];
    const {leg:l, state, pin, problems, turn:forecast, miss} = step;
    const s = state || baseRun;
    const action = actionFor(s,pin);
    const {paces,rewards} = inspectStep(step);
    const kickCost = hillCosts(step);
    const legal = !!forecast;
    const here = editing === position() && mode === 'race';
    const charge = state && s.sparks === FULL;
    const next = steps[editing-position()+1];
    const bet = state && wager(state,forecast);
    const drawn = position() > (practice?.start.history.length || 0) ? run.history.at(-1).slot : null;
    const fits = drawn!=null && steps.find(v=>v.i>position() && v.state && v.pin.p!=null &&
      !steps.some(o=>o.pin.id===run.hand[drawn]) &&
      preview(course,v.state,{...actionFor(v.state,v.pin),slot:drawn})?.match);
    const hint = fits ? 'New · '+cards[run.hand[drawn]].name+' fits leg '+(fits.i+1)+'.' :
      planning ? 'Keep your pins when you close the plan.' :
      !next ? 'Last leg · '+course.miles.toFixed(2)+' mi at the line.' :
      'Tap a hill or drag a card onto it.';
    const obstacle = problems.join(' · ') || step.wait || (pin.p==null?'Pick a pace':'Pick a card');
    const energy = state ? s.energy : '?';
    const sparks = state ? s.sparks : '?';
    const prior = !state?(kickCost.base?'Base costs':'Current pack'):s.last==null?'Opening hand':'Last pace · '+PACES[s.last];
    const setup = editing!==position() || mode==='camp';
    main.classList.toggle('is-planning',planning);
    main.classList.toggle('is-scouting',setup);
    const sky = content.querySelector('.t-sky');
    stageArt.preview(action.p,action.kick && charge,s.gear.includes('poles'));
    if (sky.dataset.view!==String(editing)) {
      sky.outerHTML = hero();
      backdrop();
    }
    content.querySelector('.t-ahead').innerHTML = trailSign();
    const actionLabel = action.p==null ? 'Take the trail' :
      PACES[action.p]+(l.terrain==='Descent'?' downhill':l.terrain==='Rolling'?' the rollers':' the '+l.terrain.toLowerCase());
    row.innerHTML = `<div class="t-stride">
        <div class="t-fuel">
          <div>${icon('bolt')}Energy <strong>${energy}${forecast ? ' → '+forecast.energy : ''}<small> / ${MAX_ENERGY}</small></strong></div>
          <div class="t-meter" aria-hidden="true">${Array.from({length:MAX_ENERGY},(_,i) =>
            `<i class="${i<energy ? 'lit' : ''} ${forecast && i>=forecast.energy && i<energy ? 'spent' : forecast && i>=energy && i<forecast.energy ? 'recovered' : ''}"></i>`
          ).join('')}</div>
        </div>
        <div class="t-paces" role="group" aria-label="Choose a pace">${PACES.map((label,p) => {
          const v = paces[p];
          return `<button data-do="pace${p}" class="${v.short?'t-short':''}" aria-pressed="${p===action.p}">
            ${icon(['hike','run','surge'][p])}
            <strong>${label}</strong>
            <span>${v.minutes === 0 ? 'Base' : v.minutes > 0 ? 'Save '+v.minutes+'m' : 'Add '+(-v.minutes)+'m'}</span>
            <b class="${tone(v.energy)}">${signed(v.energy)}${icon('bolt')}<em class="trail-sr"> energy</em></b>
            ${v.short?`<small>${v.short} energy short</small>`:''}
          </button>`;
        }).join('')}</div>
      </div>
      <div class="t-table">
        <div class="t-caption">
          <span>${prior}</span>
          ${pin.id && next && !next.pin.id ? `<button data-do="hold">Save ${cards[pin.id].name} for ${next.i+1} ${icon('right')}</button>`:''}
          ${planning && pin.id?'<button data-do="release">Release</button>':''}
          ${planning?' <button data-do="clear">Clear</button>':''}
        </div>
        <div class="t-hand" role="group" aria-label="Play one card">${run.hand.map((id,slot) => {
          const item = cards[id];
          const reward = rewards[id];
          const hit = reward?.match;
          const reserved = steps.find(o => o.i!==editing && o.pin.id===id);
          const fresh = !reserved && drawn===slot;
          return `<button data-do="card${slot}" class="t-card ${hit?'hit':''}" aria-pressed="${action.slot===slot}">
            ${postcard(id)}<span class="t-key">${slot+1}</span>
            ${reserved ? '<span class="t-match t-pin">On '+(reserved.i+1)+'</span>' : hit ? '<span class="t-match">'+icon('spark')+'Match</span>' : ''}
            <strong>${item.name}${fresh?'<i class="t-new">New</i>':''}</strong><span class="t-condition">${item.hit}</span>
            ${cardPayoff(item,reward)}
          </button>`;
        }).join('')}</div>
      </div>
      <aside class="t-move">
        <div class="t-charger">
          <div class="t-sparks"><small>Sparks ${sparks}${legal?' → '+forecast.sparks:''}</small><span aria-label="${sparks} of 3 sparks">${[0,1,2].map(i =>
            `<i class="${i<sparks?'lit':''}">${icon('spark')}</i>`).join('')}</span></div>
          <button data-do="kick" class="t-kick${charge?'':' t-short'}" aria-pressed="${action.kick}" ${!charge && !planning && !pin.kick?'disabled':''}>
            <b>${action.kick?'✓ ':!charge && planning?'Pin ':''}Kick · ${kickCost.kick}m</b>
            ${charge?`<small>${action.kick?'In play':'Ready'}${s.gear.includes('battery')?' · +1'+icon('bolt'):''}</small>`:`<small>${state ? (FULL-s.sparks)+' spark'+(s.sparks===FULL-1?'':'s')+' short':'Needs 3 sparks'}</small>`}
          </button>
        </div>
        <button class="t-forecast${!legal?' waiting':''}" data-do="math">
          <small>${setup?'Plan ':'Leg '}${editing+1} forecast <i>ⓘ</i></small>
          ${legal?`<strong class="${tone(forecast.saved)}">${delta(forecast.saved)}</strong>
            <span class="t-projection"><span>Split ${short(forecast.split)} · </span>${gap(step.gap)}</span>
            <span class="t-detail">${splitMath(forecast)}</span>`:
            `<strong class="${problems.length?'t-minus':''}">${obstacle}</strong>`}
          ${miss && !legal?`<span class="t-card-condition">${miss}</span>`:''}
          ${state && !legal && !problems.length?`<span>Handicap ${short(handicap(l,s))}</span>`:''}
        </button>
        ${here?`<button class="t-primary" data-do="run" ${legal?'':'disabled'}>${actionLabel} ${icon('right')}</button>`:
          `<button class="t-primary" data-do="back-plan">${mode==='camp'?'Back to camp':'Back to leg '+(position()+1)} ${icon('right')}</button>`}
      </aside>
      <div class="t-trail-bar">
        ${mode === 'camp'?'':sideline(hint,fits)}
        <div class="t-pack">
          ${controls(s,pin,l)}
          <button class="t-gear-link" data-do="pack">${icon('pack')} Gear · ${s.gear.length}
            <i>${s.gear.map(id=>icon(kit(s)[id].icon)).join('')}</i></button>
          ${practice && position()>practice.start.history.length?'<button class="t-link" data-do="retry">↺ Retry stretch</button>':''}
          ${practice?.original?'<button class="t-link" data-do="original">Original result</button>':''}
        </div>
        ${bet ? `<div class="t-bet-line">${icon('flag')}<span>Wager · ${bet.goal}</span>
          <b>${legal?'→ ':''}${bet.minutes ? (bet.minutes>0?'Win 6m':'Lose 6m') :
            Math.min(bet.progress,bet.target)+'/'+bet.target+' · '+bet.left+' left'}</b></div>` : ''}
      </div>
      ${!stored?'<p>Local save unavailable. Keep this tab open to continue.</p>':''}`;
    if (focus) content.querySelector('[data-do="'+focus+'"]')?.focus({preventScroll:true});
    announce('Leg '+(editing+1)+' · '+(legal ? delta(forecast.saved)+', '+resources(forecast) : obstacle)+(miss?' · '+miss:''));
  }

  function resolve() {
    if (editing !== position() || mode !== 'race') return;
    const action = actionFor(run,selected());
    const turn = preview(course,run,action);
    if (!turn || turn.energy < 0 || busy) return;
    busy = true;
    const duration = reduced.matches ? 90 : turn.kick ? 1260 : 1000;
    const boardEl = content.querySelector('.t-board');
    boardEl.inert = true;
    content.querySelector('.t-map').inert = true;
    audio.play(turn.kick ? 'kick' : 'spend');
    if (!reduced.matches) {
      main.classList.add('is-moving');
      boardEl.querySelector('.t-card[aria-pressed=true]').animate([
        {transform:'translateY(0)',opacity:1},
        {transform:'translateY(-12px) rotate(-2deg)',opacity:1,offset:.27},
        {transform:'translateY(-38px) scale(.88) rotate(5deg)',opacity:0}
      ],{duration:360,fill:'forwards',easing:'ease-out'});
    }
    const previous = run.history.at(-1);
    const origin = selected().from;
    const combo = previous && (turn.bonus.poles || (turn.match && ['attack','cadence'].includes(turn.id)));
    payoff = combo ? PACES[previous.p]+' on '+position()+' → '+
      [turn.bonus.poles && 'Poles',turn.match && cards[turn.id].name].filter(Boolean).join(' + ') :
      origin!=null && (turn.match || turn.kick) ? course.legs[origin].terrain+' '+(origin+1)+' → '+
      (turn.kick?'Kick':cards[turn.id].name)+' on '+(position()+1) : '';
    run = play(course,run,action);
    run.pins = retainPins(run,pins);
    save();
    const result = content.querySelector('.t-resolve');
    const oldLead = lead()-turn.saved;
    const pass = oldLead<0 && lead()>0 ? 'You take the lead!' :
      oldLead>0 && lead()<0 ? 'Ghost takes the lead' : '';
    const card = payoff || cards[turn.id].name+(turn.match?' · Match!':'');
    result.innerHTML = `<b>${turn.kick?'Kick!':delta(turn.saved)}</b>
      <span>${card} · ${turn.kick?delta(turn.saved):short(turn.split)}${turn.betMin ? ' · Wager '+(turn.betMin>0?'won':'lost'):''}</span>`;
    result.classList.add('on');
    announce(delta(turn.saved)+'. '+gap(lead()));
    if (!reduced.matches) {
      const [you,ghost,margin] = nav.querySelectorAll('.t-clocks b');
      const mark = content.querySelector('.t-route .here');
      const t0 = stageArt.run(lead(),turn.kick,duration,turn.p,()=>audio.play('step'));
      let passed = false;
      function count(now) {
        if (!mark.isConnected) return;
        const z = Math.max(0,Math.min(1,(now-t0)/duration));
        const part = z*z*(3-2*z);
        const recorded = course.legs[position()-1];
        const diff = Math.round(oldLead+turn.saved*part);
        you.textContent = clock(run.seconds-Math.round(turn.split*(1-part)));
        ghost.textContent = clock(recorded.before+Math.round(recorded.split*part));
        margin.textContent = gap(diff);
        margin.closest('.t-field').className = 't-field '+tone(diff);
        if (pass && !passed && diff*oldLead<0) {
          result.querySelector('b').textContent = pass;
          passed = true;
        }
        mark.style.setProperty('--position',part*100+'%');
        if (part<1) requestAnimationFrame(count);
      }
      requestAnimationFrame(count);
    }
    setTimeout(() => {
      busy = false;
      if(!visible)return;
      audio.play(!pending() ? lead()>0?'finish':'loss' : run.offers.length ? 'camp' : turn.saved>=0?'gain':'loss');
      board();
    }, duration);
  }

  function campImpact() {
    const baseline = project(course,equip(run,campPick,accept,run.gear),pins);
    const changes = [];
    for (const [j,step] of steps.entries()) {
      const old = baseline[j];
      if (!describe(step.pin)) continue;
      const summary = v => v.turn ? resources(v.turn)+' · '+gap(v.gap) :
        v.problems.join(' · ') || v.wait || 'Incomplete';
      if (summary(step)===summary(old)) continue;
      const difference = (a,b,unit) => a===b ? '' : a+' → '+b+' '+unit;
      const effect = old.turn && step.turn ? [
        difference(old.turn.energy,step.turn.energy,'energy'),
        difference(old.turn.sparks,step.turn.sparks,'sparks'),
        old.gap!==step.gap && gap(old.gap)+' → '+gap(step.gap)
      ].filter(Boolean).join(' · ') : summary(old)+' → '+summary(step);
      changes.push(strip('Leg '+(step.i+1),effect));
    }
    const displaced = run.gear.filter(id=>!active.includes(id));
    const benched = !active.includes(campPick);
    const note = steps.some(v=>describe(v.pin)) ? 'No change to resolved splits.' : 'Tap a hill above to test this pack.';
    return `<div class="t-impact">
      ${benched?`<p>${name(campPick)} stays on the bench. ${active.length===3?'Tap a packed item to make room.':'Tap it to pack it.'}</p>`:''}
      ${displaced.length?'Benched · '+displaced.map(name).join(' · ')+(run.prepared && displaced.includes('poles')?' · Poles setup cleared':''):''}
      ${changes.join('') || (!benched?'<p>'+note+'</p>':'')}
    </div>`;
  }

  function camp() {
    const returning = main.classList.contains('is-scouting');
    editing = position();
    main.classList.remove('is-planning','is-scouting');
    const l = current();
    const completed = position()%LEGS_PER_LOOP === 0;
    const bet = wager(run);
    const last = run.history.at(-1);
    const next = candidate();
    const gear = kit(run);
    const focus = document.activeElement?.dataset.do;
    steps = project(course,next,pins);
    const stage = (position()+1)+'–'+(position()+4);
    const wagerOption = `<label class="t-bet-option">
      <input type="checkbox" id="t-bet" ${accept?'checked':''}><span><b>${bet.goal}</b>
      <small>Optional wager · Legs ${stage} · Win or lose 6 min</small></span>
    </label>`;
    const packButton = `<button class="t-link" data-do="pack">${icon('pack')}Gear &amp; hand · ${run.energy} energy</button>`;
    const choices = `<div class="t-offers">
      ${run.offers.map(id => {
        const picked = trial() && campPick===id;
        return `<button class="t-offer-item" data-do="take-${id}" ${trial()?'aria-pressed="'+picked+'"':''}>
          ${art(gear[id])}<strong>${name(id)}</strong>
          <span class="t-item-detail">${gear[id].text}</span>
          <b>${trial()?picked?icon('check'):'':icon('right')}</b>
        </button>`;
      }).join('')}
    </div>`;
    const inventory = trial() ? `<div class="t-satchel">
      <div class="t-section-title"><h3>Pack · ${active.length} / 3</h3>${packButton}</div>
      <div class="t-supplies t-load" role="group" aria-label="Swap equipment">
        ${next.owned.map(id => {
          const on = active.includes(id);
          return `<button data-do="load-${id}" aria-pressed="${on}" ${!on && active.length===3?'disabled':''}>
            ${icon(gear[id].icon)} ${name(id)}${gear[id].uses?' ×'+next.charges[id]:''}
            <small>${on?'✓ Packed':'Bench'}</small></button>`;
        }).join('')}
      </div>
      ${campImpact()}
      ${wagerOption}
      <button class="t-primary" data-do="leave">${active.includes(campPick)?'Pack':'Bench'} ${name(campPick)} &amp; go ${icon('right')}</button>
    </div>` : '';
    content.innerHTML = `<section class="t-sky"><div class="t-wrap">
      <div class="t-leg"><div class="t-kicker">Gear stop ${run.bets.length+1} / 5 · Mile ${l.from.toFixed(2)}</div>
      <h1>${completed?'Loop '+(l.loop-1)+' done':'Aid station'}</h1>
      <p>Leg ${position()} · ${delta(last.saved)}${last.betMin ? (last.betMin>0?' · Wager won':' · Wager lost') : ''}</p></div></div></section>
      <div class="t-map">${route()}</div>
      <section class="t-wrap t-board" hidden></section>
      <section class="t-wrap t-camp-pick ${trial()?'trial':'classic'}">
        <div class="t-counter">
          <div class="t-section-title"><h2>Take one</h2>${trial()?'For legs '+stage:packButton}</div>
          ${trial()?'':wagerOption}
          ${choices}
        </div>
        ${inventory}
        ${sideline()}
      </section>`;
    if (returning) backdrop();
    if (focus) content.querySelector('[data-do="'+focus+'"]')?.focus({preventScroll:true});
  }
  function stretch() {
    const start = practice.start.history.length;
    const other = practice.original || practice.best;
    const changed = other ? run.history.findIndex((turn,i) => i>=start && !sameDecision(turn,other.history[i])) : -1;
    const compare = seconds => seconds===0 ? 'same time' : short(seconds)+(seconds>0?' faster':' slower');
    const lesson = changed>=0 ? `Leg ${changed+1} · ${compare(other.history[changed].split-run.history[changed].split)} here, ${compare(other.seconds-run.seconds)} at the line.` : '';
    const line = t => `<span>${describe(t)}<small>${resources(t)} · ${delta(t.saved)}${t.match?'':' · Miss'}</small></span>`;
    const last = run.history.at(-1);
    const arrival = rewind(course,run,total-1);
    const surge = preview(course,arrival,{...last,p:2});
    const shortage = surge?.energy < 0 && last.p!==2;
    const note = shortage ? `You reached the descent with ${arrival.energy} energy${last.kick && arrival.gear.includes('battery')?' + 1 from Kick':''}. Surge with ${cards[last.id].name} was ${-surge.energy} short.` : '';
    return `<div class="t-stretch">
      ${payoff?`<b>${payoff}</b>`:''}
      <div><b>Leg</b>${other?'<b>'+(practice.original?'Original':'Previous best')+'</b>':''}<b>This attempt</b></div>
      ${run.history.slice(start).map((t,j)=>`<div class="${changed===start+j?'t-changed':''}">
        <b>${profiles[start+j]}${start+j+1} · ${course.legs[start+j].terrain}</b>
        ${other?line(other.history[start+j]):''}${line(t)}
      </div>`).join('')}
      ${other?`<div><b>Finish</b><b>${gap(course.elapsed-other.seconds)}</b><b>${gap(lead())}</b></div>`:''}
      ${lesson?`<p>${lesson}</p>`:''}
      ${note?`<p>${note}</p>`:''}
    </div>`;
  }

  function reviewLoss() {
    retryIndex = null;
    const result = run;
    review = new Worker(new URL('./trail-review-worker.js',import.meta.url),{type:'module'});
    review.onmessage = ({data:index}) => {
      if (result !== run || mode !== 'finish') return;
      review.terminate();
      if (index == null) return;
      retryIndex = index;
      if (coaching) {
        const tip = content.querySelector('.t-coach');
        tip.hidden = false;
        tip.textContent = (lead() === -29 ? 'Twenty-nine seconds.' : short(lead())+' back.')+
          ' Want another look at '+(index===22?'that last climb':'leg '+(index+1))+'?';
        remark = tip.textContent;
      }
      if (!practice) content.querySelector('.t-repair').innerHTML =
        `<button class="t-primary" data-do="stretch">Try that stretch · Leg ${index+1} ${icon('right')}</button>`;
    };
    review.postMessage({course,run,limit:practice?total-practice.start.history.length:4});
  }

  function finish() {
    const win = lead()>0;
    const hits = run.history.filter(t=>t.match).length;
    const kicks = run.history.filter(t=>t.kick).length;

    const title = win ? 'Ghost beaten' : lead() === 0 ? 'Dead heat' : 'Ghost wins';
    const chart = '<section class="t-gap-chart" aria-label="Cumulative gap by leg. Use arrow keys to inspect a split."></section>';
    const practiceTitle = practice?.six ? 'Six Miles to Go' : 'Practice';
    const replay = `<button class="t-link" data-do="replay">${icon('play')}Watch replay</button>
      <button class="t-link" data-do="book">${icon('map')}Review splits</button>`;
    content.innerHTML = `<section class="t-sky"><div class="t-wrap">
      <div class="t-leg"><div class="t-kicker">${course.miles.toFixed(2)} miles · Finish</div>
      <h1>${title}</h1><p>${clock(run.seconds)} · ${gap(lead())}</p></div></div></section>
      <section class="t-wrap t-results${practice?' t-practice':''}">
        <div class="t-kicker">${practice ? practiceTitle+' · Records unchanged' :
          (trial()?'Pack trial · ':'')+'Deal '+run.seed+(record?' · Personal best':'')}</div>
        ${practice?`<div class="t-row t-retry">
          <button class="t-primary" data-do="retry">${icon('refresh')}${practice.six?'Retry the climb':'Retry stretch'}</button>
          ${practice.original?'<button class="t-outline" data-do="original">Original result</button>':'<button class="t-outline" data-do="home">Trailhead</button>'}
        </div>${stretch()}`:`<h2>${hits} matches · ${kicks} kicks</h2>`}
        ${sideline()}
        <div class="t-repair"></div>
        ${practice?'':chart}
        ${practice?'':`<div class="t-medals">
          ${[['Bronze','Beat 25:18:24',win],['Silver','Beat 24:31:00',run.seconds<(cut-course.start)/1000],['Gold','Break 24 hours',run.seconds<86400]]
            .map(([label,goal,earned])=>`<div class="${earned?'earned':''}">${icon(earned?'check':'flag')}<strong>${label}</strong><span>${goal}</span></div>`).join('')}
        </div>`}
        <div class="t-row t-postrace">
          ${practice?'':`<button class="t-primary" data-do="rematch">${icon('refresh')}Same deal</button>
          <button class="t-outline" data-do="${trial()?'trial':'fresh'}">${trial()?'New trial':'New run'} ${icon('right')}</button>`}
          ${replay}
        </div>
        ${practice?`<details class="t-history"><summary>All ${total} legs</summary>${chart}</details>`:
          `<p>${prize(course,run)}${run.bets.some(Boolean) ? ' · Wagers won '+run.history.filter(t=>t.betMin>0).length+' of '+run.bets.filter(Boolean).length : ''} · Three recorded loops</p>`}
        ${!stored?'<p>Local save unavailable on this device.</p>':''}
      </section>`;
    if (lead()<0) reviewLoss();
    leadChart(content.querySelector('.t-gap-chart'), course, run, (i, margin) => {
      const turn = run.history[i];
      return `Leg ${i+1} · ${PACES[turn.p]} + ${cards[turn.id].name} · ${delta(turn.saved)} · ${gap(margin)}`;
    }, practice?.start.history.length);
  }

  function popup(title, html) {
    dialog.innerHTML = `<header><h2 id="trail-title">${title}</h2>${control('close','Close','close','t-square')}</header>
      <div class="t-dialog-body">${html}</div>`;
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function help() {
    popup('How to beat the ghost', `
      <p>Beat <b>${clock(course.elapsed)}</b> over three loops of the real trail. Take all the thinking time you want. The clock moves only when you run a leg.</p>
      <h3>Choose your stride</h3>
      <p><b>Hike</b> to recover energy, <b>Run</b> at base pace or <b>Surge</b> to gain time. Look at the next trail sign before you spend your last bit of energy.</p>
      <h3>Play one card</h3>
      <p>A <b>Match</b> pays the printed reward and earns a spark if there’s room. A <b>Miss</b> still saves a minute. You keep the other three cards. Spend three sparks on <b>Kick</b> before the card pays out.</p>
      <h3>Take the hill</h3>
      <p>The forecast shows what you’ll gain or lose against the ghost. Tap it to see the math. The gold button plays just this leg.</p>
      <details><summary>Reading the costs</summary>
        <p>Your base split is the ghost’s time plus a handicap. Save more than the handicap to gain ground. Hikes cost less time uphill. Surges cost less energy on descents and rolling ground.</p>
        <p>Kick saves 7 minutes, or 11 on descents and rolling ground. You need three sparks at the start. A match on this leg can start your next charge. Energy from your card, a Headlamp or a Spare cell with Kick can help pay for this very leg.</p>
      </details>
      <details><summary>Plan up to four hills</summary>
        <p>Tap the trail sign to scout the next hill, or choose <b>Plan</b> on the profile. The gold hill is where you are. The scene changes as you scout. The clocks stay put.</p>
        <p>Pick a hill and pin any pace, held card, Kick or supply. Drag a card’s illustration onto a hill, or tap the hill and then the card. A card can only be in one place. <b>Release</b> frees it and <b>Clear</b> empties that leg. Close the plan to keep racing with your pins.</p>
        <p>◆ marks a pin. <b>Miss</b> is playable. <b>!</b> marks a problem. Read energy, sparks and the running gap under each hill. An incomplete or blocked leg pauses the forecast. So does a camp decision that changes the outcome. Base costs exclude gear. Tap the map for all 24 splits.</p>
      </details>
      <details><summary>Camp, gear and wagers</summary>
        <p>Pick one item every four legs at five stops. All gear stays active in the original race. In <b>Pack trial</b>, carry up to three pieces and swap only at camp. Test your pins before leaving. Charges last the whole race.</p>
        ${Object.values(trialGear).map(item=>`<p><b>${item.name}</b> · ${item.text}</p>`).join('')}
        <p>Gels change your energy before Second wind checks it. Headlamp energy is available immediately. Electrolytes pay out last. Energy caps at nine. Benching Poles cancels the prepared Surge.</p>
        <p>Check the wager to bet six minutes on your next four legs. The forecast includes the result on the fourth leg.</p>
      </details>
      <details><summary>Coach and practice</summary>
        <p>Tap Coach’s portrait to mute him. <b>Ask</b> works even when he’s quiet. After a loss, <b>Try that stretch</b> appears if Coach verifies a comeback in the last four legs.</p>
        <p><b>Six Miles to Go</b> drops you on the last climb with two legs left. Retry as often as you like. Practice keeps your race, daily result and records intact.</p>
      </details>
      <details><summary>Medals and rematches</summary>
        <p>Bronze beats the ghost. Silver beats 24:31:00, the time from the watch start to the runner’s stated Sunday 6:30 a.m. cutoff. Gold breaks 24 hours. These targets apply to the recorded distance only.</p>
        <p>Rematch for the same starting shuffle and gear offers. Played cards cycle back in a shuffled discard pile. The daily deal changes at midnight in Maine.</p></details>
      <details><summary>What comes from the track?</summary>
        <p>The May 2–3 GPX covers three loops of the Riverlands 100. The runner missed the cutoff. The watch ran from 5:59 a.m. Saturday to 7:17:24 a.m. Sunday. Its last point is the game endpoint.</p>
        <p>Each loop is divided into eight roughly equal distances at actual samples. Ghost splits include every recorded second. Stops count intervals below 0.4 m/s. Climb uses smoothed elevation with the dashboard’s 1 m threshold.</p>
        <p>The game calls a leg a climb or descent at ±100 ft net. Otherwise, if at least a quarter of its distance exceeds 6% grade in either direction it’s steeps. The rest are rolling. Night uses the recorded split midpoint between sunset and sunrise.</p>
        <p>The landscape and runner spacing are illustrations. Cards, gear, pace costs and your clock are invented game rules. The ghost never changes.</p>
        <button class="t-link" data-do="dashboard">Explore the recording ${icon('right')}</button>
      </details>
      <details><summary>Keyboard and motion</summary>
        <p>A / S / D for Hike, Run or Surge. 1–4 for cards. K toggles Kick. Space runs the current leg. P opens or closes the plan. Escape cancels a drag or closes the open panel.</p>
        <p>The game follows your device’s reduced motion setting.</p>
      </details>
      <button class="t-primary" data-do="close">Got it ${icon('check')}</button>`);
  }

  function math() {
    const {leg:l,state:s,pin,problems,wait,miss,independent,turn} = steps[editing-position()];
    if (independent) return popup('Leg '+(editing+1)+' forecast',
      '<p>Every possible pack gives this split. Choose your gear at camp for the full breakdown.</p>'+
      strip('Your split',short(turn.split))+strip('Finish leg with',resources(turn)));
    const action = s && actionFor(s,pin);
    const v = s && preview(course,s,action);
    if (!v) return popup('Leg '+(editing+1)+' forecast',`<p>${problems.join(' · ') || wait || 'Pick a pace and a card.'}</p>
      <p>${pin.id ? cards[pin.id].hit : ''} ${pin.kick?'Kick spends three sparks before the card pays out.':''}</p>`);
    const cost = n => (n > 0 ? '−' : n < 0 ? '+' : '') + short(n);
    const labels = {base:PACES[v.p],card:cards[v.id].name};
    const energy = Object.entries(funding(l,s,action).changes).map(([id,n])=>
      (labels[id] || name(id))+' '+signed(n));
    popup('Leg '+(editing+1)+' forecast',
      (v.energy>=0 ? strip('Against the ghost',delta(v.saved)) : strip('Blocked',problems.join(' · '))) +
      strip('Recorded ghost',short(l.split)) +
      strip('Game handicap',cost(-v.handicap)) +
      strip('Base game split',short(l.split + v.handicap)) +
        strip(PACES[v.p], cost(v.paceMin*60))+
        strip(cards[v.id].name + (v.match?' · Match':' · Miss'), cost(v.cardMin*60)) +
        Object.entries(v.bonus).map(([id,min])=>strip(name(id),cost(min*60))).join('') +
        (action.kick?strip('Kick',cost(v.kickMin*60)):'') +
        (v.betMin?strip('Wager '+(v.betMin>0?'won':'lost'),cost(v.betMin*60)):'') +
        strip('Your split',v.energy<0?'Low energy':short(v.split)) +
        (v.use.includes('gel')?strip('Gel belt · before',s.energy+' → '+v.start):'') +
        strip('Energy changes',energy.join(' · ')) +
        strip('Energy',v.start+' → '+(v.funded<0?(-v.funded)+' short':v.funded)+(v.funded===MAX_ENERGY?' (max)':'')) +
        (v.use.includes('electrolytes')?strip('Packet · after',v.funded<0?'Run must be affordable':v.funded+' → '+v.energy):'') +
        strip('Sparks',s.sparks+' → '+v.sparks) +
        (v.kick && s.gear.includes('battery')?strip('Spare cell','4 min included in Kick'):'') +
        (miss?strip('Miss',miss):'') +
      `<p>The game adds ${15+l.loop*3}% of the ghost’s moving time and subtracts a quarter of its low-speed time. Night legs add two minutes. The percentage rises from 18% to 21% to 24% across the loops.</p>`);
  }

  function book(index = Math.min(editing,total-1)) {
    const {height,path,x,y} = trailProjection(points);
    const leg = course.legs[index];
    const start = points[leg.a];
    let advantage=0;
    const rows = course.legs.map((l,i)=>{
      const v = run.history[i];
      if (v) advantage += v.saved;
      return `${l.number===1?'<tr class="t-loop"><th colspan="5">Loop '+l.loop+'</th></tr>':''}
      <tr class="${i===index?'t-now':''}">
        <td><b>${i+1} · ${l.terrain}${l.night?' ☾':''}</b><small>${l.from.toFixed(2)}–${l.to.toFixed(2)} mi</small></td>
        <td>↑ ${Math.round(l.climb)} ft<small>${timeOfDay.format(course.start+l.before*1000)}</small></td>
        <td>${short(l.split)}<small>Stops ${short(l.stopped)}</small></td>
        <td>${v?short(v.split)+'<small>'+PACES[v.p]+(v.kick?' + Kick':'')+' · '+cards[v.id].name+'</small>':'—'}</td>
        <td class="${v?tone(advantage):''}">${v?gap(advantage):'—'}</td>
      </tr>`;
    }).join('');
    popup('Route & splits', `<svg class="t-trace" viewBox="0 0 600 ${height}" role="img" aria-label="GPS route · leg ${index+1} highlighted · north to the right">
      <text x="525" y="35" fill="#c3dcd6" font-size="17">N →</text>
      <g fill="none" stroke-linejoin="round">
        <path d="${path(0,points.length-1)}" stroke="#628888" stroke-width="2"/>
        <path d="${path(leg.a,leg.b)}" stroke="#ffc557" stroke-width="5"/>
      </g>
      <circle cx="${x(start)}" cy="${y(start)}" r="7" fill="#fff4d9"/>
    </svg>
      <p>Leg ${index+1} in gold · Deal ${run.seed} · Maine start times under ascent. Gap is cumulative.</p>
      <div class="t-scroll" tabindex="0"><table><thead><tr><th>Leg</th><th>Ascent</th><th>Ghost</th><th>You</th><th>Gap</th></tr></thead><tbody>${rows}</tbody></table></div>
      <button class="t-link" data-do="dashboard">${icon('map')}Open the race dashboard</button>`);
    const table = dialog.querySelector('.t-scroll');
    table.scrollTop = dialog.querySelector('.t-now').offsetTop - table.clientHeight/2;
  }

  function packList() {
    const gear = kit(run);
    const details = id => strip(icon(gear[id].icon)+name(id)+(gear[id].uses?' ×'+run.charges[id]:''),gear[id].text);
    popup('Trail pack',`<p>Deal ${run.seed} · ${run.deck.length} in draw pile · ${run.discard.length} discarded</p>
      <h3>Active gear${run.prepared?' · Poles ready':''}</h3>${run.gear.map(details).join('') || '<p>No active gear.</p>'}
      ${trial()?'<h3>Bench</h3>'+run.owned.filter(id=>!run.gear.includes(id)).map(details).join(''):''}
      <h3>In hand</h3>${run.hand.map(id=>strip(cards[id].name,cards[id].hit+' · '+cards[id].minutes+' min'+(cards[id].energy?' · +'+cards[id].energy+' energy':''))).join('')}
      <h3>Still to draw</h3><p>${run.deck.map(id=>cards[id].name).sort().join(' · ') || 'Discard pile shuffles on the next play.'}</p>`);
  }

  function edit(pin) {
    const old = selected();
    if (editing>position() && describe(pin)) pin.from ??= position();
    if (!describe(pin)) delete pin.from;
    pins = pinLeg(pins,editing,pin);
    run = {...run,pins};
    save();
    requested = null;
    audio.play('select');
    choices();
    if (reduced.matches) return;
    const selector = old.id!==pin.id ? '.t-table .t-card[aria-pressed=true]' :
      old.kick!==pin.kick ? '.t-kick' : old.p!==pin.p ? '.t-paces [aria-pressed=true]' : null;
    if (selector) content.querySelector(selector)?.animate(
      [{transform:'scale(.96)'},{transform:'scale(1.02)'},{transform:'none'}],
      {duration:180,easing:'ease-out'});
  }

  function leaveCamp() {
    run = candidate();
    remark = '';
    requested = null;
    audio.play('deal');
    save();
    board();
  }

  function reserve(id,i) {
    if (busy || !run.hand.includes(id) || !steps.some(step=>step.i===i)) return;
    planning = true;
    editing = i;
    edit({...selected(),id});
    content.querySelector('[data-do="hill-'+editing+'"]')?.focus({preventScroll:true});
  }

  const hillIndex = key => key==='scout' ? position()+1 : Number(key.slice(5));
  const cancelDrag = cardDrag(main,(slot,key)=>{
    const card = cards[run.hand[slot]].name;
    if (!key) return card+' · Drop on a hill';
    const i = hillIndex(key);
    const held = pins[i]?.id;
    return held && held!==run.hand[slot] ? 'Replace '+cards[held].name+' on '+(i+1) :
      card+' → '+(i+1)+' · '+course.legs[i].terrain;
  },(slot,key)=>reserve(run.hand[slot],hillIndex(key)));

  function change(what) {
    if (busy) return;
    if (dialog.open) dialog.close();
    if (what === 'close') return;
    if (what === 'home') { home(); window.scrollTo(0,0); }
    if (what === 'about') onAbout();
    if (what === 'coach') {
      coaching = !coaching;
      setCoach(coaching);
      requested = null;
      if (coaching && !spoken && !practice) {
        remark = coachLine(course,run,saves.best);
        spoken = !!remark;
      }
      const button = content.querySelector('[data-do="coach"]');
      button.setAttribute('aria-pressed',String(coaching));
      button.querySelector('small').textContent = coaching ? 'On' : 'Off';
      const tip = content.querySelector('.t-coach');
      tip.textContent = remark;
      tip.hidden = !coaching || !remark;
      return;
    }
    if (what === 'sound') {
      sound = audio.enable(!sound);
      header();
      audio.play('select');
      nav.querySelector('[data-do="sound"]').focus({preventScroll:true});
    }
    if (what === 'dashboard') onDashboard();
    if (what === 'help') help();
    if (what === 'book') book();
    if (what.startsWith('split-')) book(Number(what.slice(6)));
    if (what === 'replay') {
      popup('Race replay', '');
      replayPanel({ dialog, points, metrics, course, run, clock, reduced: reduced.matches });
    }
    if (what === 'math') math();
    if (what === 'pack') packList();
    if (what === 'results') board();
    if (what === 'six') practiceFrom(sixMiles(course),null,true);
    if (what === 'retry') retry();
    if (what === 'original') {
      run = practice.original;
      practice = null;
      payoff = '';
      lastPosition = -1;
      board();
    }
    if (what === 'stretch' && retryIndex!=null) practiceFrom(rewind(course,run,retryIndex),run);
    if (what === 'ask') {
      requested = askCoach(course,run,steps,hintLevel++);
      if (mode==='camp' && !planning) camp();
      else choices();
    }
    if (what === 'hint-kick') {
      planning = true;
      editing = requested.kick;
      edit({...selected(),kick:true});
    }
    if (what === 'play') resume();
    if (what === 'rematch') start(run.seed,run.rules);
    const launch = type => start(type==='daily'?dailySeed():fresh(),type==='trial'?'trial':'classic');
    if (['trial','fresh','daily'].includes(what)) {
      if (pending() && what === 'daily' && !trial() && run.seed === dailySeed()) return resume();
      if (pending() && (position() || Object.keys(pins).length)) {
        popup('Replace your run?',`<p>You’ve played ${position()} legs. Starting over replaces this run on this device. Your best time stays.</p>
          <div class="t-row"><button class="t-outline" data-do="close">Keep run</button>
          <button class="t-primary" data-do="confirm-${what}">Start over</button></div>`);
      } else launch(what);
    }
    if (what.startsWith('confirm-')) launch(what.slice(8));
    if (what.startsWith('take-')) {
      const id = what.slice(5);
      if (active.includes(campPick)) active = active.map(g=>g===campPick?id:g);
      campPick = id;
      if (trial()) camp();
      else leaveCamp();
    }
    if (what.startsWith('load-')) {
      const id = what.slice(5);
      active = active.includes(id) ? active.filter(g=>g!==id) : [...active,id];
      camp();
    }
    if (what==='leave') leaveCamp();
    if (what==='run') resolve();
    if (what.startsWith('hill-') || what==='back-plan') {
      if (mode==='camp' && what==='back-plan') {
        planning = false;
        return camp();
      }
      editing = what==='back-plan'?position():hillIndex(what);
      planning = true;
      if (mode==='camp') {
        content.querySelector('.t-board').hidden = false;
        content.querySelector('.t-camp-pick').hidden = true;
      }
      choices();
    }
    if (what==='plan') {
      if (planning) {
        planning = false;
        editing = position();
        if (mode==='camp') camp();
        else choices();
      } else {
        change('hill-'+position());
      }
      content.querySelector('[data-do="plan"]')?.focus({preventScroll:true});
    }
    if (what==='scout' && steps[1]) {
      change('hill-'+steps[1].i);
      content.querySelector('[data-do="hill-'+editing+'"]')?.focus({preventScroll:true});
    }
    if (what==='clear') edit({});
    if (what==='hold') reserve(selected().id,editing+1);
    if (what==='release') {
      const {id,...rest} = selected();
      edit(rest);
    }
    if (/^(pace|card)\d$/.test(what) || what==='kick' || what.startsWith('use-')) {
      const pin = {...selected()};
      if (what.startsWith('pace')) {
        const p = Number(what[4]);
        pin.p = p;
      }
      if (what.startsWith('card')) {
        const id = run.hand[Number(what[4])];
        pin.id = id;
      }
      if (what==='kick' && (planning || run.sparks===FULL || pin.kick)) pin.kick = !pin.kick;
      if (what.startsWith('use-')) {
        const id = what.slice(4);
        pin.use = pin.use?.includes(id) ? pin.use.filter(k=>k!==id) : [...pin.use || [],id];
      }
      edit(pin);
    }
  }
  content.addEventListener('change',e=>{
    if (e.target.id==='t-bet') {
      accept = e.target.checked;
      if (trial()) {
        camp();
        document.getElementById('t-bet').focus({preventScroll:true});
      }
    }
  });
  // After inspecting a valid forecast, Space should commit the move. Firefox
  // otherwise restores focus to the forecast button and reopens the panel.
  dialog.addEventListener('close', () => {
    if (document.activeElement?.dataset.do === 'math') {
      content.querySelector('[data-do="run"]:enabled')?.focus({preventScroll:true});
    }
  });
  main.addEventListener('click',e=>{
    const el = e.target.closest('[data-do]');
    if (el) change(el.dataset.do);
    else if (e.target === dialog && !dialog.matches(':hover')) dialog.close();
  });
  document.addEventListener('keydown',e=>{
    const canPlan = mode==='race' || (mode==='camp' && (planning || e.key.toLowerCase()==='p'));
    if (!visible || !canPlan || busy || dialog.open || e.altKey || e.metaKey ||
        e.ctrlKey || e.repeat || document.querySelector('.modal.open')) return;
    if (e.key==='Escape' && planning) {
      e.preventDefault();
      change('plan');
      return;
    }
    const command = { a:'pace0', s:'pace1', d:'pace2', 1:'card0', 2:'card1', 3:'card2',
      4:'card3', k:'kick', p:'plan', ' ':'run' }[e.key.toLowerCase()];
    // Preserve normal Space activation on navigation and dialog buttons.
    if (e.key === ' ' && e.target.closest('button') && !e.target.closest('.t-paces,.t-hand,.t-kick,.t-forecast,[data-do="run"]')) return;
    if (command) {
      e.preventDefault();
      change(command);
      if (command !== 'run') content.querySelector('[data-do="'+command+'"]')?.focus({preventScroll:true});
    }
  });

  return {
    show(resumeRace = false, six = false) {
      visible=true;
      if (six) practiceFrom(sixMiles(course),null,true);
      else if (resumeRace && practice) board();
      else if (resumeRace) resume();
      else home();
    },

    hide() {
      visible=false;
      cancelDrag();
      titleArt.hide();
      stageArt.hide();
      audio.stop();
    }
  };
}
