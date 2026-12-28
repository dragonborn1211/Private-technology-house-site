// Проверка контракта целей без запроса к реальному счётчику или мессенджеру.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8080').origin;
assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname));

const badgeURL = lang => 'https://yandex.ru/cycounter?https://privatechouse.ru&theme=light&lang=' + lang;
const mockBadge = route => route.fulfill({ contentType:'image/svg+xml',
  body:'<svg xmlns="http://www.w3.org/2000/svg" width="88" height="31"/>' });

async function run(browser, lang) {
  const local = lang === 'ru' ? '/' : '/en/';
  const start = origin + local;
  const tag = 'https://mc.yandex.ru/metrika/tag.js';
  const ctx = await browser.newContext({ reducedMotion:'reduce', viewport:{width:1440,height:960}, serviceWorkers:'block' });
  let tags = 0;
  let badges = 0;
  const errors = [];
  await ctx.route('**/*', async route => {
    const url = route.request().url();
    // Ускоренное открытие панели не должно терять событие, даже если последний скрипт опаздывает.
    if (new URL(url).pathname === '/assets/consent.js') await new Promise(resolve => setTimeout(resolve,300));
    if (new URL(url).origin === origin) return route.continue();
    if ([badgeURL('ru'), badgeURL('en')].includes(url)) {
      badges++;
      return mockBadge(route);
    }
    if (url === tag) {
      tags++;
      return route.fulfill({ contentType:'application/javascript', body:'/* test only */' });
    }
    errors.push('Unexpected request outside the test origin');
    return route.abort();
  });
  await ctx.addInitScript(() => {
    window.calls = [];
    window.ym = (...args) => window.calls.push(args);
    // Воспроизводим промежуток между доступом к интерфейсу и загрузкой счётчика.
    const idle = window.requestIdleCallback;
    window.requestIdleCallback = (cb, options) => {
      if (String(cb).includes('metrika/tag.js')) { window.startCounter = cb; return 0; }
      return idle ? idle(cb,options) : setTimeout(() => cb({timeRemaining:()=>10}), 1);
    };
    document.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (link && (link.origin !== location.origin || link.hasAttribute('data-test-only'))) event.preventDefault();
    }, true);
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => errors.push(e.message));
  const idleStart = async () => {
    await page.waitForFunction(() => window.startCounter);
    const requested = page.waitForRequest(tag);
    await page.evaluate(() => window.startCounter());
    await requested;
    const init = await page.evaluate(() => window.calls.filter(c=>c[1]==='init'));
    assert.equal(init.length,1);
    assert.equal(init[0][2].trackLinks, false);
  };
  const goals = async () => {
    const data = await page.evaluate(() => window.calls.filter(c=>c[1]==='reachGoal').map(c=>[c[2],c[3]]));
    const serialized = JSON.stringify(data);
    assert(!/PRIVATE_TEST|https?:|@|(?:\d[\s()+-]*){7}|[?&]text=|dragonborne|\bmailto:|\btel:/i.test(serialized), 'Unexpected contact data in event');
    return data;
  };
  const channel = page.locator('#contact a[data-tg]').first();
  const openCase = async () => {
    await page.locator('#case-call-audit [data-cp-open]').click();
    await page.waitForURL(start + 'work/call-audit');
  };
  try {
    await page.goto(start + 'cases');
    await page.locator('.ck').waitFor();
    await channel.evaluate(a => a.click());
    assert.equal(tags,0);
    assert.deepEqual(await goals(), []);
    await page.locator('.ck .n').click();
    await page.reload();
    await openCase();
    await page.keyboard.press('Escape');
    await page.waitForURL(start + 'cases');
    assert.equal(tags,0);
    assert.equal(await page.evaluate(()=>localStorage.getItem('pt-consent')),'no');
    assert.equal(badges, 0);
    assert.equal(await page.locator('.foot-req img[src*="cycounter"]').count(), 0);
    assert.deepEqual(await goals(), []);
    await page.goto(origin + '/privacy');
    await page.locator('[data-ck-open]').first().evaluate(b=>b.click());
    await page.locator('.ck .y').click();
    await idleStart();
    assert.equal(await page.evaluate(()=>localStorage.getItem('pt-consent')),'yes-v2');
    assert.deepEqual(await goals(), []);
    for (const [path, event] of [['services#faq','faq_open'],['cases#case-tg-crm','case_open']]) {
      await page.goto(start + path);
      await idleStart();
      await page.waitForFunction(event => window.calls.some(c=>c[1]==='reachGoal' && c[2]===event),event);
      const badge = page.locator('.foot-req img[src*="cycounter"]');
      assert.equal(await badge.count(), 1);
      assert.equal(await badge.getAttribute('src'), badgeURL(lang));
      assert.deepEqual((await goals()).map(([k])=>k), [event]);
    }
    await page.goto(start + 'cases?utm_source=PRIVATE_TEST');
    await openCase();
    assert.deepEqual(await goals(), []); // после согласия, до init
    await idleStart();
    const opened = async () => (await goals()).filter(([k])=>k==='case_open').map(([,p])=>p.case);
    assert.deepEqual(await opened(),['call-audit']);
    assert.deepEqual((await goals()).find(([k])=>k==='case_open')[1].context, {page:local+'cases',language:lang});
    await page.evaluate(()=>window.PTCases.open('case-call-audit'));
    assert.deepEqual(await opened(),['call-audit']);
    await page.keyboard.press('ArrowRight');
    await page.waitForURL(start + 'work/tg-crm');
    await page.goBack();
    await page.goForward();
    await page.waitForURL(start + 'work/tg-crm');
    assert.deepEqual(await opened(),['call-audit','tg-crm','tg-crm']);
    await page.locator('[data-cp-foot] a[data-tg]').click();
    const panel = (await goals()).slice(-3);
    assert.deepEqual(panel.map(([k])=>k),['cta','lead','tg']);
    assert.equal(panel[1][1].context.case,'tg-crm');
    assert.equal(panel[1][1].context.channel,'tg');

    await page.goto(start + 'work/tg-crm');
    await idleStart();
    assert.deepEqual(await opened(),[]);
    const serviceLink = page.locator('.case-document .cp-svc a[href$="bitrix24"]').first();
    await serviceLink.evaluate(a=>a.setAttribute('data-test-only',''));
    await serviceLink.click();
    const serviceGoals = await goals();
    assert.deepEqual(serviceGoals.map(([k])=>k), ['cta','service_click']);
    assert.equal(serviceGoals[1][1].target,'bitrix24');
    assert.equal(serviceGoals[1][1].context.page,local+'work/tg-crm');

    await page.goto(start + 'bitrix24?utm_medium=PRIVATE_TEST');
    await idleStart();
    const cm = page.locator('.hero-hdr [data-cm]').first();
    await cm.locator('.cm-btn').click();
    assert.deepEqual((await goals()).map(([k])=>k), ['cta']);
    await cm.locator('a[data-tg]').evaluate(a=>{
      a.dataset.tg = 'PRIVATE_TEST';
      a.textContent = 'PRIVATE_TEST';
      a.href += '&message=PRIVATE_TEST';
    });
    for (const [k,selector] of [['tg','[data-tg]'],['wa','[data-wa]'],['phone','[href^="tel:"]'],['mail','[href^="mailto:"]'],['max','[href*="max.ru/"]']]) {
      if (await cm.locator('.cm-pop').isHidden()) await cm.locator('.cm-btn').click();
      const before = (await goals()).length;
      await cm.locator('a'+selector).click();
      const reached = (await goals()).slice(before);
      assert.deepEqual(reached.map(([event])=>event),['cta','lead',k]);
      assert.equal(reached[2][1].context.channel,k);
      assert.equal(reached[2][1].context.service,'bitrix24');
      assert.equal(reached[2][1].context.language,lang);
      assert.equal(reached[2][1].context.page,local+'bitrix24');
    }
    // Отзыв согласия очищает тестовые cookie и хранилище, затем страница работает без счётчика.
    await page.goto(origin + '/privacy');
    await idleStart();
    await page.evaluate(()=>{
      document.cookie='_ym_example=1; path=/';
      localStorage.setItem('_ym_example','1');
      document.querySelector('[data-ck-open]').click();
    });
    const before = tags;
    await Promise.all([page.waitForEvent('load'), page.locator('.ck .n').click()]);
    assert.equal(tags,before);
    assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('pt-consent'),localStorage.getItem('_ym_example'),document.cookie.includes('_ym_example'),!!window.startCounter]),['no',null,false,false]);
    assert.deepEqual(await goals(), []);
    assert.deepEqual(errors, []);
    console.log(browser.browserType().name(), lang, 'events and consent passed, mocked tag requests:', tags);
  } finally { await ctx.close(); }
}

