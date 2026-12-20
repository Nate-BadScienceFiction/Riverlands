// Hand-inked trail cards. Keep the subject in the middle third so the
// same plate works on a wide card and on the phone's narrow crop.
const palettes = {
  spruce:['#ffcb76','#fef3ae','#88bbb0','#398c85','#155953','#103c40'],
  fire:['#f58543','#ffe391','#dd5531','#a93d34','#702733','#392334'],
  blue:['#375991','#b4dde0','#698ab4','#315682','#1e375f','#0b253e'],
  mist:['#5ab5ac','#fcdf98','#96cabb','#378c85','#20666b','#113b48'],
  berry:['#724975','#ffb481','#d4605c','#904451','#533151','#272541'],
  forest:['#298988','#f6df8b','#89b179','#497c56','#1b5247','#0c3834']
};
const pine = 'M0 0-2 0-2-7-15-7-8-15-13-14-6-23-11-22-5-32-8-31 0-48 8-31 5-32 11-22 6-23 13-14 8-15 15-7 2-7 2 0Z';

function firs(fill,seed,distant) {
  let d='';
  for (let i=0;i<24;i++) {
    const x=(i*43+seed*17)%206;
    const side=Math.abs(x-100)/100;
    const size=(.47+(i*17%23)/32)*(distant ? .39:.18+side*1.3);
    d+=`<path transform="translate(${x} ${distant?88:107-8*side}) scale(${size.toFixed(2)})" d="${pine}"/>`;
  }
  return `<g fill="${fill}">${d}</g>`;
}

function lake(palette,seed) {
  const [sky,light,far,mid,near,dark]=palettes[palette];
  const sun = [129,137,85,70,124,74][seed%6];
  return `<rect width="200" height="108" fill="${sky}"/>
    <path fill="${light}" opacity=".38" d="M0 38h200v44H0zM0 16h63l24 3H0zm131 9h69v3h-82z"/>
    <circle fill="${light}" cx="${sun}" cy="46" r="27"/>
    <path fill="${far}" d="M0 39 29 47 46 40 78 54 115 47 134 56 160 39 179 41 200 31V98H0Z"/>
    <path fill="${mid}" d="M0 43 13 49 27 48 58 62 90 55 122 67 168 53 184 54 200 43V92H0Z"/>
    ${firs(near,seed,true)}
    <path fill="${near}" d="M0 59 50 76 81 72 97 75 134 70 170 74 200 62V90H0Z"/>
    <path fill="${far}" d="M0 81h200v27H0Z"/>
    <path fill="${light}" opacity=".8" d="M12 82h65l10 1-66 1zm70 3h80l-21 2H95zm-37 4h75l-22 1H60zm64 3h56l-21 1h-30z"/>
    <path fill="${dark}" d="M0 72q27 4 57 19l26 3-18 2 29 7 53-10-10-2 63-8v25H0Z"/>
    ${firs(dark,seed+7,false)}`;
}

