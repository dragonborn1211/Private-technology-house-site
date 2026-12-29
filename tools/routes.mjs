import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parseHTML } from 'linkedom';
import { specialties } from './specialties.mjs';
import { solutions } from './solutions.mjs';

export const root = fileURLToPath(new URL('../', import.meta.url));
import { fileOf } from './public-url.mjs';
export { SITE, fileOf } from './public-url.mjs';
export const PAGES = ['index','services','cases','automations','automation','process','sites','bitrix24','ai','apps','servers','care','calculator'];
export const ruPath = name => '/' + (name === 'index' ? '' : name);
export const enPath = name => '/en' + ruPath(name);
export function caseIds(dir = root) {
  const {document} = parseHTML(readFileSync(path.join(dir,'cases.html'),'utf8'));
  return [...document.querySelectorAll('article[id^="case-"] [data-cp-open]')].filter(a=>!a.closest('template')).map(a=>a.closest('article').id.slice(5));
}
export function paired(dir = root) {
  return [...PAGES, ...Object.keys(specialties), ...caseIds(dir).map(x=>'work/'+x), ...Object.keys(solutions).map(x=>'solutions/'+x)];
}
export function routes(entries = [], dir = root) {
  const result = paired(dir).flatMap(name => {
    const ru=ruPath(name), en=enPath(name);
    return [{url:ru,locale:'ru',alternate:en},{url:en,locale:'en',alternate:ru}];
  });
  result.push({url:'/privacy',locale:'ru'}, ...entries);
  if(new Set(result.map(r=>r.url)).size !== result.length) throw Error('Duplicate public URL');
  return result.map(r=>({...r,file:fileOf(r.url)}));
}
