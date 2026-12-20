// Optional, against a running local server:
// node tests/chase-browser.mjs [http://127.0.0.1:8776/]
// PLAYWRIGHT_PATH and PLAYWRIGHT_CHANNEL can select a local installation.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { course } from './riverlands-fixture.mjs';
import { sixMiles } from '../lib/trail-plan.js';
import { play } from '../lib/chase.js';
import { pack } from '../lib/trail-save.js';
import { rewind } from '../lib/trail-review.js';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8776/');
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})
});
const errors = [];

async function newPage(viewport, hasTouch = false) {
  const context = await browser.newContext({ viewport, hasTouch, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() !== 'error') return;
    const url = message.location().url;
    // The offline basemap can request uncached edge tiles; some static
    // servers also return 404 for Chromium's automatic favicon request.
    if (url.includes('/vendor/tiles/') || url.endsWith('/favicon.ico')) return;
    errors.push(`${message.text()} (${url})`);
  });
  return page;
}

const button = (page, name) => page.locator(`[data-do="${name}"]:visible`).first();
const click = (page, name) => button(page, name).click();
const legTicker = page => page.locator('.t-leg .t-kicker');
const records = page => page.evaluate(()=>localStorage.getItem('riverlands:ghost:v1'));
const legNumber = async (page, n) => {
  await page.getByText(new RegExp(`Leg ${String(n).padStart(2, '0')} / 24`)).waitFor();
  assert.match(await legTicker(page).innerText(), new RegExp(`Leg ${String(n).padStart(2, '0')} / 24`, 'i'));
};

