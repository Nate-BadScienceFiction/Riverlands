// Taps still select. A card is only moved once the player releases it on
// an editable hill. While travelling the card is just an inked name tag.
export function cardDrag(root, label, drop) {
  let grab = null, suppress = false;

  function cancel() {
    if (!grab) return;
    const {source, badge, target, pointer} = grab;
    grab = null;
    target?.classList.remove('t-drop');
    root.classList.remove('is-carrying');
    source.classList.remove('t-origin');
    badge?.remove();
    if (source.hasPointerCapture(pointer)) source.releasePointerCapture(pointer);
  }

  function move(e) {
    if (!grab || grab.pointer!==e.pointerId) return;
    const {source,pointer,slot} = grab;
    const x=e.clientX,y=e.clientY;
    if (!grab.badge) {
      if (Math.hypot(x-grab.x,y-grab.y)<8) return;
      source.setPointerCapture(pointer);
      source.classList.add('t-origin');
      root.classList.add('is-carrying');
      const badge=document.createElement('div');
      badge.className='t-carry';
      badge.setAttribute('aria-hidden','true');
      badge.append(source.querySelector('.t-stamp').cloneNode(true),document.createElement('span'));
      root.append(badge);
      grab.badge=badge;
      suppress=true;
    }
    const target=document.elementFromPoint(x,y)?.closest('[data-do^="hill-"],[data-do="scout"]') || null;
    if (target!==grab.target) {
      grab.target?.classList.remove('t-drop');
      grab.target=target;
      target?.classList.add('t-drop');
      grab.badge.lastChild.textContent=label(slot,target?.dataset.do);
    }
    const left=Math.max(5,Math.min(innerWidth-178,x-82));
    const top=y>85?y-71:y+20;
    grab.badge.style.transform=`translate(${left}px,${top}px) rotate(-3deg)`;
  }

  root.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0) return;
    cancel();
    suppress=false;
    const source=e.target.closest('.t-table .t-card');
    if (!source || source.closest('[inert]')) return;
    // Leave the text half of a touch card available for normal page scrolling.
    if (e.pointerType==='touch' && !e.target.closest('.t-stamp')) return;
    grab={source,pointer:e.pointerId,slot:Number(source.dataset.do.slice(4)),x:e.clientX,y:e.clientY};
  });
  root.addEventListener('pointermove',move);
  // A fast touch drag can get treated as a fling, consuming the next
  // tap as a request to stop scrolling. Only claim actual card drags.
  root.addEventListener('touchmove',e=>{
    if (grab?.badge && e.cancelable) e.preventDefault();
  },{passive:false});
  root.addEventListener('pointerup',e=>{
    if (!grab || grab.pointer!==e.pointerId) return;
    move(e);
    const {slot,target} = grab;
    cancel();
    if (target) drop(slot,target.dataset.do);
  });
  for (const kind of ['pointercancel','lostpointercapture']) {
    root.addEventListener(kind,e=>{
      if (grab?.pointer===e.pointerId && (kind==='pointercancel'||e.target===grab.source)) cancel();
    });
  }
  // On an invalid drop the browser can still send a click to the source.
  root.addEventListener('click',e=>{
    if (suppress && e.detail) {
      e.preventDefault();
      e.stopPropagation();
      suppress=false;
    }
  },true);
  window.addEventListener('blur',cancel);
  document.addEventListener('keydown',e=>{
    if (!grab) return;
    if (grab.badge) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    cancel();
  },true);
  return cancel;
}
