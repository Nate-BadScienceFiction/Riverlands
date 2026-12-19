import { replayPanel } from './trail-replay.js';
import { leadChart } from './trail-recap.js';
import { buildCourse, LEGS_PER_LOOP } from './course.js';
import { cards, gear, newRun, pace, wager, kickValue, preview, play, equip, FULL, PACES } from './chase.js';
import { createScene } from './scene.js';
import { createTrailAudio } from './trail-audio.js';
import { badge, icon } from './trail-icons.js';
import { dailySeed, loadGame, saveGame } from './trail-save.js';
import { coachEnabled, coachLine, setCoach } from './trail-coach.js';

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
  const titleArt = createScene(canvas, true);
  const stageArt = createScene(canvas);
  const audio = createTrailAudio();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let sound = false, mode = 'home', busy = false, visible = false, stored = true;
  let run = saves.last, action, record = false;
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
          <button data-do="play" class="t-primary">${icon('play')}${pending() ? 'Resume · leg '+(position()+1) : 'Start run'}</button>
          <button data-do="help" class="t-outline">${icon('guide')}How to play</button>
        </div>
        <div class="t-row t-deals">
          ${pending() ? '<button data-do="fresh">New run</button>' : ''}
          <button data-do="daily">${icon('flag')}Daily deal${saves.daily ? ' · '+clock(saves.daily.seconds) : ''}</button>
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
    saves.last = run;
    if (!pending()) {
      record = !saves.best || run.seconds < saves.best.seconds;
      if (record) saves.best = run;
      if (run.seed === dailySeed() && (!saves.daily || run.seconds < saves.daily.seconds)) saves.daily = run;
    }
    stored = saveGame(saves);
  }

  function start(seed) {
    run = newRun(seed);
    record = false;
    save();
    audio.play('start');
    board();
  }
  function resume() {
    if (pending()) board();
    else start(fresh());
  }

  function backdrop() {
    const l = current();
    const t = course.start + 500 * (l ? l.before + l.after : 2 * course.elapsed);
    const edge = 80*60000;
    const mood = Math.abs(t - course.sunrise) < edge || t < course.dawn + edge ?
      'sunrise' : Math.abs(t-course.sunset) < edge ? 'dusk' : l?.night ? 'night' : 'day';
    titleArt.hide();
    stageArt.show({ mood, gap: lead(), variant: l?.number ?? 8 });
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

  function route() {
    const l = current();
    const legs = course.legs.filter(t => t.loop === l.loop);
    return `<button data-do="book" class="t-route" aria-label="Loop ${l.loop} elevation and terrain. Open all splits">
      ${legs.map(t => `<span class="${t===l?'here':t.number<l.number?'past':''}">
        ${profile(t)}<small>${t.number < l.number ? '✓ ' : ''}${t.terrain}</small></span>`).join('')}
    </button>`;
  }

  function hero() {
    const l = current();
    const last = run.history.at(-1);
    const splits = last ? `<button class="t-last" data-do="book">
      ${PACES[last.p]} · ${cards[last.id].name}<b class="${tone(last.saved)}">${delta(last.saved)}</b></button>` : '';
    return `<section class="t-sky"><div class="t-wrap">
      <div class="t-leg">
        <div class="t-kicker">Loop ${l.loop} / 3 &nbsp; · &nbsp; Leg ${pad(position()+1)} / ${total}</div>
        <h1>${l.terrain}${l.night ? icon('moon') : ''}</h1>
        <p>${l.from.toFixed(2)} → ${l.to.toFixed(2)} mi &nbsp; ↑ ${Math.round(l.climb)} ft</p>
        <p>Ghost ${short(l.split)} <span>· Stops ${short(l.stopped)}</span></p>
      </div>
      ${splits}
      <div class="t-resolve" role="status"></div>
    </div></section>`;
  }

  function board() {
    mode = !pending() ? 'finish' : run.offers.length ? 'camp' : 'race';
    main.className = 't-stage t-' + mode;
    header();
    if (mode === 'race') {
      action = { slot: position() === 0 ? 0 : null, p: run.energy ? 1 : 0, kick: false };
      content.innerHTML = hero() + route() + '<section class="t-wrap t-board"></section>';
      choices();
    } else if (mode === 'camp') camp();
    else finish();
    backdrop();
    window.scrollTo(0,0);
  }

  function sideline(hint = '', decision = null) {
    const advice = coachLine(course,run,saves.best,decision);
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
        ${advice ? `<p class="t-coach" ${coaching?'':'hidden'}>${advice}</p>` : ''}
        ${hint ? `<p class="t-hint">${icon('flag')}${hint}</p>` : ''}
      </div>
    </div>`;
  }

  function choices(changed = false) {
    const row = content.querySelector('.t-board');
    const focus = row.contains(document.activeElement) ? document.activeElement.dataset.do : null;
    const l = current();
    const forecast = preview(course, run, action);
    const base = l.split + (forecast ?? preview(course,run,{...action,slot:0})).handicap;
    const legal = forecast && forecast.energy >= 0;
    const charge = run.sparks === FULL;
    const next = course.legs[position()+1];
    const bet = wager(run,legal ? forecast : null);
    const hint = !next ? 'End of recording · '+course.miles.toFixed(2)+' mi' :
      'Next up · ' + next.terrain + ' · ↑ ' + Math.round(next.climb) + ' ft' +
        (next.night ? ' · Night' : '') + (next.stopped>=180 ? ' · Stops '+short(next.stopped) : '');
    row.innerHTML = `<div class="t-table">
        <div class="t-caption"><h2>Choose a pace</h2><span>Base ${short(base)}${run.last === null ? '' : ' · Last pace '+PACES[run.last]}</span></div>
        <div class="t-paces">${PACES.map((label,p) => {
          const v = pace(l,p,run);
          return `<button data-do="pace${p}" aria-pressed="${p===action.p}">
            <strong>${label}</strong><span>${v.minutes === 0 ? 'Base' : v.minutes > 0 ? 'Save '+v.minutes+'m' : 'Add '+(-v.minutes)+'m'}
            <b class="${tone(v.energy)}">${signed(v.energy)}${icon('bolt')}</b></span></button>`;
        }).join('')}</div>
        <div class="t-caption"><h2>Play a card</h2><span>Match earns 1 spark · Miss saves 1 min</span></div>
        <div class="t-hand">${run.hand.map((id,slot) => {
          const item = cards[id];
          const hit = item.matches(l,action.p,run);
          return `<button data-do="card${slot}" class="t-card ${hit?'hit':''}" aria-pressed="${action.slot===slot}">
            ${art(item)}<span class="t-key">${slot+1}</span>
            ${hit ? '<span class="t-match">'+icon('spark')+'Match</span>' : ''}
            <strong>${item.name}</strong><span>${item.hit}</span>
            <b>Save ${item.minutes} min${item.energy ? ' &nbsp; +'+item.energy+icon('bolt') : ''}</b>
          </button>`;
        }).join('')}</div>
        ${sideline(hint, changed ? {...action, turn:forecast} : null)}
        ${bet ? `<div class="t-bet-line">${icon('flag')}<span>Wager · ${bet.goal}</span>
          <b>${legal?'→ ':''}${bet.minutes ? (bet.minutes>0?'Win 6m':'Lose 6m') :
            Math.min(bet.progress,bet.target)+'/'+bet.target+' · '+bet.left+' left'}</b></div>` : ''}
      </div>
      <aside class="t-move">
        <div class="t-caption"><h2>${icon('bolt')} Energy</h2>
          <strong>${run.energy}${forecast ? ' → '+forecast.energy : ''} / 9</strong></div>
        <div class="t-meter" aria-hidden="true">${Array.from({length:9},(_,i) =>
          `<i class="${i<run.energy ? 'lit' : ''} ${forecast && i>=forecast.energy && i<run.energy ? 'spent' : forecast && i>=run.energy && i<forecast.energy ? 'recovered' : ''}"></i>`
        ).join('')}</div>
        <div class="t-charger">
          <div><small>Sparks${legal?' → '+forecast.sparks:''}</small><span aria-label="${run.sparks} of 3 sparks">${[0,1,2].map(i =>
            `<i class="${i<run.sparks?'lit':''}">${icon('spark')}</i>`).join('')}</span></div>
          <button data-do="kick" class="t-kick" aria-pressed="${action.kick}" ${!charge?'disabled':''}>
            ${action.kick?'✓ ':''}Kick · ${kickValue(l,run)}m</button>
        </div>
        <button class="t-gear-link" data-do="pack">${icon('pack')} Gear · ${run.gear.length}
          <i>${run.gear.map(id=>icon(gear[id].icon)).join('') || 'First pick after leg 4'}</i> ›</button>
        <button class="t-forecast" data-do="math"><small>Leg forecast <i>ⓘ</i></small>
          ${!forecast ? '<strong>Pick a card</strong>' : !legal ?
            '<strong class="t-minus">Need '+(-forecast.energy)+' energy</strong>' :
            '<strong class="'+tone(forecast.saved)+'">'+delta(forecast.saved)+'</strong>'}
          ${legal && (forecast.kick || forecast.gearMin || forecast.betMin) ?
            '<span class="t-mods">'+[forecast.gearMin && 'Gear '+forecast.gearMin+'m',
               forecast.kickMin && 'Kick '+forecast.kickMin+'m', forecast.betMin && 'Wager '+signed(forecast.betMin)+'m'
              ].filter(Boolean).join(' · ')+'</span>' : ''}
          <span>${legal?'Split '+short(forecast.split)+' · '+gap(lead()+forecast.saved):forecast?'Try hiking to recover':'Preview your split'}</span>
        </button>
        <button class="t-primary" data-do="run" ${legal?'':'disabled'}>${PACES[action.p]} · Leg ${position()+1} ${icon('right')}</button>
      </aside>
      ${!stored?'<p>Local save unavailable. Keep this tab open to continue.</p>':''}`;
    if (focus) row.querySelector('[data-do="'+focus+'"]')?.focus({preventScroll:true});
    if (forecast) announce(legal ? delta(forecast.saved)+', '+forecast.energy+' energy, '+forecast.sparks+' sparks' : 'Insufficient energy');
  }

  function resolve() {
    const turn = preview(course,run,action);
    if (!turn || turn.energy < 0 || busy) return;
    busy = true;
    const duration = reduced.matches ? 120 : 1150;
    const boardEl = content.querySelector('.t-board');
    boardEl.inert = true;
    audio.play('run');
    run = play(course,run,action);
    save();
    if (!reduced.matches) stageArt.run(lead(), turn.kick, duration, turn.p);
    const result = content.querySelector('.t-resolve');
    const oldLead = lead()-turn.saved;
    const event = oldLead<0 && lead()>0 ? 'You take the lead!' :
      oldLead>0 && lead()<0 ? 'Ghost takes the lead' : turn.kick ? 'Kick!' : '';
    result.innerHTML = `<b>${event || delta(turn.saved)}</b>
      <span>${cards[turn.id].name}${turn.match?' · Match!':''} · ${event?delta(turn.saved):short(turn.split)}${turn.betMin ? ' · Wager '+(turn.betMin>0?'won':'lost'):''}</span>`;
    result.classList.add('on');
    announce(delta(turn.saved)+'. '+gap(lead()));
    if (!reduced.matches) {
      const [you,ghost,margin] = nav.querySelectorAll('.t-clocks b');
      const mark = content.querySelector('.t-route .here');
      const t0 = performance.now();
      function count(now) {
        if (!mark.isConnected) return;
        const part = Math.min(1,(now-t0)/duration);
        const recorded = course.legs[position()-1];
        const diff = Math.round(oldLead+turn.saved*part);
        you.textContent = clock(run.seconds-Math.round(turn.split*(1-part)));
        ghost.textContent = clock(recorded.before+Math.round(recorded.split*part));
        margin.textContent = gap(diff);
        margin.closest('.t-field').className = 't-field '+tone(diff);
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

  function camp() {
    const l = current();
    const completed = position()%LEGS_PER_LOOP === 0;
    const bet = wager(run);
    const last = run.history.at(-1);
    content.innerHTML = `<section class="t-sky"><div class="t-wrap">
      <div class="t-leg"><div class="t-kicker">Gear pick ${run.gear.length+1} / 5 · Mile ${l.from.toFixed(2)}</div>
      <h1>${completed?'Loop '+(l.loop-1)+' done':'Half loop'}</h1>
      <p>Leg ${position()} · ${delta(last.saved)}${last.betMin ? (last.betMin>0?' · Wager won':' · Wager lost') : ''}</p></div></div></section>
      ${route()}
      <section class="t-wrap t-camp-pick">
        <h2>Take one for the trail</h2>
        <p>Keep its bonus for all ${total-position()} remaining legs. Your next leg is ${l.terrain.toLowerCase()}.</p>
        ${sideline()}
        <label class="t-bet-option">
          <input type="checkbox" id="t-bet"><span><b>Wager 6 min · ${bet.goal}</b>
          <small>Optional for the next 4 legs. Save 6 min if you pull it off, lose 6 if you miss.</small></span>
        </label>
        <div class="t-hand">${run.offers.map(id => `<button class="t-card" data-do="take-${id}">
          ${art(gear[id])}<strong>${gear[id].name}</strong><span>${gear[id].text}</span>
          <b>Equip ${icon('right')}</b></button>`).join('')}</div>
        <button class="t-link" data-do="pack">${icon('pack')} Current gear & hand · ${run.energy} energy</button>
      </section>`;
  }

  function finish() {
    const win = lead()>0;
    const hits = run.history.filter(t=>t.match).length;
    const kicks = run.history.filter(t=>t.kick).length;

    const title = win ? 'Ghost beaten' : lead() === 0 ? 'Dead heat' : 'Ghost wins';
    content.innerHTML = `<section class="t-sky"><div class="t-wrap">
      <div class="t-leg"><div class="t-kicker">${course.miles.toFixed(2)} miles · End of recording</div>
      <h1>${title}</h1><p>${clock(run.seconds)} · ${gap(lead())}</p></div></div></section>
      <section class="t-wrap t-results">
        <div class="t-kicker">Deal ${run.seed}${record?' · Personal best':''}</div>
        <h2>${prize(course,run)} · ${hits} matches · ${kicks} kicks</h2>
        ${sideline()}
        <section class="t-gap-chart" aria-label="Cumulative gap by leg. Use arrow keys to inspect a split."></section>
        <div class="t-medals">
          ${[['Bronze','Beat 25:18:24',win],['Silver','Beat 24:31:00',run.seconds<(cut-course.start)/1000],['Gold','Break 24 hours',run.seconds<86400]]
            .map(([label,goal,earned])=>`<div class="${earned?'earned':''}">${icon(earned?'check':'flag')}<strong>${label}</strong><span>${goal}</span></div>`).join('')}
        </div>
        <div class="t-row">
          <button class="t-primary" data-do="rematch">${icon('refresh')}Same deal</button>
          <button class="t-outline" data-do="fresh">New run ${icon('right')}</button>
          <button class="t-outline" data-do="replay">${icon('play')}Watch replay</button>
          <button class="t-outline" data-do="book">Review splits</button>
        </div>
        <p>${run.bets.some(Boolean) ? 'Wagers won · '+run.history.filter(t=>t.betMin>0).length+' of '+run.bets.filter(Boolean).length+' · ' : ''}
          Game results cover the recorded three loops of the Riverlands 100.</p>
        ${!stored?'<p>Local save unavailable on this device.</p>':''}
      </section>`;
    leadChart(content.querySelector('.t-gap-chart'), course, run, (i, margin) => {
      const turn = run.history[i];
      return `Leg ${i+1} · ${PACES[turn.p]} + ${cards[turn.id].name} · ${delta(turn.saved)} · ${gap(margin)}`;
    });
  }

  function popup(title, html) {
    dialog.innerHTML = `<header><h2 id="trail-title">${title}</h2>${control('close','Close','close','t-square')}</header>
      <div class="t-dialog-body">${html}</div>`;
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function help() {
    popup('How to beat the ghost', `
      <p>Get to the end of the recording in under <b>${clock(course.elapsed)}</b>. You have 24 legs, three loops and all the thinking time you want.</p>
      <p>Tap Coach to turn the commentary on or off. The coach can compare loop splits with your personal best on this device.</p>
      <h3>1 · Set your pace</h3>
      <p>Your base time includes a game handicap. Beat the ghost by saving more than that difference. Hike to refill energy, Run at base pace or Surge to gain time. Hiking costs less time on climbs. A surge is cheaper on rolling ground and descents.</p>
      <h3>2 · Choose one card</h3>
      <p>Meet its condition for the printed reward and one spark. A miss still saves one minute. The other three cards stay in your hand. Save Gravity for a descent or hike now to set up Breakaway.</p>
      <h3>3 · Spend three sparks on a kick</h3>
      <p>Switch on Kick to save 7 minutes, or 11 on rolling ground and descents. Your kick spends the sparks first, so a matching card starts the next charge.</p>
      <h3>4 · Check the forecast and run</h3>
      <p>Tap the forecast for the math. You can use energy earned on this leg right away. Every fourth leg brings a permanent gear pick until the final stretch. Open the map to plan ahead.</p>
      <p>At a gear pick, you can bet six minutes on your next four legs. The forecast includes the result on the fourth leg. Leave the box unchecked to skip the bet.</p>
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
      <details><summary>Keyboard controls</summary><p>A / S / D for Hike, Run or Surge. 1–4 for cards. K toggles a kick. Space runs the leg. Escape closes a panel.</p></details>
      <button class="t-primary" data-do="close">Got it ${icon('check')}</button>`);
  }

  function math() {
    const l = current();
    const v = preview(course,run,action) || preview(course,run,{...action,slot:0});
    const cost = n => (n > 0 ? '−' : n < 0 ? '+' : '') + short(n);
    popup('Leg '+(position()+1)+' forecast',
      strip('Recorded ghost',short(l.split)) +
      strip('Game handicap',cost(-v.handicap)) +
      strip('Base game split',short(l.split + v.handicap)) +
      (action.slot===null?'<p>Choose a card for the full breakdown.</p>':
        strip(PACES[v.p], cost(v.paceMin*60))+
        strip(cards[v.id].name + (v.match?' · Match':' · Miss'), cost(v.cardMin*60)) +
        Object.entries(v.bonus).map(([id,min])=>strip(gear[id].name,cost(min*60))).join('') +
        (action.kick?strip('Kick',cost(v.kickMin*60)):'') +
        (v.betMin?strip('Wager '+(v.betMin>0?'won':'lost'),cost(v.betMin*60)):'') +
        strip('Your split',v.energy<0?'Low energy':short(v.split)) +
        strip('Energy',run.energy+' → '+v.energy) + strip('Sparks',run.sparks+' → '+v.sparks)) +
      `<p>The game adds ${15+l.loop*3}% of the ghost’s moving time and subtracts a quarter of its low-speed time. Night legs add two minutes. The percentage rises from 18% to 21% to 24% across the loops.</p>`);
  }

  function book() {
    let advantage=0;
    const rows = course.legs.map((l,i)=>{
      const v = run.history[i];
      if (v) advantage += v.saved;
      return `${l.number===1?'<tr class="t-loop"><th colspan="5">Loop '+l.loop+'</th></tr>':''}
      <tr class="${i===position()?'t-now':''}">
        <td><b>${i+1} · ${l.terrain}${l.night?' ☾':''}</b><small>${l.from.toFixed(2)}–${l.to.toFixed(2)} mi</small></td>
        <td>↑ ${Math.round(l.climb)} ft<small>${timeOfDay.format(course.start+l.before*1000)}</small></td>
        <td>${short(l.split)}<small>Stops ${short(l.stopped)}</small></td>
        <td>${v?short(v.split)+'<small>'+PACES[v.p]+(v.kick?' + Kick':'')+' · '+cards[v.id].name+'</small>':'—'}</td>
        <td class="${v?tone(advantage):''}">${v?gap(advantage):'—'}</td>
      </tr>`;
    }).join('');
    popup('Route & splits', `<p>Deal ${run.seed} · Times under ascent are leg starts on the recorded clock in Maine. The gap is cumulative.</p>
      <div class="t-scroll"><table><thead><tr><th>Leg</th><th>Ascent</th><th>Ghost</th><th>You</th><th>Gap</th></tr></thead><tbody>${rows}</tbody></table></div>
      <button class="t-link" data-do="dashboard">${icon('map')}Open the race dashboard</button>`);
    dialog.querySelector('.t-now')?.scrollIntoView({block:'center'});
  }

  function packList() {
    popup('Trail pack',`<p>Deal ${run.seed} · ${run.deck.length} in draw pile · ${run.discard.length} discarded</p>
      <h3>Gear</h3>${run.gear.map(id=>strip(icon(gear[id].icon)+gear[id].name,gear[id].text)).join('') || '<p>Pick your first piece of gear after leg 4.</p>'}
      <h3>In hand</h3>${run.hand.map(id=>strip(cards[id].name,cards[id].hit+' · '+cards[id].minutes+' min'+(cards[id].energy?' · +'+cards[id].energy+' energy':''))).join('')}
      <h3>Still to draw</h3><p>${run.deck.map(id=>cards[id].name).sort().join(' · ') || 'Discard pile shuffles on the next play.'}</p>`);
  }

  function change(what) {
    if (busy) return;
    if (dialog.open) dialog.close();
    if (what === 'close') return;
    if (what === 'home') { home(); window.scrollTo(0,0); }
    if (what === 'about') onAbout();
    if (what === 'coach') {
      coaching = !coaching;
      setCoach(coaching);
      const button = content.querySelector('[data-do="coach"]');
      button.setAttribute('aria-pressed',String(coaching));
      button.querySelector('small').textContent = coaching ? 'On' : 'Off';
      const tip = content.querySelector('.t-coach');
      if (tip) tip.hidden = !coaching;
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
    if (what === 'replay') {
      popup('Race replay', '');
      replayPanel({ dialog, points, metrics, course, run, clock, reduced: reduced.matches });
    }
    if (what === 'math') math();
    if (what === 'pack') packList();
    if (what === 'results') board();
    if (what === 'play') resume();
    if (what === 'rematch') start(run.seed);
    if (what === 'fresh' || what === 'daily') {
      if (pending() && what === 'daily' && run.seed === dailySeed()) return resume();
      if (pending() && position()) {
        popup('Replace your run?',`<p>You’ve played ${position()} legs. Starting over replaces this run on this device. Your best time stays.</p>
          <div class="t-row"><button class="t-outline" data-do="close">Keep run</button>
          <button class="t-primary" data-do="confirm-${what}">Start over</button></div>`);
      } else start(what==='daily' ? dailySeed() : fresh());
    }
    if (what.startsWith('confirm-')) start(what==='confirm-daily'?dailySeed():fresh());
    if (what.startsWith('take-')) {
      run = equip(run,what.slice(5),document.getElementById('t-bet').checked);
      audio.play('deal');
      save();
      board();
    }
    if (what==='run') resolve();
    if (/^(pace|card)\d$/.test(what) || what==='kick') {
      if (what.startsWith('pace')) action.p = Number(what[4]);
      if (what.startsWith('card')) action.slot = Number(what[4]);
      if (what==='kick' && run.sparks===FULL) action.kick = !action.kick;
      audio.play('select');
      choices(true);
    }
  }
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
    if (!visible || mode!=='race' || busy || dialog.open || e.altKey || e.metaKey ||
        e.ctrlKey || e.repeat || document.querySelector('.modal.open')) return;
    const command = { a:'pace0', s:'pace1', d:'pace2', 1:'card0', 2:'card1', 3:'card2',
      4:'card3', k:'kick', ' ':'run' }[e.key.toLowerCase()];
    // Preserve normal Space activation on navigation and dialog buttons.
    if (e.key === ' ' && e.target.closest('button') && !e.target.closest('.t-paces,.t-hand,.t-kick,.t-forecast,[data-do="run"]')) return;
    if (command) {
      e.preventDefault();
      change(command);
      if (command !== 'run') content.querySelector('[data-do="'+command+'"]')?.focus({preventScroll:true});
    }
  });

  return {
    show(resumeRace = false) {
      visible=true;
      if (resumeRace) resume();
      else home();
    },

    hide() {
      visible=false;
      titleArt.hide();
      stageArt.hide();
      audio.stop();
    }
  };
}
