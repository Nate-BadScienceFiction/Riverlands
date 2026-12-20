// Show the accumulated difference at every leg boundary. The bars are
// equally spaced game legs, not an elevation profile or a time scale.
export function leadChart(host, course, run, describe, initial) {
  let lead = 0;
  const gaps = run.history.map(t => (lead += t.saved));
  const high = Math.max(60, ...gaps), low = Math.min(-60, ...gaps);
  const y = value => 100 * (high - value) / (high - low);
  const fastest = run.history.reduce((best,t,i) => t.saved > run.history[best].saved ? i : best,0);
  host.innerHTML = `<div class="t-gap-track" style="--even:${y(0)}%">
    ${gaps.map((gap,i) => {
      const label = describe(i,gap);
      const top = y(Math.max(0,gap));
      const height = Math.abs(y(0)-y(gap));
      return `<button type="button" aria-label="${label}" class="${gap<0?'t-behind':''}">
        <i style="top:${top}%;height:${height}%"></i></button>`;
    }).join('')}</div>
    <div class="t-divisions">${[...new Set(course.legs.map(l=>l.loop))].map(n => '<span>Loop '+n+'</span>').join('')}</div>
    <p aria-live="polite"></p>`;
  const buttons = host.querySelectorAll('button');
  const note = host.querySelector('p');
  function show(index) {
    for (const [i,button] of buttons.entries()) {
      button.setAttribute('aria-pressed', i === index);
      button.tabIndex = i === index ? 0 : -1;
    }
    note.textContent = describe(index,gaps[index]);
  }
  for (const [i,button] of buttons.entries()) {
    // A finishing click can leave the pointer resting over a newly drawn
    // bar. Keep the reviewed stretch selected until the player moves.
    button.onpointermove = button.onclick = button.onfocus = () => show(i);
    button.onkeydown = e => {
      if (e.key === 'ArrowRight') buttons[i+1]?.focus();
      if (e.key === 'ArrowLeft') buttons[i-1]?.focus();
    };
  }
  show(initial ?? fastest);
}
