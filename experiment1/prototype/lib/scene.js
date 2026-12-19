// Original layered landscape and two articulated runners. The setting is
// illustrative. Sky colours follow the watch clock, never the player's clock.
const TAU = Math.PI * 2;
function randomStream(seed) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
}
function polygon(c, fill, ...xy) {
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
  c.closePath();
  c.fill();
}
function oval(c, color, x, y, rx, ry = rx) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
}
function fade(c, y0, y1, ...colors) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function pine(c, r, x, floor, h, fill, aspect = 1) {
  const span = h * (0.09 + r() * 0.1) * aspect;
  const top = floor - h;
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(x, top);
  for (const sign of [1, -1]) {
    const rows = h > 100 ? 30 : 10;
    for (let i = 0; i < rows; i++) {
      const t = (sign > 0 ? i + 1 : rows - i) / rows;
      const dx = sign * span * (0.55 + r() * 0.65) * Math.pow(t, 0.75);
      const y = top + h * (0.04 + 0.81 * t);
      c.lineTo(x + dx * 0.55, y - sign * h * 0.055);
      c.lineTo(x + dx, y);
      if (h > 60) {
        c.lineTo(x + dx * 0.81, y - h * 0.011);
        c.lineTo(x + dx * 0.93, y + h * 0.009);
      }
    }
    c.lineTo(x + sign * h * 0.008, sign > 0 ? floor : top);
    if (sign > 0) c.lineTo(x - h * 0.008, floor);
  }
  c.closePath();
  c.fill();
}

const colors = {
  sunrise: ['#e78257','#ffbd6e','#ffe396','#fff4ba','#d67a52','#ab5b49','#744047','#39434a','#1a383b','#0e282b','#081f22','#ffc677','#aa5650'],
  day: ['#58a6b2','#b1d9c5','#ffe3a9','#fff9d6','#8ba797','#608c82','#38716a','#215652','#113e40','#0b302e','#082122','#bbe0c4','#458886'],
  dusk: ['#563c61','#ed7464','#ffb766','#fff8bb','#b55b5b','#813e55','#5a3451','#382f48','#1c2a3d','#0e2330','#081c26','#f8986c','#7d3d56'],
  night: ['#091633','#1b3760','#43698b','#e1fbf5','#30537a','#254165','#1d3557','#152843','#0b1c34','#081729','#04101d','#467ca0','#142a54']
};