// Задача посетителя — связать сервисы и передавать заявки в CRM.
// Пройдём реальные ссылки, сохраняя события тестового счётчика между документами.
async function journey(browser, lang, width, reducedMotion) {
  const name = [browser.browserType().name(), lang, width, reducedMotion].join(' ');
  const start = origin + (lang === 'ru' ? '/' : '/en/');
  const mobile = width === 390;
  const ctx = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 960 }, hasTouch: mobile, reducedMotion, serviceWorkers:'block'
  });
  const errors = [];
  await ctx.route('**/*', route => {
    const url = route.request().url();
    if (new URL(url).origin === origin) return route.continue();
    if (url === 'https://mc.yandex.ru/metrika/tag.js') return route.fulfill({ contentType:'application/javascript', body:'/* test only */' });
    if (url === badgeURL(lang)) return mockBadge(route);
    errors.push('Unexpected request outside the test origin');
    return route.abort();
  });
  await ctx.addInitScript(() => {
    window.ym = (_, action, event, data) => {
      if (action === 'init') window.counterReady = true;
      if (action !== 'reachGoal') return;
      const events = JSON.parse(sessionStorage.getItem('test-events') || '[]');
      events.push([event, data.context.page, data.target || data.case || data.context.case]);
      sessionStorage.setItem('test-events', JSON.stringify(events));
    };
    document.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (link && link.origin !== location.origin) event.preventDefault();
    }, true);
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  const activate = async selector => {
    const link = page.locator(selector).first();
    await link.evaluate(a => a.scrollIntoView({block:'center', behavior:'instant'}));
    await page.waitForFunction(a => {
      const sec = a.closest('[data-sec]');
      return !sec || sec.classList.contains('s-done');
    }, await link.elementHandle());
    if (mobile) await link.tap(); else await link.click();
  };
  try {
    await page.goto(start);
    await activate('.ck .y');
    await page.waitForFunction(() => window.counterReady);
    await activate('a.svc[href$="bitrix24"]');
    await page.waitForURL(start + 'bitrix24');
    await page.waitForFunction(() => window.counterReady);
    await activate('a.sv-go[href$="cases#case-tg-crm"]');
    await page.waitForURL(start + 'work/tg-crm');
    await page.waitForFunction(() => window.counterReady);
    await page.locator('[data-cp].is-open .cp-sheet').waitFor();
    await activate('[data-cp-foot] a[data-tg]');
    const events = await page.evaluate(() => JSON.parse(sessionStorage.getItem('test-events')));
    const home = new URL(start).pathname;
    assert.deepEqual(events, [
      ['cta',home,null],['service_click',home,'bitrix24'],['cta',home+'bitrix24',null],
      ...['case_open','cta','lead','tg'].map(event => [event,home+'cases','tg-crm'])
    ]);
    assert.deepEqual(errors, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    console.log(name, 'integration journey passed');
  } catch (error) {
    console.error(name, page.url());
    throw error;
  } finally { await ctx.close(); }
}

