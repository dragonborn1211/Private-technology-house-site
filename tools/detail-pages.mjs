import {parseHTML} from 'linkedom';
import {readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync} from 'node:fs';
import path from 'node:path';
import { SITE, root, fileOf } from './routes.mjs';
import { casePages } from './case-pages.mjs';
import { solutions } from './solutions.mjs';

export const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const json = data => JSON.stringify(data).replaceAll('<','\\u003c');
const brand = SITE + '/#org';
const clean = node => node.textContent.replace(/\s+/g,' ').trim();
const read = file => readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n');

export function serviceData(url,name,description,price,monthly) {
  const spec = {'@type': monthly?'UnitPriceSpecification':'PriceSpecification',minPrice:price,priceCurrency:'RUB'};
  if(monthly) Object.assign(spec,{unitCode:'MON',billingDuration:'P1M'});
  return {'@type':'Service','@id':url+'#service',url,name,description,provider:{'@id':brand},
    offers:{'@type':'Offer',url,priceCurrency:'RUB',priceSpecification:spec}};
}
export function faqData(d,url) {
  const mainEntity = [...d.querySelectorAll('details.fq')].map(e=>({'@type':'Question',name:clean(e.querySelector('summary')),
    acceptedAnswer:{'@type':'Answer',text:clean(e.querySelector('p'))}}));
  return mainEntity.length ? {'@type':'FAQPage','@id':url+'#questions',mainEntity}:null;
}
export function dataTag(node) {
  return '<script type="application/ld+json">'+json({'@context':'https://schema.org',...node})+'</script>';
}
export function reading(articles,url) {
  const related=articles.filter(a=>a.related.includes(url));
  if(!related.length) return '';
  return '<div class="wrap reading"><h2 class="obj-h">'+(url.startsWith('/en/')?'Further reading':'Статьи по теме')+'</h2>'+
    related.map(a=>'<a class="sv-go" href="'+esc(a.url)+'">'+esc(a.title)+' →</a>').join('')+'</div>';
}
function solutionPages(html,lang) {
  const {document:d}=parseHTML(html);
  const en=lang==='en', prefix=en?'/en/':'/';
  const [inputs,actions,test,failure,terms,more,back]=en?
    ['What we need','How it works','How to check it','If something goes wrong','Setup and support','Questions','← All solutions']:
    ['Что потребуется','Как это работает','Как проверить результат','Если что-то пошло не так','Подключение и поддержка','Вопросы','← Все решения'];
  return Object.entries(solutions).map(([slug,content])=>{
    const [h1,description,need,steps,check,issue,q,a,proof]=content[lang];
    const card=d.getElementById(slug);
    const label=clean(card.querySelector('.obj-h'));
    const cta=card.querySelector('.tp-go[data-tg]').cloneNode(true);
    cta.className='btn btn-p';
    const price=en?'From 5,000 ₽ per month. Setup and maintenance are included.':'От 5 000 ₽ в месяц. Запуск и сопровождение входят в подписку.';
    const scope=en?'We agree on timing and price based on data volume, permissions and exceptions. Minor changes are included within the plan. New features and integrations cost extra. Check any external API or AI fees and limits before launch.':'Срок и цену согласуем по объёму данных, доступам и исключениям из правил. Небольшие настройки входят в тариф. Новые функции и интеграции оплачиваются отдельно. Лимиты и расходы на сторонние сервисы и ИИ уточняем до запуска.';
    const support=en?'PTH checks the connection and investigates failures. On cancellation the workflow stops. You can request the data we hold.':'PTH следит за работой подключения и разбирает сбои. При отмене подписки обработка останавливается. По запросу передаём ваши данные с нашей стороны.';
    const serviceName=({ai:['AI-ассистенты','AI assistants'],bitrix24:['Интеграции','Integrations'],automation:['Автоматизация','Automation']})[content.service][+en];
    const section=(title,body)=>'<h2>'+esc(title)+'</h2><p>'+esc(body)+'</p>';
    const path=prefix+'solutions/'+slug;
    return {slug,path,h1,description,title:label+' | Private Technology House',service:serviceData(SITE+path,label,description,5000,true),
      body:'<article class="solution-body cp-faq"><p class="lead">'+esc(description)+'</p>'+
      section(inputs,need)+section(actions,steps)+section(test,check)+section(failure,issue)+
      '<a class="sv-go" href="'+prefix+'work/'+content.work+'">'+esc(proof)+' →</a>'+
      section(terms,price+' '+scope)+'<p>'+support+'</p>'+cta.outerHTML+
      '<h2>'+more+'</h2><details class="fq"><summary>'+esc(q)+'<i aria-hidden="true"></i></summary><p>'+esc(a)+'</p></details>'+
      '<p class="cp-svc"><a class="sv-go" href="'+prefix+'automations#'+slug+'">'+back+'</a>'+
      '<a class="sv-go" href="'+prefix+content.service+'">'+serviceName+' →</a></p></article>'};
  });
}
function render(item,en,template,versions,articles) {
  const {document:d}=parseHTML(template);
  const work=!item.service, prefix=en?'/en/':'/', parent=prefix+(work?'cases':'automations');
  const label=work?(en?'Work':'Работы'):(en?'Ready-made solutions':'Готовые решения');
  const home=en?'Home':'Главная', current=work?(en?'Case study':'Кейс'):(en?'Solution':'Решение');
  const url=SITE+item.path, ru=item.path.replace(/^\/en\//,'/'), alt='/en'+ru;
  d.title=item.title;
  for(const [sel,key,val] of [['meta[name=description]','content',item.description],['meta[property="og:title"]','content',item.title],['meta[property="og:description"]','content',item.description],['meta[property="og:url"]','content',url],['link[rel=canonical]','href',url]])d.querySelector(sel).setAttribute(key,val);
  for(const tag of d.querySelectorAll('link[hreflang]'))tag.setAttribute('href',SITE+(tag.hreflang==='en'||tag.getAttribute('hreflang')==='en'?alt:ru));
  for(const el of d.querySelectorAll('script[type="application/ld+json"],script[src*="faq.js"],[data-faq],#pt-site > [data-sec]:not([data-sec=hero]):not([data-sec=contact]):not([data-sec=foot])'))el.remove();
  d.querySelector('.search-links')?.parentElement.remove();
  d.querySelector('.reading')?.remove();
  for(const a of d.querySelectorAll('[data-lang]'))a.setAttribute('href',a.dataset.lang==='en'?alt:ru);
  for(const a of d.querySelectorAll('a[aria-current="page"]'))a.removeAttribute('aria-current');
  for(const a of d.querySelectorAll('.nav a,.menu-nav a'))if(new URL(a.getAttribute('href'),SITE+prefix).pathname===parent)a.setAttribute('aria-current','page');
  d.documentElement.setAttribute('data-detail',work?'work':'solution');
  const hero=d.querySelector('[data-sec=hero]');
  const banner=hero.querySelector('.sv-head');
  banner.outerHTML='<main class="detail-body" id="main" tabindex="-1">'+
    '<nav class="blk mono crumbs" data-blk aria-label="'+(en?'Breadcrumbs':'Навигационная цепочка')+'"><a href="'+prefix+'">'+home+'</a><i aria-hidden="true">/</i><a href="'+parent+'">'+label+'</a><i aria-hidden="true">/</i><span aria-current="page">'+current+'</span></nav>'+
    '<h1 class="blk sv-h1" data-blk>'+esc(item.h1)+'</h1><div class="blk" data-blk>'+item.body+'</div></main>';
  hero.insertAdjacentHTML('afterend',reading(articles,item.path));
  for(const a of d.querySelectorAll('a[href],link[href],script[src],img[src]')){
    const key=a.hasAttribute('href')?'href':'src',v=a.getAttribute(key);
    if(v&&!/^(?:#|\/|[a-z]+:)/i.test(v))a.setAttribute(key,new URL(v,SITE+prefix).href.slice(SITE.length));
  }
  const ld=[{'@type':'BreadcrumbList','@id':url+'#breadcrumbs',itemListElement:[[home,prefix],[label,parent],[item.h1,item.path]].map(([name,p],i)=>({'@type':'ListItem',position:i+1,name,item:SITE+p}))},
    {'@type':'WebPage','@id':url+'#page',url,name:item.h1,description:item.description,inLanguage:en?'en':'ru',isPartOf:{'@id':SITE+'/#website'},publisher:{'@id':brand}},item.service,faqData(d,url)];
  d.head.insertAdjacentHTML('beforeend',ld.filter(Boolean).map(dataTag).join('\n')+(work?'<link rel="stylesheet" href="/assets/case-page.css?v='+versions['case-page.css']+'"><noscript><style>.case-document .cp-win{display:none!important}</style></noscript>':''));
  return '<!doctype html>\n'+d.documentElement.outerHTML+'\n';
}
export function buildDetails(versions,articles) {
  for(const lang of ['ru','en']){
    const en=lang==='en',dir=en?'en/':'',template=read(dir+'sites.html');
    const pages=[...casePages(read(dir+'cases.html'),lang),...solutionPages(read(dir+'automations.html'),lang)];
    const files=new Map(pages.map(p=>[fileOf(p.path),render(p,en,template,versions,articles)]));
    for(const sub of ['work','solutions']){
      const folder=path.join(root,dir,sub);
      mkdirSync(folder,{recursive:true});
      for(const file of readdirSync(folder)){
        const key=dir+sub+'/'+file;
        if(!files.has(key)&&file.endsWith('.html')&&read(key).includes('data-detail='))unlinkSync(path.join(root,key));
      }
    }
    for(const [k,v] of files)if(!existsSync(path.join(root,k))||read(k)!==v)writeFileSync(path.join(root,k),v);
  }
}
