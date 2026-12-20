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
  const sunX = w * (hero ? 0.738 : w<680 ? 0.58 + 0.08 * Math.cos(variant) : 0.63 + 0.1 * Math.cos(variant));
  const sunY = h * (hero ? 0.335 : 0.31);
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
    const x = w * (right ? 1 - u * (w<680 && !hero ? .08 : .16) : u * 0.39);
    const ht = h * (0.1 + (1 - u) * (0.21 + r() * 0.58));
    pine(c, r, x, h * 0.875, ht, i < 24 ? near : dark);
  }
  // Back the close treeline with dark earth where a downhill opens the view.
  polygon(c,dark,0,h*.82,w*.39,h*.863,w*.52,h,w,h,w,h*1.1,0,h*1.1);
  polygon(c,dark,w*.76,h,w*.94,h*.836,w,h*.80,w,h);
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
// A walking stride keeps one foot planted throughout. The heel recovers
// below the knee, with less vertical travel than the running gait.
const walk = [
  [14,39,10,19,-13],[9,40,7,20,0],[4,40,5,20,0],[-1,40,2,20,0],
  [-6,40,0,20,0],[-11,39,-3,20,8],[-16,37,-5,20,22],[-17,34,0,20,42],
  [-10,33,6,19,44],[0,34,10,17,30],[10,35,12,16,4],[15,37,10,17,-12]
];
function joint(c, fill, x, y, u, v, a, b) {
  const len = Math.hypot(u - x, v - y);
  const dx = (y - v) / len, dy = (u - x) / len;
  polygon(c, fill, x + a*dx, y + a*dy, u + b*dx, v + b*dy,
    u - b*dx, v - b*dy, x - a*dx, y - a*dy);
  oval(c, fill, x, y, a);
  oval(c, fill, u, v, b);
}
function stride(c, phase, ghost, night, pace=1, poles=false, resting=false) {
  const ink = ghost ? '#a7eeed' : '#09242c', shadow = ghost ? '#8ebec8' : '#80362c';
  const skin = ghost ? '#ddffff' : '#f79b5a', sun = ghost ? '#fff' : '#ffdb8a';
  const shirt = ghost ? '#edfffd' : '#f14c21', shade = ghost ? '#c9f2ef' : '#b22818';
  const white = ghost ? '#ffffff' : '#ffefcb';
  const t = phase * TAU;
  const hiking = pace===0;
  const bob = resting ? .55*Math.sin(t) : hiking ? .7*Math.cos(t*2) : 1.8*Math.sin(t*2+.25);
  c.save();
  c.translate(0, -43 + bob);
  function leg(back) {
    const gait = hiking ? walk : poses;
    const p = (phase + (back ? 0.5 : 0)) % 1 * gait.length;
    const a = Math.floor(p), b = (a+1)%gait.length;
    const [x,y,kx,ky,angle] = resting ? [back?9:-8,40-bob,back?6:-2,21,0] :
      gait[a].map((v,i) => v + (gait[b][i] - v) * (p-a));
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
    const x = resting ? (back?10:-10) : (hiking ? 1 : 0) + (hiking ? 9 : 13)*f;
    const y = -24+Math.sqrt(300-(x-4)**2);
    const tone = back ? shadow : skin;
    joint(c,tone,4,-24,x,y,3.8,2.8);
    const u=resting ? (back?13:0) : x+(hiking&&!poles ? 8 : 13)-4*f;
    const v=resting ? (back?5:-1) : y+(hiking&&!poles ? 8 : -5)-8*f;
    if (poles && hiking) {
      const px = u - 19 + f * 11;
      joint(c,back?ink:white,u+1,v-3,px,41,.8,.65);
      joint(c,shirt,u+1,v-3,u-1,v+4,1.2,1);
    }
    joint(c,tone,x,y,u,v,2.8,1.9);
    oval(c,back?shadow:sun,u+1,v-1,3,3.3);
    joint(c,back?shade:shirt,4,-24,(x+4)*0.5,(y-24)*0.5,5.1,4.8);
    if (!back) joint(c,ink,x+(u-x)*0.8,y+(v-y)*0.8,u-1,v+1,2.5,2.5);
  }
  leg(true);
  leg(false);
  c.rotate(resting ? -.14 + .018*Math.sin(t) : hiking ? -.1 : pace===2 ? .12 : 0);
  arm(true);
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

// Ink silhouettes between the lake and the runner move more slowly than the trail.
// Never cross the runner's layer with a trunk, even on a small phone.
function roadside(c,w,h,night,variant) {
  const r = randomStream(1191 + variant * 37);
  const edge = night ? '#0a2036' : '#0d2a2a';
  const shadow = night ? '#051524' : '#092121';
  const density = [1,.60,1.3,.42,.76,.42,1.1,.58,.28][variant] ?? .7;
  for (let i=0;i<Math.ceil(w/250);i++) {
    const x = r()*w;
    const ht = (r()*.16+.045)*h*density;
    for (let k=0;k<9;k++) {
      const dx = (k-4)*h*.021;
      const size = (1-Math.abs(k-4)*.18)*ht*(.5+r());
      pine(c,r,x+dx,h*.838,size,k%2 ? edge : shadow);
    }
  }
  // Small cairns and occasional trail blazes along the bank.
  for (let i=0;i<w/340;i++) {
    const x=r()*w,y=h*.82,s=h*.0018;
    c.save();
    c.translate(x,y);
    c.scale(s,s);
    polygon(c,shadow,-18,0,-13,-7,-6,-5,0,-9,11,-8,16,1);
    polygon(c,edge,-6,-9,-4,-13,3,-13,7,-9);
    polygon(c,shadow,-4,-13,-2,-17,1,-16,4,-13);
    if(i%3===0){
      polygon(c,edge,9,1,10,-45,14,-47,15,1);
      polygon(c,night?'#a9eeee':'#ff8d42',10,-43,14,-44,14,-35,10,-34);
    }
    c.restore();
  }
}

function shelter(c,w,h,night) {
  const size=Math.min(w/855,h/218);
  c.save();
  c.translate(w*(w<=680 ? .85 : .817),h*.825);
  c.scale(size,size);
  const dark='#122b32',wood='#8b4731',canvas='#f55626',trim='#ffbc53';
  polygon(c,night?'#14223c':'#19393d',-70,-2,-59,-92,53,-96,74,0);
  polygon(c,wood,-39,-3,-40,-91,48,-91,47,-3);
  const glow=c.createRadialGradient(3,-68,0,3,-68,78);
  glow.addColorStop(0,'#fff4a2'); glow.addColorStop(.25,'#ffbf5a'); glow.addColorStop(1,'#ad3728');
  polygon(c,glow,-36,0,-38,-95,37,-93,38,0);
  for(const x of [-74,68]) joint(c,dark,x,-92,x,0,2.5,2.5);
  polygon(c,'#c34828',-90,-88,-22,-150,45,-144,88,-90);
  polygon(c,canvas,-89,-88,-22,-150,44,-88);
  polygon(c,trim,-88,-88,-22,-150,-51,-89);
  polygon(c,'#fff1b7',-93,-91,90,-91,88,-82,-91,-82);
  for(let i=0;i<10;i++) polygon(c,i%2?canvas:dark,i*18-92,-83,i*18-79,-83,i*18-86,-73);
  joint(c,dark,0,-90,0,-67,1,1);
  oval(c,'#fffbe1',0,-64,5);
  polygon(c,wood,-14,-2,-26,-5,-26,-26,-8,-26,5,-13,11,-1);
  for(const x of [-59,48]) joint(c,dark,x,-31,x,1,2,2);
  polygon(c,'#ffd779',-66,-34,58,-34,58,-26,-66,-27);
  polygon(c,'#c65f2a',-66,-27,58,-26,58,-22,-66,-22);
  polygon(c,'#d73a24',-41,-34,-45,-61,-15,-61,-18,-34);
  c.fillStyle='#fff1ca';
  c.fillRect(-46,-65,32,6);
  c.fillRect(-39,-54,19,5);
  for (let i=0;i<4;i++) {
    const x=i*12+1;
    polygon(c,'#fff9cb',x,-34,x-2,-46,x+8,-46,x+6,-34);
  }
  c.restore();
}

function finishGate(c,w,h,center) {
  const width=Math.min(w*(w<=680 ? .55 : .38),h*1.5);
  const top=Math.max(48,h*.208),y=h*.83;
  const height=Math.min((y-top)*.23,width*.105);
  const x0=center-width*.5,x1=center+width*.5;
  const pole=Math.max(2,width*.008);
  for(const x of [x0,x1]) {
    joint(c,'#253533',x,top-pole*2,x,y,pole,pole);
    oval(c,'#ffd385',x,top-pole*2,pole*1.4);
  }
  c.fillStyle='#ffefbd';
  c.fillRect(x0,top,width,height);
  c.save();
  c.textAlign='center'; c.textBaseline='middle';
  c.font='bold '+(height*.67)+'px Impact, sans-serif';
  c.fillStyle='#123634';
  c.fillText('FINISH',center,top+height*.54);
  for (let i=0;i<10;i++) {
    const size=height/3;
    for(let j=0;j<3;j++) if((i+j)%2===0){
      c.fillRect(x0+i*size,top+j*size,size,size);
      c.fillRect(x1-(i+1)*size,top+j*size,size,size);
    }
  }
  c.restore();
}

function marker(c,x,y,s,night,finish) {
  c.save();
  c.translate(x,y);
  c.scale(s,s);
  const pole=night?'#97c1c6':'#473831';
  polygon(c,pole,-2,1,-2,-72,2,-72,2,1);
  oval(c,'#ffdf90',0,-73,3);
  polygon(c,'#ee5029',2,-71,30,-66,24,-59,31,-51,2,-56);
  if (finish) {
    for (let i=0;i<4;i++) for(let j=0;j<2;j++) {
      const x=3+i*5,y=-70+i*.9+j*6;
      polygon(c,(i+j)%2?'#ffefc7':'#162e2e',x,y,x+5,y+1,x+5,y+7,x,y+6);
    }
  } else {
    polygon(c,'#fff3be',7,-67,16,-62,7,-59);
  }
  c.restore();
}

function drawBeam(c,x,y,sz,pace) {
  const dy=pace===2?3:0;
  const g=c.createLinearGradient(x,0,x+sz*132,0);
  g.addColorStop(0,'#fffccb9c');
  g.addColorStop(.5,'#f9f4c634');
  g.addColorStop(1,'#fcf0c800');
  polygon(c,g,x+sz*14,y-sz*(83-dy),x+sz*140,y-sz*90,x+sz*140,y+sz*9);
}

function streaks(c,x,y,sz,t,power) {
  c.save();
  c.globalAlpha=.18+.42*power;
  for (let i=0;i<9;i++) {
    const f=(t*1.6+i*.389)%1;
    const u=x-sz*(9+f*74),v=y-sz*(12+(i*23)%61);
    const len=sz*(5+14*power+(11*i)%7);
    polygon(c,i%3 === 0?'#fceba2':'#abfff1',u,v,u-len,v+sz*1.4,u-len*.58,v-sz*.4);
  }
  c.restore();
}

export function createScene(canvas,hero=false) {
  const c=canvas.getContext('2d');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let w,h,bg,ground,bank,scale,grade,sceneKey,frame=0,active=false;
  let info={mood:'sunrise',variant:0,gap:0},move=null;
  let distance=0,phase=.12,ghostPhase=.43,prev=0,pace=1,kick=false,poles=false;
  const sprite=buffer(96,100,2);

  function bake() {
    w=canvas.clientWidth;
    h=canvas.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(2,devicePixelRatio);
    // ResizeObserver also fires on first display. Keep the painted layers
    // when only the runners, gap or pace have changed.
    const key=[w,h,dpr,info.mood,info.variant,info.terrain,info.mode].join('/');
    if (bg && key===sceneKey) return;
    sceneKey=key;
    canvas.width=Math.round(w*dpr);
    canvas.height=Math.round(h*dpr);
    c.setTransform(dpr,0,0,dpr,0,0);
    scale=hero ? Math.min(w*.0022,h*.00245) : Math.min(h*.00418,w*(w<=680 ? .0028:.00172));
    const rise={Climb:-.154,Steeps:-.235,Rolling:.015,Descent:.188}[info.terrain] || 0;
    grade=hero?0:Math.max(-.21,Math.min(.20,rise*h/w));
    bg=buffer(w,h,dpr);
    ground=buffer(w,h,dpr);
    bank=hero?null:buffer(w,h,dpr);
    landscape(bg.getContext('2d'),w,h,info.mood,hero,info.variant);
    if (info.mode==='camp') shelter(bg.getContext('2d'),w,h,info.mood==='night');
    if(bank)roadside(bank.getContext('2d'),w,h,info.mood==='night',info.variant);
    trail(ground.getContext('2d'),w,h,info.mood==='night',hero);
  }

  function scrollLayer(layer,pixels) {
    const scroll=pixels%w;
    c.drawImage(layer,-scroll,0,w,h);
    c.drawImage(layer,w-scroll-.5,0,w+.5,h);
  }

  // This is an illustrative chase camera. Keep a few strides between
  // runners at small gaps so the player can see a pass happen.
  function separation(seconds) {
    if (!seconds) return .38;
    return -Math.sign(seconds)*(.38 + .22*Math.tanh(Math.abs(seconds)/45) + .40*Math.tanh(Math.abs(seconds)/500));
  }

  function spacing(progress) {
    const start=separation(info.gap);
    if (!move) return start;
    const end=separation(move.gap);
    if (info.gap*move.gap>=0) return start+(end-start)*progress;
    // The camera compresses large gaps. Interpolate each side of the
    // pass separately so the runners meet when the race clocks do.
    const pass=info.gap/(info.gap-move.gap);
    return progress<pass ? start*(1-progress/pass) : end*(progress-pass)/(1-pass);
  }

  function draw(now) {
    frame=0;
    if(!active||!w||!h||document.hidden)return;
    if(!motion.matches && now-prev<21) { frame=requestAnimationFrame(draw); return; }
    const dt=motion.matches ? 0 : Math.max(0,Math.min(.055,(now-prev)*.001));
    prev=now;
    const t=motion.matches?0:now/1000;
    const night=info.mood==='night';
    const z=move?Math.min(1,Math.max(0,(now-move.start)/move.duration)):0;
    const ease=z*z*(3-2*z);
    const burst=Math.sin(z*Math.PI);
    c.save();
    if (move) {
      // Push in on the chase. Zoom about the runners' feet, leaving the
      // camera in its normal position on both sides of the handoff.
      const zoom=1+burst*(move.kick ? .16 : .085);
      c.translate(w*.56*(1-zoom),h*.73*(1-zoom));
      c.scale(zoom,zoom);
    }
    c.drawImage(bg,0,0,w,h);
    if(!night) {
      for(let i=0;i<5;i++){
        const x=w*(.51+i*.026+.022*Math.sin(t*.19+i*.2));
        const y=h*(.28-Math.abs(2-i)*.035+.01*Math.sin(t+i));
        const f=h*.006*Math.cos(t*3.2+i);
        const dx=Math.min(10,w*.009);
        polygon(c,'#342c2e',x-dx,y-f,x-2,y-1.3,x,y,x+2,y-1.3,x+dx,y-f,x,y+1.5);
      }
    }
    const stridePace=move?.pace ?? pace;
    const boost=move?.kick ?? kick;
    // Trail pixels per second in runner space. A walk and a run have
    // different stride lengths, so their foot plants follow the ground.
    const stopped=info.mode==='camp' || info.mode==='finish';
    const speed=stopped ? 0 : hero?117:[50,104,148][stridePace]*(1+burst*(boost ? .95:.52));
    const travel=dt*speed;
    distance+=travel;
    const foot=phase<.5;
    phase=(phase+travel/(stridePace===0?60:112))%1;
    if (move && foot!==(phase<.5)) move.onStep();
    ghostPhase=(ghostPhase+travel/101)%1;
    const mobile=w<=680;
    const center=w*(mobile ? .68:.555);
    const dx=spacing(ease)*w*(mobile ? .232:.185);
    const x=hero?w*(mobile ? .53:.65):center-dx*.38;
    const ghostX=hero?x+w*.16:x+dx;
    const baseline=(x,lane=0)=>h*(.847-lane*.026)+grade*(x-w*.52);
    c.save();
    c.transform(1,grade,0,1,0,-grade*w*.52);
    if(bank && !stopped)scrollLayer(bank,distance*scale*.39);
    if(!hero) {
      c.fillStyle=night?'#051427':'#092224';
      c.fillRect(0,h*.93,w,h*.24);
    }
    scrollLayer(ground,distance*scale);
    c.restore();
    if (info.mode==='finish') finishGate(c,w,h,center);
    if (move && !motion.matches) {
      const flagX=w*(1.08-1.22*ease);
      marker(c,flagX,baseline(flagX,1),scale*.85,night,info.last);
    }
    function person(x,sz,f,ghost) {
      const y=baseline(x,ghost?1:0);
      const p=ghost?1:stridePace;
      c.save();
      c.translate(x,y);
      c.rotate(Math.atan(grade)*.65);
      oval(c,'#03101a8c',0,0,sz*26,sz*2.2);
      if(night) drawBeam(c,0,0,sz,p);
      if(!ghost && boost) streaks(c,0,0,sz,t,burst);
      if(ghost) {
        const a=sprite.getContext('2d');
        a.clearRect(0,0,96,100);
        a.save();
        a.translate(47,92);
        stride(a,f,true,night,1,false,info.mode==='camp');
        a.restore();
        c.globalAlpha=.7;
        c.drawImage(sprite,-47*sz,-92*sz,96*sz,100*sz);
        c.globalAlpha=.13;
        c.drawImage(sprite,-55*sz,-92*sz,96*sz,100*sz);
      } else {
        c.save();
        c.scale(sz,sz);
        stride(c,f,false,night,p,poles,info.mode==='camp');
        c.restore();
      }
      if (!ghost && (hero || move || p===2)) {
        for(let i=0;i<(move || hero ? 23 : 8);i++){
          const f=(distance/64+i*.382)%1;
          c.globalAlpha=1-f;
          oval(c,boost?'#abfff1':'#ffd694',-sz*(10+(40+i*2)*f),-sz*(3+i%5*4)*Math.sin(f*Math.PI),sz*(i%4*.5+.3));
        }
      }
      c.restore();
    }
    const resting=info.mode==='camp';
    const finish=info.mode==='finish';
    person(ghostX,scale*.87,resting ? t*.3 : finish ? .33 : ghostPhase,true);
    person(x,scale,resting ? t*.38 : finish ? .94 : phase,false);
    c.restore();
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
    preview(p,charged,hasPoles) {
      pace=p ?? 1;
      kick=charged;
      poles=hasPoles;
      if (active && motion.matches) draw(performance.now());
    },
    run(gap,kick,duration,pace,onStep) {
      move={start:performance.now(),duration,gap,kick,pace,onStep};
      return move.start;
    },
    hide() { active=false; cancelAnimationFrame(frame); bg=ground=bank=null; }
  };
}
