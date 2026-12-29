import { parseHTML } from 'linkedom';
import { SITE } from './routes.mjs';
import { termsFor } from './search-terms.mjs';
import { faqData, dataTag, reading, serviceData } from './detail-pages.mjs';

// Preserve hand-written page markup. Only replace metadata and the two publication slots.
export function prepare(html, url, articles) {
  const en=url.startsWith('/en/');
  const locale=en?'en':'ru', blog=en?'/en/blog/':'/blog/';
  const active=articles.some(a=>a.locale===locale);
  // Only own the link immediately after Process, including its leading line break.
  // Process itself has aria-current="page". Keep all surrounding whitespace unchanged on rebuilds.
  const menu=/(<a href="(?:\/(?:en\/)?)?process"[^>]*>(?:Как работаем|How we work)<\/a>)(?:\s*<a href="\/(?:en\/)?blog\/"[^>]*>(?:Блог|Blog|Статьи|Articles)<\/a>)*/g;
  html=html.replace(menu,(_,m)=>active?m+'\n<a href="'+blog+'"'+(m.includes('data-menu-link')?' data-menu-link':'')+'>'+(en?'Blog':'Блог')+'</a>':m)
    .replace(/<!--reading-->[\s\S]*?<!--\/reading-->/g,'')
    .replace(/<div class="wrap reading">[\s\S]*?<\/div>/g,'');
  const more=reading(articles,url);
  if(more) html=html.replace('<section data-sec="contact"', ()=>'<!--reading-->'+more+'<!--/reading--><section data-sec="contact"');
  if(url==='/404')return html;
  const terms=termsFor(url);
  if(terms) {
    html=html.replace(/<meta name="keywords" content="[^"]*">\n?/g,'')
      .replace(/<meta name="description" content="[^"]*">/, tag=>tag+'\n<meta name="keywords" content="'+terms+'">');
  }
  const {document:d}=parseHTML(html);
  const address=SITE+url, byType=new Map();
  for(const s of d.querySelectorAll('script[type="application/ld+json"]')){
    const o=JSON.parse(s.textContent), type=o['@type'];
    if(byType.has(type))throw Error('Duplicate structured data '+url+' '+type);
    if(type==='WebSite')o['@id']=SITE+'/#website';
    if(type==='Organization'){
      o['@id']=SITE+'/#org';o.alternateName='PTH';
      o.logo=SITE+'/apple-touch-icon.png';
      // Service pages carry the actual offers, including the distinction between setup and monthly support.
      if(o.hasOfferCatalog)o.hasOfferCatalog.itemListElement=['sites','apps','servers','automation','bitrix24','ai','care'].map(id=>({'@type':'Service','@id':SITE+(en?'/en/':'/')+id+'#service'}));
    }
    if(type==='BreadcrumbList')o['@id']=address+'#breadcrumbs';
    if(type==='WebApplication'){
      o['@id']=address+'#app';
      o.url=address;
      o.description=d.querySelector('meta[name=description]').content;
      o.publisher={'@id':SITE+'/#org'};
    }
    if(type==='Service'){o['@id']=address+'#service';o.url=address;o.description=d.querySelector('meta[name=description]').content;}
    byType.set(type,o);
  }
  if(/^\/(?:en\/)?automations?$/.test(url)){
    const name=url.endsWith('automations')?(en?'Ready-made automation solutions':'Готовые решения автоматизации'):(en?'Business automation':'Автоматизация бизнеса');
    byType.set('Service',serviceData(address,name,d.querySelector('meta[name=description]').content,5000,true));
  }
  const faq=faqData(d,address);
  if(faq)byType.set('FAQPage',faq);
  const ld=[...byType.values()].map(dataTag).join('\n');
  html=html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g,'');
  return ld?html.replace('</head>',()=>ld+'\n</head>'):html;
}