function landscape(c, w, h, mood, hero, variant) {
  const r = randomStream(437 + variant * 17);
  const [sky, mid, horizon, light, far, ridge, cliffs, shore, trees, near, dark, water, deep] = colors[mood];
  const night = mood === 'night';
  const sunX = w * (hero ? 0.738 : 0.63 + 0.1 * Math.cos(variant));
  const sunY = h * (hero ? 0.335 : 0.29);
  const radius = Math.min(h * (hero ? 0.105 : 0.135), w * 0.102);
  const bank = h * 0.57;
  c.fillStyle = fade(c, 0, bank, sky, mid, horizon);
  c.fillRect(0, 0, w, h);
  if (night) {
    for (let i = 0; i < w * h / 900; i++) {
      const x = r() * w, y = r() * h * 0.48, size = r() ** 4;
      c.globalAlpha = 0.35 + 0.65 * r();
      oval(c, light, x, y, 0.4 + size);
      if (size > 0.94) polygon(c, light, x - 1, y, x, y - 4, x + 1, y, x, y + 4);
    }
    c.globalAlpha = 1;
  }
  const glow = c.createRadialGradient(sunX, sunY, radius, sunX, sunY, radius * 3.6);
  glow.addColorStop(0, light + '73');
  glow.addColorStop(1, light + '00');
  oval(c, glow, sunX, sunY, radius * 3.6);
  oval(c, light, sunX, sunY, radius);
  // Narrow horizontal cloud banks and broken wisps.
  for (let i = 0; i < 32; i++) {
    const x = r() * w, y = h * (0.08 + r() * 0.36), width = r() * w * 0.14;
    c.globalAlpha = (night ? 0.04 : 0.12) + r() * 0.14;
    polygon(c, light, x - width, y, x - width * 0.38, y - h * 0.004,
      x - width * 0.18, y - h * 0.014, x + width * 0.03, y - h * 0.018,
      x + width * 0.27, y - h * 0.008, x + width, y, x + width * 0.25, y + h * 0.004);
  }
  c.globalAlpha = 1;
  c.fillStyle = fade(c, bank, h * 0.83, water, deep);
  c.fillRect(0, bank, w, h - bank);
  // Receding ridgelines with their own forest edge and broken reflections.
  [far, ridge, cliffs, shore].forEach((fill, i) => {
    const base = bank + h * i * 0.019;
    const offset = variant + i * 4.2;
    const height = u => {
      const v = u + offset;
      return h * (0.172 - 0.044 * i + 0.14 * Math.abs(u - 0.67)
        + 0.04 * Math.sin(v * 11) + 0.016 * Math.sin(v * 32) + 0.007 * Math.cos(v * 68));
    };
    const pts = [0,base];
    for (let x = 0; x < w + 3; x += 2) {
      let y = base - Math.max(0, height(x / w)) + (r() - 0.5) * h * 0.008;
      pts.push(x, y);
      if (i > 0 && r() < 0.67) {
        const size = (0.35 + r()) * h * 0.0035 * i * i;
        polygon(c, fill, x - size * 0.4, y + 4, x, y - size, x + size * 0.4, y + 4);
      }
    }
    pts.push(w, base);
    polygon(c, fill, ...pts);
    c.save();
    c.translate(0, base * 2);
    c.scale(1, -0.996);
    c.globalAlpha = 0.22;
    polygon(c, fill, ...pts);
    c.restore();
  });
  for (let i = 0; i < Math.floor(w * 0.9); i++) {
    const y = h * (0.632 + r() * 0.21), x = r() * w;
    c.globalAlpha = 0.07 + r() * 0.4;
    c.fillStyle = r() > 0.4 ? horizon : shore;
    c.fillRect(x, y, 1 + r() ** 2 * w * 0.046, 0.6 + r() * 1.4);
  }
  for (let i = 0; i < 130; i++) {
    const y = h * (0.633 + r() * 0.17), x = sunX + (r() - 0.5) * radius * 2.2;
    c.globalAlpha = 0.12 + r() * 0.75;
    c.fillStyle = light;
    c.fillRect(x, y, 1 + r() * radius * 0.64, 0.5 + r() * 1.8);
  }
  c.globalAlpha = 1;
  // Forested points on opposite banks.
  for (const side of [1,-1]) {
    c.save();
    if (side < 0) { c.translate(w, 0); c.scale(-1,1); }
    const reach = w * (side > 0 ? 0.50 : 0.19);
    const base = h * (side > 0 ? 0.697 : 0.725);
    for (let i = 0; i < 2; i++) {
      const fill = i ? near : trees;
      const end = reach * (1 - i * 0.16);
      polygon(c, fill, 0, base - h * 0.07, end, base, end * 0.8, base + 3, 0, base + 4);
      for (let x = 0; x < end; x += 2 + r() * 3) {
        const t = 1 - x / end;
        pine(c, r, x, base + 1, h * (0.018 + t * (0.048 + r() * 0.17)) * (i ? 0.7 : 1), fill);
      }
    }
    c.restore();
  }
  // Close silhouettes frame the clear view of the runners.
  for (let i = 0; i < 56; i++) {
    const right = i % 2 === 1;
    const u = r() ** 1.5;
    const x = w * (right ? 1 - u * 0.16 : u * 0.39);
    const ht = h * (0.1 + (1 - u) * (0.21 + r() * 0.58));
    pine(c, r, x, h * 0.875, ht, i < 24 ? near : dark);
  }
  if (hero) {
    const tint = c.createLinearGradient(0,0,w*0.7,0);
    tint.addColorStop(0, '#071e21df');
    tint.addColorStop(0.5, '#071e2199');
    tint.addColorStop(1, '#071e2100');
    c.fillStyle = tint;
    c.fillRect(0,0,w,h);
  }
  // Fine stipple gives large areas of sky the texture of ink on paper.
  for (let i = 0; i < w*h*0.09; i++) {
    c.fillStyle = r() > 0.5 ? '#fffae315' : '#17112614';
    c.fillRect(r()*w, r()*h, 1+r(), 1);
  }
}

