import { parseHTML } from 'linkedom';
import { SITE } from './routes.mjs';
import { faqData, dataTag, serviceData } from './detail-pages.mjs';

// Keep page markup intact, derive metadata from the visible content.
export function prepare(html, url) {
  const en=url.startsWith('/en/');
  if(url==='/404')return html;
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
    if(type==='Service'){o['@id']=address+'#service';o.url=address;}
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
