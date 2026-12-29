import {parseHTML} from 'linkedom';
import {readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync} from 'node:fs';
import path from 'node:path';
import { SITE, root, fileOf } from './routes.mjs';
import { casePages } from './case-pages.mjs';
import { specialties } from './specialties.mjs';
import { termsFor } from './search-terms.mjs';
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
  const mainEntity = [...d.querySelectorAll('details.fq,.solution-faq')].map(e=>({'@type':'Question',name:clean(e.querySelector('summary,.solution-question')),
    acceptedAnswer:{'@type':'Answer',text:clean(e.querySelector('p'))}}));
  return mainEntity.length ? {'@type':'FAQPage','@id':url+'#questions',mainEntity}:null;
}
export function dataTag(node) {
  return '<script type="application/ld+json">'+json({'@context':'https://schema.org',...node})+'</script>';
}
const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>';
export function reading(articles,url) {
  const related=articles.filter(a=>a.related.includes(url));
  if(!related.length) return '';
  return '<div class="wrap reading"><h2 class="obj-h">'+(url.startsWith('/en/')?'From the blog':'По теме в блоге')+'</h2>'+
    related.map(a=>'<a class="sv-go" href="'+esc(a.url)+'"><span>'+esc(a.title)+'</span>'+arrow+'</a>').join('')+'</div>';
}
function solutionPages(html,lang) {
  const {document:d}=parseHTML(html);
  const en=lang==='en', prefix=en?'/en/':'/';
  const [inputs,actions,example,limits,terms,more,back]=en?
    ['What we need to start','How it works','Example','What to keep in mind','Setup and support','Questions','All solutions']:
    ['Что нужно для запуска','Как это работает','Пример','Что важно учесть','Подключение и поддержка','Вопросы','Все решения'];
  const step=(title,body,accent=false)=>'<section class="cp-st'+(accent?' is-now':'')+'"><h2 class="cp-lab mono">'+title+'</h2><p>'+esc(body)+'</p></section>';
  const link=(href,title,reverse=false)=>'<a class="sv-go" href="'+href+'">'+(reverse?arrow:'')+'<span>'+esc(title)+'</span>'+(reverse?'':arrow)+'</a>';
  const price=en?'From 5,000 ₽ per month':'От 5 000 ₽ в месяц';
  const items=en?[
    'Setup, monitoring, troubleshooting and minor adjustments within the plan are included.',
    'We agree on the scope, schedule, price and any third-party or AI usage limits and costs before launch. New features and integrations cost extra.',
    'If you cancel, the automation stops. We can hand over the data we hold for you on request.'
  ]:[
    'В подписку входят запуск, контроль работы, устранение сбоев и небольшие настройки в пределах тарифа.',
    'До запуска согласуем объём работы, сроки, стоимость, лимиты и расходы на сторонние сервисы и ИИ. Новые функции и интеграции оплачиваются отдельно.',
    'Если вы отмените подписку, автоматизация остановится. По запросу передадим ваши данные, которые хранятся у нас.'
  ];
  const question=([q,a],index)=>{
    const suffix=index?'-'+(index+1):'';
    const trigger='solution-question'+suffix, answer='solution-answer'+suffix;
    return `<div class="solution-faq">
              <button type="button" class="solution-question" id="${trigger}" popovertarget="${answer}">${esc(q)}<i aria-hidden="true"></i></button>
              <div id="${answer}" class="solution-answer" popover="auto" role="region" aria-labelledby="${trigger}" data-pt-skip>
                <p>${esc(a)}</p>
                <button type="button" popovertarget="${answer}" popovertargetaction="hide" aria-label="${en?'Close answer':'Закрыть ответ'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
              </div>
            </div>`;
  };
  return Object.entries(solutions).map(([slug,content])=>{
    const [h1,description,need,steps,sample,limit,faq,proof]=content[lang];
    const card=d.getElementById(slug);
    const label=clean(card.querySelector('.obj-h'));
    // The catalogue owns the flow key (e.g. b24-report uses b24-digest), label and colour.
    const diagram=card.querySelector('.flow-win').cloneNode(true);
    const tag=diagram.querySelector('.win-tag');
    const category=clean(tag), colour=tag.getAttribute('style');
    const alternative=diagram.getAttribute('aria-label');
    if(!alternative||!diagram.querySelector('canvas[data-flow]'))throw Error('Missing solution diagram: '+slug);
    diagram.className='cp-win flow-win';
    tag.textContent=en?'How it works':'Как устроено';
    const cta=card.querySelector('.tp-go[data-tg]').cloneNode(true);
    cta.className='btn btn-p';
    const serviceName=({ai:['AI-ассистенты','AI assistants'],bitrix24:['Интеграции','Integrations'],automation:['Автоматизация','Automation']})[content.service][+en];
    const path=prefix+'solutions/'+slug;
    return {slug,path,h1,description,title:h1+' | PTH',service:serviceData(SITE+path,label,description,5000,true),
      body:`<article class="solution-body case-document cp-faq" style="${esc(colour)}">
        <div class="case-overview">
          <p class="cp-k mono">${esc(category)}</p>
          <p class="cp-lead">${esc(description)}</p>
          ${diagram.outerHTML}<noscript><p class="cp-note">${esc(alternative)}</p></noscript>
          <div class="cp-story">${step(actions,steps)}${step(inputs,need,true)}</div>
        </div>
        <div class="cp-story">${step(example,sample)}${step(limits,limit,true)}</div>
        <div class="cp-svc">${link(prefix+'work/'+content.work,proof)}</div>
        <div class="case-end sv-mod glass fr">
          <section class="cp-sec solution-plan">
            <h2 class="cp-lab">${terms}</h2>
            <ul class="cp-list">${items.map(s=>'<li>'+esc(s)+'</li>').join('')}</ul>
            <div class="solution-price"><strong>${price}</strong>${cta.outerHTML}</div>
          </section>
          <section id="faq" class="cp-sec"><h2 class="cp-lab">${more}</h2>
            ${faq.map(question).join('\n            ')}
          </section>
          <nav class="cp-svc">${link(prefix+'automations#'+slug,back,true)}${link(prefix+content.service,serviceName)}</nav>
        </div>
      </article>`};
  });
}
function specialtyPages(lang) {
  const prefix=lang==='en'?'/en/':'/';
  return Object.entries(specialties).map(([slug,entry])=>{
    const {parent,work}=entry, path=prefix+slug, url=SITE+path;
    const {title,h1,description,parentLabel,sections,proof,terms,note,link,faq,relatedLabel}=entry[lang];
    const related=entry.related?'<a class="sv-go" href="'+prefix+entry.related+'">'+esc(relatedLabel)+'</a>':'';
    const step=([heading,text],i)=>'<section class="cp-st'+(i?' is-now':'')+'"><h2 class="cp-lab mono">'+esc(heading)+'</h2><p>'+esc(text)+'</p></section>';
    const story=items=>'<div class="cp-story">'+items.map(step).join('')+'</div>';
    const questions=faq.map(([q,a])=>'<details class="fq"><summary>'+esc(q)+'<i aria-hidden="true"></i></summary><p>'+esc(a)+'</p></details>').join('');
    const service={'@type':'Service','@id':url+'#service',url,name:h1,description,provider:{'@id':brand},
      isRelatedTo:{'@id':SITE+prefix+parent+'#service'}};
    return {path,title,h1,description,service,parent,parentLabel,
      body:`<article class="solution-body case-document cp-faq" style="--c: #8ED8F8">
        <p class="cp-lead">${esc(description)}</p>
        ${story(sections.slice(0,2))}
        ${story(sections.slice(2))}
        <p class="cp-svc"><a class="sv-go" href="${prefix}work/${work}">${esc(proof)}</a></p>
        <div class="case-end sv-mod glass fr">
          <section class="cp-sec"><h2 class="cp-lab">${esc(terms)}</h2><p>${esc(note)}</p></section>
          <div class="cp-svc"><a class="sv-go" href="${prefix+parent}">${esc(link)}</a>${related}${slug==='ai-call-analysis'?'<a class="sv-go search-link" data-calc-entry="ai" href="'+prefix+'calculator?mode=ai">'+(lang==='en'?'How much time could AI save? →':'Сколько времени освободит ИИ? →')+'</a>':''}
            <a class="sv-go" href="#contact">${lang==='en'?'Discuss your project':'Обсудить проект'} ↓</a></div>
          <section id="faq" class="cp-sec"><h2 class="cp-lab">${lang==='en'?'Questions':'Частые вопросы'}</h2>${questions}</section>
        </div>
      </article>`};
  });
}

