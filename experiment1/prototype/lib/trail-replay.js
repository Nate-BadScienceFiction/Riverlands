import { M_TO_MI } from './gpx.js';
import { cards, PACES } from './chase.js';

// At each game boundary, map the simulated clock back to the corresponding
// watch time. Within that leg preserve the shape of the recorded pacing.
export function replayAt(points, metrics, course, run, seconds) {
  const elapsed = Math.max(0, seconds);
  function locate(player) {
    let i = 0;
    let start = 0;
    const duration = k => player ? run.history[k].split : course.legs[k].split;
    while (i < course.legs.length - 1 && start + duration(i) <= elapsed) {
      start += duration(i++);
    }
    const leg = course.legs[i];
    const fraction = Math.min(1, (elapsed - start) / duration(i));
    const watch = course.start + (leg.before + leg.split * fraction) * 1000;
    let a = leg.a, b = leg.b;
    while (b - a > 1) {
      const mid = (a+b) >> 1;
      if (+points[mid].time <= watch) a = mid;
      else b = mid;
    }
    const dt = points[b].time - points[a].time;
    const t = dt > 0 ? (watch - points[a].time) / dt : 0;
    const mix = (x,y) => x + (y-x)*t;
    return {
      lat: mix(points[a].lat, points[b].lat), lon: mix(points[a].lon, points[b].lon),
      miles: mix(metrics.cumDist[a], metrics.cumDist[b]) * M_TO_MI,
      leg, index: i, done: elapsed >= (player ? run.seconds : course.elapsed)
    };
  }
  return { player: locate(true), ghost: locate(false) };
}

export function trailProjection(points) {
  // Local equirectangular projection, rotated so north points right.
  const lat = points.map(p=>p.lat), lon = points.map(p=>p.lon);
  const lo = Math.min(...lat), hi = Math.max(...lat);
  const west = Math.min(...lon), east = Math.max(...lon);
  const scale = 560 / (hi-lo);
  const cos = Math.cos((hi+lo)*Math.PI/360);
  const height = Math.ceil((east-west)*cos*scale)+40;
  const x = p => 20 + (p.lat-lo)*scale;
  const y = p => 20 + (p.lon-west)*cos*scale;
  const path = (a,b) => 'M' + points.slice(a,b+1).map(p => x(p).toFixed(1)+','+y(p).toFixed(1)).join('L');
  return {height,x,y,path};
}

export function replayPanel({ dialog, points, metrics, course, run, clock, reduced }) {
  const host = dialog.querySelector('.t-dialog-body');
  const end = Math.max(course.elapsed,run.seconds);
  const {height,x,y,path} = trailProjection(points);
  host.innerHTML = `<div class="t-replay">
    <div class="t-tape">
      <span class="t-gold">● You <b></b><small></small></span>
      <span>Elapsed <b></b><small></small></span>
      <span class="t-cyan">◇ GPX ghost <b></b><small></small></span>
    </div>
    <svg class="t-trace" role="img" aria-label="Riverlands GPS track with north to the right" viewBox="0 0 600 ${height}">
      <text x="525" y="35" fill="#c3dcd6" font-size="17">N →</text>
      <g stroke-linejoin="round" stroke-linecap="round" fill="none">
        ${metrics.loops.map(l=>`<path d="${path(l.startIdx,l.endIdx)}" stroke="#5d8180" stroke-width="2"/>`).join('')}
        <path class="t-part" stroke="#ffcc66" stroke-width="3"/>
      </g>
      <circle id="dot-player" r="8" fill="#ffc557" stroke="#102426" stroke-width="3"/>
      <path id="dot-ghost" d="M0 -12 12 0 0 12 -12 0Z" fill="none" stroke="#9bfff2" stroke-width="3"/>
    </svg>
    <p class="t-at-leg"></p>
    <input type="range" min="0" max="${end}" step="1" value="0" aria-label="Replay elapsed time">
    <div class="t-row"><button class="t-primary" id="t-watch"></button>
      <button class="t-outline" id="t-back">Previous leg</button>
      <button class="t-outline" id="t-forward">Next leg</button></div>
    <p>Gold marks your current leg. The ghost follows the recorded timestamps. Your position uses the same track, scaling time within each leg to your game split. Both markers interpolate between samples.</p>
  </div>`;

  const [you,elapsed,ghost] = host.querySelectorAll('.t-tape span');
  const slider = host.querySelector('input');
  const toggle = host.querySelector('#t-watch');
  const starts = [0];
  for (const t of run.history) starts.push(starts.at(-1)+t.split);
  let time = 0, frame = 0, last = 0, active = -1;
  const paintRunner = (elem,id,pos) => {
    elem.querySelector('b').textContent = pos.miles.toFixed(2)+' mi';
    elem.querySelector('small').textContent = pos.done ? 'Track complete' : 'Loop '+pos.leg.loop+' · Leg '+(pos.index+1);
    host.querySelector(id).setAttribute('transform',`translate(${x(pos)} ${y(pos)})`);
  };
  function seek(t) {
    time = Math.min(end,Math.max(0,t));
    const {player:p,ghost:g} = replayAt(points,metrics,course,run,time);
    paintRunner(you,'#dot-player',p);
    paintRunner(ghost,'#dot-ghost',g);
    const difference = p.miles-g.miles;
    elapsed.querySelector('b').textContent = clock(Math.floor(time));
    elapsed.querySelector('small').textContent = Math.abs(difference)<0.005 ? 'Same distance' :
      Math.abs(difference).toFixed(2)+' mi '+(difference>0?'ahead':'behind');
    if (active!==p.index) {
      active=p.index;
      host.querySelector('.t-part').setAttribute('d',path(p.leg.a,p.leg.b));
    }
    const move = run.history[active];
    host.querySelector('.t-at-leg').textContent = p.done ? 'Your game time · '+clock(run.seconds) :
      'Leg '+(active+1)+' · '+p.leg.terrain+' · '+PACES[move.p]+' + '+cards[move.id].name+(move.kick?' + Kick':'');
    slider.value=Math.floor(time);
    slider.setAttribute('aria-valuetext',clock(Math.floor(time)));
    if (time===end) pause();
  }
  function pause() {
    cancelAnimationFrame(frame);
    frame=0;
    toggle.textContent = time===end ? 'Replay' : 'Play';
  }
  function tick(now) {
    if (!dialog.open || !toggle.isConnected) return pause();
    if (now-last >= 1000/30) {
      seek(time + Math.min(now-last,100)*end/36000);
      last=now;
    }
    if (time<end) frame=requestAnimationFrame(tick);
  }
  function start() {
    if (time===end) seek(0);
    toggle.textContent='Pause';
    last=performance.now();
    frame=requestAnimationFrame(tick);
  }
  function jump(t) { seek(t); pause(); }
  slider.oninput = () => jump(slider.valueAsNumber);
  host.querySelector('#t-back').onclick = () => jump(starts.findLast(t=>t<time-1) ?? 0);
  host.querySelector('#t-forward').onclick = () => jump(starts.find(t=>t>time+1) ?? end);
  toggle.onclick = () => frame ? pause() : start();
  dialog.addEventListener('close',pause,{once:true});
  seek(0);
  if (reduced) pause();
  else start();
}