// Coordinates in runner space. Stance foot moves back under the hip, the
// recovery heel lifts, then the knee drives forward before extension.
const poses = [
  [14,39, 10,20, 0], [4,37, 9,18, 9], [-9,38, 4,19, 18], [-20,37,-6,20, 32],
  [-28,29,-10,19, 49], [-28,19,-7,20, 72], [-22,15,0,20, 92], [-10,19,10,17, 88],
  [4,23,16,12, 57], [16,31,18,12, 16]
];
function joint(c, fill, x, y, u, v, a, b) {
  const len = Math.hypot(u - x, v - y);
  const dx = (y - v) / len, dy = (u - x) / len;
  polygon(c, fill, x + a*dx, y + a*dy, u + b*dx, v + b*dy,
    u - b*dx, v - b*dy, x - a*dx, y - a*dy);
  oval(c, fill, x, y, a);
  oval(c, fill, u, v, b);
}
function stride(c, phase, ghost, night) {
  const ink = ghost ? '#a7eeed' : '#09242c', shadow = ghost ? '#8ebec8' : '#80362c';
  const skin = ghost ? '#ddffff' : '#f79b5a', sun = ghost ? '#fff' : '#ffdb8a';
  const shirt = ghost ? '#edfffd' : '#f14c21', shade = ghost ? '#c9f2ef' : '#b22818';
  const white = ghost ? '#ffffff' : '#ffefcb';
  const t = phase * TAU;
  const bob = 1.8 * Math.sin(t*2 + 0.25);
  c.save();
  c.translate(0, -43 + bob);
  function leg(back) {
    const p = (phase + (back ? 0.5 : 0)) % 1 * poses.length;
    const a = Math.floor(p), b = (a+1)%poses.length;
    const [x,y,kx,ky,angle] = poses[a].map((v,i) => v + (poses[b][i] - v) * (p-a));
    const tone = back ? shadow : skin;
    joint(c, tone, 0,0,kx,ky,5.8,3.5);
    joint(c, tone, kx,ky,x,y,3.3,2);
    joint(c, back ? ink : white, kx*0.35+x*0.65,ky*0.35+y*0.65,x,y,2.7,2.4);
    joint(c, ink, 0,0,kx*0.57,ky*0.57,7.5,6);
    if (!back) joint(c, shirt, -3,-2,kx*0.48-3,ky*0.48,1,1);
    c.save();
    c.translate(x,y);
    c.rotate(angle*Math.PI/180);
    polygon(c, back ? shade : shirt, -3,-2,2,-2,6,0,10,1,10,3,-3,3);
    polygon(c, sun, -3,2,10,2,10,3,7,4,-3,4);
    c.restore();
  }
  function arm(back) {
    const dir = back ? 1 : -1;
    const f = dir * Math.cos(t+0.2);
    const x = 3 + 14*f - 6, y = -24+Math.sqrt(310-(x-3)**2)*0.87;
    const tone = back ? shadow : skin;
    joint(c,tone,4,-24,x,y,3.8,2.8);
    const u=x+13-5*f, v=y-5-7*f;
    joint(c,tone,x,y,u,v,2.8,1.9);
    oval(c,back?shadow:sun,u+1,v-1,3,3.3);
    joint(c,back?shade:shirt,4,-24,(x+4)*0.5,(y-24)*0.5,5.1,4.8);
    if (!back) joint(c,ink,x+(u-x)*0.8,y+(v-y)*0.8,u-1,v+1,2.5,2.5);
  }
  leg(true);
  arm(true);
  leg(false);
  polygon(c,shirt,-8,-2,-5,-20,0,-29,9,-30,14,-23,9,-10,7,-1);
  polygon(c,shade,-8,-2,-5,-20,1,-24,4,-11,10,-12,8,-4);
  joint(c,ink,-8,-13,-4,-23,5.7,5.8);
  joint(c,night?white:sun,-11,-18,-9,-24,1.2,1.4);
  polygon(c,ink,-6,-24,3,-30,10,-29,14,-23,14,-14,10,-14,9,-23,2,-26,-4,-21);
  polygon(c,white,9,-17,13,-17,12,-10,8,-10);
  joint(c,skin,6,-28,9,-34,3.8,4.4);
  oval(c,skin,10,-36,6,7);
  polygon(c,skin,14,-38,18,-34,16,-33,15,-29,10,-29);
  polygon(c,ink,4,-38,13,-38,10,-33,7,-33,6,-30,1,-33);
  polygon(c,ink,11,-37,17,-37,16,-34,13,-34);
  oval(c,shirt,9,-41,7.4,4.6);
  polygon(c,shirt,1,-38,3,-42,16,-42,23,-39,15,-39);
  polygon(c,sun,2,-39,7,-41,15,-41,22,-39,15,-39);
  if(night)oval(c,'#fffef0',16,-40,2.4);
  arm(false);
  c.restore();
}