function render(item,en,template,versions,articles) {
  const {document:d}=parseHTML(template);
  const work=!item.service, prefix=en?'/en/':'/', parent=prefix+(item.parent || (work?'cases':'automations'));
  const label=item.parentLabel || (work?(en?'Work':'Работы'):(en?'Ready-made solutions':'Готовые решения'));
  const home=en?'Home':'Главная', current=item.parent?(en?'Service':'Услуга'):work?(en?'Case study':'Кейс'):(en?'Solution':'Решение');
  const url=SITE+item.path, ru=item.path.replace(/^\/en\//,'/'), alt='/en'+ru;
  d.title=item.title;
  // The shared layout comes from /sites. Never copy its search terms into projects or workflows.
  d.querySelector('meta[name=keywords]')?.remove();
  const terms=termsFor(item.path);
  if(terms)d.querySelector('meta[name=description]').insertAdjacentHTML('afterend','<meta name="keywords" content="'+esc(terms)+'">');
  for(const [sel,key,val] of [['meta[name=description]','content',item.description],['meta[property="og:title"]','content',item.title],['meta[property="og:description"]','content',item.description],['meta[property="og:url"]','content',url],['link[rel=canonical]','href',url]])d.querySelector(sel).setAttribute(key,val);
  for(const tag of d.querySelectorAll('link[hreflang]'))tag.setAttribute('href',SITE+(tag.hreflang==='en'||tag.getAttribute('hreflang')==='en'?alt:ru));
  for(const el of d.querySelectorAll('script[type="application/ld+json"],script[src*="faq.js"],[data-faq],#pt-site > [data-sec]:not([data-sec=hero]):not([data-sec=contact]):not([data-sec=foot])'))el.remove();
  d.querySelector('.search-links')?.parentElement.remove();
  d.querySelector('.reading')?.remove();
  for(const a of d.querySelectorAll('[data-lang]'))a.setAttribute('href',a.dataset.lang==='en'?alt:ru);
  for(const a of d.querySelectorAll('a[aria-current="page"]'))a.removeAttribute('aria-current');
  for(const a of d.querySelectorAll('.nav a,.menu-nav a')){
    const target=new URL(a.getAttribute('href'),SITE+prefix);
    if(target.pathname===parent && !target.hash)a.setAttribute('aria-current','page');
  }
  d.documentElement.setAttribute('data-detail',item.parent?'service':work?'work':'solution');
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
  d.head.insertAdjacentHTML('beforeend',ld.filter(Boolean).map(dataTag).join('\n')+
    '<link rel="stylesheet" href="/assets/case-page.css?v='+versions['case-page.css']+'">'+
    '<noscript><style>.case-document .cp-win{display:none!important}</style></noscript>');
  return '<!doctype html>\n'+d.documentElement.outerHTML+'\n';
}
export function buildDetails(versions,articles) {
  for(const lang of ['ru','en']){
    const en=lang==='en',dir=en?'en/':'',template=read(dir+'sites.html');
    const pages=[...specialtyPages(lang),...casePages(read(dir+'cases.html'),lang),...solutionPages(read(dir+'automations.html'),lang)];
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