// Serve the local build under the public origin. All external scripts and hits are intercepted.
async function googleConsent(browser) {
  const site = 'https://privatechouse.ru';
  const gtm = 'https://www.googletagmanager.com/gtm.js?id=GTM-N4CHVTBR';
  const ctx = await browser.newContext({ reducedMotion:'reduce', serviceWorkers:'block' });
  const hits = [], unexpected = [];
  await ctx.route('**/*', async route => {
    const url = route.request().url();
    if (url.startsWith(site+'/')) {
      return route.fulfill({response:await route.fetch({url:origin+url.slice(site.length)})});
    }
    if (url === badgeURL('ru') || url === badgeURL('en')) return mockBadge(route);
    if (url === gtm || url === 'https://mc.yandex.ru/metrika/tag.js') hits.push(url);
    else unexpected.push(url);
    return route.fulfill({contentType:'application/javascript', body:'/* test only */'});
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(7500);
  const count = () => hits.filter(u=>u===gtm).length;
  try {
    await p.goto(site+'/privacy');
    await p.evaluate(()=>localStorage.setItem('pt-consent','yes'));
    await p.reload();
    await p.locator('.ck').waitFor();
    assert.match(await p.locator('.ck').innerText(),/Google Analytics/);
    assert.deepEqual(hits,[]);
    await p.locator('.ck .n').click();
    await p.goto(site+'/blog/');
    assert.equal(await p.locator('.ck').count(),0);
    assert.deepEqual(hits,[]);
    await p.goto(site+'/privacy');
    const settings = p.locator('[data-ck-open]').first();
    await settings.click();
    await Promise.all([p.waitForResponse(gtm),p.locator('.ck .y').click()]);
    await p.waitForLoadState('networkidle');
    assert.equal(count(),1);
    const consent = await p.evaluate(()=>[...window.dataLayer[0]]);
    assert.deepEqual(consent,['consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'}]);
    const contact = await p.evaluate(()=>{
      const a = document.createElement('a');
      a.href = 'https://wa.me/123456789?text=PRIVATE_TEST';
      const item = {event:'gtm.linkClick','gtm.element':a,'gtm.elementUrl':a.href,'gtm.elementText':'PRIVATE_TEST'};
      window.dataLayer.push(item);
      return [item['gtm.elementUrl'],item['gtm.elementText'],a.href];
    });
    assert.deepEqual(contact,['https://wa.me/','WhatsApp','https://wa.me/123456789?text=PRIVATE_TEST']);
    await settings.click();
    await p.locator('.ck:not(.ck-out) .y').click();
    assert.equal(await p.evaluate(()=>window.dataLayer.filter(x=>x.event==='gtm.js').length),1);
    assert.equal(count(),1);
    const second = await ctx.newPage();
    await Promise.all([second.waitForResponse(gtm),second.goto(site+'/en/services')]);
    assert.equal(count(),2);
    await p.evaluate(()=>{
      document.cookie='_ga=123; path=/';
      document.cookie='_ga_X8628L9LKZ=456; domain=.privatechouse.ru; path=/';
      document.cookie='keep=1; path=/';
    });
    await settings.click();
    await Promise.all([p.waitForEvent('load'),second.waitForEvent('load'),p.locator('.ck:not(.ck-out) .n').click()]);
    assert.deepEqual((await ctx.cookies()).map(c=>c.name),['keep']);
    assert.equal(await second.evaluate(()=>!!window.gtag),false);
    await second.close();
    await p.evaluate(()=>localStorage.setItem('pt-consent','yes-v2'));
    const prior = count();
    await p.goto(site+'/unknown-page');
    await p.waitForLoadState('networkidle');
    assert.equal(count(),prior);
    assert.deepEqual(unexpected,[]);
    console.log(browser.browserType().name(), 'GTM consent, repeat, revoke, 404 passed');
  } finally { await ctx.close(); }
}

for (const type of [chromium, webkit]) {
  const browser = await type.launch();
  try {
    await googleConsent(browser);
    for (const lang of ['ru','en']) {
      await run(browser,lang);
      for (const width of [1440,390]) {
        for (const motion of ['reduce','no-preference']) await journey(browser,lang,width,motion);
      }
    }
  } finally { await browser.close(); }
}
