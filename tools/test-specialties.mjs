// Check parent → service → case paths and consent without sending traffic to counters.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { specialties } from './specialties.mjs';

const origin = process.argv[2] || 'http://127.0.0.1:8155';
assert(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin));
for (const type of [chromium, webkit]) {
  const browser = await type.launch();
  try {
    for (const [slug, item] of Object.entries(specialties)) {
      for (const lang of ['ru', 'en']) {
        const prefix = lang === 'ru' ? '/' : '/en/';
        const url = prefix + slug;
        const proof = prefix + 'work/' + item.work;
        for (const width of [320,390,768,1440]) {
          const page = await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block'});
          const errors = [];
          page.on('pageerror', e => errors.push(e.message));
          await page.route('**/*', route => {
            const req = new URL(route.request().url());
            if (req.origin === origin) return route.continue();
            if (req.pathname.includes('cycounter')) return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg"/>'});
            return route.fulfill({contentType:'application/javascript',body:'/* offline */'});
          });
          const consent = width === 390 || width === 1440;
          await page.addInitScript(yes => {
            localStorage.setItem('pt-consent',yes?'yes-v2':'no');
            window.calls = [];
            window.ym = (...a) => window.calls.push(a);
            document.addEventListener('click', e => {
              if (e.target.closest('a')?.origin !== location.origin && e.target.closest('a')) e.preventDefault();
            },true);
          },consent);
          if (width === 390) {
            await page.goto(origin+prefix+item.parent);
            const toService = page.locator('.search-links a[href="'+url+'"]');
            await toService.evaluate(a=>a.addEventListener('click',e=>e.preventDefault(),{once:true}));
            await toService.click();
            await page.waitForFunction(()=>window.calls.some(a=>a[2]==='service_click'));
            assert.deepEqual(await page.evaluate(()=>window.calls.filter(a=>a[2]==='service_click').map(a=>a[3].target)),[slug]);
          }
          await page.goto(origin+url);
          await page.evaluate(()=>document.fonts.ready);
          assert.equal(await page.locator('h1').innerText(),item[lang].h1);
          assert.equal(await page.locator('.nav a[aria-current="page"][href*="#"],.menu-nav a[aria-current="page"][href*="#"]').count(),0);
          assert.equal(await page.locator('main .cp-svc a[href="'+proof+'"]').count(),1);
          if (item.related) {
            assert.equal(await page.locator('main .cp-svc a[href="'+prefix+item.related+'"]').count(),1);
          }
          assert.equal(await page.locator('main a[href="#contact"]').count(),1);
          assert.equal(await page.locator('#contact').count(),1);
          assert.equal(await page.locator('main details').count(),item[lang].faq.length);
          for (const summary of await page.locator('main summary').all()) {
            await summary.focus();
            await page.keyboard.press('Enter');
            assert(await summary.locator('..').locator('p').isVisible());
          }
          const bad = await page.evaluate(()=> {
            const errors = [];
            if (document.documentElement.scrollWidth>innerWidth) errors.push('horizontal overflow');
            for (const el of document.querySelectorAll('main h1,main h2,main p,main summary,main a')) {
              const r=el.getBoundingClientRect();
              if (r.left < -1 || r.right > innerWidth+1) errors.push(el.textContent.slice(0,40));
            }
            return errors;
          });
          assert.deepEqual(bad,[],url+' '+width);
          await page.locator('#contact a[href*="t.me/"]').first().evaluate(el=>el.click());
          if (consent) await page.waitForFunction(()=>window.calls.some(a=>a[2]==='tg'));
          const calls = await page.evaluate(()=>window.calls.filter(a=>a[1]==='reachGoal'));
          if (!consent) assert.equal(calls.length,0);
          else {
            for(const event of ['tg','lead']) {
              const matching = calls.filter(a=>a[2]===event);
              assert.equal(matching.length,1);
              const ctx=matching[0][3].context;
              assert.equal(ctx.service,slug);
              assert.equal(ctx.page,url);
              assert.equal(ctx.language,lang);
              assert.equal(ctx.format,item.parent==='ai'?'подписка':'разово');
            }
          }
          if (width===320) {
            const other = (lang==='ru'?'/en/':'/')+slug;
            await page.locator('[data-lang="'+(lang==='ru'?'en':'ru')+'"]:visible').first().click();
            await page.waitForURL(origin+other);
          }
          if (width===768) {
            await page.locator('main .cp-svc a[href="'+proof+'"]').click();
            await page.waitForURL(origin+proof);
            assert.equal(await page.locator('main a[href="'+url+'"]').count(),1);
          }
          assert.deepEqual(errors,[]);
          await page.close();
          console.log(type.name(),width,url,'OK');
        }
      }
    }
  } finally { await browser.close(); }
}
