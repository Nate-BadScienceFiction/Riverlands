// Optional, against a running local server:
// node tests/chase-browser.mjs [http://127.0.0.1:8776/]
// PLAYWRIGHT_PATH and PLAYWRIGHT_CHANNEL can select a local installation.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8776/');
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {})
});
const errors = [];

async function newPage(viewport) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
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

const button = (page, name) => page.locator(`[data-do="${name}"]`).first();
const click = (page, name) => button(page, name).click();
const legTicker = page => page.locator('.t-leg .t-kicker');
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
      if (n === 4) await page.locator('#t-bet').check();
      await offered.first().click();
      camps++;
      await legNumber(page, n + 1);
    } else if (n < 24) {
      await legNumber(page, n + 1);
    }

    if (n === 1) {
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
  await phone.context().close();
  console.log('Phone viewport and leg interaction passed.');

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
