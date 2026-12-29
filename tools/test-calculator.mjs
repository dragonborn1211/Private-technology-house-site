// Local build only. A simulated production origin exercises both counter paths without external traffic.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
const base = process.argv[2] || 'http://127.0.0.1:8251';
assert.match(base,/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/);
const origin='https://privatechouse.ru';
const paths = { services:'automation', automation:'automation', automations:'automation', bitrix24:'integration', sites:'site', care:'support' };
const cases = {antares:'site','tg-crm':'integration',catalog:'automation','seo-report':'automation','vps-recovery':'support'};
for(const [slug,mode] of Object.entries(cases))paths['work/'+slug]=mode;
const clean = value => value.replace(/[\s\u00a0\u202f]/g,'').replace(',','.');
for (const type of [chromium,webkit]) {
  const b = await type.launch();
  try {
    const page = await b.newPage({ reducedMotion:'reduce', viewport:{width:1280,height:900}, serviceWorkers:'block' });
    page.setDefaultTimeout(7500);
    const errors=[], external=[];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*',async r => {
      const url = new URL(r.request().url());
      if(url.origin===origin) {
        const response = await r.fetch({url:base+url.pathname+url.search,maxRedirects:0});
        if(response.status()!==200) errors.push(url.pathname+' '+response.status());
        return r.fulfill({response});
      }
      external.push(url.hostname);
      if(url.pathname==='/cycounter') return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg"/>'});
      await r.fulfill({contentType:'application/javascript',body:'/* offline */'});
    });
    await page.addInitScript(()=>{
      window.calls=[];
      window.ym=(...args)=>window.calls.push(args);
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.clip=text;}}});
      document.addEventListener('click',e=>{ if(e.target.closest('[data-calc-contact]'))e.preventDefault(); },true);
    });
    const text=async sel=>clean(await page.locator(sel).innerText());
    const set=(key,val)=>page.locator('#calc-'+key).fill(String(val));
    const press=key=>page.locator('[data-mode="'+key+'"]').click();
    const events=()=>page.evaluate(()=>window.calls.filter(a=>a[1]==='reachGoal').map(a=>a[2]));
    const hits=async id=>(await events()).filter(x=>x===id).length;
    await page.goto(origin+'/calculator');
    await set('qty',18);
    await page.locator('.ck .n').click();
    await press('integration');
    await page.reload();
    await set('moves',16);
    assert.deepEqual(external,[]);
    assert.deepEqual(await events(),[]);
    await page.evaluate(()=>localStorage.removeItem('pt-consent'));
    await page.goto(origin+'/calculator');
    await page.locator('.ck .y').click();
    await page.waitForFunction(()=>window.calls.some(a=>a[2]==='calc_open'));
    assert.equal(await hits('calc_open'),1);
    assert.equal(await hits('calc_use'),0);
    const init=await page.evaluate(()=>window.calls.find(a=>a[1]==='init')[2]);
    assert.equal(init.webvisor,false);
    assert.equal(init.clickmap,false);
    assert.equal(await page.locator('#calc-fields input[type=number]').count(),3);
    assert.equal(await text('#calc-total'),'10000₽');
    assert.match(await text('#calc-metrics'),/29.3ч/);
    await set('qty',30);
    await set('time',5);
    await set('salary',48000);
    await page.locator('.calc-more summary').click();
    await set('days',20);
    await set('coverage',60);
    assert.equal(await text('#calc-total'),'9000₽');
    assert.match(await text('#calc-metrics'),/30ч/);
    await page.check('#calc-hourly');
    await set('rate',300);
    await set('setup',12000);
    assert.equal(await text('#calc-total'),'4000₽');
    assert.match(await text('#calc-metrics'),/3мес.*36000₽/);
    await set('fee',10000);
    assert.equal(await text('#calc-total'),'-1000₽');
    assert.match(await text('#calc-metrics'),/Неокупается.*-24000₽/);
    await page.uncheck('#calc-hourly');
    assert.doesNotMatch(await text('#calc-metrics'),/окупаемости/);
    assert.equal(await text('#calc-total'),'9000₽');
    await set('days',32);
    assert.equal(await text('#calc-total'),'—');
    await set('days',20);
    await set('qty',0);
    assert.equal(await text('#calc-total'),'0₽');
    await set('qty',30);
    assert.equal(await hits('calc_use'),1);
    await press('integration');
    assert.equal(await text('#calc-total'),'9000₽');
    const slider=page.locator('.calc-range').first();
    await slider.focus();
    await slider.press('ArrowRight');
    assert.equal(await text('#calc-total'),'9450₽');
    assert.equal(await page.locator('#calc-share').count(),1);
    assert.equal(await text('#calc-share'),'90%времени');
    await page.locator('.calc-more summary').click();
    await set('transferShare',50);
    assert.equal(await text('#calc-total'),'5250₽');
    assert.equal(await text('#calc-share'),'50%времени');
    await press('site');
    await press('integration');
    assert.equal(await text('#calc-share'),'50%времени');
    await press('support');
    assert.equal(await text('#calc-total'),'2000₽');
    await set('lost',2);
    assert.equal(await text('#calc-total'),'-4000₽');
    assert.match(await text('#calc-metrics'),/-48000₽/);
    await page.locator('.calc-more summary').click();
    await set('reduction',100);
    assert.match(await text('#calc-metrics'),/24000₽/);
    await press('site');
    assert.equal(await text('#calc-total'),'3.5');
    assert.match(await text('#calc-metrics'),/17000₽.*145000₽/);
    await set('orders',0);
    assert.match(await text('#calc-unit'),/Неокупается/);
    await page.locator('.calc-reset').click();
    assert.equal(await text('#calc-total'),'3.5');
    await press('automation');
    assert.equal(await text('#calc-total'),'9000₽');
    await page.locator('.calc-copy').click();
    await page.waitForFunction(()=>window.clip?.includes('PTH'));
    await page.locator('[data-calc-contact]').click();
    assert.equal(await hits('calc_use'),4);
    assert.equal(await hits('calc_copy'),1);
    for(const id of ['calc_contact','tg','lead','cta']) assert.equal(await hits(id),1,id);
    const payloads=await page.evaluate(()=>({
      ym:window.calls.filter(a=>a[1]==='reachGoal' && a[2].startsWith('calc_')).map(a=>[a[2],a[3].context.mode]),
      ga:window.dataLayer.filter(a=>a[0]==='event').map(a=>[a[1],a[2].calc_mode]),
      raw:JSON.stringify([window.calls,window.dataLayer])
    }));
    assert.deepEqual(payloads.ym,payloads.ga);
    assert.doesNotMatch(payloads.raw,/12000|10000|9000|48000|145000/);
    await page.locator('.hero-hdr [data-lang=en]').click();
    await page.waitForFunction(()=>document.documentElement.lang==='en');
    assert.equal(await page.locator('#calc-total').innerText(),'9,000 ₽');
    assert.match(await text('#calc-question'),/Whatdoes/);
    await press('integration');
    assert.equal(await text('#calc-share'),'50%oftime');
    await press('site');
    assert.match(await page.locator('#calc-service').getAttribute('href'),/\/en\/sites$/);
    for(const lang of ['','en/']) for (const [path,mode] of Object.entries(paths)){
      await page.goto(origin+'/'+lang+path);
      const entry=page.locator('[data-calc-entry]');
      assert.equal(await entry.count(),1);
      await page.waitForFunction(()=>window.calls.some(a=>a[1]==='init'));
      await page.evaluate(()=>document.addEventListener('click',e=>{if(e.target.closest('[data-calc-entry]'))e.preventDefault();},true));
      await entry.click();
      assert.equal(await hits('calc_entry'),1);
      const source=await page.evaluate(()=>window.calls.find(a=>a[2]==='calc_entry')[3].context);
      assert.equal(source.block,path.startsWith('work/')?'case':'hero');
      assert.equal(source.page,'/'+lang+path);
      assert.equal(source.mode,mode);
      await page.goto(await entry.evaluate(a=>a.href));
      assert.equal(new URL(page.url()).pathname,'/'+lang+'calculator');
      assert.equal(await page.locator('[data-calc]').getAttribute('data-calc'),mode);
      await page.waitForFunction(()=>window.calls.some(a=>a[2]==='calc_open'));
      assert.equal(await hits('calc_use'),0);
      assert.equal(await page.locator('h1').count(),1);
      if(lang) assert.doesNotMatch(await page.locator('main').innerText(),/[а-яё]/i);
    }
    // The main suite disables motion. Verify the real transition and instant copy separately.
    for (const [width,lang,target] of [[1440,'','#calc-total'],[390,'en/','#calc-preview']]) {
      await page.setViewportSize({width,height:900});
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.goto(origin+'/'+lang+'calculator');
      await page.locator('#calc-qty').waitFor({state:'visible'});
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForFunction(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches);
      assert.equal(await page.locator('.calc-spark').count(),0);
      const state=await page.evaluate(()=>{
        const input=document.querySelector('#calc-qty');
        input.value='28';
        input.dispatchEvent(new Event('input',{bubbles:true}));
        document.querySelector('.calc-copy').click();
        const canvas=document.querySelector('.calc-spark');
        return [canvas?.closest('#calc-total,#calc-preview')?.id,canvas?.getAttribute('aria-hidden'),
          canvas && getComputedStyle(canvas).pointerEvents,window.clip];
      });
      assert.deepEqual(state.slice(0,3),[target.slice(1),'true','none']);
      assert.match(state[3].replace(/[,\s]/g,''),/28000₽/);
      await page.locator('.calc-spark').waitFor({state:'detached'});
      await page.locator('#calc-qty').press('ArrowRight');
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.locator('.calc-spark').waitFor({state:'detached'});
      await set('qty',30);
      assert.equal(await page.locator('.calc-spark').count(),0);
      assert.equal(await page.locator('#calc-total').evaluate(n=>getComputedStyle(n.firstElementChild).opacity),'1');
      assert.equal((await page.locator('#calc-total').innerText()).replace(/[,\s]/g,''),'30000₽');
    }
    assert.deepEqual(errors,[]);
    console.log(type.name(),'math, reset, invalid, keyboard, copy, consent, YM/GA4, language switch, 22 entry paths and motion passed');
  } finally { await b.close(); }
}