const plates = {
  switch:['spruce',`
    <path fill="#fedd83" d="M103 79q31 6 0 11t18 10l-50 4q-1-9 24-14t8-11Z"/>
    <path fill="#2a3931" d="M95 88l2-68 7-3 2 72Z"/>
    <path fill="#81502a" d="M99 88l-1-65 4-1v66Z"/>
    <g transform="rotate(-6 100 45)">
      <path fill="#103c40" d="M70 29h53l12 9-12 11H70Z"/>
      <path fill="#fff1b3" d="M71 28h51l11 8-11 9H71Z"/>
      <path fill="#155953" d="M85 35h26l-4-4h6l7 5-7 6h-6l4-4H85Z"/>
    </g>
    <g transform="rotate(4 100 55)">
      <path fill="#103c40" d="M131 53H79L67 63l12 10h52Z"/>
      <path fill="#ffb639" d="M130 51H80L69 60l11 9h50Z"/>
      <path fill="#773925" d="M118 58H92l4-4h-6l-7 6 7 5h6l-4-4h26Z"/>
    </g>`],
  attack:['fire',`
    <path fill="#ffe777" opacity=".42" d="M100 70 20 0h21zm6-8 37-62h19zm-3 5 89-37 8 8zm-6 4L0 44v-9zM94 61 75 0h8z"/>
    <path fill="#702733" d="M0 35 35 48 67 77 104 88 150 65 187 43 200 51v57H0Z"/>
    <path fill="#f2692b" d="M0 89 90 92l97-30-78 32 91-9-109 23L0 104z"/>
    <path fill="#702733" d="M111 17h17l-20 30h15l-37 46 8-32-13-2Z"/>
    <path fill="#fff8be" d="M105 12h20l-22 32h16L80 90l13-34-14-1Z"/>
    <path fill="#ffcc33" d="M125 12 96 48h15L80 90l39-46h-16Z"/>
    <path stroke="#ffdf67" stroke-width="2" d="m68 35 6 5m65 9-11 4m-53 9-17 4m54 10 8-4"/>`],
  stalk:['blue',`
    <circle cx="99" cy="48" r="38" fill="#9ae1e7" opacity=".26"/>
    <path fill="#e5f7ec" d="m41 19 2 5 4 1-4 1-2 5-1-5-5-1 5-1zm95 24 1-4 1 4 4 1-4 1-1 4-1-4-4-1zM79 17l1-4 1 4 3 1-3 1-1 4-1-4-3-1z"/>
    <path fill="#0e2948" d="M0 96Q70 85 116 85l84-15v38H0Z"/>
    <path fill="#8de4e4" opacity=".85" d="M32 53h54l14-9-4 17-32 2 22-6zm8 18 53-3-11 7zm34-34h28l-4 3z"/>
    <g fill="#eafff0">
      <circle cx="112" cy="30" r="6"/>
      <path d="m105 28 4-6h9l6 6zm-2 8 8 2 5 11 10-4-1 4-13 5-5-7-6 12 10 6 8 14 8 1-11 4-12-14-13-6-14 11-16-4 1-8 4 5 12 1 9-12 8-14-12 1-9 9-2-3 10-13Z"/>
    </g>
    <path fill="#6abdd5" d="m93 60 10 5-9 4-9-3z"/>`],
  drift:['mist',`
    <path fill="none" stroke="#113b48" stroke-width="7" stroke-linecap="round" d="M44 40h58a10 10 0 1 0-10-10M62 54h58a8 8 0 1 0-8-8M51 68h50a9 9 0 1 1-9 9"/>
    <path fill="none" stroke="#fff6ca" stroke-width="5" stroke-linecap="round" d="M44 38h58a10 10 0 1 0-10-10M62 52h58a8 8 0 1 0-8-8M51 66h50a9 9 0 1 1-9 9"/>
    <path fill="#ffaf39" d="M66 27q-11 1-14-13 15-2 14 13zm69 33q12-6 24 1-13 12-24-1zm-21 22q2-13 20-11-4 10-20 11Z"/>`],
  summit:['fire',`
    <path stroke="#35201e" stroke-width="3" d="M99 52V12"/>
    <path fill="#f4441a" d="M101 13q6-3 13 1t15-2l-4 10q-4 5-12 1t-12 2Z"/>
    <path fill="#402734" d="m0 108 32-48 23 17 45-44 33 30 14-11 53 56Z"/>
    <path fill="#fcebc0" d="M55 77 100 33l33 30-25-10-2 11-9-8-21 13 5-12Z"/>
    <path fill="#ae4233" d="M100 33 94 56 62 88l15-2-34 22H18z"/>
    <path fill="#fece83" d="m57 76 43-43-8 18-11 5z"/>`],
  gravity:['mist',`
    <path fill="#175563" d="M0 53 42 63 95 102l47-28 58-21v55H0Z"/>
    <path fill="#0a3743" d="M31 22q24 17 62 15l14 13q24-15 67-14l-23 6 7 1-15 7 4 2-31 9 1 8-8-2-8-8-25 6 7-10-17-7 2-3-14-5 3-2Z"/>
    <path fill="#fff3bd" d="m99 50 7-3 7 3-6 6zm13 3 34-11-12 7-21 7zM48 31l41 12 10 9-18-7Z"/>
    <path stroke="#fff3bd" stroke-width="2" d="m114 75 12 5m-33-7 19 12m24-23 19 2"/>`],
  steps:['blue',`
    <path fill="#1f3856" d="M0 96h42V80h25V66h23V51h22V35h24V20h28v88H0Z"/>
    <path fill="#ffd478" d="M43 80h24v5H43zm24-14h23v5H67zm23-15h22v5H90zm22-16h24v5h-24z"/>
    <path fill="#f16e3a" d="m84 22 9 5 8-1 4 10 14 7-2 5H84Z"/>
    <path fill="#fff1bc" d="M82 46h38l-4 5H82zm17-15 8 1-1 3-8-1zm0 6 11 1-1 3-9-1Z"/>`],
  snack:['forest',`
    <path fill="#123e2e" d="M100 44q-2-23 17-29l1 5q-14 6-13 23zm2-11Q79 39 73 17q25-1 29 16Z"/>
    <path fill="#87262a" d="M99 40c23-14 37 1 31 22s-12 29-30 22Q81 93 72 63T99 40Z"/>
    <path fill="#ed4e25" d="M99 40q28-14 25 13c-3 14-16 29-34 26-22-2-24-55 9-39Z"/>
    <path fill="#ffbd64" d="M81 60q-4-21 13-16-9 6-9 17Z"/>
    <path fill="#fdd98b" d="M121 83q3-16 17-16-1 16-17 16zm-57-2q-7-12 0-23 11 10 0 23Z"/>`],
  cadence:['berry',`
    <circle fill="#fdab75" cx="100" cy="53" r="34"/>
    <path stroke="#472749" fill="none" stroke-width="10" d="M32 60h48l7-14 11 29 10-41 10 26h49"/>
    <path stroke="#fff4b9" fill="none" stroke-width="5" d="M32 58h48l7-14 11 29 10-41 10 26h49"/>`],
  bounce:['forest',`
    <path fill="#75292a" d="M100 88C37 42 76 12 100 38c23-26 62 4 0 50Z"/>
    <path fill="#ec4f2f" d="M100 82C43 39 77 12 100 38c22-29 54 6 0 44Z"/>
    <path fill="#ffd297" d="M77 49q-1-17 16-13-12 5-11 14Z"/>
    <path stroke="#fff0b1" stroke-width="4" fill="none" d="M39 56h50l4-7 7 15 6-12 3 4h45"/>`],
  focus:['blue',`
    <path fill="#9bffe0" opacity=".4" d="M0 70Q45 20 103 31T200 7v27q-39 29-91 16T0 87Z"/>
    <circle fill="#183b64" cx="100" cy="52" r="31"/>
    <path fill="#59d6c5" d="M74 27 100 40 126 27 112 52 126 77 100 65 74 77 88 52Z"/>
    <path fill="#ffffcf" d="M100 9Q103 49 139 52 104 55 100 93 96 55 60 52 96 49 100 9Z"/>`],
  watch:['spruce',`
    <path fill="#fff4b9" d="M25 44h63v4H25zm16 11h43v5H41zm9 12h40v5H50Z"/>
    <path stroke="#172e3b" stroke-width="6" d="M100 17v14m-9-14h18m6 20 9-8"/>
    <circle cx="100" cy="56" r="28" fill="#ffe899" stroke="#182e3d" stroke-width="6"/>
    <path fill="#f47a34" d="M100 32a24 24 0 0 1 21 35l-21-11Z"/>
    <path stroke="#0d3535" stroke-width="4" d="M100 36v20l-13 7"/>`]
};

const prints = new Map();
export function postcard(id) {
  if (!prints.has(id)) {
    const [palette,subject] = plates[id];
    const svg=`<svg viewBox="0 0 200 108" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${lake(palette,id.charCodeAt(0))}${subject}</svg>`;
    prints.set(id,`<span class="t-stamp">${svg}</span>`);
  }
  return prints.get(id);
}