function trail(c,w,h,night,hero) {
  const r=randomStream(42);
  const dark=night?'#051427':'#092224';
  const soil=night?'#527693':'#da8951';
  const edge=night?'#b2e4e4':'#ffd176';
  const scale=Math.max(0.5,h/420);
  c.fillStyle=dark;
  c.fillRect(0,h*0.82,w,h*0.2);
  c.fillStyle=soil;
  c.fillRect(0,h*0.82,w,h*0.034);
  for(let i=0;i<w;i++){
    const x=r()*w,y=h*(0.81+r()*0.075),s=scale*(1+r()*4);
    polygon(c,r()<0.6?dark:soil,x-s,y,x+s,y,x+2*s,y+s);
    if(i%6===0) {
      c.fillStyle=edge;
      c.fillRect(x,h*(0.82+r()*0.022),s*4,scale);
    }
  }
  for(let i=0;i<w*0.16;i++) {
    const x=r()*w, y=h*(0.87+r()*0.1);
    const size=scale*(2+r()**3*(hero?25:15));
    for(let k=0;k<6;k++){
      const dx=(r()-0.5)*1.4*size;
      polygon(c, r()<0.7?dark:night?'#1b3447':'#284134',x-2,y,x+dx,y-r()*size,x+2,y);
    }
    if (r()<0.25) oval(c,edge,x,y-size*0.8,1.3*scale);
  }
}

function buffer(w,h,dpr=1){
  const el=document.createElement('canvas');
  el.width=Math.ceil(w*dpr);
  el.height=Math.ceil(h*dpr);
  el.getContext('2d').scale(dpr,dpr);
  return el;
}