try {
  const page = await newPage({ width: 1280, height: 900 });
  await page.goto(base.href);
  await button(page, 'daily').waitFor();
  assert.ok(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches));
  await click(page, 'daily');
  await legNumber(page, 1);
  const coach = page.locator('.t-coach');
  await coach.waitFor();
  assert.match(await coach.innerText(), /You got this!/);
  assert.match(await coach.innerText(), /pace|card|energy|spark|climb|surge|kick/i);
  const courseHint = await page.locator('.t-hint').innerText();
  assert.ok(courseHint.trim());
  await click(page, 'coach');
  await coach.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('.t-hint').innerText(), courseHint);
  await page.reload();
  await click(page, 'play');
  await legNumber(page, 1);
  assert.equal(await coach.isVisible(), false);
  assert.equal(await page.locator('.t-hint').innerText(), courseHint);
  await click(page, 'coach');
  await coach.waitFor();
  await page.reload();
  await click(page, 'play');
  await legNumber(page, 1);
  await coach.waitFor();
  assert.match(await coach.innerText(), /You got this!/);
  await click(page, 'pack');
  const firstPack = await page.locator('#race-dialog .t-dialog-body').innerText();
  await click(page, 'close');
  let exhausted = false;
  let camps = 0;

  for (let n = 1; n <= 24; n++) {
    await legNumber(page, n);
    await click(page, 'pace2');
    const matching = page.locator('.t-hand .t-card.hit').first();
    if (await matching.count()) await matching.click();
    else await click(page, 'card0');
    if (await button(page, 'kick').isEnabled()) await click(page, 'kick');
    if (await button(page, 'run').isDisabled()) {
      exhausted = true;
      assert.match(await page.locator('.t-forecast').innerText(), /Need .*energy/);
      await click(page, 'pace0');
    }
    assert.ok(await button(page, 'run').isEnabled(), `No available move at leg ${n}`);
    await click(page, 'run');

    if (n % 4 === 0 && n < 24) {
      await page.locator('.t-camp-pick').waitFor();
      const offered = page.locator('.t-camp-pick [data-do^="take-"]');
      assert.ok(await offered.count() >= 1);
      if (n === 4) {
        await page.locator('#t-bet').check();
        const atCamp = await page.locator('.t-clocks').innerText();
        await page.keyboard.press('p');
        await page.locator('.t-plan').waitFor();
        await page.keyboard.press('Escape');
        assert.ok(await page.locator('#t-bet').isChecked());
        assert.equal(await page.locator('.t-clocks').innerText(),atCamp);
      }
      await offered.first().click();
      camps++;
      await legNumber(page, n + 1);
    } else if (n < 24) {
      await legNumber(page, n + 1);
    }

    if (n === 1) {
      await page.locator('.t-last').click();
      assert.match(await page.locator('#race-dialog .t-now').innerText(),/^1 · /);
      await click(page,'close');
      await coach.waitFor();
      assert.doesNotMatch(await coach.innerText(), /You got this!/);
    }

    if (n === 6) {
      const before = await page.locator('.t-clocks').innerText();
      const wager = await page.locator('.t-bet-line').innerText();
      await page.reload();
      await button(page, 'play').waitFor();
      assert.match(await button(page, 'play').innerText(), /Resume.*leg 7/i);
      await click(page, 'play');
      await legNumber(page, 7);
      // Coach can stay quiet when there's nothing useful to say.
      assert.equal(await button(page, 'coach').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('.t-clocks').innerText(), before);
      assert.equal(await page.locator('.t-bet-line').innerText(), wager);
    }
  }
  assert.ok(exhausted, 'Expected to encounter an energy-limited surge');
  assert.equal(camps, 5);
  await page.locator('.t-results').waitFor();
  assert.match(await page.locator('.t-leg h1').innerText(), /Ghost beaten|Ghost wins|Dead heat/i);
  const result = await page.locator('.t-leg').innerText();
  await click(page, 'book');
  assert.equal(await page.locator('#race-dialog tbody tr:not(.t-loop)').count(), 24);
  await click(page, 'close');
  assert.equal(await page.locator('.t-gap-track button').count(), 24);
  await page.locator('.t-gap-track button').first().focus();
  await page.keyboard.press('ArrowRight');
  assert.match(await page.locator('.t-gap-chart p').innerText(), /^Leg 2 /);
  await click(page, 'replay');
  const timeline = page.locator('.t-replay input');
  assert.equal(await timeline.inputValue(), '0', 'Reduced motion should pause the replay');
  await page.locator('#t-forward').click();
  assert.ok(Number(await timeline.inputValue()) > 0);
  await timeline.fill(await timeline.getAttribute('max'));
  assert.equal(await page.locator('.t-tape .t-gold b').innerText(), '74.64 mi');
  assert.equal(await page.locator('.t-tape .t-cyan b').innerText(), '74.64 mi');
  await page.keyboard.press('Escape');
  await click(page, 'rematch');
  await legNumber(page, 1);
  await click(page, 'pack');
  assert.equal(await page.locator('#race-dialog .t-dialog-body').innerText(), firstPack);
  await click(page, 'close');
  console.log('Daily race, energy, five gear picks, wager, reload, results, replay and rematch passed.');
  console.log(result);

  const phone = await newPage({ width: 390, height: 844 });
  await phone.goto(base.href);
  await button(phone, 'daily').waitFor();
  await click(phone, 'daily');
  await legNumber(phone, 1);
  const phoneCoach = phone.locator('.t-coach');
  await phoneCoach.waitFor();
  assert.match(await phoneCoach.innerText(), /You got this!/);
  await click(phone, 'coach');
  await phoneCoach.waitFor({ state: 'hidden' });
  assert.ok(await phone.locator('.t-hint').isVisible());
  await click(phone, 'coach');
  await phoneCoach.waitFor();
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
  await click(phone, 'book');
  await phone.keyboard.press('Escape');
  await phone.keyboard.press('a');
  await phone.keyboard.press('1');
  await click(phone, 'math');
  await click(phone, 'close');
  assert.ok(await button(phone, 'run').isEnabled());
  await phone.keyboard.press('Space');
  await legNumber(phone, 2);
  await phoneCoach.waitFor();
  assert.doesNotMatch(await phoneCoach.innerText(), /You got this!/);
  await phone.goto(new URL('?six=1',base).href);
  await legNumber(phone,23);
  await click(phone,'card1');
  assert.match(await phoneCoach.innerText(),/Breakaway’s a second move/);
  await click(phone,'hold');
  assert.equal(await phoneCoach.isVisible(),false);
  await phone.context().close();
  console.log('Phone viewport and leg interaction passed.');

  const pointer = await newPage({width:1366,height:768});
  await pointer.goto(new URL('?six=1',base).href);
  await legNumber(pointer,23);
  assert.equal(await pointer.locator('.t-plan').count(),0);
  const drag = async (card,target) => {
    const stamp = button(pointer,card).locator('.t-stamp');
    await stamp.scrollIntoViewIfNeeded();
    const from = await stamp.boundingBox();
    const to = await target.boundingBox();
    assert.ok(from && to);
    await pointer.mouse.move(from.x+from.width/2,from.y+from.height/2);
    await pointer.mouse.down();
    await pointer.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:12});
    await pointer.locator('.t-carry').waitFor();
  };
  await drag('card1',button(pointer,'hill-23'));
  await pointer.mouse.up();
  await pointer.locator('.t-carry').waitFor({state:'detached'});
  const pins = pointer.locator('.t-plan');
  const clocks = await pointer.locator('.t-clocks').innerText();
  assert.match(await pins.locator('[data-do="hill-23"]').innerText(),/Breakaway/);
  assert.match(await pins.locator('[data-do="hill-22"]').innerText(),/Pursuit/);
  const plan = await pins.innerText();
  const offTarget = pointer.locator('.t-leg h1');
  await drag('card0',offTarget);
  await pointer.mouse.up();
  await pointer.locator('.t-carry').waitFor({state:'detached'});
  assert.equal(await pins.innerText(),plan);
  await drag('card2',offTarget);
  await pointer.keyboard.press('Escape');
  await pointer.mouse.up();
  await pointer.locator('.t-carry').waitFor({state:'detached'});
  assert.equal(await pins.innerText(),plan);
  assert.equal(await pointer.locator('.t-clocks').innerText(),clocks);
  assert.equal(await button(pointer,'hill-22').getAttribute('aria-current'),'step');
  assert.equal(await button(pointer,'hill-23').getAttribute('aria-pressed'),'true');
  await pointer.context().close();
  console.log('Desktop pointer card reservation, invalid drop and cancellation passed.');

  const touch = await newPage({width:390,height:844},true);
  await touch.goto(new URL('?six=1',base).href);
  await legNumber(touch,23);
  assert.equal(await touch.locator('.t-plan').count(),0);
  const touchClocks = await touch.locator('.t-clocks').innerText();
  const stamp = await button(touch,'card1').locator('.t-stamp').boundingBox();
  const hillTarget = await button(touch,'hill-23').boundingBox();
  assert.ok(stamp && hillTarget);
  const start = {x:stamp.x+stamp.width/2,y:stamp.y+stamp.height/2};
  const end = {x:hillTarget.x+hillTarget.width/2,y:hillTarget.y+hillTarget.height/2};
  const cdp = await touch.context().newCDPSession(touch);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
  for (let i=1;i<=8;i++) {
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{
      x:start.x+(end.x-start.x)*i/8,y:start.y+(end.y-start.y)*i/8
    }]});
  }
  await touch.locator('.t-carry').waitFor();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await touch.locator('.t-carry').waitFor({state:'detached'});
  const touchPins = touch.locator('.t-plan');
  assert.match(await touchPins.locator('[data-do="hill-23"]').innerText(),/Breakaway/);
  assert.match(await touchPins.locator('[data-do="hill-22"]').innerText(),/Pursuit/);
  await button(touch,'hill-22').tap();
  await legNumber(touch,23);
  assert.equal(await touch.locator('.t-clocks').innerText(),touchClocks);
  assert.equal(await button(touch,'hill-22').getAttribute('aria-current'),'step');
  assert.match(await touchPins.locator('[data-do="hill-23"]').innerText(),/Breakaway/);
  await cdp.detach();
  await touch.context().close();
  console.log('Touch card reservation and tap back passed.');

  const hill = await newPage({width:360,height:740});
  const climb = sixMiles(course);
  const descent = play(course,climb,{p:1,slot:2});
  const loss = play(course,descent,{p:1,slot:0,kick:true});
  await hill.goto(base.href);
  await button(hill,'daily').waitFor();
  await click(hill,'daily');
  await click(hill,'run');
  await legNumber(hill,2);
  await click(hill,'coach');
  const original = await records(hill);
  await hill.goto(new URL('?six=1',base).href);
  await legNumber(hill,23);
  assert.equal(await hill.locator('.t-coach').isVisible(),false);
  assert.match(await button(hill,'math').innerText(),/Gain 02:19/);
  await click(hill,'math');
  const math = hill.locator('#race-dialog');
  assert.match(await math.innerText(),/Game handicap\s*\+07:41/);
  assert.match(await math.innerText(),/Pursuit.*\s*\u221206:00/);
  assert.match(await math.innerText(),/Headlamp\s*\u221204:00/);
  assert.match(await hill.locator('#race-dialog').innerText(),/Run −1 · Gel belt \+1/);
  await click(hill,'close');
  assert.match(await button(hill,'pace2').innerText(),/4 energy short/);
  assert.match(await button(hill,'kick').innerText(),/1 spark short/);
  assert.equal(await hill.locator('.t-plan').count(),0);
  assert.match(await button(hill,'scout').textContent(),/Next \u00b7 24\s+Descent\s+Surge 3\s*\u00b7 Kick 15m/);
  await click(hill,'scout');
  assert.equal(await button(hill,'hill-23').getAttribute('aria-pressed'),'true');
  assert.match(await hill.locator('.t-plan').innerText(),/Surge costs 3 energy[\s\S]*Kick saves 15 min/);
  await click(hill,'pace0');
  await hill.keyboard.press('Escape');
  assert.equal(await hill.locator('.t-plan').count(),0);
  await hill.keyboard.press('p');
  await click(hill,'hill-23');
  assert.equal(await button(hill,'pace0').getAttribute('aria-pressed'),'true');
  await click(hill,'clear');
  await click(hill,'plan');
  assert.equal(await hill.locator('.t-plan').count(),0);
  assert.match(await button(hill,'card1').innerText(),/Miss · Save 1 min[\s\S]*Match · 8m/);
  await click(hill,'card1');
  assert.match(await button(hill,'math').innerText(),/Lose 02:41/);
  await click(hill,'hold');
  assert.equal(await button(hill,'card1').getAttribute('aria-pressed'),'true');
  assert.match(await button(hill,'kick').innerText(),/15m/);
  assert.match(await button(hill,'math').innerText(),/Complete leg 23/);
  await click(hill,'release');
  await click(hill,'back-plan');
  assert.equal(await button(hill,'run').isDisabled(),true);
  await click(hill,'card2');
  assert.equal(await hill.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await click(hill,'run');
  await legNumber(hill,24);
  await click(hill,'card0');
  await click(hill,'kick');
  await click(hill,'run');
  await hill.locator('.t-results').waitFor();
  assert.match(await hill.locator('.t-leg').innerText(),/00:29 behind/);
  assert.match(await hill.locator('.t-stretch').innerText(),/1 short/);
  await click(hill,'retry');
  await legNumber(hill,23);
  await click(hill,'hill-23');
  for (const key of ['d','2','k']) await hill.keyboard.press(key);
  assert.match(await button(hill,'math').innerText(),/Need 1 energy even with Spare cell/);
  assert.match(await button(hill,'math').innerText(),/Breakaway misses/);
  assert.match(await button(hill,'hill-23').innerText(),/!/);
  await hill.keyboard.press('Space');
  assert.match(await legTicker(hill).innerText(),/Scouting · Leg 24/i);
  assert.equal(await button(hill,'hill-22').getAttribute('aria-current'),'step');
  assert.equal(await hill.locator('.t-you b').innerText(),'22:19:55');
  await click(hill,'back-plan');
  await legNumber(hill,23);
  assert.match(await hill.locator('.t-plan').innerText(),/1 energy short · Cell \+1[\s\S]*Miss · Surge after a hike/);
  assert.ok(await hill.locator('.t-plan small').evaluateAll(lines => lines.every(el => el.scrollWidth<=el.clientWidth)));
  await click(hill,'pace0');
  assert.match(await hill.locator('.t-plan').innerText(),/13:31 ahead/);
  await click(hill,'run');
  await legNumber(hill,24);
  assert.match(await button(hill,'math').innerText(),/Gain 20:15/);
  await click(hill,'run');
  await hill.locator('.t-results').waitFor();
  assert.match(await hill.locator('.t-stretch').innerText(),/00:29 behind[\s\S]*13:31 ahead/);
  assert.match(await hill.locator('.t-stretch').innerText(),/03:00 slower here, 14:00 faster at the line/);
  assert.equal(await records(hill),original);
  await click(hill,'home');
  await click(hill,'play');
  await legNumber(hill,2);
  assert.equal(await records(hill),original);
  console.log('Muted Six Miles loss, diagnosis, backward planning, retry, win and active daily preserved.');

  // Seed an actual completed race through the public save format.
  const stored = {last:pack(loss),best:pack(loss),daily:pack(loss)};
  await hill.evaluate(data=>localStorage.setItem('riverlands:ghost:v1',JSON.stringify(data)),stored);
  await hill.goto(base.href);
  await click(hill,'results');
  const before = await records(hill);
  await click(hill,'stretch');
  await legNumber(hill,23);
  await click(hill,'pace0');
  await click(hill,'card2');
  await click(hill,'run');
  await legNumber(hill,24);
  for (const key of ['pace2','card1','kick','run']) await click(hill,key);
  await hill.locator('.t-results').waitFor();
  assert.match(await hill.locator('.t-stretch').innerText(),/Original[\s\S]*13:31 ahead/);
  await click(hill,'original');
  assert.match(await hill.locator('.t-leg').innerText(),/00:29 behind/);
  assert.equal(await records(hill),before);
  console.log('Worker-verified comeback, isolated practice and return to original result passed.');

  stored.last = pack(rewind(course,loss,13));
  await hill.evaluate(data=>localStorage.setItem('riverlands:ghost:v1',JSON.stringify(data)),stored);
  await hill.reload();
  await click(hill,'play');
  await legNumber(hill,14);
  await click(hill,'ask');
  assert.match(await hill.locator('.t-coach').innerText(),/fastest ground/);
  await click(hill,'ask');
  assert.match(await hill.locator('.t-coach').innerText(),/4 more minutes/);
  await click(hill,'ask');
  assert.equal(await button(hill,'kick').getAttribute('aria-pressed'),'false');
  await click(hill,'hint-kick');
  assert.equal(await button(hill,'kick').getAttribute('aria-pressed'),'true');
  assert.equal(JSON.parse(await records(hill)).last.pins[15].kick,true);
  await hill.context().close();
  console.log('Optional hints escalate and pin only on consent.');

  const goto = search => page.goto(new URL(search, base).href);
  await goto('?race=riverlands&tab=stop-classification&trace=l3');
  await page.locator('#screen-dashboard.active #stop-classification.active').waitFor();
  await page.locator('.trace-mode-btn[data-mode="l3"].active').waitFor();
  assert.match(await page.locator('#summary-band').innerText(), /74\.[56]/);
  await goto('?race=riverlands&faq=fade-decomposition');
  await page.locator('#screen-faq.active .faq-q.active').waitFor();
  assert.ok((await page.locator('#faq-detail').innerText()).length > 100);
  await goto('?race=riverlands&game=1&sliders=L2stop:12,L2effort:1.05,L3stop:47,L3effort:1.10');
  await page.locator('#rerun-modal.open').waitFor();
  assert.notEqual(await page.locator('#cf-finish').innerText(), '—');
  await page.locator('#rerun-modal button[data-close-modal]').click();
  await page.locator('#rerun-modal:not(.open)').waitFor({ state: 'attached' });
  await page.locator('#play-chase').click();
  await legNumber(page, 1);
  console.log('Legacy dashboard, trace, FAQ and Re-Run deep links passed.');

  await page.goto(new URL('tests/test-runner.html', base).href);
  await page.locator('#summary.pass, #summary.fail').waitFor();
  const legacy = await page.locator('#summary').innerText();
  assert.match(legacy, /25 passed.*0 failed/);
  assert.deepEqual(errors, []);
  console.log('Existing derivation test suite:', legacy);
} finally {
  await browser.close();
}
