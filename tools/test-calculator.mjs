// Local build only. A simulated production origin exercises both counter paths without external traffic.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
const base = process.argv[2] || 'http://127.0.0.1:8251';
assert.match(base,/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/);
const origin='https://privatechouse.ru';
const paths = { services:'support', automation:'automation', automations:'automation', bitrix24:'integration',
  care:'support', ai:'ai', 'ai-call-analysis':'ai', servers:'servers' };
const cases = { 'call-audit':'ai', 'tg-crm':'integration', catalog:'automation', 'seo-report':'automation', 'vps-recovery':'servers' };
const services = {support:'care',automation:'automation',integration:'bitrix24',ai:'ai',servers:'servers'};
for(const [slug,mode] of Object.entries(cases))paths['work/'+slug]=mode;
const clean = value => value.replace(/[\s\u00a0\u202f]/g,'').replace(',','.');
for (const type of [chromium,webkit]) {
  const b = await type.launch();
  try {
    const page = await b.newPage({ locale:'ru-RU', reducedMotion:'reduce', viewport:{width:1280,height:900}, serviceWorkers:'block' });
    page.setDefaultTimeout(15000);
    const errors=[], external=[];
    const assets=new Map();
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*',async r => {
      const url = new URL(r.request().url());
      if(url.origin===origin) {
        const path=url.pathname+url.search;
        // Bound local retries to transport resets. Cache only immutable static assets.
        const cached=assets.get(path);
        if(cached) return r.fulfill({response:await cached});
        const request=r.fetch({url:base+path,maxRedirects:0,maxRetries:2});
        if(url.pathname.startsWith('/assets/'))assets.set(path,request);
        const response=await request;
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
      document.addEventListener('click',e=>{ if(e.target.closest('[data-calc-contact],[data-calc-nav]'))e.preventDefault(); },true);
    });
    const text=async sel=>clean(await page.locator(sel).innerText());
    const set=(key,val)=>page.locator('#calc-'+key).fill(String(val));
    const press=key=>page.locator('[data-mode="'+key+'"]').click();
    const owner=key=>page.locator('button[data-owner="'+key+'"]');
    const task=key=>page.locator('button[data-task="'+key+'"]');
    const selected=control=>control.evaluate(el=>el.matches(':checked,[aria-checked=true],[aria-pressed=true]'));
    const context=id=>page.evaluate(id=>window.calls.filter(a=>a[1]==='reachGoal' && a[2]===id).at(-1)?.[3].context,id);
    const params=key=>page.evaluate(key=>window.calls.filter(a=>a[1]==='params' && key in a[2]).map(a=>a[2][key]),key);
    const checkContext=(ctx,mode,language='ru',block='calculator')=>{
      assert.equal(ctx.mode,mode);
      assert.equal(ctx.service,services[mode]);
      assert.equal(ctx.language,language);
      assert.equal(ctx.format,mode==='servers'?'разово':'подписка');
      assert.equal(ctx.block,block);
      if(block==='calculator') assert.equal(ctx.page,language==='en'?'/en/calculator':'/calculator');
    };
    const draft=async()=>{
      const link=new URL(await page.locator('[data-calc-contact]').getAttribute('href'));
      assert.equal(link.origin+link.pathname,'https://t.me/dragonborne0');
      return link.searchParams.get('text')||'';
    };
    const copyEstimate=async()=>{
      await page.evaluate(()=>{window.clip=null;});
      await page.locator('.calc-copy').click();
      await page.waitForFunction(()=>window.clip);
      return page.evaluate(()=>window.clip);
    };
    const events=()=>page.evaluate(()=>window.calls.filter(a=>a[1]==='reachGoal').map(a=>a[2]));
    const hits=async id=>(await events()).filter(x=>x===id).length;
    await page.goto(origin+'/calculator');
    assert.equal(await text('h1'),'Оставьтевремянаглавное');
    assert.equal(await page.locator('[data-calc]').getAttribute('data-calc'),'support');
    assert.equal(await page.locator('[data-mode=site], [data-site-goal], [data-feature]').count(),0);
    assert.equal(await page.locator('.calc-tab[data-mode]').count(),5);
    await set('hours',4);
    await owner('none').click();
    await page.locator('.ck .n').click();
    await press('integration');
    await page.reload();
    await set('moves',16);
    await press('ai');
    await set('calls',6);
    await press('support');
    await owner('contractor').click();
    await press('servers');
    await set('checkMinutes',25);
    await task('recovery').click();
    assert.deepEqual(await page.evaluate(()=>window.calls),[]);
    assert.deepEqual(external,[]);
    await page.goto(origin+'/services');
    await page.locator('.hero-hdr .nav-ch').click();
    await page.locator('#sm-h .sm-calc').click();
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
    assert.equal(init.trackLinks,false);
    assert.equal(await page.evaluate(()=>window.calls.every(args=>args[0]===113667313)),true);
    checkContext(await context('calc_open'),'support');
    assert.deepEqual(await params('calc_owner'),[]);
    assert.deepEqual(await params('calc_task'),[]);
    await press('automation');
    assert.equal(await page.locator('#calc-fields input[type=number]').count(),3);
    const checkWork = async expected => {
      assert.equal(await text('#calc-total'),expected);
      assert.equal(await page.locator('#calc-fee,#calc-setup').count(),0);
      assert.doesNotMatch(await page.locator('.calc-grid').innerText(),/подписк|subscription/i);
    };
    await checkWork('29ч20мин');
    assert.match(await text('#calc-metrics'),/36ч40мин.*7ч20мин.*1ч20мин/);
    assert.doesNotMatch(await text('#calc-metrics'),/₽/);
    assert.equal(await page.locator('#calc-salary').isVisible(),false);
    await set('qty',30);
    await set('time',5);
    await set('coverage',60);
    await page.locator('.calc-more summary').click();
    await set('days',20);
    await checkWork('30ч');
    await set('salary',48000);
    await checkWork('30ч');
    assert.match(await text('#calc-metrics'),/50ч.*20ч.*1ч30мин.*9000₽/);
    await set('salary','');
    await checkWork('30ч');
    assert.doesNotMatch(await text('#calc-metrics'),/₽/);
    await page.check('#calc-hourly');
    await set('rate',300);
    await checkWork('30ч');
    assert.match(await text('#calc-metrics'),/9000₽/);
    await set('rate','');
    assert.doesNotMatch(await text('#calc-metrics'),/₽/);
    await page.uncheck('#calc-hourly');
    assert.equal(await page.locator('#calc-salary').inputValue(),'');
    await set('days',32);
    assert.equal(await text('#calc-total'),'—');
    await set('days',20);
    await set('qty',0);
    await checkWork('0ч');
    assert.doesNotMatch(await text('#calc-note'),/уделитьклиентам/);
    await set('qty',1);
    await set('time',1);
    await set('days',22);
    await set('coverage',50);
    await page.check('#calc-hourly');
    await set('rate',150);
    await checkWork('11мин');
    assert.match(await text('#calc-metrics'),/28₽/);
    await set('rate','');
    await page.uncheck('#calc-hourly');
    await set('salary',26400);
    assert.match(await text('#calc-metrics'),/28₽/);
    await set('salary','');
    await set('days',21);
    await checkWork('11мин');
    assert.match(await text('#calc-metrics'),/21мин.*10мин.*<1мин/);
    await set('coverage',0);
    await checkWork('0ч');
    await set('coverage',100);
    await checkWork('21мин');
    await set('days',20);
    await set('qty',30);
    await set('time',5);
    await set('coverage',60);
    assert.equal(await hits('calc_use'),1);
    await press('integration');
    await checkWork('26ч24мин');
    assert.match(await text('#calc-metrics'),/440.*396.*44/);
    const slider=page.locator('.calc-range').first();
    await slider.focus();
    await slider.press('ArrowRight');
    await checkWork('27ч40мин');
    assert.match(await text('#calc-metrics'),/462.*415.*47/);
    assert.equal(await page.locator('#calc-share').count(),1);
    assert.equal(await text('#calc-share'),'90%переносов');
    await set('moves',54);
    await set('minutes',15.5);
    await set('transferShare',81);
    await checkWork('248ч31мин');
    assert.match(await text('#calc-breakdown'),/1188×81%→962/);
    assert.match(await text('#calc-metrics'),/1188.*962.*226/);
    const lastRange=page.locator('#calc-fields .calc-range').last();
    await lastRange.press('ArrowRight');
    await checkWork('251ч37мин');
    assert.match(await text('#calc-breakdown'),/1188×82%→974/);
    await lastRange.evaluate(slider=>{
      slider.value='81';
      slider.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await checkWork('248ч31мин');
    assert.equal(await page.locator('#calc-transferShare').inputValue(),'81');
    // Holding volume and percentage fixed must still update the main result.
    await set('moves',82);
    await set('transferShare',32);
    await set('minutes',17);
    await checkWork('163ч29мин');
    const minuteRange=page.locator('#calc-fields .calc-range').nth(1);
    await minuteRange.press('ArrowRight');
    assert.equal(await page.locator('#calc-minutes').inputValue(),'17.5');
    await checkWork('168ч18мин');
    assert.match(await text('#calc-breakdown'),/1804×32%→577.*577×17\.5мин≈168ч18мин/);
    assert.match(await text('#calc-metrics'),/1804.*577.*1227/);
    assert.match(clean(await page.locator('#calc-preview').textContent()),/168ч18минвмесяц/);
    assert.match(clean(await copyEstimate()),/168ч18минвмесяц.*577.*1227/);
    await minuteRange.press('ArrowRight');
    await checkWork('173ч6мин');
    await set('minutes',0);
    await checkWork('0ч');
    await set('minutes',45.5);
    await checkWork('—');
    assert.equal(await text('#calc-breakdown'),'');
    await set('minutes',4);
    await set('moves',1);
    await set('transferShare',1);
    await checkWork('0ч');
    assert.match(await text('#calc-breakdown'),/22×1%→0/);
    assert.equal(await text('#calc-share'),'Выбрано1%');
    await set('moves',21);
    await set('minutes',4);
    await set('transferShare',50);
    await checkWork('15ч24мин');
    assert.match(await text('#calc-metrics'),/462.*231.*231/);
    assert.equal(await text('#calc-share'),'50%переносов');
    await press('ai');
    await checkWork('12ч50мин');
    assert.equal(await text('#calc-share'),'70%времени');
    assert.match(await text('#calc-metrics'),/18ч20мин.*5ч30мин.*35мин/);
    assert.match(await draft(),/звонк/i);
    assert.equal(await page.locator('#calc-pay').isVisible(),false);
    await set('calls',20);
    await set('review',12);
    await checkWork('14ч40мин');
    assert.match(await text('#calc-metrics'),/73ч20мин.*88ч.*40мин/);
    assert.match(clean(await copyEstimate()),/Потребуетсядополнительно.*14ч40минвмесяц/);
    await set('review',10);
    await checkWork('0ч');
    await set('review',8);
    await checkWork('14ч40мин');
    assert.match(await text('#calc-caption'),/^Можетосвободиться$/i);
    await set('calls',30);
    await set('listen',5);
    await set('review',34);
    await checkWork('319ч');
    assert.match(await text('#calc-caption'),/^Потребуетсядополнительно$/i);
    assert.match(await page.locator('#calc-preview').textContent(),/Дополнительно.*319 ч/);
    assert.match(await text('#calc-breakdown'),/660×34мин=374ч/);
    assert.match(await text('#calc-metrics'),/55ч.*374ч.*14ч30мин/);
    await lastRange.press('ArrowRight');
    await checkWork('330ч');
    assert.match(await text('#calc-breakdown'),/660×35мин=385ч/);
    await set('review',121);
    await checkWork('—');
    assert.equal(await text('#calc-breakdown'),'');
    await set('calls',5);
    await set('listen',10);
    await set('review',11);
    await checkWork('1ч50мин');
    await set('review',10);
    await checkWork('0ч');
    await set('review',2);
    await set('calls',8);
    assert.match(await text('#calc-caption'),/^Можетосвободиться$/i);
    await checkWork('23ч28мин');
    assert.match(clean(await copyEstimate()),/23ч28мин/);
    // Completing a pending copy after a tab switch must not count for the new service.
    const copiesBeforeSwitch=await hits('calc_copy');
    await page.evaluate(()=>{
      const original=navigator.clipboard.writeText;
      navigator.clipboard.writeText=()=>new Promise(resolve=>{window.finishCopy=resolve;});
      document.querySelector('.calc-copy').click();
      navigator.clipboard.writeText=original;
    });
    await press('integration');
    await page.evaluate(()=>window.finishCopy());
    assert.equal(await hits('calc_copy'),copiesBeforeSwitch);
    assert.equal(await text('#calc-status'),'');
    await checkWork('15ч24мин');
    assert.equal(await text('#calc-share'),'50%переносов');
    await press('support');
    assert.equal(await page.locator('#calc-lost,#calc-reduction,#calc-edits,#calc-editHours,#calc-editRate,#calc-quote,#calc-spend').count(),0);
    assert.ok(await selected(owner('self')));
    assert.equal(await text('#calc-total'),'8ч');
    assert.equal(await text('#calc-unit'),'за4недели');
    const supportDraft=await draft();
    await set('hours',3.5);
    assert.equal(await text('#calc-total'),'14ч');
    assert.equal(await draft(),supportDraft);
    await set('hours',0);
    assert.equal(await text('#calc-total'),'0ч');
    await set('hours',40);
    assert.equal(await text('#calc-total'),'160ч');
    await set('hours',41);
    assert.equal(await text('#calc-total'),'—');
    await page.locator('#calc-hours').blur();
    assert.equal(await text('#calc-total'),'160ч');
    const owners=['developer','colleague','contractor','none','self'];
    const answers=new Set(),drafts=new Set();
    for(const [index,key] of owners.entries()){
      await owner(key).press('Enter');
      await owner(key).click();
      assert.ok(await selected(owner(key)));
      assert.equal(await page.locator('button[data-owner][aria-pressed=true]').count(),1);
      const timed=index!==2 && index!==3;
      assert.equal(await page.locator('.calc-grid input:is([type=number],[type=range]):visible').count(),timed?2:0);
      assert.equal(await text('#calc-total'),['40ч','12ч','','','160ч'][index]);
      if(!timed) assert.doesNotMatch(await page.locator('#estimate').innerText(),/₽|160 ч/);
      const title=await page.locator('#calc-overview').innerText();
      assert.ok(title.length>5);
      answers.add(title);
      drafts.add(await draft());
      assert.deepEqual(await params('calc_owner'),owners.slice(0,index+1));
    }
    // Never admit arbitrary content, mismatched selections or modes as visit parameters.
    await page.evaluate(()=>{
      for(const detail of [
        {action:'owner',mode:'support',owner:'personal data'},
        {action:'owner',mode:'support',owner:'none'},
        {action:'task',mode:'servers',task:'backup'}
      ]) window.dispatchEvent(new CustomEvent('pt:calculator',{detail}));
    });
    assert.deepEqual(await params('calc_owner'),owners);
    assert.deepEqual(await params('calc_task'),[]);
    assert.equal(answers.size,5);
    assert.equal(drafts.size,5);
    const supportCopy=await copyEstimate();
    assert.match(clean(supportCopy),/160чза4недели/);
    assert.doesNotMatch(supportCopy,/потерянн.*заказ|потери от простоя/i);
    assert.equal((await context('calc_copy')).owner,'self');
    await page.locator('.calc-reset').click();
    assert.ok(await selected(owner('self')));
    assert.equal(await text('#calc-total'),'8ч');
    await press('servers');
    assert.ok(await selected(task('backup')));
    const minutes=page.locator('#calc-checkMinutes');
    const backupDraft=await draft();
    assert.equal(await minutes.inputValue(),'30');
    assert.equal(await text('#calc-total'),'2ч');
    assert.equal(await text('#calc-unit'),'за4недели');
    assert.equal(await hits('calc_use'),4);
    assert.deepEqual(await params('calc_server_time'),[]);
    await set('checkMinutes',601);
    assert.deepEqual(await params('calc_server_time'),[]);
    await set('checkMinutes',597);
    assert.deepEqual(await params('calc_server_time'),['edited']);
    assert.equal(await text('#calc-total'),'39ч48мин');
    assert.equal(await draft(),backupDraft);
    await set('checkMinutes',0);
    assert.equal(await text('#calc-total'),'0ч');
    assert.equal(await text('#calc-overview'),'Чтостоитпроверить');
    await set('checkMinutes',600);
    assert.equal(await text('#calc-total'),'40ч');
    await set('checkMinutes',601);
    assert.equal(await text('#calc-total'),'—');
    await minutes.blur();
    assert.equal(await minutes.inputValue(),'600');
    await set('checkMinutes',24);
    await page.locator('#calc-fields .calc-range').press('ArrowRight');
    assert.equal(await minutes.inputValue(),'25');
    assert.equal(await text('#calc-total'),'1ч40мин');
    assert.equal(await hits('calc_use'),5);
    assert.deepEqual(await params('calc_task'),[]);
    const tasks=['recovery','move','setup','backup'];
    const serverDrafts=new Set();
    for(const [index,key] of tasks.entries()){
      await task(key).press('Enter');
      await task(key).click();
      assert.ok(await selected(task(key)));
      assert.equal(await page.locator('button[data-task][aria-pressed=true]').count(),1);
      const timed=key==='backup';
      assert.equal(await page.locator('.calc-grid input:is([type=number],[type=range]):visible').count(),timed?2:0);
      assert.equal(await text('#calc-total'),timed?'1ч40мин':'');
      assert.equal(await text('#calc-unit'),timed?'за4недели':'');
      assert.equal(await page.locator('#team-icon').isVisible(),!timed);
      assert.deepEqual(await params('calc_task'),tasks.slice(0,index+1));
      serverDrafts.add(await draft());
    }
    assert.equal(serverDrafts.size,4);
    assert.equal(await minutes.inputValue(),'25');
    assert.equal(await draft(),backupDraft);
    const serverCopy=await copyEstimate();
    assert.ok(serverCopy.length>40);
    assert.match(clean(serverCopy),/1ч40минза4недели/);
    assert.equal((await context('calc_copy')).task,'backup');
    await page.locator('.calc-reset').click();
    assert.deepEqual(await params('calc_server_time'),['edited']);
    assert.ok(await selected(task('backup')));
    assert.equal(await minutes.inputValue(),'30');
    assert.equal(await text('#calc-total'),'2ч');
    await press('automation');
    await checkWork('30ч');
    const copied=await copyEstimate();
    assert.match(copied,/Может освободиться.*30 ч в месяц/);
    assert.doesNotMatch(copied,/₽|оклад|подписк|ставк/i);
    assert.equal(await hits('lead'),0);
    assert.equal(await hits('cta'),0);
    const modeChanges=await page.evaluate(()=>window.calls.filter(a=>a[2]==='calc_mode').map(a=>a[3].context.mode));
    assert.deepEqual(modeChanges,['automation','integration','ai','integration','support','servers','automation']);
    assert.equal(await hits('calc_open'),1);
    const used=await page.evaluate(()=>window.calls.filter(a=>a[2]==='calc_use').map(a=>a[3].context));
    assert.deepEqual(used.map(ctx=>ctx.mode),['automation','integration','ai','support','servers']);
    used.forEach(ctx=>checkContext(ctx,ctx.mode));
    assert.equal(used[3].owner,'self');
    assert.equal(used[4].task,'backup');
    assert.deepEqual(await params('calc_task'),tasks);
    assert.deepEqual(await params('calc_owner'),owners);
    await page.locator('[data-calc-contact]').click();
    assert.equal(await hits('calc_use'),5);
    assert.equal(await hits('calc_copy'),6);
    for(const id of ['calc_contact','tg','lead','cta']) assert.equal(await hits(id),1,id);
    for(const id of ['calc_contact','tg','lead','cta']) checkContext(await context(id),'automation');
    const payloads=await page.evaluate(()=>({
      ym:window.calls.filter(a=>a[1]==='reachGoal' && a[2].startsWith('calc_')).map(a=>{
        const c=a[3].context;
        return [a[2],c.mode,c.service,c.page,c.language,c.block,c.format];
      }),
      ga:window.dataLayer.filter(a=>a[0]==='event').map(a=>{
        const c=a[2];
        return [a[1],c.calc_mode,c.service,c.page_path,c.page_language,c.source_block,c.service_format];
      }),
      raw:JSON.stringify([window.calls,window.dataLayer.filter(a=>a[0]==='event')])
    }));
    assert.deepEqual(payloads.ym,payloads.ga);
    assert.doesNotMatch(payloads.raw,/48000|9000|160 ч|23 ч 28 мин|checkMinutes|\b597\b|39 ч 48 мин|Здравствуйте|dragonborne0|t\.me\//);
    await page.locator('.hero-hdr [data-lang=en]').click();
    await page.waitForFunction(()=>document.documentElement.lang==='en');
    await checkWork('30h');
    assert.match(await text('#calc-question'),/Howlong/);
    assert.doesNotMatch(await page.title(),/[а-яё]/i);
    await press('integration');
    assert.equal(await text('#calc-share'),'50%oftransfers');
    assert.match(await text('#calc-breakdown'),/462×50%→231/);
    await checkWork('15h24min');
    for (const decimal of ['4,5','4.5']) {
      await set('minutes','');
      await page.locator('#calc-minutes').pressSequentially(decimal);
      await checkWork('17h20min');
    }
    await set('minutes',4);
    await page.locator('.calc-more summary').click();
    await page.check('#calc-hourly');
    await set('rate',500);
    await checkWork('15h24min');
    assert.match(await text('#calc-metrics'),/7\.700₽/);
    await set('rate','');
    assert.doesNotMatch(await text('#calc-metrics'),/₽/);
    await page.locator('.calc-reset').click();
    await checkWork('26h24min');
    await press('ai');
    await checkWork('23h28min');
    await set('review',11);
    await checkWork('2h56min');
    assert.match(await text('#calc-caption'),/^Extratimeneeded$/i);
    assert.match(await text('#calc-breakdown'),/176×11min=32h16min/);
    assert.match(await draft(),/AI/i);
    await page.locator('.calc-reset').click();
    await checkWork('12h50min');
    await press('support');
    assert.match(await page.locator('#calc-service').getAttribute('href'),/\/en\/care$/);
    for(const key of owners){
      await owner(key).click();
      assert.doesNotMatch(await page.locator('main').innerText(),/lost order|[а-яё]/i);
      assert.doesNotMatch(await draft(),/[а-яё]/i);
    }
    await press('servers');
    assert.match(await page.locator('#calc-service').getAttribute('href'),/\/en\/servers$/);
    // The language switch keeps the same document. Start a new visit for the reverse action order.
    await page.goto(origin+'/en/calculator?mode=servers');
    await page.waitForFunction(()=>window.calls.some(a=>a[2]==='calc_open'));
    assert.equal(await hits('calc_use'),0);
    await task('recovery').click();
    await task('backup').click();
    assert.equal((await context('calc_use')).task,'recovery');
    const usesBeforeEdit=await hits('calc_use');
    assert.deepEqual(await params('calc_server_time'),[]);
    await set('checkMinutes',25);
    assert.deepEqual(await params('calc_server_time'),['edited']);
    assert.equal(await hits('calc_use'),usesBeforeEdit);
    assert.equal(await text('#calc-total'),'1h40min');
    assert.match(await text('#calc-unit'),/4weeks/);
    assert.match(clean(await copyEstimate()),/1h40min.*4weeks/);
    for(const key of tasks){
      await task(key).click();
      assert.doesNotMatch(await page.locator('main').innerText(),/[а-яё]/i);
      assert.doesNotMatch(await draft(),/[а-яё]/i);
    }
    await page.locator('[data-calc-contact]').click();
    checkContext(await context('calc_contact'),'servers','en');
    assert.equal((await context('calc_contact')).task,'backup');
    console.log(type.name(),'math, choices, consent, attribution and draft assertions passed');
    for(const lang of ['','en/']) for (const [path,mode] of Object.entries(paths)){
      await page.goto(origin+'/'+lang+path);
      const entry=page.locator('[data-calc-entry]');
      assert.equal(await entry.count(),1,path+' entry');
      await page.waitForFunction(()=>window.calls.some(a=>a[1]==='init'));
      await page.evaluate(()=>document.addEventListener('click',e=>{if(e.target.closest('[data-calc-entry]'))e.preventDefault();},true));
      await entry.click();
      assert.equal(await hits('calc_entry'),1);
      const source=await page.evaluate(()=>window.calls.find(a=>a[2]==='calc_entry')[3].context);
      checkContext(source,mode,lang?'en':'ru',path.startsWith('work/')?'case':'hero');
      assert.equal(source.page,'/'+lang+path);
      assert.equal(new URL(await entry.evaluate(a=>a.href)).searchParams.get('mode'),mode);
      await page.goto(await entry.evaluate(a=>a.href));
      assert.equal(new URL(page.url()).pathname,'/'+lang+'calculator');
      assert.equal(await page.locator('[data-calc]').getAttribute('data-calc'),mode);
      await page.waitForFunction(()=>window.calls.some(a=>a[2]==='calc_open'));
      assert.equal(await hits('calc_use'),0);
      checkContext(await context('calc_open'),mode,lang?'en':'ru');
      assert.equal(await page.locator('h1').count(),1);
      if(lang) assert.doesNotMatch(await page.locator('main').innerText(),/[а-яё]/i);
    }
    // Case panels use the same modes as standalone case studies. The home page only has global links.
    for(const lang of ['','en/']) {
      const prefix='/'+lang, name=lang?'Free up time':'Разгрузить команду';
      await page.goto(origin+prefix+'cases');
      const panelLinks=await page.locator('[data-case] [data-calc-entry]').evaluateAll(anchors=>anchors.map(a=>[
        a.closest('[data-case]').dataset.case.replace(/^case-/,''),
        a.dataset.calcEntry, new URL(a.href).searchParams.get('mode'), new URL(a.href).pathname
      ]));
      assert.deepEqual(panelLinks.sort(),Object.entries(cases).map(([name,mode])=>[name,mode,mode,prefix+'calculator']).sort());
      await page.goto(origin+prefix);
      assert.equal(await page.locator('[data-calc-entry],.calc-entry,.nav > a[href*="calculator"]').count(),0);
      assert.equal(await page.locator('[data-calc-nav]').count(),4);
      await page.waitForFunction(()=>window.calls.some(a=>a[1]==='init'));
      const blocks=[];
      async function entryFrom(selector,block) {
        const a=page.locator(selector);
        assert.equal(await a.evaluate(el=>el.href),origin+prefix+'calculator');
        assert.equal((await a.innerText()).trim(),name);
        await a.click();
        blocks.push(block);
        const sent=await page.evaluate(()=>({
          ym:window.calls.filter(a=>a[2]==='calc_entry').map(a=>a[3].context.block),
          ga:window.dataLayer.filter(a=>a[0]==='event' && a[1]==='calc_entry').map(a=>a[2].source_block)
        }));
        assert.deepEqual(sent.ym,blocks);
        assert.deepEqual(sent.ga,blocks);
        checkContext(await context('calc_entry'),'support',lang?'en':'ru',block);
        assert.equal(await hits('lead'),0);
      }
      await page.locator('.hero-hdr .nav-ch').press('Enter');
      await entryFrom('#sm-h .sm-calc','services_menu');
      await entryFrom('footer .foot-calc','footer');
      await page.setViewportSize({width:390,height:844});
      await page.goto(origin+prefix+'services');
      blocks.length=0;
      await page.waitForFunction(()=>window.calls.some(a=>a[1]==='init'));
      await page.locator('.hero-hdr [data-menu-open]').click();
      await entryFrom('.menu-nav .menu-calc','menu');
      await page.setViewportSize({width:1280,height:900});
    }
    // Narrow viewports keep a working, legible summary when the full result is below the fold.
    for(const [width,lang] of [[320,''],[390,'en/'],[768,''],[1440,'en/']]){
      await page.setViewportSize({width,height:850});
      await page.goto(origin+'/'+lang+'calculator');
      await page.waitForFunction(()=>window.calls.some(a=>a[2]==='calc_open'));
      assert.equal(await page.locator('.calc-mini').isVisible(),width<=768);
      for(const mode of Object.keys(services)){
        await press(mode);
        assert.equal(await page.locator('[data-mode][aria-pressed=true]').count(),1);
        assert.ok(await selected(page.locator('[data-mode="'+mode+'"]')));
        assert.equal(await page.locator('#calc-service').getAttribute('href'),'/'+lang+services[mode]);
        if(mode==='support'){
          await set('hours',4.5);
          assert.equal(await text('#calc-total'),lang?'18h':'18ч');
          if(width<=768)assert.match(await text('#calc-preview'),lang?/18h/:/18ч/);
        }
        if(mode==='servers'){
          await set('checkMinutes',25);
          assert.equal(await text('#calc-total'),lang?'1h40min':'1ч40мин');
          if(width<=768)assert.match(await text('#calc-preview'),lang?/1h40min.*4weeks/:/1ч40минза4недели/);
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1),width+'px backup');
          await task('recovery').click();
          assert.equal((await context('calc_use')).task,'backup');
          assert.deepEqual(await params('calc_task'),['recovery']);
          assert.doesNotMatch(await text('#calc-preview'),/1h40min|1ч40мин/);
        }
        const clipped=await page.evaluate(()=>[...document.querySelectorAll('.calc-tab,.calc-choice,.calc-actions a,.calc-mini,.calc-result')]
          .filter(n=>n.clientWidth && n.scrollWidth > n.clientWidth+2).map(n=>n.innerText));
        assert.deepEqual(clipped,[],width+'px '+mode);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1),width+'px '+mode);
      }
      assert.equal(await hits('calc_mode'),4);
      assert.equal(await hits('lead'),0);
    }
    console.log(type.name(),'navigation, entry paths and responsive layout passed');
    // The main suite disables motion. Verify the real transition and instant copy separately.
    for (const [width,lang,target] of [[1440,'','#calc-total'],[390,'en/','#calc-preview']]) {
      await page.setViewportSize({width,height:900});
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.goto(origin+'/'+lang+'calculator?mode=automation');
      // Wait until the intro has actually finished. Before the engine starts the controls
      // can briefly have a bounding box even though the page is still transparent.
      await page.locator('.s-done #calc-qty').waitFor({state:'visible', timeout:15000});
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
      assert.match(clean(state[3]),lang?/82h8min/:/82ч8мин/);
      assert.doesNotMatch(state[3],/₽|подписк|subscription/i);
      await page.locator('.calc-spark').waitFor({state:'detached'});
      await page.locator('#calc-qty').press('ArrowRight');
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.locator('.calc-spark').waitFor({state:'detached'});
      await set('qty',30);
      assert.equal(await page.locator('.calc-spark').count(),0);
      assert.equal(await page.locator('#calc-total').evaluate(n=>getComputedStyle(n.firstElementChild).opacity),'1');
      await checkWork(lang?'88h':'88ч');

      // Check both visible SVG groups. A reflected <use> can show stationary dots in Chromium.
      await press('support');
      if(lang)await press('servers');
      const wave=page.locator('.team-wave');
      await wave.scrollIntoViewIfNeeded();
      const frame=()=>wave.evaluate(svg=>Array.from(svg.querySelectorAll('.team-strands'),group=>({
        direction:Math.sign(group.getScreenCTM().a),
        scale:getComputedStyle(group).transform,
        dots:Array.from(group.querySelectorAll('.team-pulse'),dot=>getComputedStyle(dot).strokeDashoffset)
      })));
      const idle=await frame();
      assert.deepEqual(idle.map(s=>[s.direction,s.dots.length]),[[1,5],[-1,5]]);
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.locator('.team-wave.is-active').waitFor();
      const start=await frame();
      await page.waitForFunction(previous=>[...document.querySelectorAll('.team-strands')]
        .every((group,i)=>getComputedStyle(group).transform!==previous[i].scale),start);
      const end=await frame();
      for(const [i,side] of end.entries()){
        assert.notEqual(side.scale,start[i].scale);
        assert.ok(side.dots.every((offset,j)=>offset!==start[i].dots[j]));
      }
      assert.deepEqual(end[0].dots,end[1].dots);
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.locator('.team-wave.is-active').waitFor({state:'detached'});
      assert.deepEqual(await frame(),idle);
    }
    assert.deepEqual(errors,[]);
    console.log(type.name(),'automation, integration, AI, 5 support options, 4 server tasks, drafts, reset, invalid, keyboard, copy, consent, YM/GA4, RU/EN contextual links, menu and motion passed');
  } finally { await b.close(); }
}