export function createScene(canvas,hero=false) {
  const c=canvas.getContext('2d');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let w,h,bg,ground,scale,frame=0,active=false;
  let info={mood:'sunrise',variant:0,gap:0},move=null;
  let distance=0,prev=0;
  const sprite=buffer(96,100,2);
  function bake() {
    w=canvas.clientWidth;
    h=canvas.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(2,devicePixelRatio);
    canvas.width=Math.round(w*dpr);
    canvas.height=Math.round(h*dpr);
    c.setTransform(dpr,0,0,dpr,0,0);
    scale=hero?Math.min(w*0.0022,h*0.00245):Math.min(h*0.0045,w*0.00165);
    bg=buffer(w,h,dpr);
    ground=buffer(w,h,dpr);
    landscape(bg.getContext('2d'),w,h,info.mood,hero,info.variant);
    trail(ground.getContext('2d'),w,h,info.mood==='night',hero);
  }
  function draw(now) {
    frame=0;
    if(!active||!w||!h||document.hidden)return;
    if(!motion.matches && now-prev<30) { frame=requestAnimationFrame(draw); return; }
    const dt=Math.min(0.05,(now-prev)*0.001);
    prev=now;
    const t=motion.matches?0:now/1000;
    const night=info.mood==='night';
    c.drawImage(bg,0,0,w,h);
    if(!night) {
      for(let i=0;i<5;i++){
        const x=w*(0.53+i*0.026+0.022*Math.sin(t*0.19+i*0.2));
        const y=h*(0.29-Math.abs(2-i)*0.035+0.01*Math.sin(t+i));
        const f=h*0.006*Math.cos(t*3.2+i);
        const dx=Math.min(10,w*0.009);
        polygon(c,'#342c2e',x-dx,y-f,x-2,y-1.3,x,y,x+2,y-1.3,x+dx,y-f,x,y+1.5);
      }
    }
    const z=move?Math.min(1,Math.max(0,(now-move.start)/move.duration)):0;
    const ease=z*z*(3-2*z);
    const gap=move?info.gap+(move.gap-info.gap)*ease:info.gap;
    const speed=motion.matches?0:hero?0.92:move?([1.05,1.5,2.05][move.pace]+(move.kick?0.55:0)):0.64;
    distance+=dt*speed;
    const scroll=(distance*122*scale)%w;
    c.drawImage(ground,-scroll,0,w,h);
    c.drawImage(ground,w-scroll-0.5,0,w+0.5,h);
    function person(x,sz,phase,ghost) {
      const y=h*(ghost?0.825:0.847);
      oval(c,'#03101a88',x,y,sz*27,sz*2.6);
      if(night) {
        const g=c.createLinearGradient(x,0,x+sz*130,0);
        g.addColorStop(0,'#ffffd998');
        g.addColorStop(1,'#fcf0c800');
        polygon(c,g,x+sz*14,y-sz*83,x+sz*142,y-sz*91,x+sz*142,y+sz*10);
      }
      if(ghost) {
        const a=sprite.getContext('2d');
        a.clearRect(0,0,96,100);
        a.save();
        a.translate(47,92);
        stride(a,phase,true,night);
        a.restore();
        c.save();
        c.globalAlpha=0.66;
        c.drawImage(sprite,x-47*sz,y-92*sz,96*sz,100*sz);
        c.globalAlpha=0.12;
        c.drawImage(sprite,x-55*sz,y-92*sz,96*sz,100*sz);
        c.restore();
      } else {
        c.save();
        c.translate(x,y);
        c.scale(sz,sz);
        stride(c,phase,false,night);
        c.restore();
      }
      if(!ghost && (hero || move)) {
        for(let i=0;i<23;i++){
          const f=(distance*2+i*0.382)%1;
          c.globalAlpha=1-f;
          oval(c,move?.kick?'#abfff1':'#ffd694',x-sz*(10+(40+i*2)*f),y-sz*(3+i%5*4)*Math.sin(f*Math.PI),sz*(i%4*0.5+0.3));
        }
        c.globalAlpha=1;
      }
    }
    const mobile=w<650;
    const x=w*(hero?(mobile?0.53:0.65):(mobile?0.54:0.59));
    const offset=-0.6*Math.tanh(gap/480)-0.4*Math.tanh(gap/35);
    const ghostX=hero?x+w*0.16:x+w*(gap===0?0.09:offset*0.16);
    person(ghostX,scale*0.87,(distance*1.39+0.43)%1,true);
    person(x,scale,(distance*1.39+0.12)%1,false);
    if (!motion.matches) frame=requestAnimationFrame(draw);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    if(active) { bake(); draw(performance.now()+31); }
  }
  const observer=new ResizeObserver(refresh);
  observer.observe(canvas);
  document.addEventListener('visibilitychange',refresh);
  motion.addEventListener('change', refresh);
  return {
    show(next) {
      active=true;
      move=null;
      if(next)info=next;
      refresh();
    },
    run(gap,kick,duration,pace) { move={start:performance.now(),duration,gap,kick,pace}; },
    hide() { active=false; cancelAnimationFrame(frame); bg=ground=null; }
  };
}
