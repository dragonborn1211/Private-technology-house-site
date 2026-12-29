// Run against the local, read-only website. No outbound traffic or IndexNow submission.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { SITE, routes } from './routes.mjs';
import { legacyArticles } from './public-url.mjs';
import { blogEntries } from './blog.mjs';
import { versions } from './bump.mjs';
import { changedUrls } from './indexnow.mjs';
import { faqData } from './detail-pages.mjs';
import { termsFor } from './search-terms.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const base = process.argv[2]||'http://127.0.0.1:8155';
if(!/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(base))throw Error('Use loopback');
const registry=routes(blogEntries()), xml=readFileSync('sitemap.xml','utf8'), hashes=versions();
// Git and bump write calendar dates. Midnight UTC would reject today's MSK builds until 03:00.
const siteDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date());
const errors=[], report=[], refs=new Map(), pages=new Map(),graph=new Map(), assets=new Set();
const check=(condition,msg)=>{if(!condition)errors.push(msg)};
const text=e=>e?.textContent.replace(/\s+/g,' ').trim();
const get=path=>fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(15000)});
assert(existsSync('.nojekyll'));
assert(readFileSync('robots.txt','utf8').includes('Sitemap: '+SITE+'/sitemap.xml'));
const paths=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
assert.deepEqual(paths,registry.map(r=>SITE+r.url));
const synthetic='<loc>'+SITE+'/blog/example</loc>';
assert.deepEqual(changedUrls(xml+synthetic,['index.html','en/index.html','en/work/istok.html','work/istok.html','solutions/voice-task.html','blog/example.html','work/istok.html','tools/secret.html','404.html','assets/site.css']),['/','/blog/example','/en/','/en/work/istok','/solutions/voice-task','/work/istok'].map(x=>SITE+x));
assert.deepEqual(changedUrls(xml,[]),[]);
const browser=await chromium.launch();
try{
 const redirects=await browser.newPage();
 for (const [file,url] of legacyArticles) {
  if(!paths.includes(SITE+url)) continue;
  const old='/'+file.slice(0,-'index.html'.length);
  assert(!paths.includes(SITE+old));
  const html=await (await get(old)).text();
  const doc=parseHTML(html).document;
  assert.equal(doc.querySelector('link[rel=canonical]')?.href,SITE+url);
  assert.match(doc.querySelector('meta[name=robots]')?.content||'',/noindex/i);
  const suffix='?utm_source=telegram&utm_medium=social#section';
  await redirects.goto(base+old+suffix,{waitUntil:'commit'});
  await redirects.waitForURL(base+url+suffix,{timeout:8000});
  assert.equal(await redirects.locator('link[rel=canonical]').getAttribute('href'),SITE+url);
 }
 await redirects.close();
 const page=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
 await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
 const parsed=await page.evaluate(s=>{const d=new DOMParser().parseFromString(s,'application/xml');return [d.querySelectorAll('parsererror').length,[...d.getElementsByTagName('url')].map(e=>[e.getElementsByTagName('lastmod')[0].textContent,...[...e.getElementsByTagNameNS('http://www.w3.org/1999/xhtml','link')].map(a=>[a.getAttribute('hreflang'),a.getAttribute('href')])])]},xml);
 assert.equal(parsed[0],0);
 for(const [index,{url,locale,alternate,file}] of registry.entries()){
  const resp=await get(url), html=await resp.text(),{document:d}=parseHTML(html);
  const c=(v,m)=>check(v,url+' '+m),one=s=>d.querySelector(s),all=s=>[...d.querySelectorAll(s)];
  const canonical=one('link[rel=canonical]')?.href,desc=one('meta[name=description]')?.content;
  c(resp.status===200 && !resp.headers.get('location'),'HTTP '+resp.status);
  c(!/noindex/i.test((resp.headers.get('x-robots-tag')||'')+(one('meta[name=robots]')?.content||'')),'noindex');
  c(d.documentElement.lang===locale,'lang');
  c(all('link[rel=canonical]').length===1 && canonical===SITE+url,'canonical '+canonical);
  for(const [k,v] of [['url',canonical],['title',d.title],['description',desc]])c(v&&one('meta[property="og:'+k+'"]')?.content===v,'og '+k);
  const [stamp,...links]=parsed[1][index];
  const dateOnly=/^\d{4}-\d{2}-\d{2}$/.test(stamp);
  c(Number.isFinite(Date.parse(stamp))&&(dateOnly?new Date(stamp).toISOString().slice(0,10)===stamp&&stamp<=siteDate:Date.parse(stamp)<=Date.now()),'date '+stamp);
  const htmlLinks=Object.fromEntries(all('link[hreflang]').map(e=>[e.getAttribute('hreflang'),e.href]));
  const ru=locale==='ru'?url:alternate, en=locale==='en'?url:alternate;
  for(const dict of [htmlLinks,Object.fromEntries(links)]) c(alternate?dict.ru===SITE+ru&&dict.en===SITE+en&&dict['x-default']===SITE+ru&&Object.keys(dict).length===3:!Object.keys(dict).length,'hreflang');
  const templates=all('template').length;
  all('template,script:not([type="application/ld+json"]),.wf').forEach(e=>e.remove());
  const h1=text(one('h1'));c(all('h1').length===1,'H1 count');
  const terms=termsFor(url);
  c(all('meta[name=keywords]').length===(terms?1:0) && one('meta[name=keywords]')?.content===terms,'keywords or inherited terms');
  for(const [field,value] of Object.entries({title:d.title,desc,h1})){
    const k=field+' '+value;c(value&&value.length>=4&&!refs.has(k),field+' duplicate/empty '+(refs.get(k)||''));refs.set(k,url)
  }
  let lvl=0;
  for(const heading of all('h1,h2,h3,h4,h5,h6')){
    const num=+heading.localName[1];c(num<=lvl+1,'heading '+heading.localName+' '+text(heading).slice(0,45));lvl=num;
  }
  const ld=all('script[type="application/ld+json"]').map(s=>JSON.parse(s.textContent));
  c(new Set(ld.map(o=>o['@type'])).size===ld.length,'duplicate schema');
  const faq=faqData(d,canonical),schema=type=>ld.find(o=>o['@type']===type);
  c(JSON.stringify(faq?.mainEntity)===JSON.stringify(schema('FAQPage')?.mainEntity),'FAQ mismatch');
  if(faq){
    const questions=faq.mainEntity.map(q=>q.name);
    c(new Set(questions).size===questions.length,'duplicate FAQ question');
    c(!!one('#faq'),'missing FAQ anchor');
    if(one('[data-faq]')){
      const count=one('[data-faq] .cp-count');
      c(count && text(count).endsWith('· '+questions.length),'FAQ panel count');
    }
  }
  if(/^\/(en\/)?servers$/.test(url)){
    const entry=one('a[data-calc-entry="servers"]');
    c(entry && new URL(entry.href,canonical).href===SITE+(locale==='en'?'/en':'')+'/calculator?mode=servers','server estimate link');
  }
  if(/^\/(en\/)?calculator$/.test(url)){
    const app=schema('WebApplication');
    c(app?.url===canonical && app['@id']===canonical+'#app' && app.description===desc && app.publisher?.['@id']===SITE+'/#org','estimate metadata');
    c(faq?.mainEntity.some(q=>/30 (минут|minutes)/.test(q.acceptedAnswer.text) && /2 (часа|hours)/.test(q.acceptedAnswer.text)),'server example without JS');
  }
  for(const item of ld){
    c(item['@context']==='https://schema.org','schema context');
    if(item.inLanguage)c(item.inLanguage.startsWith(locale),'schema language');
    if(item['@type']==='Service'){
      c(item.provider['@id']===SITE+'/#org'&&item.url===canonical&&item['@id']===canonical+'#service','provider or service URL');
      for(const offer of [].concat(item.offers||[])){
        const price=offer.priceSpecification;
        c(offer.priceCurrency==='RUB'&&price.priceCurrency==='RUB'&&text(d.body).replace(/[\s,]/g,'').includes(String(price.minPrice)),'visible price');
        c((/\/(?:solutions\/|ai$|care$|automations?$|bitrix24$)/.test(url))===(price.unitCode==='MON'),'billing period');
      }
    }
    if(item['@type']==='BreadcrumbList')c(item.itemListElement.at(-1).item===canonical,'breadcrumb');
  }
  if(locale==='en')c(!/[а-яё]/i.test(text(d.body)),'Cyrillic text');
  c(!/\[цена\]|about:blank#contact/i.test(d.body.innerHTML),'active placeholder');
  for(const img of all('img'))c(img.hasAttribute('alt')&&(img.alt||img.src.endsWith('max.svg')||img.closest('[aria-hidden=true]')),'alt '+img.src);
  const raw=parseHTML(html).document;
  const outgoing=[];
  const ref=(v,link)=>{
    if(!v||/^(?:data:|mailto:|tel:)/.test(v))return;
    const u=new URL(v,canonical);
    if(u.origin!==SITE)return;
    if(link&&!u.pathname.startsWith('/assets/'))outgoing.push(u);
    else{
      if(u.pathname.match(/\.(css|js)$/))c(hashes[u.pathname.split('/').pop()]===u.searchParams.get('v'),'asset version '+v);
      assets.add(u.pathname+u.search);
    }
  };
  all('a[href]').forEach(a=>ref(a.getAttribute('href'),true));
  raw.querySelectorAll('[src],[data-src],link[rel=stylesheet],link[rel=preload],link[rel=icon],link[rel=apple-touch-icon]').forEach(e=>ref(e.getAttribute('src')||e.getAttribute('data-src')||e.getAttribute('href')));
  raw.querySelectorAll('[srcset]').forEach(e=>e.getAttribute('srcset').split(',').forEach(s=>ref(s.trim().split(/\s+/)[0])));
  pages.set(url,new Set(all('[id]').map(e=>e.id)));graph.set(url,outgoing);
  // With scripts disabled DOMContentLoaded can precede both site and detail stylesheets.
  const jsOff=await page.goto(base+url,{waitUntil:'load'});
  await page.evaluate(()=>document.fonts.ready);
  c(jsOff.status()===200&&await page.locator('h1').first().isVisible(),'no JS main');
  const visible=await page.locator('body').innerText();
  c(!/\[цена\]|about:blank#contact/.test(visible),'no JS placeholder');
  c(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no JS overflow');
  if(faq)c(await page.locator('details.fq summary,.solution-question').first().isVisible(),'FAQ unavailable without JS');
  if(url.includes('/solutions/')){
    for(const entry of await page.locator('.solution-faq').all()){
      await entry.locator('.solution-question').click();
      c(await entry.locator('.solution-answer p').isVisible(),'answer unavailable without JS');
      await page.keyboard.press('Escape');
    }
  }
  if(/\/(work|solutions)\//.test(url))c((await page.locator('main').innerText()).length>350,'short detail');
  report.push({url,status:resp.status,locale,canonical,h1,title:d.title,description:desc,links:outgoing.length,templates,visible:visible.length,ld:ld.map(o=>o['@type']),lastmod:stamp});
 }
}finally{await browser.close()}
for(const [url,out] of graph)for(const u of out){
  check(pages.has(u.pathname),url+' link '+u.pathname);
  if(u.hash.length>1&&!(/\/automations$/.test(u.pathname)&&/^#f-[a-z]+$/.test(u.hash)))
    check(pages.get(u.pathname)?.has(decodeURIComponent(u.hash.slice(1))),url+' hash '+u.pathname+u.hash);
}
const seen=new Set(['/']);for(const u of seen)for(const dest of graph.get(u)||[])seen.add(dest.pathname);
for(const key of pages.keys())check(seen.has(key),'orphan '+key);
for(const path of assets){const r=await get(path);check(r.status===200&&r.headers.get('content-type')?.indexOf('text/html')===-1,'resource '+path);await r.arrayBuffer()}
for(const path of ['/en/unknown','/work/404','/solutions/missing','/cases/x','/automations/bogus','/docs/CHANGELOG.md','/tools/ref/test.html','/tools/blog-approved/a.json','/assets/.env','/blog/no-such-post/','/__blog-preview/','/cases/','/services/','/en/cases/']){
  const r=await get(path);check(r.status===404,'negative route '+path+' '+r.status);await r.text();
}
for(const [path,status,to] of [['/cases.html',200],['/automation.html',200],['/index.html',200],['/en?src=1',301,'/en/?src=1'],['/work/istok?utm_source=local',200],['/go/tg-story/',200]]){
 const r=await get(path);check(r.status===status&&(!to||r.headers.get('location')===to),'legacy URL '+path);await r.text();
}
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify({date:new Date(),base,report,errors},null,2));
console.log({pages:report.length,resources:assets.size,errors:errors.length},[...new Set(errors)].slice(0,32));
if(errors.length)process.exitCode=1;
