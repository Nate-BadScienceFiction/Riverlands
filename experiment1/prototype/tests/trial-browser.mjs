// Browser playthroughs. The pilot sees the hand, pack and upcoming terrain.
// Compare forecasts, actual clock and restored decisions after every move.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { course } from './riverlands-fixture.mjs';
import { newRun, preview, play, equip, useProblem } from '../lib/chase.js';
import { restore } from '../lib/trail-save.js';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const url = process.argv[2] || 'http://127.0.0.1:8776/';
const browser = await chromium.launch({ channel:process.env.PLAYWRIGHT_CHANNEL });
const pad = n => String(n).padStart(2,'0');
const clock = s => [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(pad).join(':');

function choose(s,leg,style) {
  const moves = [];
  for (let p=0; p<3; p++) {
    let sets = [[]];
    for (const id of s.gear) {
      if (!useProblem(s,leg,p,id)) sets = sets.concat(sets.map(use=>[...use,id]));
    }
    for (const slot of s.hand.keys()) {
      for (const use of sets) {
        const t = preview(course,s,{p,slot,use,kick:s.sparks===3});
        if (t && t.energy>=0) moves.push(t);
      }
    }
  }
  const score = t => t.saved + (s.history.length===23 ? 0 :
    100*Math.min(t.energy,6)+180*t.sparks-120*t.use.length+170*Number(t.prepared)+
    (style===0 && t.p===2 ? 150 : style===1 && t.p===1 ? 90 : 0));
  return moves.sort((a,b)=>score(b)-score(a))[0];
}

async function race(k) {
  const [width,height] = [[390,844],[1280,800],[320,640],[768,1024],[1440,900],[360,740]][k%6];
  const seed = Math.imul(k+1,2654435761)>>>0;
  const page = await browser.newPage({viewport:{width,height},reducedMotion:k%3===1?'no-preference':'reduce'});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>errors.push(r.url()+' '+r.failure()?.errorText));
  page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()); });
  page.setDefaultTimeout(15000);
  const button = key => page.locator('[data-do="'+key+'"]').first();
  const click = key => button(key).click();
  const saved = () => page.evaluate(()=>JSON.parse(localStorage.getItem('riverlands:ghost:v1')).last);
  const fits = async () => assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow at '+width);
  let s = newRun(seed,'trial');
  try {
    await page.addInitScript(value => { crypto.getRandomValues = array => {array[0]=value;return array;}; },seed);
    await page.goto(url);
    await click('trial');
    if (k%2) await click('coach');
    for (const [i,leg] of course.legs.entries()) {
      if (s.offers.length) {
        await page.locator('.t-camp-pick').waitFor();
        await fits();
        const id = s.offers[(k+s.bets.length)%s.offers.length];
        await click('take-'+id);
        const active = [...s.gear,id];
        if (active.length>3) {
          const [drop] = active.splice(k%3,1);
          await click('load-'+drop);
          await click('load-'+id);
        }
        if (i===16) {
          await click('hill-17');
          await click('pace0');
          await click('back-plan');
        }
        const bet = (k+i/4)%2===0;
        if (bet) await page.locator('#t-bet').check();
        await click('leave');
        s = equip(s,id,bet,active);
      }
      await page.locator('.t-race .t-board:not([inert])').waitFor();
      assert.equal(await page.locator('.t-you b').innerText(),clock(s.seconds));
      if (i===6 || i===14) {
        await click('hill-'+(i+2));
        await click('pace0');
        await click('card1');
        await click('back-plan');
        await fits();
        await page.reload();
        await click('play');
        assert.equal((await saved()).pins[i+2].id,s.hand[1]);
      }
      const t = choose(s,leg,k%3);
      await click('hill-'+i);
      await click('clear');
      await click('pace'+t.p);
      await click('card'+t.slot);
      for (const id of t.use) await click('use-'+id);
      if (t.kick) await click('kick');
      const split = clock(t.split).replace(/^00:/,'');
      const projection = button('math').locator('.t-projection span');
      if (await projection.isVisible()) {
        assert.ok((await projection.innerText()).includes(split));
      }
      await click('math');
      const actualSplit = page.locator('#race-dialog .t-pair').filter({has:page.getByText('Your split',{exact:true})}).locator('b');
      assert.equal(await actualSplit.innerText(),split);
      await click('close');
      await fits();
      await click('run');
      s = play(course,s,t);
      const restored = restore(course,await saved());
      assert.deepEqual(restored.history.at(-1),t);
      assert.deepEqual(restored.gear,s.gear);
      assert.deepEqual(restored.charges,s.charges);
    }
    await page.locator('.t-results').waitFor();
    await fits();
    assert.equal(await page.locator('.t-you b').innerText(),clock(s.seconds));
    assert.deepEqual(errors,[]);
    console.log(new Date().toISOString(),k,width,seed,clock(s.seconds),s.owned.join(','));
  } catch (e) {
    console.error({k,leg:s.history.length+1,width,errors});
    throw e;
  } finally {
    await page.close();
  }
}

try {
  const until = Date.now()+Number(process.env.PLAY_MINUTES || 0)*60000;
  let k = Number(process.env.PLAY_START || 0);
  do { await race(k++); } while (Date.now()<until);
} finally {
  await browser.close();
}
