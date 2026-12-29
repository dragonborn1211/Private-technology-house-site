import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {solutions} from './solutions.mjs';
const origin=process.argv[2]||'http://127.0.0.1:8155';
assert(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin));
const errors=[];
const widths=[390,1440];
const center=async el=>el.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
async function checkSolution(page,slug,expected,width){
  await page.evaluate(()=>document.fonts.ready);
  const diagram=page.locator('.solution-body .cp-win');
  assert.equal(await diagram.getAttribute('aria-label'),expected.label,slug);
  assert.equal(await diagram.locator('canvas').getAttribute('data-flow'),expected.flow,slug);
  assert.equal(await page.locator('.solution-body .btn').getAttribute('data-tg'),expected.cta,slug);
  const end=page.locator('.solution-body .case-end.glass.fr');
  for(const part of ['.solution-price .btn','.cp-list','.cp-svc']) {
    assert.equal(await end.locator(part).count(),1,slug+' frame '+part);
  }
  // An empty canvas passes visibility checks. Check drawn pixels before any clicks.
  await page.waitForFunction(()=>{
    const cv=document.querySelector('.case-overview canvas[data-flow]');
    if(!cv||!cv.closest('.s-done'))return false;
    return cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data.some((v,i)=>i%4===3&&v>0);
  },null,{polling:250,timeout:15000});
  const layout=await page.evaluate(()=>{
    const box=s=>document.querySelector(s).getBoundingClientRect();
    const header=box('.hero-hdr'),main=box('main'),lead=box('.cp-lead'),flow=box('.cp-win');
    return {aligned:Math.abs(main.left-header.left)<1&&Math.abs(main.right-header.right)<1,
      fits:flow.left>=main.left-1&&flow.right<=main.right+1&&document.documentElement.scrollWidth<=innerWidth,
      stacked:flow.top>=lead.bottom,adjacent:flow.left>=lead.right};
  });
  assert(layout.aligned&&layout.fits&&(width<=980?layout.stacked:layout.adjacent),slug+' '+JSON.stringify(layout));
}
async function checkAnswer(page,slug){
  const end=page.locator('.solution-body .case-end');
  const measure=()=>end.evaluate(n=>[n.offsetHeight,n.querySelector('.cp-svc').offsetTop,n.offsetWidth]);
  const rows=end.locator('.solution-faq');
  assert.equal(await rows.count(),2,slug+' FAQ count');
  for(const row of await rows.all()){
    const question=row.locator('.solution-question'),answer=row.locator('.solution-answer');
    assert.equal(await question.getAttribute('popovertarget'),await answer.getAttribute('id'));
    assert.equal(await answer.getAttribute('aria-labelledby'),await question.getAttribute('id'));
    await center(question);
    await question.focus();
    const before=await measure();
    await question.press('Enter');
    await answer.locator('p').waitFor({state:'visible'});
    assert.deepEqual(await measure(),before,slug+' expanded frame');
    assert(await answer.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&el.scrollWidth<=el.clientWidth;
    }),slug+' answer outside screen');
    await page.keyboard.press('Escape');
    await answer.waitFor({state:'hidden'});
    assert.deepEqual(await measure(),before,slug+' collapsed frame');
  }
}
for(const bt of [chromium,webkit]){
 const browser=await bt.launch();
 try {
  for(const width of widths)for(const locale of ['ru','en'])for(const motion of ['reduce','no-preference']){
    const run=[bt.name(),width,locale,motion].join('/'), prefix=locale==='en'?'/en/':'/';
    const page=await browser.newPage({viewport:{width,height:width===390?844:900},hasTouch:width<500,reducedMotion:motion});
    page.setDefaultTimeout(7500);
    page.on('pageerror',err=>errors.push([run,err.message]));
    page.on('response',resp=>{if(resp.status()>=400)errors.push([run,resp.status(),new URL(resp.url()).pathname])});
    page.on('console',msg=>{if(msg.type()==='error')errors.push([run,msg.text().slice(0,100)])});
    await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
    await page.addInitScript(()=>localStorage.setItem('pt-consent','no'));
    try{
      await page.goto(origin+prefix+'automations');
      await page.evaluate(()=>document.fonts.ready);
      const cards=page.locator('article.obj[data-cat]');
      assert.deepEqual(await cards.evaluateAll(list=>list.map(el=>el.id)),Object.keys(solutions));
      const expected=await cards.evaluateAll(list=>Object.fromEntries(list.map(el=>[el.id,{
        label:el.querySelector('.flow-win').getAttribute('aria-label'),
        flow:el.querySelector('canvas[data-flow]').dataset.flow,cta:el.querySelector('[data-tg]').dataset.tg
      }])));
      for(const [slug,info] of Object.entries(solutions)){
        const links=page.locator('#'+slug+' .tp-act');
        assert.equal(await links.locator('a[href="'+prefix+'solutions/'+slug+'"]').count(),1);
        assert.equal(await links.locator('a[data-tg]').count(),1);
      }
      const filter=page.locator('[data-filter=leads]');
      await center(filter);
      await filter.click();
      await page.waitForFunction(()=>location.hash==='#f-leads'&&document.querySelector('[data-filter=leads]').getAttribute('aria-pressed')==='true');
      const detail=page.locator('#site-leads .tp-act a[href*="/solutions/"]');
      const original=await page.locator('#site-leads [data-tg]').getAttribute('data-tg');
      await center(detail);
      await detail.focus();await detail.press('Enter');
      await page.waitForURL(origin+prefix+'solutions/site-leads');
      await checkSolution(page,'site-leads',expected['site-leads'],width);
      await page.waitForFunction(()=>document.querySelector('[data-sec=hero]').classList.contains('s-done')||!document.querySelector('.pt-on'));
      const cta=page.locator('.solution-body a.btn');
      assert.equal(await cta.getAttribute('data-tg'),original);
      assert.match(await cta.getAttribute('href'),/^https:\/\/t\.me\//);
      await checkAnswer(page,'site-leads');
      const checkFrame=()=>page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,off:[...document.querySelectorAll('main h1,main h2,main p,main a,main .solution-question')].filter(e=>e.offsetWidth&&e.getBoundingClientRect().right>innerWidth+1).length}));
      assert.deepEqual(await checkFrame(),{overflow:false,off:0});
      await page.reload();await cta.waitFor();
      const reverse=locale==='ru'?'en':'ru';
      const language=page.locator('.hero-hdr [data-lang='+reverse+']');
      if(await language.isVisible())await language.click();
      else{await page.locator('.hero-hdr [data-menu-open]').click();await page.locator('[data-menu] [data-lang='+reverse+']').click()}
      await page.waitForURL(origin+(locale==='ru'?'/en/':'/')+'solutions/site-leads');
      assert.equal(await page.locator('html').getAttribute('lang'),reverse);
      await page.goBack();await cta.waitFor();
      const related=page.locator('.solution-body a[href*="/work/"]');
      await center(related);await related.click();await page.waitForURL(origin+prefix+'work/tg-crm');
      await page.goBack();
      const back=page.locator('.solution-body a[href$="#site-leads"]');
      await center(back);await back.click();await page.waitForURL(origin+prefix+'automations#site-leads');
      await page.locator('#site-leads').waitFor();
      if(motion==='reduce')for(const [slug,info] of Object.entries(solutions)){
        if(slug==='site-leads')continue;
        await page.goto(origin+prefix+'solutions/'+slug);
        await checkSolution(page,slug,expected[slug],width);
        await checkAnswer(page,slug);
        assert.equal(await page.locator('.solution-body a[href*="/work/"]').getAttribute('href'),prefix+'work/'+info.work);
        assert.equal(await page.locator('.solution-body nav a').first().getAttribute('href'),prefix+'automations#'+slug);
      }
      console.log(run,'OK');
    }catch(error){errors.push([run,new URL(page.url()).pathname,error.message.slice(0,185)]);console.log(errors.at(-1))}
    finally{await page.close()}
  }
 }finally{await browser.close()}
}
if(errors.length){console.error(errors.slice(0,8));process.exitCode=1}
